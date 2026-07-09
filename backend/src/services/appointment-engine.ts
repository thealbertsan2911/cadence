import pool from '../db/config';
import { expandRecurrence, computeSendAt } from './recurrence';
import { v4 as uuidv4 } from 'uuid';

export interface CreateAppointmentParams {
  client_id: string;
  service_id: string;
  title?: string;
  start_ts: string;
  duration_min: number;
  recurrence?: string;
  recurrence_count?: number;
  until_date?: string;
  note?: string;
  reminder_offsets?: number[];
  gcal_event_id?: string;
}

export async function createAppointmentWithOccurrences(params: CreateAppointmentParams) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const appointmentId = uuidv4();
    const startDate = new Date(params.start_ts);
    const recurrence = (params.recurrence || 'none') as 'none' | 'weekly' | 'fortnightly' | 'monthly';
    const untilDate = params.until_date ? new Date(params.until_date) : undefined;

    // Insert appointment
    await client.query(
      `INSERT INTO appointments (id, client_id, service_id, title, start_ts, duration_min, recurrence, recurrence_count, until_date, note, gcal_event_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        appointmentId,
        params.client_id,
        params.service_id,
        params.title || '',
        startDate,
        params.duration_min,
        recurrence,
        params.recurrence_count || null,
        untilDate || null,
        params.note || null,
        params.gcal_event_id || null,
      ]
    );

    // Expand occurrences
    const { occurrenceTimestamps } = expandRecurrence(
      startDate,
      recurrence,
      params.recurrence_count || null,
      untilDate || null
    );

    // Insert occurrences and create reminder rules + reminders
    const reminderOffsets = params.reminder_offsets || [1440, 120, 10];
    const ruleIds: string[] = [];

    // Create reminder rules
    for (const offset of reminderOffsets) {
      const ruleId = uuidv4();
      await client.query(
        `INSERT INTO reminder_rules (id, appointment_id, offset_min, channel) VALUES ($1, $2, $3, 'sms')`,
        [ruleId, appointmentId, offset]
      );
      ruleIds.push(ruleId);
    }

    const now = new Date();

    // Insert each occurrence and its reminders
    for (const ts of occurrenceTimestamps) {
      const occurrenceId = uuidv4();
      await client.query(
        `INSERT INTO occurrences (id, appointment_id, occurrence_ts) VALUES ($1, $2, $3)`,
        [occurrenceId, appointmentId, ts]
      );

      for (let i = 0; i < ruleIds.length; i++) {
        const sendAt = computeSendAt(ts, reminderOffsets[i]);
        if (sendAt <= now) continue;

        const reminderId = uuidv4();
        await client.query(
          `INSERT INTO reminders (id, occurrence_id, rule_id, send_at) VALUES ($1, $2, $3, $4)`,
          [reminderId, occurrenceId, ruleIds[i], sendAt]
        );
      }
    }

    await client.query('COMMIT');

    return {
      appointmentId,
      occurrenceCount: occurrenceTimestamps.length,
      reminderOffsets,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteAppointmentWithReminders(appointmentId: string) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Cancel all pending reminders for this appointment
    await client.query(
      `UPDATE reminders SET status = 'cancelled'
       WHERE occurrence_id IN (SELECT id FROM occurrences WHERE appointment_id = $1)
       AND status = 'pending'`,
      [appointmentId]
    );

    // Delete appointment (cascades to occurrences, reminder_rules, reminders)
    await client.query('DELETE FROM appointments WHERE id = $1', [appointmentId]);

    await client.query('COMMIT');
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getAppointmentsInRange(from: string, to: string) {
  const result = await pool.query(
    `SELECT a.*, c.name as client_name, c.phone as client_phone, s.name as service_name
     FROM appointments a
     JOIN clients c ON a.client_id = c.id
     JOIN services s ON a.service_id = s.id
     WHERE a.start_ts <= $2::timestamptz
       AND (a.until_date IS NULL OR a.until_date::timestamptz >= $1::timestamptz)
     ORDER BY a.start_ts ASC`,
    [from, to]
  );
  return result.rows;
}

export async function getOccurrencesInRange(from: string, to: string) {
  const result = await pool.query(
    `SELECT o.*, a.client_id, a.service_id, a.duration_min, a.title,
            c.name as client_name, c.phone as client_phone,
            s.name as service_name, s.duration_min as service_duration
     FROM occurrences o
     JOIN appointments a ON o.appointment_id = a.id
     JOIN clients c ON a.client_id = c.id
     JOIN services s ON a.service_id = s.id
     WHERE o.occurrence_ts >= $1::timestamptz
       AND o.occurrence_ts < $2::timestamptz
       AND o.status != 'cancelled'
     ORDER BY o.occurrence_ts ASC`,
    [from, to]
  );
  return result.rows;
}
