import pool from '../db/config';
import { listEvents, watchCalendar, getCalendar } from './google-calendar';
import { v4 as uuidv4 } from 'uuid';

export async function initialGoogleSync(tokens: any): Promise<number> {
  let imported = 0;

  try {
    const { events, nextSyncToken } = await listEvents(tokens, 'primary');

    for (const event of events) {
      if (!event.id || event.status === 'cancelled') continue;

      // Check if already imported
      const existing = await pool.query(
        'SELECT id FROM appointments WHERE gcal_event_id = $1',
        [event.id]
      );
      if (existing.rows.length > 0) continue;

      const startStr = event.start?.dateTime || event.start?.date;
      if (!startStr) continue;

      const endStr = event.end?.dateTime || event.end?.date;
      const duration = endStr
        ? Math.round((new Date(endStr).getTime() - new Date(startStr).getTime()) / 60000)
        : 60;

      const title = event.summary || 'Imported from Google Calendar';
      const appointmentId = uuidv4();

      // Find or create a generic client for imported events
      let clientId = '00000000-0000-0000-0000-000000000001';
      const clientCheck = await pool.query('SELECT id FROM clients WHERE id = $1', [clientId]);
      if (clientCheck.rows.length === 0) {
        await pool.query(
          `INSERT INTO clients (id, name, phone) VALUES ($1, 'Google Calendar', 'imported')`,
          [clientId]
        );
      }

      await pool.query(
        `INSERT INTO appointments (id, client_id, title, start_ts, duration_min, gcal_event_id, updated_source)
         VALUES ($1, $2, $3, $4, $5, $6, 'google')`,
        [appointmentId, clientId, title, startStr, duration, event.id]
      );

      // Create a single occurrence
      await pool.query(
        `INSERT INTO occurrences (id, appointment_id, occurrence_ts, gcal_event_id) VALUES ($1, $2, $3, $4)`,
        [uuidv4(), appointmentId, startStr, event.id]
      );

      imported++;
    }

    // Store sync token
    if (nextSyncToken) {
      await pool.query(
        `INSERT INTO settings (key, value) VALUES ('google_sync_token', $1)
         ON CONFLICT (key) DO UPDATE SET value = $1`,
        [nextSyncToken]
      );
    }

    // Register watch channel
    const webhookUrl = `${process.env.WEBHOOK_BASE_URL || 'http://localhost:3001'}/webhooks/google`;
    await watchCalendar(tokens, 'primary', webhookUrl, `cadence-watch-${Date.now()}`);

  } catch (err: any) {
    console.error('Initial Google sync error:', err.message);
  }

  return imported;
}
