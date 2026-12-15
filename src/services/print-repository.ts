import fs from 'node:fs/promises';
import path from 'node:path';
import { connectMongo, isMongoConfigured } from '@/lib/db/mongoose';
import { DocumentModel } from '@/models/Document';
import { PaymentModel } from '@/models/Payment';
import { PrinterModel } from '@/models/Printer';
import { PrintJobModel } from '@/models/PrintJob';
import { SubscriptionModel } from '@/models/Subscription';
import type {
  AllowedDocExt,
  PaymentTransaction,
  PrintActivityItem,
  PrinterDevice,
  PrintJobStatus,
  SubscriptionInfo,
} from '@/types/smartprint';

interface StoredDocumentRecord {
  docId: string;
  fileName: string;
  ext: AllowedDocExt;
  mimeType: string;
  sizeBytes: number;
  pages: number;
  storagePath: string;
  createdAt: string;
}

interface LocalStoreShape {
  documents: StoredDocumentRecord[];
  jobs: PrintActivityItem[];
  payments: PaymentTransaction[];
  printers: PrinterDevice[];
  agentLastSeenAt: string | null;
  subscription: SubscriptionInfo;
}

const DEFAULT_STORE: LocalStoreShape = {
  documents: [],
  jobs: [],
  payments: [],
  printers: [],
  agentLastSeenAt: null,
  subscription: {
    hasActiveSubscription: false,
    planName: null,
    status: 'Not Subscribed',
    paymentMethod: null,
    nextBillingDate: null,
    note: 'Pay-Per-Print mode active. Upgrade or verify a subscription on Payment & Plans.',
  },
};

const STORE_FILE = path.join(process.cwd(), '.data', 'smartprint-store.json');

async function readLocalStore(): Promise<LocalStoreShape> {
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    return { ...DEFAULT_STORE, ...(JSON.parse(raw) as Partial<LocalStoreShape>) };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

async function writeLocalStore(data: LocalStoreShape): Promise<void> {
  await fs.mkdir(path.join(process.cwd(), '.data'), { recursive: true });
  await fs.writeFile(STORE_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

export async function saveUploadedDocument(record: StoredDocumentRecord): Promise<void> {
  if (isMongoConfigured()) {
    await connectMongo();
    await DocumentModel.create(record);
    return;
  }
  const store = await readLocalStore();
  store.documents.unshift(record);
  await writeLocalStore(store);
}

export async function getStoredDocument(docId: string): Promise<StoredDocumentRecord | null> {
  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await DocumentModel.findOne({ docId }).lean<StoredDocumentRecord | null>();
    return doc;
  }
  const store = await readLocalStore();
  return store.documents.find((d) => d.docId === docId) || null;
}

export async function createPrintJob(job: PrintActivityItem): Promise<PrintActivityItem> {
  if (isMongoConfigured()) {
    await connectMongo();
    await PrintJobModel.create({
      orderId: job.orderId,
      documentId: job.documentId || job.orderId,
      documentName: job.documentName,
      documentType: job.documentType,
      pages: job.pages,
      copies: job.copies,
      printType: job.printType,
      paperSize: job.paperSize,
      printerId: job.printerName,
      printerName: job.printerName,
      totalPricePkr: job.totalPricePkr,
      paymentStatus: job.paymentStatus,
      printStatus: job.printStatus,
      physicalVerified: Boolean(job.physicalVerified),
    });
    return job;
  }
  const store = await readLocalStore();
  store.jobs.unshift(job);
  await writeLocalStore(store);
  return job;
}

export async function listPrintJobs(): Promise<PrintActivityItem[]> {
  if (isMongoConfigured()) {
    await connectMongo();
    const docs = await PrintJobModel.find().sort({ createdAt: -1 }).limit(100).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      id: String(d._id || d.orderId),
      orderId: String(d.orderId),
      documentId: String(d.documentId || ''),
      documentName: String(d.documentName),
      documentType: d.documentType as AllowedDocExt,
      printDate: new Date(String(d.createdAt || Date.now())).toLocaleDateString('en-PK', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }),
      printTime: new Date(String(d.createdAt || Date.now())).toLocaleTimeString('en-PK', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      pages: Number(d.pages),
      copies: Number(d.copies),
      printType: d.printType as 'Black & White' | 'Color',
      paperSize: d.paperSize as 'A4' | 'A3' | 'Letter',
      totalPricePkr: Number(d.totalPricePkr),
      paymentStatus: d.paymentStatus as PrintActivityItem['paymentStatus'],
      printStatus: d.printStatus as PrintJobStatus,
      printerName: String(d.printerName),
      physicalVerified: Boolean(d.physicalVerified),
      agentNote: String(d.agentNote || ''),
      success: d.printStatus === 'Completed' && Boolean(d.physicalVerified),
    }));
  }
  const store = await readLocalStore();
  return store.jobs;
}

export async function recordVerifiedPaymentAndReleaseJob(params: {
  orderId: string;
  provider: string;
  reference: string;
  signatureVerified: boolean;
}): Promise<{ job: PrintActivityItem | null; transaction: PaymentTransaction | null }> {
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-PK', { year: 'numeric', month: 'short', day: '2-digit' });

  if (isMongoConfigured()) {
    await connectMongo();
    const jobDoc = await PrintJobModel.findOne({ orderId: params.orderId });
    if (!jobDoc) return { job: null, transaction: null };

    if (params.signatureVerified) {
      jobDoc.paymentStatus = 'Paid';
      if (jobDoc.printStatus === 'Awaiting Payment') {
        jobDoc.printStatus = 'Queued';
      }
      await jobDoc.save();
    }

    const txId = `TX-${Date.now().toString().slice(-6)}`;
    await PaymentModel.create({
      transactionId: txId,
      orderId: params.orderId,
      planOrDoc: jobDoc.documentName,
      amountPkr: jobDoc.totalPricePkr,
      provider: params.provider,
      status: params.signatureVerified ? 'Paid' : 'Pending',
      signatureVerified: params.signatureVerified,
      reference: params.reference,
    });

    const jobs = await listPrintJobs();
    const job = jobs.find((j) => j.orderId === params.orderId) || null;
    return {
      job,
      transaction: {
        id: txId,
        orderId: params.orderId,
        planOrDoc: jobDoc.documentName,
        amountPkr: jobDoc.totalPricePkr,
        provider: params.provider,
        status: params.signatureVerified ? 'Paid' : 'Pending',
        date: dateStr,
        reference: params.reference,
        signatureVerified: params.signatureVerified,
      },
    };
  }

  const store = await readLocalStore();
  const job = store.jobs.find((j) => j.orderId === params.orderId) || null;
  if (!job) return { job: null, transaction: null };

  if (params.signatureVerified) {
    job.paymentStatus = 'Paid';
    if (job.printStatus === 'Awaiting Payment') {
      job.printStatus = 'Queued';
    }
  }

  const tx: PaymentTransaction = {
    id: `TX-${Date.now().toString().slice(-6)}`,
    orderId: params.orderId,
    planOrDoc: job.documentName,
    amountPkr: job.totalPricePkr,
    provider: params.provider,
    status: params.signatureVerified ? 'Paid' : 'Pending',
    date: dateStr,
    reference: params.reference,
    signatureVerified: params.signatureVerified,
  };
  store.payments.unshift(tx);
  await writeLocalStore(store);
  return { job, transaction: tx };
}

export async function listPayments(): Promise<PaymentTransaction[]> {
  if (isMongoConfigured()) {
    await connectMongo();
    const rows = await PaymentModel.find().sort({ createdAt: -1 }).limit(100).lean<Array<Record<string, unknown>>>();
    return rows.map((r) => ({
      id: String(r.transactionId),
      orderId: String(r.orderId),
      planOrDoc: String(r.planOrDoc),
      amountPkr: Number(r.amountPkr),
      provider: String(r.provider),
      status: r.status as PaymentTransaction['status'],
      date: new Date(String(r.createdAt || Date.now())).toLocaleDateString('en-PK', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }),
      reference: String(r.reference),
      signatureVerified: Boolean(r.signatureVerified),
    }));
  }
  const store = await readLocalStore();
  return store.payments;
}

export async function upsertAgentHeartbeat(
  agentHost: string,
  devices: PrinterDevice[],
): Promise<void> {
  const nowIso = new Date().toISOString();
  if (isMongoConfigured()) {
    await connectMongo();
    for (const d of devices) {
      await PrinterModel.findOneAndUpdate(
        { printerId: d.id },
        {
          printerId: d.id,
          name: d.name,
          connectionType: d.connectionType,
          status: d.status,
          supportsColor: d.supportsColor,
          supportsDuplex: d.supportsDuplex,
          paperSizes: d.paperSizes,
          agentHost,
          lastHeartbeatAt: new Date(nowIso),
        },
        { upsert: true },
      );
    }
    return;
  }

  const store = await readLocalStore();
  store.printers = devices.map((d) => ({ ...d, lastHeartbeatAt: nowIso }));
  store.agentLastSeenAt = nowIso;
  await writeLocalStore(store);
}

export async function getPrintersAndAgentState(): Promise<{
  devices: PrinterDevice[];
  agentOnline: boolean;
}> {
  const STALE_MS = 45_000;
  if (isMongoConfigured()) {
    await connectMongo();
    const rows = await PrinterModel.find().lean<Array<Record<string, unknown>>>();
    const now = Date.now();
    const devices: PrinterDevice[] = rows.map((r) => {
      const seen = r.lastHeartbeatAt ? new Date(String(r.lastHeartbeatAt)).getTime() : 0;
      const fresh = now - seen < STALE_MS;
      return {
        id: String(r.printerId),
        name: String(r.name),
        connectionType: r.connectionType as 'USB' | 'Network',
        status: fresh ? (r.status as PrinterDevice['status']) : 'Offline',
        supportsColor: Boolean(r.supportsColor),
        supportsDuplex: Boolean(r.supportsDuplex),
        paperSizes: (r.paperSizes as Array<'A4' | 'A3' | 'Letter'>) || ['A4'],
        lastHeartbeatAt: r.lastHeartbeatAt ? new Date(String(r.lastHeartbeatAt)).toISOString() : undefined,
      };
    });
    const agentOnline = devices.some(
      (d) => d.lastHeartbeatAt && Date.now() - new Date(d.lastHeartbeatAt).getTime() < STALE_MS,
    );
    return { devices, agentOnline };
  }

  const store = await readLocalStore();
  const fresh =
    store.agentLastSeenAt !== null &&
    Date.now() - new Date(store.agentLastSeenAt).getTime() < STALE_MS;
  return {
    devices: store.printers.map((d) => ({ ...d, status: fresh ? d.status : 'Offline' })),
    agentOnline: fresh,
  };
}

export async function listQueuedAgentJobs(): Promise<PrintActivityItem[]> {
  const jobs = await listPrintJobs();
  // Only payment-verified jobs are ever released to the Windows Print Agent!
  return jobs.filter((j) => j.paymentStatus === 'Paid' && j.printStatus === 'Queued');
}

export async function updateAgentJobStatus(params: {
  orderId: string;
  printStatus: 'Downloading' | 'Submitted to Spooler' | 'Completed' | 'Failed';
  physicalVerified: boolean;
  note?: string;
}): Promise<PrintActivityItem | null> {
  // Enforce Section 9: only mark Completed when physicalVerified is true!
  const finalStatus: PrintJobStatus =
    params.printStatus === 'Completed' && !params.physicalVerified
      ? 'Submitted to Spooler'
      : params.printStatus;

  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await PrintJobModel.findOneAndUpdate(
      { orderId: params.orderId, paymentStatus: 'Paid' },
      {
        printStatus: finalStatus,
        physicalVerified: params.physicalVerified,
        agentNote: params.note || '',
      },
      { new: true },
    );
    if (!doc) return null;
    const all = await listPrintJobs();
    return all.find((j) => j.orderId === params.orderId) || null;
  }

  const store = await readLocalStore();
  const job = store.jobs.find((j) => j.orderId === params.orderId && j.paymentStatus === 'Paid');
  if (!job) return null;
  job.printStatus = finalStatus;
  job.physicalVerified = params.physicalVerified;
  job.agentNote = params.note || '';
  job.success = finalStatus === 'Completed' && params.physicalVerified;
  await writeLocalStore(store);
  return job;
}

export async function getSubscriptionState(): Promise<SubscriptionInfo> {
  if (isMongoConfigured()) {
    await connectMongo();
    const sub = await SubscriptionModel.findOne({ planKey: 'workspace-default' }).lean<Record<string, unknown> | null>();
    if (!sub) return DEFAULT_STORE.subscription;
    return {
      hasActiveSubscription: sub.status === 'Active',
      planName: String(sub.planName),
      status: sub.status as SubscriptionInfo['status'],
      paymentMethod: sub.paymentMethod ? String(sub.paymentMethod) : null,
      nextBillingDate: sub.nextBillingDate ? String(sub.nextBillingDate) : null,
      note: String(sub.note || ''),
    };
  }
  const store = await readLocalStore();
  return store.subscription;
}
