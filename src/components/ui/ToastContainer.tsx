'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkspace } from '@/lib/store/workspace-store';

export function ToastContainer() {
  const { toasts, dismissToast } = useWorkspace();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.variant === 'success'
              ? CheckCircle2
              : t.variant === 'error' || t.variant === 'warning'
                ? AlertCircle
                : Info;
          const accent =
            t.variant === 'success'
              ? 'border-success/40 text-success'
              : t.variant === 'error'
                ? 'border-danger/40 text-danger'
                : t.variant === 'warning'
                  ? 'border-warning/40 text-warning'
                  : 'border-primary/40 text-primary';

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-lg ${accent}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text">{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-muted">{t.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="rounded p-0.5 text-muted hover:bg-canvas hover:text-text"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
