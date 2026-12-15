'use client';

import { motion } from 'framer-motion';
import { ArrowUpRight, Clock, Crown, FileUp, UserCog } from 'lucide-react';
import Link from 'next/link';

const ACTIONS = [
  {
    label: 'Print a Document',
    desc: 'Upload PDF, DOCX or images',
    href: '/print',
    icon: FileUp,
    primary: true,
  },
  {
    label: 'View Print History',
    desc: 'Orders, status & receipts',
    href: '/history',
    icon: Clock,
    primary: false,
  },
  {
    label: 'Manage Account',
    desc: 'Profile & printer defaults',
    href: '/settings',
    icon: UserCog,
    primary: false,
  },
  {
    label: 'Upgrade Plan',
    desc: 'Plans & online billing',
    href: '/payments',
    icon: Crown,
    primary: false,
  },
];

export function QuickActions() {
  return (
    <section className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div>
        <h2 className="text-lg font-bold text-text">Quick Actions</h2>
        <p className="mt-0.5 text-xs text-muted">Direct shortcuts to core workflows</p>
      </div>

      <div className="mt-4 space-y-2.5">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link key={action.href} href={action.href} className="block">
              <motion.div
                whileHover={{ x: 3 }}
                transition={{ duration: 0.14 }}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                  action.primary
                    ? 'border-primary/25 bg-primary/5 hover:bg-primary/10'
                    : 'border-border bg-canvas/50 hover:border-primary/30 hover:bg-canvas'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      action.primary ? 'bg-primary text-white' : 'bg-card text-primary border border-border'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-text">{action.label}</div>
                    <div className="truncate text-[11px] text-muted">{action.desc}</div>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted" />
              </motion.div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
