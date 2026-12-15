'use client';

import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

interface StatusCardProps {
  title: string;
  primaryValue: string;
  secondaryLabel: string;
  tone?: 'success' | 'neutral' | 'warning' | 'danger' | 'primary';
  icon: LucideIcon;
}

const TONE_MAP = {
  success: 'bg-success/10 text-success border-success/25',
  primary: 'bg-primary/10 text-primary border-primary/25',
  warning: 'bg-warning/10 text-warning border-warning/25',
  danger: 'bg-danger/10 text-danger border-danger/25',
  neutral: 'bg-canvas text-muted border-border',
};

export function StatusCard({
  title,
  primaryValue,
  secondaryLabel,
  tone = 'neutral',
  icon: Icon,
}: StatusCardProps) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16 }}
      className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-md"
    >
      <div className="min-w-0 space-y-1.5">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</p>
        <p className="truncate text-xl font-bold text-text">{primaryValue}</p>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONE_MAP[tone]}`}
        >
          {secondaryLabel}
        </span>
      </div>
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
    </motion.div>
  );
}
