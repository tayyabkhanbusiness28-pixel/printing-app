'use client';

import dynamic from 'next/dynamic';
import { CreditCard, Laptop, Printer, ShieldCheck } from 'lucide-react';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { PrintActivityItem, SubscriptionInfo, SystemStatusResponse } from '@/types/smartprint';
import { DashboardCard } from './DashboardCard';
import { HeroBanner } from './HeroBanner';
import { QuickActions } from './QuickActions';
import { WelcomeHeader } from './WelcomeHeader';

const RecentActivity = dynamic(
  () => import('./RecentActivity').then((m) => m.RecentActivity),
  {
    loading: () => (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading recent activity...
      </div>
    ),
  },
);

const SubscriptionCard = dynamic(
  () => import('./SubscriptionCard').then((m) => m.SubscriptionCard),
  {
    loading: () => (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading subscription status...
      </div>
    ),
  },
);

export function DashboardView() {
  const { sessionOrders } = useWorkspace();
  const [status, setStatus] = useState<SystemStatusResponse | null>(null);
  const [dbActivity, setDbActivity] = useState<PrintActivityItem[]>([]);
  const [databaseEnabled, setDatabaseEnabled] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/system/status', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/activity', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sysData, actData]) => {
        if (!active) return;
        if (sysData) setStatus(sysData);
        if (actData) {
          setDbActivity(Array.isArray(actData.items) ? actData.items : []);
          setDatabaseEnabled(Boolean(actData.databaseEnabled));
          setSubscription(actData.subscription || null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const mergedActivity = useMemo(() => {
    const byId = new Map<string, PrintActivityItem>();
    for (const item of [...dbActivity, ...sessionOrders]) {
      byId.set(item.orderId, item);
    }
    return Array.from(byId.values());
  }, [sessionOrders, dbActivity]);

  const printerTone =
    status?.printer?.status === 'Ready'
      ? 'success'
      : status?.printer?.status === 'Error'
        ? 'danger'
        : 'warning';

  return (
    <div className="space-y-6">
      <WelcomeHeader status={status} />

      {/* Four Dashboard Statistics Cards in One Row */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardCard
          title="Printer Connection"
          primaryValue={status?.printer?.connectionLabel || 'USB'}
          secondaryLabel={status ? status.printer.status : 'Checking...'}
          tone={printerTone}
          icon={Printer}
        />
        <DashboardCard
          title="Payment Method"
          primaryValue="Online"
          secondaryLabel={status?.payment?.providerName || 'Stripe Secure'}
          tone="success"
          icon={CreditCard}
        />
        <DashboardCard
          title="Access Level"
          primaryValue={status?.access?.level || 'Both'}
          secondaryLabel={status ? status.access.roles.join(' & ') : 'User & Admin'}
          tone="primary"
          icon={ShieldCheck}
        />
        <DashboardCard
          title="Operating System"
          primaryValue={status?.os?.name || 'Windows'}
          secondaryLabel={status?.os?.windowsCompatible ? 'Supported' : 'Check OS'}
          tone="success"
          icon={Laptop}
        />
      </section>

      {/* Main Hero Section (Left) + Quick Actions Panel (Right) */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <HeroBanner />
        </div>
        <div>
          <QuickActions />
        </div>
      </section>

      {/* Lazy-Loaded Recent Activity & Subscription Status */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
                Loading activity...
              </div>
            }
          >
            <RecentActivity items={mergedActivity} databaseEnabled={databaseEnabled} />
          </Suspense>
        </div>
        <div>
          <Suspense
            fallback={
              <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
                Loading subscription...
              </div>
            }
          >
            <SubscriptionCard subscription={subscription} />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
