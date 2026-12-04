import { createApp } from './app.js';
import { CloudBaseDatabase } from './cloudbase-db.js';

const apiKey = process.env.CLOUDBASE_APIKEY || process.env.CLOUDBASE_API_KEY;
const envId = process.env.TCB_ENV || process.env.CLOUDBASE_ENV_ID;

// CloudBase V2 provides TCB_ENV and CLOUDBASE_APIKEY when API Key injection is enabled.
// Keep the legacy variables as local-development fallbacks.
if (!envId) {
  throw new Error('Missing CloudBase environment ID: expected TCB_ENV or CLOUDBASE_ENV_ID');
}

if (!apiKey) {
  throw new Error('Missing CloudBase API Key: enable API Key injection or set CLOUDBASE_API_KEY for local development');
}

// The injected server-side API Key is already a high-entropy secret. Use it as
// the fallback HMAC key so V2 deployment does not require a custom env variable.
const rateLimitSecret = process.env.RATE_LIMIT_SECRET || apiKey;

const db = new CloudBaseDatabase({
  envId,
  apiKey
});

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({
  db,
  allowedOrigins,
  rateLimitSecret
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
