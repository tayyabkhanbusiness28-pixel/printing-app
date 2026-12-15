'use client';

import { CheckCircle2, ChevronLeft, ChevronRight, Clock, FileText, Search, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { PrintActivityItem } from '@/types/smartprint';

const PAGE_SIZE = 4;

export function RecentActivity({
  items,
  databaseEnabled,
}: {
  items: PrintActivityItem[];
  databaseEnabled: boolean;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesSearch =
        !q ||
        item.documentName.toLowerCase().includes(q) ||
        item.documentType.toLowerCase().includes(q) ||
        item.orderId.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || item.printStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-text">Recent Activity</h2>
          <p className="text-xs text-muted">
            {databaseEnabled
              ? 'Live print activity loaded from database'
              : 'Session print activity (MongoDB history activates in Phase 2)'}
          </p>
        </div>
        <Link
          href="/history"
          className="rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
        >
          View All
        </Link>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search documents or order ID..."
            className="w-full rounded-xl border border-border bg-canvas py-2 pr-3 pl-9 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter activity by printing status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="Completed">Completed</option>
          <option value="Submitted to Spooler">Submitted to Spooler</option>
          <option value="Queued">Queued</option>
          <option value="Awaiting Payment">Awaiting Payment</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {/* List / Empty State */}
      <div className="mt-4">
        {pageItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 px-4 py-10 text-center">
            <FileText className="h-9 w-9 text-muted/70" />
            <p className="mt-2.5 text-sm font-semibold text-text">No print activity recorded yet</p>
            <p className="mt-1 max-w-sm text-xs text-muted">
              Upload a document on the Print Documents page to generate a server-priced order and track it here.
            </p>
            <Link
              href="/print"
              className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-secondary"
            >
              Print a Document
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {pageItems.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-text">
                      {item.documentName}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>{item.documentType}</span>
                      <span>•</span>
                      <span>{item.pages} pages</span>
                      <span>•</span>
                      <span>{item.printDate}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 text-xs font-medium text-text">
                    {item.printStatus}
                  </span>
                  {item.success ? (
                    <CheckCircle2 className="h-4 w-4 text-success" aria-label="Success" />
                  ) : item.printStatus === 'Failed' ? (
                    <XCircle className="h-4 w-4 text-danger" aria-label="Failed" />
                  ) : (
                    <Clock className="h-4 w-4 text-warning" aria-label="In progress" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
          <span>
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-canvas text-text disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-canvas text-text disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
