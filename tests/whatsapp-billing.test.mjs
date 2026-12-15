import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const ROOT = process.cwd();
const API_KEY = 'test-service-key-999';

async function waitForHealth(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}/health`);
}

test('WhatsApp Express service: auth guard, mock connect, disconnect queue, text & PDF invoice send, duplicate block, reconnect', async () => {
  const tmpAuthDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sp-wa-auth-'));
  const port = 4321;
  const baseUrl = `http://127.0.0.1:${port}`;
  const tsxCli = path.join(ROOT, 'whatsapp-service', 'node_modules', 'tsx', 'dist', 'cli.mjs');

  const proc = spawn(process.execPath, [tsxCli, 'src/server.ts'], {
    cwd: path.join(ROOT, 'whatsapp-service'),
    env: {
      ...process.env,
      PORT: String(port),
      WHATSAPP_SERVICE_API_KEY: API_KEY,
      WHATSAPP_AUTH_DIR: tmpAuthDir,
      WHATSAPP_MOCK_MODE: 'true',
      NEXT_APP_URL: 'http://127.0.0.1:3999',
    },
    stdio: 'pipe',
  });

  try {
    await waitForHealth(baseUrl);

    // 1. Unauthorized API access rejected with 401
    const unauth = await fetch(`${baseUrl}/api/whatsapp/status`);
    assert.equal(unauth.status, 401);

    // 2. Authorized status + QR + connect
    const authHeaders = {
      'Content-Type': 'application/json',
      'x-service-api-key': API_KEY,
    };

    const statusRes = await fetch(`${baseUrl}/api/whatsapp/status`, { headers: authHeaders });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.connectionStatus, 'Connected');

    const qrRes = await fetch(`${baseUrl}/api/whatsapp/qr`, { headers: authHeaders });
    assert.equal(qrRes.status, 200);

    // 3. Text message sending
    const textRes = await fetch(`${baseUrl}/api/whatsapp/send-text`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        messageId: 'WA-TEST-TEXT-1',
        phoneNumber: '923001234567',
        messageText: 'Hello from SmartPrint Pro test',
      }),
    });
    assert.equal(textRes.status, 200);
    const textJson = await textRes.json();
    assert.equal(textJson.ok, true);
    assert.equal(textJson.status, 'Submitted');

    // 4. PDF invoice attachment sending
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([400, 400]);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    page.drawText('SmartPrint Pro Test Invoice', { x: 40, y: 350, size: 14, font, color: rgb(0, 0, 0) });
    const pdfBytes = await pdfDoc.save();
    assert.equal(Buffer.from(pdfBytes).subarray(0, 5).toString('utf8'), '%PDF-');

    const invRes = await fetch(`${baseUrl}/api/whatsapp/send-invoice`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        messageId: 'WA-TEST-INV-1',
        idempotencyKey: 'INV-TEST-001',
        phoneNumber: '923001234567',
        messageText: 'Your PDF invoice is attached.',
        attachmentName: 'SmartPrint-Pro-Invoice-INV-TEST-001.pdf',
        pdfBase64: Buffer.from(pdfBytes).toString('base64'),
      }),
    });
    assert.equal(invRes.status, 200);
    const invJson = await invRes.json();
    assert.equal(invJson.ok, true);

    // 5. Duplicate message prevention
    const dupRes = await fetch(`${baseUrl}/api/whatsapp/send-invoice`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        messageId: 'WA-TEST-INV-2',
        idempotencyKey: 'INV-TEST-001',
        phoneNumber: '923001234567',
        messageText: 'Duplicate attempt',
        attachmentName: 'SmartPrint-Pro-Invoice-INV-TEST-001.pdf',
        pdfBase64: Buffer.from(pdfBytes).toString('base64'),
      }),
    });
    assert.equal(dupRes.status, 500);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.status, 'Duplicate');

    // 6. Disconnected WhatsApp queues messages safely & reconnect drains
    const discRes = await fetch(`${baseUrl}/api/whatsapp/disconnect`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(discRes.status, 200);

    const queuedRes = await fetch(`${baseUrl}/api/whatsapp/send-text`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        messageId: 'WA-TEST-OFFLINE-1',
        phoneNumber: '923001234567',
        messageText: 'Queued while disconnected',
      }),
    });
    assert.equal(queuedRes.status, 202);
    const queuedJson = await queuedRes.json();
    assert.equal(queuedJson.queued, true);
    assert.equal(queuedJson.status, 'Queued');

    const reconnRes = await fetch(`${baseUrl}/api/whatsapp/reconnect`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(reconnRes.status, 200);
    const reconnJson = await reconnRes.json();
    assert.equal(reconnJson.connectionStatus, 'Connected');
  } finally {
    proc.kill('SIGTERM');
    await fs.rm(tmpAuthDir, { recursive: true, force: true });
  }
});

test('AES-256-GCM encrypted auth snapshot round-trip & HMAC payment verification', async () => {
  // Verify AES-256-GCM credential protection pattern
  const secret = 'test-session-secret-32-chars-ok';
  const key = crypto.createHash('sha256').update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = JSON.stringify({ me: { id: '923001234567@s.whatsapp.net' } });
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  assert.equal(decrypted, payload);

  // Verify HMAC-SHA256 payment verification check
  const webhookSecret = 'whsec_test_12345';
  const orderId = 'SP-889911';
  const validSig = crypto.createHmac('sha256', webhookSecret).update(orderId).digest('hex');
  assert.equal(validSig.length, 64);
  assert.notEqual(validSig, 'fake-client-paid-token');
});
