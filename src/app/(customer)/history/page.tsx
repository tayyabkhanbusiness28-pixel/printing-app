'use client';

import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Search,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { PrintActivityItem } from '@/types/smartprint';

const PAGE_SIZE = 6;

export default function PrintHistoryPage() {
  const { sessionOrders } = useWorkspace();
  const [dbItems, setDbItems] = useState<PrintActivityItem[]>([]);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [printFilter, setPrintFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date' | 'price' | 'pages'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [detailItem, setDetailItem] = useState<PrintActivityItem | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/activity', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.items)) setDbItems(data.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const allOrders = useMemo(() => {
    const map = new Map<string, PrintActivityItem>();
    for (const item of [...dbItems, ...sessionOrders]) {
      map.set(item.orderId, item);
    }
    return Array.from(map.values());
  }, [sessionOrders, dbItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allOrders.filter((item) => {
      const matchSearch =
        !q ||
        item.orderId.toLowerCase().includes(q) ||
        item.documentName.toLowerCase().includes(q);
      const matchPay = paymentFilter === 'ALL' || item.paymentStatus === paymentFilter;
      const matchPrint = printFilter === 'ALL' || item.printStatus === printFilter;
      return matchSearch && matchPay && matchPrint;
    });

    return list.sort((a, b) => {
      const mult = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'price') return (a.totalPricePkr - b.totalPricePkr) * mult;
      if (sortBy === 'pages') return (a.pages - b.pages) * mult;
      return a.orderId.localeCompare(b.orderId) * mult;
    });
  }, [allOrders, search, paymentFilter, printFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function toggleSort(col: 'date' | 'price' | 'pages') {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  }

  function downloadReceipt(item: PrintActivityItem) {
    const text = [
      'SMARTPRINT PRO — PRINT ORDER RECEIPT',
      '====================================',
      `Order ID       : ${item.orderId}`,
      `Document       : ${item.documentName} (${item.documentType})`,
      `Print Type     : ${item.printType} (${item.paperSize})`,
      `Pages x Copies : ${item.pages} x ${item.copies}`,
      `Total Price    : Rs. ${item.totalPricePkr.toLocaleString()} PKR`,
      `Payment Status : ${item.paymentStatus}`,
      `Print Status   : ${item.printStatus}`,
      `Date           : ${item.printDate}`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.orderId}-print-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Print History</h1>
          <p className="mt-1 text-sm text-muted">
            Search, filter, inspect details, and download receipts for your print orders.
          </p>
        </div>
        <Link
          href="/print"
          className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-secondary"
        >
          New Print Job
        </Link>
      </div>

      {/* Filters */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Order ID or document name..."
              className="w-full rounded-xl border border-border bg-canvas py-2 pr-3 pl-9 text-sm text-text focus:border-primary focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          >
            <option value="ALL">All Payments</option>
            <option value="Pending">Pending</option>
            <option value="Paid">Paid</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            aria-label="Filter by print status"
            value={printFilter}
            onChange={(e) => {
              setPrintFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          >
            <option value="ALL">All Print Statuses</option>
            <option value="Awaiting Payment">Awaiting Payment</option>
            <option value="Queued">Queued</option>
            <option value="Submitted to Spooler">Submitted to Spooler</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        {/* Table */}
        {pageRows.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 p-10 text-center">
            <Clock className="h-9 w-9 text-muted/60" />
            <p className="mt-2.5 text-sm font-semibold text-text">No print orders found</p>
            <p className="mt-1 max-w-md text-xs text-muted">
              Orders created in Print Documents &amp; Payments appear here, and MongoDB history loads automatically once Phase 2 is connected.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-muted uppercase">
                  <th className="py-3 pr-3">Order ID</th>
                  <th className="py-3 pr-3">Document Name</th>
                  <th className="py-3 pr-3">Print Type</th>
                  <th className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('pages')}
                      className="inline-flex items-center gap-1 hover:text-text"
                    >
                      Pages <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 pr-3">Copies</th>
                  <th className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('price')}
                      className="inline-flex items-center gap-1 hover:text-text"
                    >
                      Total Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 pr-3">Payment</th>
                  <th className="py-3 pr-3">Print Status</th>
                  <th className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-text"
                    >
                      Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/50">
                    <td className="py-3 pr-3 font-mono text-xs font-bold text-primary">
                      {item.orderId}
                    </td>
                    <td className="py-3 pr-3 font-medium text-text">{item.documentName}</td>
                    <td className="py-3 pr-3 text-xs text-muted">
                      {item.printType} ({item.paperSize})
                    </td>
                    <td className="py-3 pr-3 text-text">{item.pages}</td>
                    <td className="py-3 pr-3 text-text">{item.copies}</td>
                    <td className="py-3 pr-3 font-semibold text-text">
                      Rs. {item.totalPricePkr.toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning">
                        {item.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-xs font-medium text-text">
                        {item.printStatus}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-xs text-muted">{item.printDate}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          aria-label={`View details for ${item.orderId}`}
                          className="rounded-lg border border-border bg-canvas p-1.5 text-text hover:border-primary hover:text-primary"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadReceipt(item)}
                          aria-label={`Download receipt for ${item.orderId}`}
                          className="rounded-lg bg-primary/10 p-1.5 text-primary hover:bg-primary hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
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
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
            <span>
              Showing page {safePage} of {totalPages} ({filtered.length} total)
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
      </section>

      {/* Details Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sidebar/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text">Order {detailItem.orderId}</h3>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="rounded-lg p-1 text-muted hover:bg-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Document</dt>
                <dd className="font-semibold text-text">{detailItem.documentName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Print Type</dt>
                <dd className="text-text">{detailItem.printType}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Paper Size</dt>
                <dd className="text-text">{detailItem.paperSize}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Pages x Copies</dt>
                <dd className="text-text">
                  {detailItem.pages} x {detailItem.copies}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Total</dt>
                <dd className="font-bold text-primary">
                  Rs. {detailItem.totalPricePkr.toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Payment / Print</dt>
                <dd className="text-text">
                  {detailItem.paymentStatus} / {detailItem.printStatus}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadReceipt(detailItem)}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-secondary"
              >
                Download Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
