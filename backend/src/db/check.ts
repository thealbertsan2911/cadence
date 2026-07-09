import pool from './config';

async function check() {
  const result = await pool.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log('Tables:', result.rows.map(r => r.tablename).join(', '));

  // Also count rows
  for (const row of result.rows) {
    const count = await pool.query(`SELECT COUNT(*) as c FROM "${row.tablename}"`);
    console.log(`  ${row.tablename}: ${count.rows[0].c} rows`);
  }

  await pool.end();
}

check().catch(e => { console.error(e.message); process.exit(1); });
