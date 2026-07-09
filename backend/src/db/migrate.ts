import fs from 'fs';
import path from 'path';
import pool from './config';

async function migrate() {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', '..', '..', 'database', 'schema.sql'),
    'utf-8'
  );
  try {
    await pool.query(sql);
    console.log('Migration completed successfully');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await pool.end();
  }
}

migrate();
