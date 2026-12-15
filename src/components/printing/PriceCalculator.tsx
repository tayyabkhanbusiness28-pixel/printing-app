'use client';

import { ArrowRight, Calculator, ShieldCheck } from 'lucide-react';
import type { PriceQuoteResponse } from '@/types/smartprint';

export function PriceCalculator({
  quote,
  loading,
  error,
  disabled,
  onContinue,
}: {
  quote: PriceQuoteResponse | null;
  loading: boolean;
  error: string | null;
  disabled: boolean;
  onContinue: () => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold text-text">Price Calculator</h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success">
          <ShieldCheck className="h-3 w-3" />
          Server Calculated
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      <div className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between text-muted">
          <span>Document Page Count</span>
          <span className="font-semibold text-text">{quote ? quote.totalPages : 0}</span>
        </div>
        <div className="flex items-center justify-between text-muted">
          <span>Copies</span>
          <span className="font-semibold text-text">{quote ? quote.copies : 0}</span>
        </div>
        <div className="flex items-center justify-between text-muted">
          <span>Printing Type</span>
          <span className="font-semibold text-text">{quote ? quote.printingTypeLabel : '—'}</span>
        </div>
        <div className="flex items-center justify-between text-muted">
          <span>Paper Size</span>
          <span className="font-semibold text-text">{quote ? quote.paperSize : '—'}</span>
        </div>
        <div className="flex items-center justify-between text-muted">
          <span>Cost Per Page</span>
          <span className="font-semibold text-text">
            {quote ? `Rs. ${quote.costPerPagePkr.toLocaleString()}` : 'Rs. 0'}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-2.5 text-muted">
          <span>Subtotal</span>
          <span className="font-semibold text-text">
            {quote ? `Rs. ${quote.subtotalPkr.toLocaleString()}` : 'Rs. 0'}
          </span>
        </div>
        {quote && quote.duplexDiscountPkr > 0 && (
          <div className="flex items-center justify-between text-success">
            <span>Double-Sided Savings (10%)</span>
            <span className="font-semibold">- Rs. {quote.duplexDiscountPkr.toLocaleString()}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <span className="text-sm font-bold text-text">Total Price (PKR)</span>
        <span className="text-xl font-extrabold text-primary">
          {loading ? 'Calculating...' : quote ? `Rs. ${quote.totalPkr.toLocaleString()}` : 'Rs. 0'}
        </span>
      </div>

      <button
        type="button"
        disabled={disabled || loading || !quote}
        onClick={onContinue}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>Continue to Payment</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
