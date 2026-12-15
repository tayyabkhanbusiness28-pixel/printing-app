import { Router } from 'express';
import { z } from 'zod';
import {
  disconnectWhatsApp,
  reconnectWhatsApp,
  startWhatsAppConnection,
} from '../baileys/connection.ts';
import { getRuntimeStatus } from '../baileys/status.ts';
import { drainQueue, enqueueAndSend, getQueueLength } from '../queue/messageQueue.ts';

const SendTextSchema = z.object({
  messageId: z.string().min(2),
  phoneNumber: z.string().min(10).max(24),
  messageText: z.string().min(1).max(3000),
});

const SendInvoiceSchema = SendTextSchema.extend({
  idempotencyKey: z.string().min(2),
  attachmentName: z.string().min(3).max(160),
  pdfBase64: z.string().min(16),
});

export const whatsappRouter = Router();

whatsappRouter.get('/status', (_req, res) => {
  const status = getRuntimeStatus();
  res.json({
    ok: true,
    connectionType: 'Baileys',
    ...status,
    queueLength: getQueueLength(),
  });
});

whatsappRouter.get('/qr', (_req, res) => {
  const status = getRuntimeStatus();
  res.json({
    ok: true,
    connectionStatus: status.connectionStatus,
    qr: status.qr,
    phoneNumber: status.phoneNumber,
  });
});

whatsappRouter.post('/connect', async (_req, res) => {
  await startWhatsAppConnection();
  void drainQueue();
  res.json({ ok: true, ...getRuntimeStatus() });
});

whatsappRouter.post('/disconnect', async (_req, res) => {
  await disconnectWhatsApp(false);
  res.json({ ok: true, ...getRuntimeStatus() });
});

whatsappRouter.post('/reconnect', async (_req, res) => {
  await reconnectWhatsApp();
  void drainQueue();
  res.json({ ok: true, ...getRuntimeStatus() });
});

whatsappRouter.post('/send-text', async (req, res) => {
  const parsed = SendTextSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid text payload' });
    return;
  }

  const out = await enqueueAndSend({
    messageId: parsed.data.messageId,
    idempotencyKey: parsed.data.messageId,
    kind: 'text',
    phoneNumber: parsed.data.phoneNumber,
    messageText: parsed.data.messageText,
  });
  res.status(out.queued ? 202 : out.ok ? 200 : 500).json(out);
});

whatsappRouter.post('/send-invoice', async (req, res) => {
  const parsed = SendInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid invoice payload' });
    return;
  }

  const out = await enqueueAndSend({
    messageId: parsed.data.messageId,
    idempotencyKey: parsed.data.idempotencyKey,
    kind: 'invoice',
    phoneNumber: parsed.data.phoneNumber,
    messageText: parsed.data.messageText,
    attachmentName: parsed.data.attachmentName,
    pdfBase64: parsed.data.pdfBase64,
  });
  res.status(out.queued ? 202 : out.ok ? 200 : 500).json(out);
});
