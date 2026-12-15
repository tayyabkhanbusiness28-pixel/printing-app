'use client';

import { LogOut, ShieldCheck } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AnimatedAuthCard } from '@/components/auth/AnimatedAuthCard';
import { useWorkspace } from '@/lib/store/workspace-store';

export interface SessionUser {
  userId: string;
  customerId: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
}

export function AdminAuthGate({
  title,
  children,
}: {
  title: string;
  children: (session: SessionUser) => React.ReactNode;
}) {
  const { pushToast } = useWorkspace();
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      const data = await res.json();
      setSession(data.session || null);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setSession(null);
    pushToast({ variant: 'info', title: 'Signed out' });
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-sm text-muted">
        Verifying administrator session...
      </div>
    );
  }

  if (!session || session.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl bg-[#09090E] p-6 sm:p-10">
        {session && session.role !== 'admin' && (
          <div className="mb-4 max-w-[430px] rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            Signed in as customer ({session.email}). Sign in with an administrator account to access {title}.
          </div>
        )}
        <AnimatedAuthCard
          initialMode="login"
          embedded
          onAuthenticated={() => void loadSession()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-success">
          <ShieldCheck className="h-4 w-4" />
          <span>Admin Session: {session.name} ({session.email})</span>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 font-semibold text-muted hover:text-text"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
      {children(session)}
    </div>
  );
}
