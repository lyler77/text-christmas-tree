import { createApp } from './app.js';
import { CloudBaseDatabase } from './cloudbase-db.js';

const apiKey = process.env.CLOUDBASE_APIKEY || process.env.CLOUDBASE_API_KEY;
const requiredEnv = ['CLOUDBASE_ENV_ID', 'RATE_LIMIT_SECRET'];

for (const name of requiredEnv) {
  if (!process.env[name]) {
    throw new Error('Missing required environment variable: ' + name);
  }
}

if (!apiKey) {
  throw new Error('Missing CloudBase API Key: enable CloudBase API Key injection or set CLOUDBASE_API_KEY for local development');
}

const db = new CloudBaseDatabase({
  envId: process.env.CLOUDBASE_ENV_ID,
  apiKey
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
