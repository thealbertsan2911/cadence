import { Router, Request, Response } from 'express';
import pool from '../db/config';
import { parse } from 'csv-parse/sync';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM clients ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/search', async (req: Request, res: Response) => {
  const { q } = req.query;
  try {
    const result = await pool.query(
      `SELECT * FROM clients WHERE name ILIKE $1 OR phone ILIKE $1 ORDER BY name ASC LIMIT 20`,
      [`%${q || ''}%`]
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT * FROM clients WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Client not found' });
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/reminders', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT r.*, o.occurrence_ts, a.title as appointment_title, s.name as service_name
       FROM reminders r
       JOIN occurrences o ON r.occurrence_id = o.id
       JOIN appointments a ON o.appointment_id = a.id
       JOIN services s ON a.service_id = s.id
       WHERE a.client_id = $1
       ORDER BY r.send_at DESC
       LIMIT 100`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req: Request, res: Response) => {
  const { name, phone, email, notes } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Name and phone are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO clients (name, phone, email, notes) VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, phone, email || null, notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/import', async (req: Request, res: Response) => {
  const { csv } = req.body;
  if (!csv) return res.status(400).json({ error: 'CSV data required' });

  try {
    const records = parse(csv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    let imported = 0;
    let errors: string[] = [];

    for (const row of records) {
      if (!row.name || !row.phone) {
        errors.push(`Missing name or phone for row: ${JSON.stringify(row)}`);
        continue;
      }
      try {
        await pool.query(
          `INSERT INTO clients (name, phone, email, notes) VALUES ($1, $2, $3, $4)`,
          [row.name, row.phone, row.email || null, row.notes || null]
        );
        imported++;
      } catch (err: any) {
        errors.push(`Failed to import ${row.name}: ${err.message}`);
      }
    }

    res.json({ imported, errors, total: records.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
