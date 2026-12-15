'use client';

import { Download, FileSpreadsheet, MessageSquare, Plus, Send } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { ManualWhatsAppModal } from '@/components/whatsapp/ManualWhatsAppModal';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { CustomerRecord, InvoiceRecord } from '@/services/whatsapp-repository';

export function InvoicesView() {
  const { pushToast } = useWorkspace();
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendTarget, setSendTarget] = useState<InvoiceRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    customerId: '',
    documentName: 'Project_Report.pdf',
    totalPages: 12,
    copies: 1,
    paperSize: 'A4' as 'A4' | 'A3' | 'Letter',
    colorMode: 'bw' as 'bw' | 'color',
    duplex: 'single' as 'single' | 'double',
    paymentMethod: 'Stripe Secure',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, custRes] = await Promise.all([
        fetch('/api/invoices', { cache: 'no-store' }),
        fetch('/api/customers', { cache: 'no-store' }),
      ]);
      const invJson = await invRes.json();
      const custJson = await custRes.json();
      if (invRes.ok && Array.isArray(invJson.invoices)) setInvoices(invJson.invoices);
      if (custRes.ok && Array.isArray(custJson.customers)) {
        setCustomers(custJson.customers);
        setForm((prev) => ({
          ...prev,
          customerId: prev.customerId || custJson.customers[0]?.customerId || '',
        }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleGenerateInvoice(e: React.FormEvent) {
    e.preventDefault();
    const cust = customers.find((c) => c.customerId === form.customerId);
    if (!cust) {
      pushToast({ variant: 'warning', title: 'Select a customer first' });
      return;
    }

    const res = await fetch('/api/invoices/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: `SP-${Date.now().toString().slice(-6)}`,
        paymentId: `PAY-${Date.now().toString().slice(-6)}`,
        paymentTransactionId: `TX-${Date.now().toString().slice(-6)}`,
        paymentMethod: form.paymentMethod,
        paymentStatus: 'Paid',
        customerId: cust.customerId,
        customerName: cust.name,
        customerPhone: cust.phoneNumber,
        documentName: form.documentName,
        totalPages: form.totalPages,
        copies: form.copies,
        paperSize: form.paperSize,
        colorMode: form.colorMode,
        duplex: form.duplex,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      pushToast({ variant: 'error', title: 'Failed to generate invoice', description: data.error });
      return;
    }
    pushToast({
      variant: 'success',
      title: `Invoice ${data.invoice.invoiceNumber} Generated`,
      description: 'PDF stored securely and ready for download or WhatsApp delivery.',
    });
    setShowCreate(false);
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Invoices &amp; PDF Bills</h1>
          <p className="mt-1 text-sm text-muted">
            Generate server-calculated PDF invoices and dispatch verified bills via WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-secondary"
        >
          <Plus className="h-4 w-4" />
          Generate Invoice
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={(e) => void handleGenerateInvoice(e)}
          className="grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:grid-cols-3"
        >
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted uppercase">Customer</label>
            <select
              value={form.customerId}
              onChange={(e) => setForm({ ...form, customerId: e.target.value })}
              className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
            >
              {customers.map((c) => (
                <option key={c.customerId} value={c.customerId}>
                  {c.name} ({c.phoneNumber || 'No phone'})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted uppercase">Document Name</label>
            <input
              type="text"
              required
              value={form.documentName}
              onChange={(e) => setForm({ ...form, documentName: e.target.value })}
              className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted uppercase">Pages / Copies</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={form.totalPages}
                onChange={(e) => setForm({ ...form, totalPages: Number(e.target.value) || 1 })}
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
              />
              <input
                type="number"
                min={1}
                value={form.copies}
                onChange={(e) => setForm({ ...form, copies: Number(e.target.value) || 1 })}
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
              />
            </div>
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-border bg-canvas px-4 py-2 text-xs font-semibold text-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-secondary"
            >
              Create PDF Invoice
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        {loading ? (
          <div className="py-8 text-center text-sm text-muted">Loading invoices...</div>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 p-10 text-center">
            <FileSpreadsheet className="h-9 w-9 text-muted/60" />
            <p className="mt-2 text-sm font-semibold text-text">No invoices generated yet</p>
            <p className="mt-1 text-xs text-muted">
              Verified payments automatically generate PDF invoices here, or click &quot;Generate Invoice&quot; above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-muted uppercase">
                  <th className="py-2.5 pr-3">Invoice No</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Document</th>
                  <th className="py-2.5 pr-3">Total</th>
                  <th className="py-2.5 pr-3">Payment</th>
                  <th className="py-2.5 pr-3">WhatsApp</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoices.map((inv) => (
                  <tr key={inv.invoiceNumber} className="hover:bg-canvas/50">
                    <td className="py-3 pr-3 font-mono text-xs font-bold text-primary">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-text">{inv.customerName}</div>
                      <div className="text-xs text-muted">{inv.customerPhone || 'No phone'}</div>
                    </td>
                    <td className="py-3 pr-3 text-xs text-text">
                      <div>{inv.documentName}</div>
                      <div className="text-muted">
                        {inv.totalPages}p × {inv.copies} • {inv.paperSize}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-bold text-text">
                      {inv.currency} {inv.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                        {inv.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-0.5 text-xs font-semibold text-text">
                        <MessageSquare className="h-3 w-3 text-primary" />
                        {inv.whatsappStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`/api/invoices/${encodeURIComponent(inv.invoiceNumber)}/download`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-text hover:border-primary"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
                        </a>
                        <button
                          type="button"
                          onClick={() => setSendTarget(inv)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white hover:bg-secondary"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Send Bill
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {sendTarget && (
        <ManualWhatsAppModal
          invoice={sendTarget}
          onClose={() => setSendTarget(null)}
          onSent={() => void loadData()}
        />
      )}
    </div>
  );
}
