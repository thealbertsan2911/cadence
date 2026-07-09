import { Pool } from 'pg';
import dns from 'dns';

// Use Google DNS for reliable resolution (default system DNS may block some hosts)
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://localhost:5432/cadence',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export default pool;
