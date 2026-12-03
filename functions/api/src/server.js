import { createApp } from './app.js';
import { CloudBaseDatabase } from './cloudbase-db.js';

const requiredEnv = [
  'CLOUDBASE_ENV_ID',
  'CLOUDBASE_API_KEY',
  'RATE_LIMIT_SECRET'
];

for (const name of requiredEnv) {
  if (!process.env[name]) {
    throw new Error('Missing required environment variable: ' + name);
  }
}

const db = new CloudBaseDatabase({
  envId: process.env.CLOUDBASE_ENV_ID,
  apiKey: process.env.CLOUDBASE_API_KEY
});

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({
  db,
  allowedOrigins,
  rateLimitSecret: process.env.RATE_LIMIT_SECRET
});

const port = Number(process.env.PORT || 9000);
const server = app.listen(port, '0.0.0.0', () => {
  console.log('Text Christmas Tree API listening on port ' + port);
});

async function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
