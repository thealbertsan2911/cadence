import { Router, Request, Response } from 'express';
import pool from '../db/config';
import { getFreeBusy, listEvents } from '../services/google-calendar';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  const { from, to } = req.query;
  if (!from || !to) {
    return res.status(400).json({ error: 'from and to query params required' });
  }

  try {
    // Get local appointments in range
    const apptsResult = await pool.query(
      `SELECT o.occurrence_ts as start, o.occurrence_ts + (a.duration_min || ' minutes')::interval as end,
              a.title, c.name as client_name
       FROM occurrences o
       JOIN appointments a ON o.appointment_id = a.id
       JOIN clients c ON a.client_id = c.id
       WHERE o.occurrence_ts >= $1::timestamptz
         AND o.occurrence_ts < $2::timestamptz
         AND o.status != 'cancelled'
       ORDER BY o.occurrence_ts ASC`,
      [from, to]
    );

    const busyBlocks: { start: string; end: string; title?: string; source?: string }[] = apptsResult.rows.map((r: any) => ({
      start: r.start,
      end: r.end,
      title: r.title || r.client_name,
      source: 'app',
    }));

    // Get Google Calendar events with names
    const tokensJson = await pool.query(
      "SELECT value FROM settings WHERE key = 'google_tokens'"
    );
    if (tokensJson.rows.length > 0) {
      const tokens = JSON.parse(tokensJson.rows[0].value);
      // Get IDs of already-imported Google events to avoid double-display
      const importedIds = (await pool.query("SELECT gcal_event_id FROM appointments WHERE gcal_event_id IS NOT NULL"))
        .rows.map(r => r.gcal_event_id);
      const importedSet = new Set(importedIds);

      try {
        const { events } = await listEvents(tokens, 'primary', undefined, from as string, to as string);
        const seen = new Set<string>();
        for (const ev of events) {
          if (ev.status === 'cancelled') continue;
          if (ev.id && importedSet.has(ev.id)) continue; // Skip already-imported events
          const startStr = ev.start?.dateTime || ev.start?.date;
          const endStr = ev.end?.dateTime || ev.end?.date;
          if (!startStr || !endStr) continue;
          const key = `${ev.id || startStr}-${endStr}`;
          if (seen.has(key)) continue;
          seen.add(key);
          busyBlocks.push({
            start: startStr,
            end: endStr,
            title: ev.summary || 'Busy',
            source: 'google',
          });
        }
      } catch {
        const googleBusy = await getFreeBusy(tokens, 'primary', from as string, to as string);
        for (const block of googleBusy) {
          busyBlocks.push({ start: block.start, end: block.end, source: 'google' });
        }
      }
    }

    res.json(busyBlocks);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
