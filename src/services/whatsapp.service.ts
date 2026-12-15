import {
  createWhatsAppMessageRecord,
  DEFAULT_WHATSAPP_TEMPLATE,
  findNonFailedInvoiceMessage,
  getCustomerById,
  getWhatsAppSettings,
  updateInvoiceWhatsappStatus,
  updateWhatsAppMessageStatus,
  type InvoiceRecord,
  type WhatsAppMessageRecord,
} from '@/services/whatsapp-repository';
import { getInvoicePdfFilename, readInvoicePdfBuffer } from '@/services/invoice.service';

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  return digits;
}

export function renderWhatsAppMessageTemplate(
  template: string,
  invoice: InvoiceRecord,
): string {
  const sideLabel = invoice.duplex === 'double' ? 'Double-sided' : 'Single-sided';
  const printingTypeFull = `${invoice.printingType} (${sideLabel})`;
  const paymentDate = new Date(invoice.createdAt).toLocaleString('en-PK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const replacements: Record<string, string> = {
    '{{customerName}}': invoice.customerName,
    '{{invoiceNumber}}': invoice.invoiceNumber,
    '{{orderId}}': invoice.orderId,
    '{{documentName}}': invoice.documentName,
    '{{totalPages}}': String(invoice.totalPages),
    '{{copies}}': String(invoice.copies),
    '{{printingType}}': printingTypeFull,
    '{{paperSize}}': invoice.paperSize,
    '{{paymentMethod}}': invoice.paymentMethod,
    '{{currency}}': invoice.currency,
    '{{totalAmount}}': invoice.totalAmount.toLocaleString(),
    '{{paymentDate}}': paymentDate,
  };

  let out = template || DEFAULT_WHATSAPP_TEMPLATE;
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(value);
  }
  return out;
}

export async function callWhatsAppService(
  endpointPath: string,
  options: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const baseUrl = (process.env.WHATSAPP_SERVICE_URL || 'http://127.0.0.1:4001').replace(/\/$/, '');
  const apiKey = process.env.WHATSAPP_SERVICE_API_KEY || '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(`${baseUrl}${endpointPath}`, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { 'x-service-api-key': apiKey } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 503,
      data: {
        ok: false,
        offline: true,
        error: err instanceof Error ? err.message : 'WhatsApp service unreachable',
      },
    };
  }
}

export interface DispatchInvoiceWhatsAppResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  message?: WhatsAppMessageRecord;
}

export async function dispatchInvoiceWhatsApp(params: {
  invoice: InvoiceRecord;
  messageType: 'auto-invoice' | 'manual-invoice';
  customMessageText?: string;
  allowResend?: boolean;
  phoneOverride?: string;
  forceMockTransport?: boolean;
}): Promise<DispatchInvoiceWhatsAppResult> {
  const { invoice, messageType } = params;
  const settings = await getWhatsAppSettings();

  if (!settings.enabled) {
    await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Skipped');
    return { ok: false, skipped: true, reason: 'WhatsApp integration is disabled in Admin Settings.' };
  }

  if (messageType === 'auto-invoice' && !settings.autoSendEnabled) {
    await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Skipped');
    return { ok: false, skipped: true, reason: 'Automatic WhatsApp invoice delivery is disabled.' };
  }

  if (messageType === 'manual-invoice' && !settings.manualSendEnabled) {
    return { ok: false, skipped: true, reason: 'Manual WhatsApp sending is disabled in Admin Settings.' };
  }

  if (settings.requireVerifiedPayment && invoice.paymentStatus !== 'Paid') {
    return { ok: false, skipped: true, reason: 'Payment must be server-verified as Paid before sending bill.' };
  }

  // Check customer consent & phone number
  const customer = await getCustomerById(invoice.customerId);
  const rawPhone = params.phoneOverride || customer?.phoneNumber || invoice.customerPhone;
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone || '');

  if (!normalizedPhone || normalizedPhone.length < 10) {
    await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Skipped');
    return { ok: false, skipped: true, reason: 'Customer has no valid WhatsApp phone number.' };
  }

  if (settings.requireCustomerConsent) {
    const consented = customer ? customer.whatsappConsent && !customer.revokedAt : false;
    if (!consented) {
      await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Skipped');
      return { ok: false, skipped: true, reason: 'Customer has not granted WhatsApp messaging consent.' };
    }
  }

  // Duplicate message prevention unless explicit authorized resend
  if (!params.allowResend) {
    const existing = await findNonFailedInvoiceMessage(invoice.invoiceNumber);
    if (existing) {
      return {
        ok: false,
        skipped: true,
        reason: `Duplicate blocked: invoice ${invoice.invoiceNumber} already has message ${existing.messageId} (${existing.status}). Use Resend to send again.`,
        message: existing,
      };
    }
  }

  const text =
    params.customMessageText?.trim() ||
    renderWhatsAppMessageTemplate(settings.defaultMessage, invoice);
  const attachmentName = getInvoicePdfFilename(invoice.invoiceNumber);
  const messageId = `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const idempotencyKey = params.allowResend
    ? `${invoice.invoiceNumber}-resend-${Date.now()}`
    : invoice.invoiceNumber;

  const msgRecord = await createWhatsAppMessageRecord({
    id: messageId,
    messageId,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    paymentId: invoice.paymentId,
    orderId: invoice.orderId,
    phoneNumber: normalizedPhone,
    messageText: text,
    attachmentPath: invoice.pdfStorageKey,
    attachmentName,
    messageType,
    status: 'Queued',
    providerMessageId: '',
    errorMessage: '',
    attempts: 0,
    idempotencyKey,
    sentAt: null,
    createdAt: new Date().toISOString(),
  });

  await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Queued');

  // Safe mock transport mode for automated testing without sending real WhatsApp messages
  if (params.forceMockTransport || process.env.WHATSAPP_MOCK_MODE === 'true') {
    const updated = await updateWhatsAppMessageStatus(messageId, {
      status: 'Submitted',
      providerMessageId: `mock-baileys-${messageId}`,
      attempts: 1,
      sentAt: new Date().toISOString(),
    });
    await updateInvoiceWhatsappStatus(invoice.invoiceNumber, 'Submitted');
    return { ok: true, message: updated || msgRecord };
  }

  // Read PDF bytes and forward securely to separate Baileys Express service
  const pdfBuffer = await readInvoicePdfBuffer(invoice.pdfStorageKey);
  const serviceRes = await callWhatsAppService('/api/whatsapp/send-invoice', {
    method: 'POST',
    body: {
      messageId,
      idempotencyKey,
      phoneNumber: normalizedPhone,
      messageText: text,
      attachmentName,
      pdfBase64: pdfBuffer.toString('base64'),
    },
  });

  if (serviceRes.ok && serviceRes.data.ok) {
    const status = (serviceRes.data.status as WhatsAppMessageRecord['status']) || 'Submitted';
    const updated = await updateWhatsAppMessageStatus(messageId, {
      status,
      providerMessageId: String(serviceRes.data.providerMessageId || ''),
      attempts: 1,
      sentAt: status === 'Submitted' || status === 'Delivered' ? new Date().toISOString() : null,
    });
    await updateInvoiceWhatsappStatus(invoice.invoiceNumber, status);
    return { ok: true, message: updated || msgRecord };
  }

  // If WhatsApp service is disconnected or offline, keep message safely Queued for retry!
  const isOfflineOrDisconnected =
    Boolean(serviceRes.data.offline) || serviceRes.data.queued === true || serviceRes.status === 503;

  const fallbackStatus = isOfflineOrDisconnected ? 'Queued' : 'Failed';
  const updated = await updateWhatsAppMessageStatus(messageId, {
    status: fallbackStatus,
    errorMessage: String(serviceRes.data.error || 'WhatsApp service disconnected; queued for retry'),
    attempts: isOfflineOrDisconnected ? 0 : 1,
  });
  await updateInvoiceWhatsappStatus(invoice.invoiceNumber, fallbackStatus);

  return {
    ok: isOfflineOrDisconnected,
    reason: String(serviceRes.data.error || 'WhatsApp service disconnected; message kept in queue.'),
    message: updated || msgRecord,
  };
}
