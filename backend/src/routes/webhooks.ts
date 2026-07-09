import { Router, Request, Response } from 'express';
import pool from '../db/config';
import { listEvents } from '../services/google-calendar';

const router = Router();

// Google Calendar push notification receiver
router.post('/google', async (req: Request, res: Response) => {
  const channelId = req.headers['x-goog-channel-id'] as string;
  const resourceState = req.headers['x-goog-resource-state'] as string;

  res.status(200).send('OK');

  if (resourceState === 'sync') return;

  try {
    const tokensJson = await pool.query(
      "SELECT value FROM settings WHERE key = 'google_tokens'"
    );
    if (tokensJson.rows.length === 0) return;

    const tokens = JSON.parse(tokensJson.rows[0].value);

    const syncTokenResult = await pool.query(
      "SELECT value FROM settings WHERE key = 'google_sync_token'"
    );
    const syncToken = syncTokenResult.rows.length > 0
      ? syncTokenResult.rows[0].value
      : undefined;

    const { events, nextSyncToken } = await listEvents(tokens, 'primary', syncToken);

    for (const event of events) {
      if (!event.id) continue;

      const apptResult = await pool.query(
        `SELECT id, updated_source, updated_at FROM appointments WHERE gcal_event_id = $1`,
        [event.id]
      );

      // Echo-loop guard: if we just pushed this change (updated_source='app' within last 30s), skip
      if (apptResult.rows.length > 0) {
        const appt = apptResult.rows[0];
        if (appt.updated_source === 'app') {
          const elapsed = Date.now() - new Date(appt.updated_at).getTime();
          if (elapsed < 30000) {
            continue; // Likely our own change echoing back
          }
        }
      }

      if (event.status === 'cancelled' && apptResult.rows.length > 0) {
        await pool.query(
          `UPDATE reminders SET status = 'cancelled'
           WHERE occurrence_id IN (SELECT id FROM occurrences WHERE appointment_id = $1)
           AND status = 'pending'`,
          [apptResult.rows[0].id]
        );
        await pool.query('DELETE FROM appointments WHERE id = $1', [apptResult.rows[0].id]);
        continue;
      }

      if (apptResult.rows.length > 0) {
        const startStr = event.start?.dateTime || event.start?.date;
        const duration = event.end?.dateTime
          ? (new Date(event.end.dateTime).getTime() - new Date(startStr).getTime()) / 60000
          : 60;

        await pool.query(
          `UPDATE appointments SET
            title = $1, start_ts = $2, duration_min = $3,
            updated_source = 'google', updated_at = NOW()
           WHERE gcal_event_id = $4`,
          [event.summary || '', startStr, Math.round(duration), event.id]
        );
      }
    }

    if (nextSyncToken) {
      await pool.query(
        `INSERT INTO settings (key, value) VALUES ('google_sync_token', $1)
         ON CONFLICT (key) DO UPDATE SET value = $1`,
        [nextSyncToken]
      );
    }

    await pool.query(
      `INSERT INTO sync_log (direction, entity) VALUES ('gcal->app', 'sync')`
    );
  } catch (err: any) {
    console.error('Google webhook processing error:', err.message);
  }
});

// GHL delivery status callback
router.post('/ghl', async (req: Request, res: Response) => {
  const { messageId, status, error } = req.body;
  res.status(200).send('OK');

  if (!messageId) return;

  try {
    await pool.query(
      `UPDATE reminders SET
        status = CASE WHEN $2 = 'delivered' THEN 'sent' ELSE 'failed' END,
        error = COALESCE($3, error)
       WHERE ghl_message_id = $1`,
      [messageId, status, error]
    );
  } catch (err: any) {
    console.error('GHL webhook error:', err.message);
  }
});

export default router;
