import { getRuntimeStatus, notifyNextWebhook } from '../baileys/status.ts';
import { sendWhatsAppInvoicePdf } from '../messages/sendInvoice.ts';
import { sendWhatsAppText } from '../messages/sendText.ts';

export interface QueuedJob {
  messageId: string;
  idempotencyKey: string;
  kind: 'text' | 'invoice';
  phoneNumber: string;
  messageText: string;
  attachmentName?: string;
  pdfBase64?: string;
  attempts: number;
  maxRetries: number;
  baseDelayMs: number;
}

const seenKeys = new Set<string>();
const pendingQueue: QueuedJob[] = [];
let processing = false;

export function getQueueLength(): number {
  return pendingQueue.length;
}

async function processJob(job: QueuedJob): Promise<{ ok: boolean; status: string; providerMessageId?: string; error?: string }> {
  const runtime = getRuntimeStatus();
  if (runtime.connectionStatus !== 'Connected') {
    return { ok: false, status: 'Queued', error: 'WhatsApp disconnected; message remains queued' };
  }

  job.attempts += 1;
  try {
    const sent =
      job.kind === 'invoice' && job.pdfBase64 && job.attachmentName
        ? await sendWhatsAppInvoicePdf({
            messageId: job.messageId,
            phoneNumber: job.phoneNumber,
            messageText: job.messageText,
            attachmentName: job.attachmentName,
            pdfBase64: job.pdfBase64,
          })
        : await sendWhatsAppText({
            messageId: job.messageId,
            phoneNumber: job.phoneNumber,
            messageText: job.messageText,
          });

    void notifyNextWebhook({
      event: 'message.status',
      messageId: job.messageId,
      status: 'Submitted',
      providerMessageId: sent.providerMessageId,
      attempts: job.attempts,
    });
    return { ok: true, status: 'Submitted', providerMessageId: sent.providerMessageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Send failed';
    if (job.attempts <= job.maxRetries) {
      const delay = job.baseDelayMs * Math.pow(2, job.attempts - 1);
      setTimeout(() => {
        pendingQueue.push(job);
        void drainQueue();
      }, delay);
      void notifyNextWebhook({
        event: 'message.status',
        messageId: job.messageId,
        status: 'Queued',
        errorMessage: `${errMsg} (retrying in ${delay}ms)`,
        attempts: job.attempts,
      });
      return { ok: false, status: 'Queued', error: errMsg };
    }

    void notifyNextWebhook({
      event: 'message.status',
      messageId: job.messageId,
      status: 'Failed',
      errorMessage: errMsg,
      attempts: job.attempts,
    });
    return { ok: false, status: 'Failed', error: errMsg };
  }
}

export async function drainQueue(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    while (pendingQueue.length > 0) {
      if (getRuntimeStatus().connectionStatus !== 'Connected') break;
      const next = pendingQueue.shift();
      if (!next) break;
      await processJob(next);
    }
  } finally {
    processing = false;
  }
}

export async function enqueueAndSend(job: Omit<QueuedJob, 'attempts' | 'maxRetries' | 'baseDelayMs'>): Promise<{
  ok: boolean;
  queued: boolean;
  status: string;
  providerMessageId?: string;
  error?: string;
}> {
  if (seenKeys.has(job.idempotencyKey)) {
    return {
      ok: false,
      queued: false,
      status: 'Duplicate',
      error: `Duplicate idempotencyKey blocked: ${job.idempotencyKey}`,
    };
  }
  seenKeys.add(job.idempotencyKey);
  if (seenKeys.size > 2000) {
    const oldest = seenKeys.values().next().value;
    if (oldest) seenKeys.delete(oldest);
  }

  const fullJob: QueuedJob = {
    ...job,
    attempts: 0,
    maxRetries: 3,
    baseDelayMs: 2500,
  };

  if (getRuntimeStatus().connectionStatus !== 'Connected') {
    pendingQueue.push(fullJob);
    return {
      ok: true,
      queued: true,
      status: 'Queued',
      error: 'WhatsApp disconnected; message queued for automatic retry upon connection.',
    };
  }

  const result = await processJob(fullJob);
  return {
    ok: result.ok,
    queued: result.status === 'Queued',
    status: result.status,
    providerMessageId: result.providerMessageId,
    error: result.error,
  };
}
