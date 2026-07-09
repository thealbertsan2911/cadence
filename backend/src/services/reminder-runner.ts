import pool from '../db/config';
import { sendSms, buildReminderMessage } from './ghl';

const MAX_RETRIES = 3;

export async function processDueReminders(): Promise<number> {
  const now = new Date();
  let sent = 0;

  const result = await pool.query(
    `SELECT r.id as reminder_id, r.send_at, r.retry_count,
            o.id as occurrence_id, o.occurrence_ts,
            a.id as appointment_id, a.duration_min,
            c.name as client_name, c.phone as client_phone,
            s.name as service_name
     FROM reminders r
     JOIN occurrences o ON r.occurrence_id = o.id
     JOIN appointments a ON o.appointment_id = a.id
     JOIN clients c ON a.client_id = c.id
     JOIN services s ON a.service_id = s.id
     WHERE r.status = 'pending'
       AND r.send_at <= $1
       AND r.retry_count < $2`,
    [now, MAX_RETRIES]
  );

  for (const row of result.rows) {
    try {
      const dateStr = row.occurrence_ts.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      const timeStr = row.occurrence_ts.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });

      const message = buildReminderMessage(
        row.client_name,
        row.service_name,
        dateStr,
        timeStr
      );

      const smsResult = await sendSms({
        phone: row.client_phone,
        message,
        appointmentId: row.appointment_id,
        occurrenceId: row.occurrence_id,
      });

      if (smsResult.success) {
        await pool.query(
          `UPDATE reminders SET status = 'sent', sent_at = NOW(), ghl_message_id = $1 WHERE id = $2`,
          [smsResult.messageId, row.reminder_id]
        );
        sent++;
      } else {
        await pool.query(
          `UPDATE reminders SET retry_count = retry_count + 1, error = $1 WHERE id = $2`,
          [smsResult.error, row.reminder_id]
        );
      }
    } catch (err: any) {
      await pool.query(
        `UPDATE reminders SET retry_count = retry_count + 1, error = $1 WHERE id = $2`,
        [err.message, row.reminder_id]
      );
    }
  }

  return sent;
}
