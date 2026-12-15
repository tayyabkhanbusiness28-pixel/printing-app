'use client';

import dynamic from 'next/dynamic';
import { Printer } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { FileUpload } from '@/components/printing/FileUpload';
import { PriceCalculator } from '@/components/printing/PriceCalculator';
import { PrintSettings } from '@/components/printing/PrintSettings';
import { useWorkspace } from '@/lib/store/workspace-store';
import { parsePageRangeCount, PrintSettingsSchema } from '@/lib/validations/print';
import type {
  PriceQuoteResponse,
  PrintSettingsState,
  PrinterDevice,
  SystemStatusResponse,
  UploadedDocumentItem,
} from '@/types/smartprint';

const DocumentPreview = dynamic(
  () => import('@/components/printing/DocumentPreview').then((m) => m.DocumentPreview),
  {
    loading: () => (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading document preview...
      </div>
    ),
  },
);

export default function PrintDocumentsPage() {
  const router = useRouter();
  const { userSettings, setDraftOrder, addSessionOrder, pushToast } = useWorkspace();

  const [files, setFiles] = useState<UploadedDocumentItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printers, setPrinters] = useState<PrinterDevice[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [settings, setSettings] = useState<PrintSettingsState>({
    colorMode: userSettings.defaultColorMode,
    paperSize: userSettings.defaultPaperSize,
    orientation: 'portrait',
    duplex: userSettings.defaultDuplex,
    copies: 1,
    pageRange: 'All',
    printerId: 'usb-spooler-pending',
  });

  const [quote, setQuote] = useState<PriceQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/system/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SystemStatusResponse | null) => {
        if (!active || !data) return;
        const found = data.printer.devices || [];
        setPrinters(found);
        if (found.length > 0) {
          setSettings((prev) => ({ ...prev, printerId: found[0].id }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedDoc = useMemo(
    () => files.find((f) => f.id === selectedId) || files[0] || null,
    [files, selectedId],
  );

  const totalRawPages = useMemo(
    () => files.reduce((acc, doc) => acc + doc.pages, 0),
    [files],
  );

  const effectivePages = useMemo(() => {
    if (totalRawPages <= 0) return 0;
    return parsePageRangeCount(settings.pageRange, totalRawPages);
  }, [totalRawPages, settings.pageRange]);

  useEffect(() => {
    if (effectivePages <= 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    const valid = PrintSettingsSchema.safeParse(settings);
    if (!valid.success) {
      setQuote(null);
      setQuoteError(valid.error.issues[0]?.message || 'Invalid print settings');
      return;
    }

    let active = true;
    setQuoteLoading(true);
    setQuoteError(null);

    fetch('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...settings, totalPages: effectivePages }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to compute price');
        if (active) setQuote(data as PriceQuoteResponse);
      })
      .catch((err: Error) => {
        if (active) {
          setQuote(null);
          setQuoteError(err.message);
        }
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [settings, effectivePages]);

  async function handleContinueToPayment() {
    const primaryDoc = selectedDoc || files[0];
    if (!primaryDoc || !primaryDoc.serverDocId || !quote) {
      pushToast({
        variant: 'warning',
        title: 'Document upload required',
        description: 'Wait for your document upload to complete before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/print-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...settings,
          documentId: primaryDoc.serverDocId,
          documentName:
            files.length === 1
              ? primaryDoc.name
              : `${primaryDoc.name} (+${files.length - 1} more)`,
          documentType: primaryDoc.ext,
          pages: effectivePages,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to create print order');
      }

      addSessionOrder(data.job);
      setDraftOrder({
        orderId: data.job.orderId,
        documents: files,
        settings,
        quote: data.quote,
        createdAt: new Date().toISOString(),
      });

      pushToast({
        variant: 'success',
        title: `Order ${data.job.orderId} submitted`,
        description: `Total: Rs. ${data.quote.totalPkr.toLocaleString()} PKR. Proceed to Payment verification.`,
      });
      router.push('/payments');
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Order creation failed',
        description: err instanceof Error ? err.message : 'Unable to submit print order',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Print Documents</h1>
          <p className="mt-1 text-sm text-muted">
            Upload PDF, DOC, DOCX, JPG, or PNG files, select printer options, and submit a server-priced print order.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted">
          <Printer className="h-3.5 w-3.5 text-primary" />
          {printers.length > 0 ? `${printers.length} Printer(s) Connected` : 'Windows Print Agent Offline'}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <FileUpload
            files={files}
            selectedId={selectedDoc?.id || null}
            onSelect={setSelectedId}
            onFilesChange={setFiles}
          />
          <Suspense
            fallback={
              <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
                Loading preview...
              </div>
            }
          >
            <DocumentPreview document={selectedDoc} settings={settings} />
          </Suspense>
        </div>

        <div className="space-y-6">
          <PrintSettings settings={settings} onChange={setSettings} printers={printers} />
          <PriceCalculator
            quote={quote}
            loading={quoteLoading || submitting}
            error={quoteError}
            disabled={files.length === 0 || files.some((f) => f.progress < 100)}
            onContinue={() => void handleContinueToPayment()}
          />
        </div>
      </div>
    </div>
  );
}
