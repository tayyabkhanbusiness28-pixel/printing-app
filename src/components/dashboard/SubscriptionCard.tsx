'use client';

import { Calendar, CheckCircle2, CreditCard, Crown } from 'lucide-react';
import Link from 'next/link';
import type { SubscriptionInfo } from '@/types/smartprint';

export function SubscriptionCard({ subscription }: { subscription: SubscriptionInfo | null }) {
  const hasActive = Boolean(subscription?.hasActiveSubscription);

  return (
    <section className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-text">Subscription Status</h2>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              hasActive
                ? 'bg-success/10 text-success'
                : 'border border-border bg-canvas text-muted'
            }`}
          >
            {hasActive && <CheckCircle2 className="h-3 w-3" />}
            {subscription?.status || 'Not Subscribed'}
          </span>
        </div>

        <div className="rounded-xl border border-border bg-canvas/70 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted">Current Plan</div>
              <div className="text-base font-bold text-text">
                {subscription?.planName || 'Pay-Per-Print (Standard)'}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <span className="flex items-center gap-2 text-muted">
              <CreditCard className="h-4 w-4" />
              Payment Status
            </span>
            <span className="font-semibold text-success">
              {subscription?.paymentMethod || 'Online Payment Active'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <span className="flex items-center gap-2 text-muted">
              <Calendar className="h-4 w-4" />
              Next Billing Date
            </span>
            <span className="font-semibold text-text">
              {subscription?.nextBillingDate || 'No scheduled billing'}
            </span>
          </div>
        </div>

        {subscription?.note && (
          <p className="text-xs leading-relaxed text-muted">{subscription.note}</p>
        )}
      </div>

      <div className="mt-5">
        <Link
          href="/payments"
          className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-secondary"
        >
          Manage Subscription
        </Link>
      </div>
    </section>
  );
}
