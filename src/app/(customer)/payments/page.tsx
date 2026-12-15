'use client';

import {
  CheckCircle2,
  CreditCard,
  Crown,
  Download,
  FileText,
  Lock,
  Receipt,
  ShieldAlert,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { PaymentTransaction, PlanOption } from '@/types/smartprint';

const PLANS: PlanOption[] = [
  {
    id: 'pay-per-print',
    name: 'Pay-Per-Print',
    pricePkr: 0,
    period: 'Pay-Per-Print',
    description: 'No monthly commitment. Pay only for the pages you print in PKR.',
    features: ['Server-verified PKR rates', 'A4, A3 & Letter support', 'Digital invoice & receipt'],
  },
  {
    id: 'starter-monthly',
    name: 'Starter Monthly',
    pricePkr: 1499,
    period: 'Monthly',
    badge: 'Popular',
    description: 'Ideal for students and home offices with regular document printing.',
    features: ['150 B&W pages included', '25 Color pages included', 'Priority USB spooler queue'],
  },
  {
    id: 'business-pro',
    name: 'Business Pro',
    pricePkr: 3999,
    period: 'Monthly',
    description: 'Built for teams, print desks, and multi-printer Windows setups.',
    features: ['500 B&W pages included', '100 Color pages included', 'Multi-printer routing & analytics'],
  },
];

export default function PaymentsPage() {
  const {
    draftOrder,
    setDraftOrder,
    sessionTransactions,
    addSessionTransaction,
    pushToast,
  } = useWorkspace();

  const [dbPayments, setDbPayments] = useState<PaymentTransaction[]>([]);
  const [provider, setProvider] = useState<'Stripe Secure' | 'JazzCash / EasyPaisa Adapter'>(
    'Stripe Secure',
  );
  const [submitting, setSubmitting] = useState(false);
  const [selectedTx, setSelectedTx] = useState<PaymentTransaction | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payments', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.payments)) setDbPayments(data.payments);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const allTransactions = useMemo(() => {
    const map = new Map<string, PaymentTransaction>();
    for (const tx of [...dbPayments, ...sessionTransactions]) {
      map.set(tx.id, tx);
    }
    return Array.from(map.values());
  }, [dbPayments, sessionTransactions]);

  async function handleVerifyCheckout() {
    if (!draftOrder) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: draftOrder.orderId,
          provider,
          gatewayToken: `client-session-${draftOrder.orderId}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Payment submission failed');
      }

      addSessionTransaction(data.transaction);
      setDraftOrder(null);
      pushToast({
        variant: data.signatureVerified ? 'success' : 'info',
        title: data.signatureVerified
          ? `Order ${draftOrder.orderId} Verified & Queued`
          : `Order ${draftOrder.orderId} Saved as Pending`,
        description: data.message,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Checkout error',
        description: err instanceof Error ? err.message : 'Unable to submit payment',
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectPlan(plan: PlanOption) {
    pushToast({
      variant: 'info',
      title: `${plan.name} selected`,
      description:
        plan.pricePkr === 0
          ? 'Pay-Per-Print is active. Upload a document to print anytime.'
          : 'Online subscription checkout requires server webhook verification via Stripe Secure.',
    });
  }

  function downloadReceipt(tx: PaymentTransaction) {
    const body = [
      'SMARTPRINT PRO — TRANSACTION RECEIPT',
      '====================================',
      `Transaction ID : ${tx.id}`,
      `Order ID       : ${tx.orderId}`,
      `Item           : ${tx.planOrDoc}`,
      `Amount         : Rs. ${tx.amountPkr.toLocaleString()} PKR`,
      `Provider       : ${tx.provider}`,
      `Payment Status : ${tx.status}`,
      `Date           : ${tx.date}`,
      `Reference      : ${tx.reference}`,
      '',
      'Note: Print authorization requires server-verified payment status = Paid.',
    ].join('\n');

    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tx.orderId}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const totalAmountPkr = useMemo(
    () => allTransactions.reduce((sum, t) => sum + t.amountPkr, 0),
    [allTransactions],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Payment &amp; Plans</h1>
          <p className="mt-1 text-sm text-muted">
            Manage print plans, review server-verified checkout adapters, and access invoices &amp; receipts.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-success">
          <Lock className="h-3.5 w-3.5" />
          Server-Side Payment Verification Enforced
        </div>
      </div>

      {draftOrder && (
        <section className="rounded-2xl border-2 border-primary/30 bg-card p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                <CreditCard className="h-3.5 w-3.5" />
                Active Print Order: {draftOrder.orderId}
              </span>
              <h2 className="text-lg font-bold text-text">Complete Online Checkout</h2>
              <p className="text-xs text-muted">
                {draftOrder.documents.length} file(s) • {draftOrder.quote.totalPages} page(s) •{' '}
                {draftOrder.quote.copies} cop(ies) • {draftOrder.quote.printingTypeLabel} ({draftOrder.quote.paperSize})
              </p>
            </div>

            <div className="text-right">
              <div className="text-xs text-muted">Server-Calculated Total</div>
              <div className="text-2xl font-extrabold text-primary">
                Rs. {draftOrder.quote.totalPkr.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <label htmlFor="gateway-adapter" className="text-xs font-semibold text-muted uppercase">
                Payment Provider
              </label>
              <select
                id="gateway-adapter"
                value={provider}
                onChange={(e) =>
                  setProvider(
                    e.target.value as 'Stripe Secure' | 'JazzCash / EasyPaisa Adapter',
                  )
                }
                className="block w-full rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-text"
              >
                <option value="Stripe Secure">Stripe Secure</option>
                <option value="JazzCash / EasyPaisa Adapter">JazzCash / EasyPaisa Adapter</option>
              </select>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleVerifyCheckout()}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit for Server Verification'}
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 text-xs text-muted">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              Security policy: Jobs are released to the Windows USB Print Agent only after server-side webhook signature verification confirms payment.
            </span>
          </div>
        </section>
      )}

      <section className="grid gap-5 md:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`flex flex-col justify-between rounded-2xl border bg-card p-6 shadow-xs ${
              plan.badge ? 'border-primary ring-1 ring-primary/20' : 'border-border'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-bold text-text">{plan.name}</h2>
                </div>
                {plan.badge && (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                    {plan.badge}
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-2xl font-extrabold text-text">
                  {plan.pricePkr === 0 ? 'Free' : `Rs. ${plan.pricePkr.toLocaleString()}`}
                </span>
                <span className="text-xs text-muted">
                  {plan.period === 'Monthly' ? '/ month' : '• no fixed fee'}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted">{plan.description}</p>

              <ul className="mt-4 space-y-2 text-xs text-text">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6">
              {plan.pricePkr === 0 ? (
                <Link
                  href="/print"
                  className="inline-flex w-full items-center justify-center rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs font-bold text-text transition-colors hover:border-primary hover:text-primary"
                >
                  Start Pay-Per-Print
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSelectPlan(plan)}
                  className="w-full rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-secondary"
                >
                  Choose {plan.name}
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-text">Payment History &amp; Invoices</h2>
            <p className="text-xs text-muted">
              {allTransactions.length} transaction(s) recorded • Total: Rs.{' '}
              {totalAmountPkr.toLocaleString()} PKR
            </p>
          </div>
        </div>

        {allTransactions.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 p-8 text-center">
            <Receipt className="h-9 w-9 text-muted/60" />
            <p className="mt-2 text-sm font-semibold text-text">No payment transactions yet</p>
            <p className="mt-1 text-xs text-muted">
              Submit a document on Print Documents to generate a server-priced order and track verification here.
            </p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-muted uppercase">
                  <th className="py-2.5 pr-3">Transaction</th>
                  <th className="py-2.5 pr-3">Order / Item</th>
                  <th className="py-2.5 pr-3">Provider</th>
                  <th className="py-2.5 pr-3">Amount</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {allTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-text">{tx.id}</td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-text">{tx.orderId}</div>
                      <div className="text-xs text-muted">{tx.planOrDoc}</div>
                    </td>
                    <td className="py-3 pr-3 text-xs text-muted">{tx.provider}</td>
                    <td className="py-3 pr-3 font-semibold text-text">
                      Rs. {tx.amountPkr.toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          tx.status === 'Paid'
                            ? 'bg-success/10 text-success'
                            : 'bg-warning/10 text-warning'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          className="rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-text hover:border-primary"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadReceipt(tx)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Receipt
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

      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sidebar/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="text-base font-bold text-text">Transaction Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Close transaction modal"
                className="rounded-lg p-1 text-muted hover:bg-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Transaction ID</dt>
                <dd className="font-mono font-semibold text-text">{selectedTx.id}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Order ID</dt>
                <dd className="font-mono font-semibold text-text">{selectedTx.orderId}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Reference</dt>
                <dd className="font-mono text-xs text-text">{selectedTx.reference}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Provider</dt>
                <dd className="text-text">{selectedTx.provider}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Amount</dt>
                <dd className="font-bold text-primary">Rs. {selectedTx.amountPkr.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Date</dt>
                <dd className="text-text">{selectedTx.date}</dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadReceipt(selectedTx)}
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
