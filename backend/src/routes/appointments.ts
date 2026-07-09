import { Router, Request, Response } from 'express';
import pool from '../db/config';
import { createAppointmentWithOccurrences, deleteAppointmentWithReminders, getOccurrencesInRange } from '../services/appointment-engine';
import { createEvent, updateEvent, deleteEvent } from '../services/google-calendar';
import { addDays, format } from 'date-fns';

const router = Router();

const TIMEZONE = 'America/New_York';

router.get('/', async (req: Request, res: Response) => {
  const { from, to } = req.query;
  if (!from || !to) {
    return res.status(400).json({ error: 'from and to query params required' });
  }

  try {
    const occurrences = await getOccurrencesInRange(from as string, to as string);
    res.json(occurrences);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT a.*, c.name as client_name, s.name as service_name
       FROM appointments a
       JOIN clients c ON a.client_id = c.id
       JOIN services s ON a.service_id = s.id
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Appointment not found' });

    const appt = result.rows[0];

    // Get occurrences
    const occResult = await pool.query(
      'SELECT * FROM occurrences WHERE appointment_id = $1 ORDER BY occurrence_ts ASC',
      [req.params.id]
    );
    appt.occurrences = occResult.rows;

    // Get reminder rules
    const rulesResult = await pool.query(
      'SELECT * FROM reminder_rules WHERE appointment_id = $1 ORDER BY offset_min ASC',
      [req.params.id]
    );
    appt.reminder_rules = rulesResult.rows;

    res.json(appt);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: Request, res: Response) => {
  const {
    client_id, service_id, title, start_ts, duration_min,
    recurrence, recurrence_count, until_date, note, reminder_offsets
  } = req.body;

  if (!client_id || !start_ts || !duration_min) {
    return res.status(400).json({ error: 'client_id, start_ts, and duration_min are required' });
  }

  try {
    // Try to push to Google Calendar
    const tokensJson = await pool.query(
      "SELECT value FROM settings WHERE key = 'google_tokens'"
    );
    let gcalEventId: string | undefined;

    if (tokensJson.rows.length > 0) {
      const tokens = JSON.parse(tokensJson.rows[0].value);
      const endTs = new Date(new Date(start_ts).getTime() + duration_min * 60000);
      const eventId = await createEvent(tokens, 'primary', {
        summary: title || 'Appointment',
        description: note || '',
        start: { dateTime: start_ts, timeZone: TIMEZONE },
        end: { dateTime: endTs.toISOString(), timeZone: TIMEZONE },
        recurrence: recurrence && recurrence !== 'none'
          ? [`RRULE:FREQ=${recurrence === 'fortnightly' ? 'WEEKLY;INTERVAL=2' : recurrence.toUpperCase()};COUNT=${recurrence_count || 52}`]
          : undefined,
      });
      if (eventId) gcalEventId = eventId;
    }

    // Create appointment in DB
    const result = await createAppointmentWithOccurrences({
      client_id,
      service_id,
      title,
      start_ts,
      duration_min,
      recurrence: recurrence || 'none',
      recurrence_count,
      until_date,
      note,
      reminder_offsets: reminder_offsets || [1440, 120, 10],
      gcal_event_id: gcalEventId,
    });

    // Log sync
    if (gcalEventId) {
      await pool.query(
        `INSERT INTO sync_log (direction, entity, entity_id, gcal_event_id) VALUES ('app->gcal', 'appointment', $1, $2)`,
        [result.appointmentId, gcalEventId]
      );
    }

    res.status(201).json(result);
  } catch (err: any) {
    console.error('Create appointment error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { title, start_ts, duration_min, recurrence, recurrence_count, until_date, note, reminder_offsets, client_id, service_id } = req.body;

  try {
    // Get existing appointment
    const existing = await pool.query('SELECT * FROM appointments WHERE id = $1', [id]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Appointment not found' });
    const appt = existing.rows[0];

    // Cancel pending reminders
    await pool.query(
      `UPDATE reminders SET status = 'cancelled'
       WHERE occurrence_id IN (SELECT id FROM occurrences WHERE appointment_id = $1)
       AND status = 'pending'`,
      [id]
    );

    // Delete old occurrences and rules (cascade handles reminders)
    await pool.query('DELETE FROM occurrences WHERE appointment_id = $1', [id]);
    await pool.query('DELETE FROM reminder_rules WHERE appointment_id = $1', [id]);

    // Update appointment
    await pool.query(
      `UPDATE appointments SET
        title = COALESCE($1, title),
        start_ts = COALESCE($2, start_ts),
        duration_min = COALESCE($3, duration_min),
        recurrence = COALESCE($4, recurrence),
        recurrence_count = COALESCE($5, recurrence_count),
        until_date = COALESCE($6, until_date),
        note = COALESCE($7, note),
        client_id = COALESCE($8, client_id),
        service_id = COALESCE($9, service_id),
        updated_at = NOW(),
        updated_source = 'app'
       WHERE id = $10`,
      [
        title, start_ts, duration_min,
        recurrence, recurrence_count, until_date,
        note, client_id, service_id,
        id
      ]
    );

    // Re-expand occurrences
    const finalAppt = await pool.query('SELECT * FROM appointments WHERE id = $1', [id]);
    const apptData = finalAppt.rows[0];

    // Use the updated start_ts or fallback
    const effectiveStart = start_ts || appt.start_ts;

    const expandedResult = await createAppointmentWithOccurrences({
      client_id: apptData.client_id,
      service_id: apptData.service_id,
      title: apptData.title,
      start_ts: effectiveStart,
      duration_min: apptData.duration_min,
      recurrence: apptData.recurrence || 'none',
      recurrence_count: apptData.recurrence_count,
      until_date: apptData.until_date,
      note: apptData.note,
      reminder_offsets: reminder_offsets || [1440, 120, 10],
      gcal_event_id: appt.gcal_event_id,
    });

    // Update Google Calendar if connected
    const tokensJson = await pool.query(
      "SELECT value FROM settings WHERE key = 'google_tokens'"
    );
    if (tokensJson.rows.length > 0 && appt.gcal_event_id) {
      const tokens = JSON.parse(tokensJson.rows[0].value);
      const endTs = new Date(new Date(effectiveStart).getTime() + apptData.duration_min * 60000);
      await updateEvent(tokens, 'primary', appt.gcal_event_id, {
        summary: apptData.title || 'Appointment',
        description: apptData.note || '',
        start: { dateTime: effectiveStart, timeZone: TIMEZONE },
        end: { dateTime: endTs.toISOString(), timeZone: TIMEZONE },
      });
    }

    res.json({ updated: true, ...expandedResult });
  } catch (err: any) {
    console.error('Update appointment error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    // Get appointment for GCal event ID
    const appt = await pool.query('SELECT * FROM appointments WHERE id = $1', [id]);
    if (appt.rows.length === 0) return res.status(404).json({ error: 'Appointment not found' });

    // Delete from Google Calendar
    if (appt.rows[0].gcal_event_id) {
      const tokensJson = await pool.query(
        "SELECT value FROM settings WHERE key = 'google_tokens'"
      );
      if (tokensJson.rows.length > 0) {
        const tokens = JSON.parse(tokensJson.rows[0].value);
        await deleteEvent(tokens, 'primary', appt.rows[0].gcal_event_id);
      }
    }

    // Delete from DB
    await deleteAppointmentWithReminders(id);

    res.json({ deleted: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
