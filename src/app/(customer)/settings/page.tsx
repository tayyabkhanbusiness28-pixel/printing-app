'use client';

import { Activity, RefreshCw, Save, ShieldCheck, UserCog } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';
import { UserSettingsFormSchema } from '@/lib/validations/print';
import type { SystemStatusResponse } from '@/types/smartprint';

export default function SettingsPage() {
  const { userSettings, updateUserSettings, pushToast } = useWorkspace();
  const [form, setForm] = useState(userSettings);
  const [status, setStatus] = useState<SystemStatusResponse | null>(null);
  const [envHealth, setEnvHealth] = useState<Record<string, unknown> | null>(null);
  const [probing, setProbing] = useState(false);

  async function runDiagnostics() {
    setProbing(true);
    try {
      const [sysRes, envRes] = await Promise.all([
        fetch('/api/system/status', { cache: 'no-store' }),
        fetch('/api/env/health', { cache: 'no-store' }),
      ]);
      if (sysRes.ok) setStatus(await sysRes.json());
      if (envRes.ok) setEnvHealth(await envRes.json());
    } finally {
      setProbing(false);
    }
  }

  useEffect(() => {
    void runDiagnostics();
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsed = UserSettingsFormSchema.safeParse(form);
    if (!parsed.success) {
      pushToast({
        variant: 'error',
        title: 'Validation Error',
        description: parsed.error.issues[0]?.message || 'Check your inputs',
      });
      return;
    }
    updateUserSettings(parsed.data);
    pushToast({
      variant: 'success',
      title: 'Preferences Saved',
      description: 'Default print and account settings updated for this workspace.',
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Configure account preferences, default print settings, and inspect live system diagnostics.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Account & Default Print Preferences */}
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-2"
        >
          <div className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-bold text-text">Account &amp; Print Defaults</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="full-name" className="text-xs font-semibold text-muted uppercase">
                Full Name
              </label>
              <input
                id="full-name"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold text-muted uppercase">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="def-color" className="text-xs font-semibold text-muted uppercase">
                Default Color
              </label>
              <select
                id="def-color"
                value={form.defaultColorMode}
                onChange={(e) =>
                  setForm({ ...form, defaultColorMode: e.target.value as 'bw' | 'color' })
                }
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
              >
                <option value="bw">Black &amp; White</option>
                <option value="color">Color</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="def-paper" className="text-xs font-semibold text-muted uppercase">
                Default Paper
              </label>
              <select
                id="def-paper"
                value={form.defaultPaperSize}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultPaperSize: e.target.value as 'A4' | 'A3' | 'Letter',
                  })
                }
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
              >
                <option value="A4">A4</option>
                <option value="A3">A3</option>
                <option value="Letter">Letter</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="def-duplex" className="text-xs font-semibold text-muted uppercase">
                Default Sides
              </label>
              <select
                id="def-duplex"
                value={form.defaultDuplex}
                onChange={(e) =>
                  setForm({ ...form, defaultDuplex: e.target.value as 'single' | 'double' })
                }
                className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
              >
                <option value="single">Single-sided</option>
                <option value="double">Double-sided</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-text">
            <input
              type="checkbox"
              checked={form.notifyOnSpoolerError}
              onChange={(e) => setForm({ ...form, notifyOnSpoolerError: e.target.checked })}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>Show notifications when the Windows USB spooler reports an offline/error status</span>
          </label>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-secondary"
          >
            <Save className="h-4 w-4" />
            Save Preferences
          </button>
        </form>

        {/* System & Telemetry Probe */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="text-base font-bold text-text">Live Diagnostics</h2>
            </div>
            <button
              type="button"
              onClick={() => void runDiagnostics()}
              disabled={probing}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-text hover:border-primary"
            >
              <RefreshCw className={`h-3 w-3 ${probing ? 'animate-spin' : ''}`} />
              Probe
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl border border-border bg-canvas p-3">
              <div className="font-semibold text-muted uppercase">Printer Agent</div>
              <div className="mt-1 font-bold text-text">
                {status?.printer?.status || 'Checking...'}
              </div>
              <div className="mt-0.5 text-muted">{status?.printer?.detail}</div>
            </div>

            <div className="rounded-xl border border-border bg-canvas p-3">
              <div className="font-semibold text-muted uppercase">Database State</div>
              <div className="mt-1 font-bold text-text">
                {status?.database?.connected ? 'Connected' : 'Phase 1 UI Mode'}
              </div>
              <div className="mt-0.5 text-muted">{status?.database?.phase}</div>
            </div>

            <div className="rounded-xl border border-border bg-canvas p-3">
              <div className="flex items-center gap-1.5 font-semibold text-success">
                <ShieldCheck className="h-3.5 w-3.5" />
                Mini-LLM Telemetry
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                Connectors: {Array.isArray(envHealth?.connectors) ? envHealth.connectors.length : '—'} | Status:{' '}
                {String(envHealth?.status || 'probing')}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
