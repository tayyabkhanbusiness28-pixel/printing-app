'use client';

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquare,
  RotateCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { WhatsAppMessageRecord } from '@/services/whatsapp-repository';

const PAGE_SIZE = 8;

const STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-canvas text-muted border border-border',
  Queued: 'bg-warning/10 text-warning',
  Sending: 'bg-primary/10 text-primary',
  Submitted: 'bg-primary/10 text-primary',
  Delivered: 'bg-success/10 text-success',
  Read: 'bg-success/15 text-success',
  Failed: 'bg-danger/10 text-danger',
};

export function WhatsAppMessageTable() {
  const { pushToast } = useWorkspace();
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [invoiceFilter, setInvoiceFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<WhatsAppMessageRecord | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp/messages', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const customers = useMemo(
    () => Array.from(new Set(messages.map((m) => m.customerName))).sort(),
    [messages],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const invQ = invoiceFilter.trim().toLowerCase();
    return messages.filter((m) => {
      const matchSearch =
        !q ||
        m.customerName.toLowerCase().includes(q) ||
        m.phoneNumber.includes(q) ||
        m.invoiceNumber.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || m.status === statusFilter;
      const matchCustomer = customerFilter === 'ALL' || m.customerName === customerFilter;
      const matchInvoice = !invQ || m.invoiceNumber.toLowerCase().includes(invQ);
      const matchDate = !dateFilter || m.createdAt.slice(0, 10) === dateFilter;
      return matchSearch && matchStatus && matchCustomer && matchInvoice && matchDate;
    });
  }, [messages, search, statusFilter, customerFilter, invoiceFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function handleRetry(messageId: string) {
    setRetryingId(messageId);
    try {
      const res = await fetch('/api/whatsapp/retry-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId }),
      });
      const data = await res.json();
      pushToast({
        variant: data.ok ? 'success' : 'warning',
        title: `Message ${messageId} updated`,
        description: `Status: ${data.message?.status || 'Processed'}`,
      });
      await loadMessages();
    } catch {
      pushToast({ variant: 'error', title: 'Retry failed' });
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-text">WhatsApp Message History</h2>
          <p className="text-xs text-muted">
            Tracks Queued, Submitted, Delivered, Read (only when confirmed by Baileys), and Failed messages.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadMessages()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-2.5 md:grid-cols-5">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search customer, phone, invoice..."
            className="w-full rounded-xl border border-border bg-canvas py-2 pr-3 pl-9 text-xs text-text focus:border-primary focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by delivery status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-canvas px-3 py-2 text-xs text-text"
        >
          <option value="ALL">All Statuses</option>
          {['Pending', 'Queued', 'Sending', 'Submitted', 'Delivered', 'Read', 'Failed'].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by customer"
          value={customerFilter}
          onChange={(e) => {
            setCustomerFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-canvas px-3 py-2 text-xs text-text"
        >
          <option value="ALL">All Customers</option>
          {customers.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Filter by date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-canvas px-3 py-2 text-xs text-text"
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={invoiceFilter}
          onChange={(e) => {
            setInvoiceFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by Invoice Number (e.g. INV-...)"
          className="w-full max-w-xs rounded-xl border border-border bg-canvas px-3 py-1.5 text-xs text-text"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-sm text-muted">Loading WhatsApp logs...</div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 p-10 text-center">
          <MessageSquare className="h-9 w-9 text-muted/60" />
          <p className="mt-2 text-sm font-semibold text-text">No WhatsApp messages found</p>
          <p className="mt-1 text-xs text-muted">
            Verified payments and manual invoice dispatches appear here with live delivery status.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold text-muted uppercase">
                <th className="py-2.5 pr-3">Customer Name</th>
                <th className="py-2.5 pr-3">WhatsApp Number</th>
                <th className="py-2.5 pr-3">Invoice Number</th>
                <th className="py-2.5 pr-3">Message Type</th>
                <th className="py-2.5 pr-3">Sent Date</th>
                <th className="py-2.5 pr-3">Delivery Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((m) => (
                <tr key={m.messageId} className="hover:bg-canvas/50">
                  <td className="py-3 pr-3 font-semibold text-text">{m.customerName}</td>
                  <td className="py-3 pr-3 font-mono text-xs text-muted">+{m.phoneNumber}</td>
                  <td className="py-3 pr-3 font-mono text-xs font-bold text-primary">
                    {m.invoiceNumber}
                  </td>
                  <td className="py-3 pr-3 text-xs text-text">{m.messageType}</td>
                  <td className="py-3 pr-3 text-xs text-muted">
                    {new Date(m.sentAt || m.createdAt).toLocaleString('en-PK')}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        STATUS_BADGE[m.status] || 'bg-canvas text-muted'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelected(m)}
                        aria-label="View message details"
                        className="rounded-lg border border-border bg-canvas p-1.5 text-text hover:border-primary"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={retryingId === m.messageId}
                        onClick={() => void handleRetry(m.messageId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white disabled:opacity-50"
                      >
                        <RotateCw className="h-3 w-3" />
                        {m.status === 'Failed' || m.status === 'Queued' ? 'Retry' : 'Resend'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
          <span>
            Page {safePage} of {totalPages} ({filtered.length} messages)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Message Details Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sidebar/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text">
                Message {selected.messageId} ({selected.status})
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">Recipient:</span>
                <span className="font-semibold text-text">
                  {selected.customerName} (+{selected.phoneNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Attachment:</span>
                <span className="font-mono text-primary">{selected.attachmentName || 'None'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Provider Msg ID:</span>
                <span className="font-mono text-text">{selected.providerMessageId || 'Pending'}</span>
              </div>
              {selected.errorMessage && (
                <div className="rounded-lg bg-danger/10 p-2 text-danger">{selected.errorMessage}</div>
              )}
              <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-canvas p-3 font-sans text-xs text-text">
                {selected.messageText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
