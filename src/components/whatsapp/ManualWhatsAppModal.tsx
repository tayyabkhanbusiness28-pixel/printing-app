'use client';

import { FileText, Send, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { InvoiceRecord } from '@/services/whatsapp-repository';

function buildPreview(invoice: InvoiceRecord): string {
  const sideLabel = invoice.duplex === 'double' ? 'Double-sided' : 'Single-sided';
  return [
    `Hello ${invoice.customerName}! 👋`,
    '',
    'Thank you for using SmartPrint Pro.',
    '',
    'Your payment has been successfully received.',
    '',
    '🧾 *SMARTPRINT PRO – PAYMENT RECEIPT*',
    '',
    `Invoice No: ${invoice.invoiceNumber}`,
    `Order ID: ${invoice.orderId}`,
    `Document: ${invoice.documentName}`,
    `Total Pages: ${invoice.totalPages}`,
    `Copies: ${invoice.copies}`,
    `Printing Type: ${invoice.printingType} (${sideLabel})`,
    `Paper Size: ${invoice.paperSize}`,
    `Payment Method: ${invoice.paymentMethod}`,
    'Payment Status: ✅ PAID',
    `Total Amount: ${invoice.currency} ${invoice.totalAmount.toLocaleString()}`,
    `Payment Date: ${new Date(invoice.createdAt).toLocaleString('en-PK')}`,
    '',
    'Your invoice PDF is attached to this message.',
    '',
    'Thank you for choosing SmartPrint Pro!',
    '*Print Smart. Work Better.*',
  ].join('\n');
}

export function ManualWhatsAppModal({
  invoice,
  onClose,
  onSent,
}: {
  invoice: InvoiceRecord;
  onClose: () => void;
  onSent: () => void;
}) {
  const { pushToast } = useWorkspace();
  const [phoneOverride, setPhoneOverride] = useState(invoice.customerPhone || '');
  const [messageText, setMessageText] = useState(() => buildPreview(invoice));
  const [allowResend, setAllowResend] = useState(
    invoice.whatsappStatus !== 'Not Sent' && invoice.whatsappStatus !== 'Failed',
  );
  const [confirmStep, setConfirmStep] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSendConfirmed() {
    setSending(true);
    try {
      const res = await fetch('/api/whatsapp/send-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: invoice.invoiceNumber,
          customMessageText: messageText,
          allowResend,
          phoneOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send WhatsApp invoice');
      }
      pushToast({
        variant: 'success',
        title: `WhatsApp bill processed for ${invoice.invoiceNumber}`,
        description: `Status: ${data.message?.status || 'Queued'}`,
      });
      onSent();
      onClose();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'WhatsApp dispatch blocked',
        description: err instanceof Error ? err.message : 'Unable to send',
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-sidebar/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-text">Send WhatsApp Bill &amp; PDF</h3>
            <p className="text-xs text-muted">
              Invoice {invoice.invoiceNumber} • {invoice.customerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-muted hover:bg-canvas"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-border bg-canvas p-3 text-xs">
            <span className="flex items-center gap-2 font-semibold text-text">
              <FileText className="h-4 w-4 text-primary" />
              Attachment: {invoice.pdfStorageKey}
            </span>
            <a
              href={`/api/invoices/${encodeURIComponent(invoice.invoiceNumber)}/download`}
              className="font-semibold text-primary hover:underline"
            >
              Preview PDF
            </a>
          </div>

          <div className="space-y-1">
            <label htmlFor="manual-wa-phone" className="text-xs font-semibold text-muted uppercase">
              Customer WhatsApp Number
            </label>
            <input
              id="manual-wa-phone"
              type="text"
              value={phoneOverride}
              onChange={(e) => setPhoneOverride(e.target.value)}
              placeholder="923001234567"
              className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="manual-wa-text" className="text-xs font-semibold text-muted uppercase">
              WhatsApp Message Preview (Editable)
            </label>
            <textarea
              id="manual-wa-text"
              rows={8}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-border bg-canvas p-3 text-xs text-text"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-text">
            <input
              type="checkbox"
              checked={allowResend}
              onChange={(e) => setAllowResend(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Authorize resend (overrides duplicate-invoice guard)</span>
          </label>

          {confirmStep ? (
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-3.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-warning">
                <ShieldAlert className="h-4 w-4" />
                Confirm WhatsApp Delivery
              </div>
              <p className="mt-1 text-text">
                Send invoice <strong>{invoice.invoiceNumber}</strong> PDF to{' '}
                <strong>{phoneOverride || 'customer'}</strong>?
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmStep(false)}
                  className="rounded-lg border border-border bg-card px-3 py-1.5 font-semibold text-text"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleSendConfirmed()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 font-bold text-white hover:bg-secondary disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? 'Sending...' : 'Confirm & Send'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border bg-canvas px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setConfirmStep(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-secondary"
              >
                <Send className="h-3.5 w-3.5" />
                Review &amp; Send
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
