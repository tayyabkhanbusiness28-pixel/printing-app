import fs from 'node:fs/promises';
import path from 'node:path';
import { hashPassword } from '@/lib/auth/session';
import { connectMongo, isMongoConfigured } from '@/lib/db/mongoose';
import { InvoiceModel } from '@/models/Invoice';
import { UserModel } from '@/models/User';
import { WhatsAppMessageModel } from '@/models/WhatsAppMessage';
import { WhatsAppSettingsModel } from '@/models/WhatsAppSettings';

export interface CustomerRecord {
  customerId: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: 'customer' | 'admin';
  phoneNumber: string;
  whatsappConsent: boolean;
  consentDate: string | null;
  consentSource: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type WhatsAppConnectionStatus =
  | 'Connected'
  | 'Disconnected'
  | 'Connecting'
  | 'Waiting for QR'
  | 'Reconnecting'
  | 'Connection Error';

export type WhatsAppDeliveryStatus =
  | 'Pending'
  | 'Queued'
  | 'Sending'
  | 'Submitted'
  | 'Delivered'
  | 'Read'
  | 'Failed';

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  orderId: string;
  paymentId: string;
  documentName: string;
  totalPages: number;
  copies: number;
  paperSize: 'A4' | 'A3' | 'Letter';
  printingType: string;
  colorMode: 'bw' | 'color';
  duplex: 'single' | 'double';
  costPerPage: number;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  paymentTransactionId: string;
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  pdfStorageKey: string;
  whatsappStatus:
    | 'Not Sent'
    | 'Pending'
    | 'Queued'
    | 'Sending'
    | 'Submitted'
    | 'Delivered'
    | 'Read'
    | 'Failed'
    | 'Skipped';
  createdAt: string;
}

export interface WhatsAppMessageRecord {
  id: string;
  messageId: string;
  customerId: string;
  customerName: string;
  invoiceId: string;
  invoiceNumber: string;
  paymentId: string;
  orderId: string;
  phoneNumber: string;
  messageText: string;
  attachmentPath: string;
  attachmentName: string;
  messageType: 'auto-invoice' | 'manual-invoice' | 'text' | 'test';
  status: WhatsAppDeliveryStatus;
  providerMessageId: string;
  errorMessage: string;
  attempts: number;
  idempotencyKey: string;
  sentAt: string | null;
  createdAt: string;
}

export interface WhatsAppSettingsRecord {
  enabled: boolean;
  connectionStatus: WhatsAppConnectionStatus;
  phoneNumber: string;
  autoSendEnabled: boolean;
  manualSendEnabled: boolean;
  requireVerifiedPayment: boolean;
  requireCustomerConsent: boolean;
  maxRetries: number;
  retryDelayMs: number;
  defaultMessage: string;
  lastConnectedAt: string | null;
  lastMessageAt: string | null;
}

export const DEFAULT_WHATSAPP_TEMPLATE = [
  'Hello {{customerName}}! 👋',
  '',
  'Thank you for using SmartPrint Pro.',
  '',
  'Your payment has been successfully received.',
  '',
  '🧾 *SMARTPRINT PRO – PAYMENT RECEIPT*',
  '',
  'Invoice No: {{invoiceNumber}}',
  '',
  'Order ID: {{orderId}}',
  '',
  'Document: {{documentName}}',
  '',
  'Total Pages: {{totalPages}}',
  '',
  'Copies: {{copies}}',
  '',
  'Printing Type: {{printingType}}',
  '',
  'Paper Size: {{paperSize}}',
  '',
  'Payment Method: {{paymentMethod}}',
  '',
  'Payment Status: ✅ PAID',
  '',
  'Total Amount: {{currency}} {{totalAmount}}',
  '',
  'Payment Date: {{paymentDate}}',
  '',
  'Your invoice PDF is attached to this message.',
  '',
  'Thank you for choosing SmartPrint Pro!',
  '',
  '*Print Smart. Work Better.*',
].join('\n');

interface LocalWhatsAppStore {
  users: CustomerRecord[];
  invoices: InvoiceRecord[];
  messages: WhatsAppMessageRecord[];
  settings: WhatsAppSettingsRecord;
}

const DEFAULT_WA_STORE: LocalWhatsAppStore = {
  users: [],
  invoices: [],
  messages: [],
  settings: {
    enabled: true,
    connectionStatus: 'Disconnected',
    phoneNumber: '',
    autoSendEnabled: true,
    manualSendEnabled: true,
    requireVerifiedPayment: true,
    requireCustomerConsent: true,
    maxRetries: 3,
    retryDelayMs: 3000,
    defaultMessage: DEFAULT_WHATSAPP_TEMPLATE,
    lastConnectedAt: null,
    lastMessageAt: null,
  },
};

const STORE_PATH = path.join(process.cwd(), '.data', 'whatsapp-store.json');

async function readStore(): Promise<LocalWhatsAppStore> {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalWhatsAppStore>;
    return {
      users: parsed.users || [],
      invoices: parsed.invoices || [],
      messages: parsed.messages || [],
      settings: { ...DEFAULT_WA_STORE.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return {
      users: [],
      invoices: [],
      messages: [],
      settings: { ...DEFAULT_WA_STORE.settings },
    };
  }
}

async function writeStore(data: LocalWhatsAppStore): Promise<void> {
  await fs.mkdir(path.join(process.cwd(), '.data'), { recursive: true });
  await fs.writeFile(STORE_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function sanitizeUser(u: Record<string, unknown>): CustomerRecord {
  return {
    customerId: String(u.customerId),
    name: String(u.name),
    email: String(u.email),
    role: u.role === 'admin' ? 'admin' : 'customer',
    phoneNumber: String(u.phoneNumber || ''),
    whatsappConsent: Boolean(u.whatsappConsent),
    consentDate: u.consentDate ? new Date(String(u.consentDate)).toISOString() : null,
    consentSource: u.consentSource ? String(u.consentSource) : null,
    revokedAt: u.revokedAt ? new Date(String(u.revokedAt)).toISOString() : null,
    createdAt: u.createdAt ? new Date(String(u.createdAt)).toISOString() : new Date().toISOString(),
  };
}

export async function ensureDefaultAdmin(): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smartprint.local').toLowerCase();
  const adminPass = process.env.ADMIN_BOOTSTRAP_PASSWORD || 'SmartPrintAdmin#2026';

  if (isMongoConfigured()) {
    await connectMongo();
    const existing = await UserModel.findOne({ email: adminEmail }).lean();
    if (!existing) {
      await UserModel.create({
        customerId: 'ADMIN-001',
        name: 'SmartPrint Administrator',
        email: adminEmail,
        passwordHash: hashPassword(adminPass),
        role: 'admin',
        phoneNumber: '',
        whatsappConsent: false,
      });
    }
    return;
  }

  const store = await readStore();
  if (!store.users.some((u) => u.email === adminEmail)) {
    store.users.push({
      customerId: 'ADMIN-001',
      name: 'SmartPrint Administrator',
      email: adminEmail,
      passwordHash: hashPassword(adminPass),
      role: 'admin',
      phoneNumber: '',
      whatsappConsent: false,
      consentDate: null,
      consentSource: null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    });
    await writeStore(store);
  }
}

export async function findUserWithHashByEmail(
  email: string,
): Promise<(CustomerRecord & { passwordHash: string }) | null> {
  await ensureDefaultAdmin();
  const norm = email.trim().toLowerCase();

  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await UserModel.findOne({ email: norm }).lean<Record<string, unknown> | null>();
    if (!doc) return null;
    return {
      ...sanitizeUser(doc),
      passwordHash: String(doc.passwordHash),
    };
  }

  const store = await readStore();
  const found = store.users.find((u) => u.email === norm);
  if (!found || !found.passwordHash) return null;
  return { ...found, passwordHash: found.passwordHash };
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
  phoneNumber?: string;
  whatsappConsent?: boolean;
  consentSource?: string;
  role?: 'customer' | 'admin';
}): Promise<CustomerRecord> {
  await ensureDefaultAdmin();
  const normEmail = params.email.trim().toLowerCase();
  const nowIso = new Date().toISOString();
  const consent = Boolean(params.whatsappConsent);
  const customerId = `CUST-${Date.now().toString().slice(-6)}`;
  const record: CustomerRecord = {
    customerId,
    name: params.name.trim(),
    email: normEmail,
    passwordHash: hashPassword(params.password),
    role: params.role || 'customer',
    phoneNumber: (params.phoneNumber || '').trim(),
    whatsappConsent: consent,
    consentDate: consent ? nowIso : null,
    consentSource: consent ? params.consentSource || 'registration' : null,
    revokedAt: null,
    createdAt: nowIso,
  };

  if (isMongoConfigured()) {
    await connectMongo();
    const exists = await UserModel.findOne({ email: normEmail }).lean();
    if (exists) throw new Error('Email already registered');
    await UserModel.create({
      ...record,
      consentDate: consent ? new Date(nowIso) : null,
    });
    const { passwordHash: _omit, ...safe } = record;
    return safe;
  }

  const store = await readStore();
  if (store.users.some((u) => u.email === normEmail)) {
    throw new Error('Email already registered');
  }
  store.users.unshift(record);
  await writeStore(store);
  const { passwordHash: _omit, ...safe } = record;
  return safe;
}

export async function listCustomers(): Promise<CustomerRecord[]> {
  await ensureDefaultAdmin();
  if (isMongoConfigured()) {
    await connectMongo();
    const docs = await UserModel.find().sort({ createdAt: -1 }).lean<Array<Record<string, unknown>>>();
    return docs.map(sanitizeUser);
  }
  const store = await readStore();
  return store.users.map(({ passwordHash: _omit, ...safe }) => safe);
}

export async function getCustomerById(customerId: string): Promise<CustomerRecord | null> {
  await ensureDefaultAdmin();
  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await UserModel.findOne({ customerId }).lean<Record<string, unknown> | null>();
    return doc ? sanitizeUser(doc) : null;
  }
  const store = await readStore();
  const found = store.users.find((u) => u.customerId === customerId);
  if (!found) return null;
  const { passwordHash: _omit, ...safe } = found;
  return safe;
}

export async function updateCustomerWhatsAppConsent(params: {
  customerId: string;
  phoneNumber: string;
  whatsappConsent: boolean;
  consentSource: string;
}): Promise<CustomerRecord | null> {
  const nowIso = new Date().toISOString();
  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await UserModel.findOneAndUpdate(
      { customerId: params.customerId },
      {
        phoneNumber: params.phoneNumber.trim(),
        whatsappConsent: params.whatsappConsent,
        consentDate: params.whatsappConsent ? new Date(nowIso) : undefined,
        consentSource: params.consentSource,
        revokedAt: params.whatsappConsent ? null : new Date(nowIso),
      },
      { new: true },
    ).lean<Record<string, unknown> | null>();
    return doc ? sanitizeUser(doc) : null;
  }

  const store = await readStore();
  const user = store.users.find((u) => u.customerId === params.customerId);
  if (!user) return null;
  user.phoneNumber = params.phoneNumber.trim();
  user.whatsappConsent = params.whatsappConsent;
  if (params.whatsappConsent) {
    user.consentDate = nowIso;
    user.consentSource = params.consentSource;
    user.revokedAt = null;
  } else {
    user.revokedAt = nowIso;
  }
  await writeStore(store);
  const { passwordHash: _omit, ...safe } = user;
  return safe;
}

export async function saveInvoice(invoice: InvoiceRecord): Promise<InvoiceRecord> {
  if (isMongoConfigured()) {
    await connectMongo();
    await InvoiceModel.create(invoice);
    return invoice;
  }
  const store = await readStore();
  store.invoices.unshift(invoice);
  await writeStore(store);
  return invoice;
}

export async function listInvoices(): Promise<InvoiceRecord[]> {
  if (isMongoConfigured()) {
    await connectMongo();
    const docs = await InvoiceModel.find().sort({ createdAt: -1 }).limit(100).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      id: String(d.invoiceNumber),
      invoiceNumber: String(d.invoiceNumber),
      customerId: String(d.customerId),
      customerName: String(d.customerName),
      customerPhone: String(d.customerPhone || ''),
      orderId: String(d.orderId),
      paymentId: String(d.paymentId),
      documentName: String(d.documentName),
      totalPages: Number(d.totalPages),
      copies: Number(d.copies),
      paperSize: d.paperSize as 'A4' | 'A3' | 'Letter',
      printingType: String(d.printingType),
      colorMode: d.colorMode as 'bw' | 'color',
      duplex: d.duplex as 'single' | 'double',
      costPerPage: Number(d.costPerPage),
      subtotal: Number(d.subtotal),
      discount: Number(d.discount || 0),
      tax: Number(d.tax || 0),
      totalAmount: Number(d.totalAmount),
      currency: String(d.currency || 'PKR'),
      paymentMethod: String(d.paymentMethod),
      paymentTransactionId: String(d.paymentTransactionId),
      paymentStatus: d.paymentStatus as InvoiceRecord['paymentStatus'],
      pdfStorageKey: String(d.pdfStorageKey),
      whatsappStatus: d.whatsappStatus as InvoiceRecord['whatsappStatus'],
      createdAt: d.createdAt ? new Date(String(d.createdAt)).toISOString() : new Date().toISOString(),
    }));
  }
  const store = await readStore();
  return store.invoices;
}

export async function getInvoiceByIdOrNumber(idOrNumber: string): Promise<InvoiceRecord | null> {
  const all = await listInvoices();
  return all.find((i) => i.id === idOrNumber || i.invoiceNumber === idOrNumber || i.orderId === idOrNumber) || null;
}

export async function updateInvoiceWhatsappStatus(
  invoiceNumber: string,
  whatsappStatus: InvoiceRecord['whatsappStatus'],
): Promise<void> {
  if (isMongoConfigured()) {
    await connectMongo();
    await InvoiceModel.updateOne({ invoiceNumber }, { whatsappStatus });
    return;
  }
  const store = await readStore();
  const inv = store.invoices.find((i) => i.invoiceNumber === invoiceNumber);
  if (inv) {
    inv.whatsappStatus = whatsappStatus;
    await writeStore(store);
  }
}

export async function createWhatsAppMessageRecord(
  msg: WhatsAppMessageRecord,
): Promise<WhatsAppMessageRecord> {
  if (isMongoConfigured()) {
    await connectMongo();
    await WhatsAppMessageModel.create(msg);
    return msg;
  }
  const store = await readStore();
  store.messages.unshift(msg);
  await writeStore(store);
  return msg;
}

export async function listWhatsAppMessages(): Promise<WhatsAppMessageRecord[]> {
  if (isMongoConfigured()) {
    await connectMongo();
    const docs = await WhatsAppMessageModel.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      id: String(d.messageId),
      messageId: String(d.messageId),
      customerId: String(d.customerId),
      customerName: String(d.customerName),
      invoiceId: String(d.invoiceId),
      invoiceNumber: String(d.invoiceNumber),
      paymentId: String(d.paymentId || ''),
      orderId: String(d.orderId || ''),
      phoneNumber: String(d.phoneNumber),
      messageText: String(d.messageText),
      attachmentPath: String(d.attachmentPath || ''),
      attachmentName: String(d.attachmentName || ''),
      messageType: d.messageType as WhatsAppMessageRecord['messageType'],
      status: d.status as WhatsAppDeliveryStatus,
      providerMessageId: String(d.providerMessageId || ''),
      errorMessage: String(d.errorMessage || ''),
      attempts: Number(d.attempts || 0),
      idempotencyKey: String(d.idempotencyKey),
      sentAt: d.sentAt ? new Date(String(d.sentAt)).toISOString() : null,
      createdAt: d.createdAt ? new Date(String(d.createdAt)).toISOString() : new Date().toISOString(),
    }));
  }
  const store = await readStore();
  return store.messages;
}

export async function getWhatsAppMessageById(id: string): Promise<WhatsAppMessageRecord | null> {
  const all = await listWhatsAppMessages();
  return all.find((m) => m.id === id || m.messageId === id) || null;
}

export async function findNonFailedInvoiceMessage(
  invoiceNumber: string,
): Promise<WhatsAppMessageRecord | null> {
  const all = await listWhatsAppMessages();
  return (
    all.find(
      (m) =>
        m.invoiceNumber === invoiceNumber &&
        m.status !== 'Failed',
    ) || null
  );
}

export async function updateWhatsAppMessageStatus(
  messageId: string,
  patch: Partial<
    Pick<
      WhatsAppMessageRecord,
      'status' | 'providerMessageId' | 'errorMessage' | 'attempts' | 'sentAt'
    >
  >,
): Promise<WhatsAppMessageRecord | null> {
  if (isMongoConfigured()) {
    await connectMongo();
    await WhatsAppMessageModel.updateOne({ messageId }, patch);
    return getWhatsAppMessageById(messageId);
  }
  const store = await readStore();
  const msg = store.messages.find((m) => m.messageId === messageId);
  if (!msg) return null;
  Object.assign(msg, patch);
  await writeStore(store);
  return msg;
}

export async function getWhatsAppSettings(): Promise<WhatsAppSettingsRecord> {
  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await WhatsAppSettingsModel.findOne({ settingsKey: 'default' }).lean<Record<string, unknown> | null>();
    if (!doc) {
      await WhatsAppSettingsModel.create({ settingsKey: 'default', ...DEFAULT_WA_STORE.settings });
      return { ...DEFAULT_WA_STORE.settings };
    }
    return {
      enabled: Boolean(doc.enabled),
      connectionStatus: doc.connectionStatus as WhatsAppConnectionStatus,
      phoneNumber: String(doc.phoneNumber || ''),
      autoSendEnabled: Boolean(doc.autoSendEnabled),
      manualSendEnabled: Boolean(doc.manualSendEnabled),
      requireVerifiedPayment: Boolean(doc.requireVerifiedPayment),
      requireCustomerConsent: Boolean(doc.requireCustomerConsent),
      maxRetries: Number(doc.maxRetries ?? 3),
      retryDelayMs: Number(doc.retryDelayMs ?? 3000),
      defaultMessage: String(doc.defaultMessage || DEFAULT_WHATSAPP_TEMPLATE),
      lastConnectedAt: doc.lastConnectedAt ? new Date(String(doc.lastConnectedAt)).toISOString() : null,
      lastMessageAt: doc.lastMessageAt ? new Date(String(doc.lastMessageAt)).toISOString() : null,
    };
  }
  const store = await readStore();
  return store.settings;
}

export async function updateWhatsAppSettings(
  patch: Partial<WhatsAppSettingsRecord>,
): Promise<WhatsAppSettingsRecord> {
  if (isMongoConfigured()) {
    await connectMongo();
    await WhatsAppSettingsModel.findOneAndUpdate(
      { settingsKey: 'default' },
      { $set: patch },
      { upsert: true },
    );
    return getWhatsAppSettings();
  }
  const store = await readStore();
  store.settings = { ...store.settings, ...patch };
  await writeStore(store);
  return store.settings;
}
