import { Pool } from 'pg';
import { createApp } from './app.js';

const requiredEnv = ['PG_HOST', 'PG_DATABASE', 'PG_USER', 'PG_PASSWORD', 'RATE_LIMIT_SECRET'];
for (const name of requiredEnv) {
  if (!process.env[name]) throw new Error('Missing required environment variable: ' + name);
}

const pool = new Pool({
  host: process.env.PG_HOST,
  port: Number(process.env.PG_PORT || 5432),
  database: process.env.PG_DATABASE,
  user: process.env.PG_USER,
  password: process.env.PG_PASSWORD,
  ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  max: Number(process.env.PG_POOL_MAX || 5),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 8000
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({
  pool,
  allowedOrigins,
  rateLimitSecret: process.env.RATE_LIMIT_SECRET
});

const port = Number(process.env.PORT || 9000);
const server = app.listen(port, '0.0.0.0', () => {
  console.log('Text Christmas Tree API listening on port ' + port);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
