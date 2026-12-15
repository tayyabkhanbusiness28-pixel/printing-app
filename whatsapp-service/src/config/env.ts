import fs from 'node:fs';
import path from 'node:path';

// Load whatsapp-service/.env automatically if present (without overriding explicit process.env)
const envFilePath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFilePath)) {
  const lines = fs.readFileSync(envFilePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env) || process.env[key] === '') {
      process.env[key] = val;
    }
  }
}

export const config = {
  port: Number(process.env.PORT || 4001),
  apiKey: process.env.WHATSAPP_SERVICE_API_KEY || '',
  authDir: path.resolve(process.cwd(), process.env.WHATSAPP_AUTH_DIR || '.wa-auth'),
  sessionSecret: process.env.WHATSAPP_SESSION_SECRET || 'smartprint-dev-session-secret-32c',
  nextAppUrl: (process.env.NEXT_APP_URL || 'http://127.0.0.1:3000').replace(/\/$/, ''),
  mockMode: process.env.WHATSAPP_MOCK_MODE === 'true',
};
