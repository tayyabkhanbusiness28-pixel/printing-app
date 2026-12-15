'use client';

import { CheckCircle2, Save, Settings2, Wifi } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useWorkspace } from '@/lib/store/workspace-store';

interface SettingsState {
  enabled: boolean;
  autoSendEnabled: boolean;
  manualSendEnabled: boolean;
  requireVerifiedPayment: boolean;
  requireCustomerConsent: boolean;
  maxRetries: number;
  retryDelayMs: number;
  defaultMessage: string;
}

export function WhatsAppSettingsForm() {
  const { pushToast } = useWorkspace();
  const [form, setForm] = useState<SettingsState | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    fetch('/api/whatsapp/settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings) setForm(data.settings);
      })
      .catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch('/api/whatsapp/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Save failed');
      setForm(data.settings);
      pushToast({
        variant: 'success',
        title: 'WhatsApp Settings Saved',
        description: 'Automation, consent, and retry rules updated.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Failed to save settings',
        description: err instanceof Error ? err.message : 'Error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    try {
      const res = await fetch('/api/whatsapp/status', { cache: 'no-store' });
      const data = await res.json();
      pushToast({
        variant: data.serviceOnline ? 'success' : 'warning',
        title: data.serviceOnline ? 'WhatsApp Service Online' : 'WhatsApp Service Offline',
        description: `Status: ${data.connectionStatus} | Queued: ${data.queuedMessages}`,
      });
    } finally {
      setTesting(false);
    }
  }

  if (!form) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading WhatsApp configuration...
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Settings2 className="h-5 w-5 text-primary" />
          <div>
            <h2 className="text-lg font-bold text-text">WhatsApp Admin Configuration</h2>
            <p className="text-xs text-muted">
              Control automatic invoice delivery, consent enforcement, and exponential retry policies.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleTestConnection()}
          disabled={testing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-3.5 py-2 text-xs font-bold text-text hover:border-primary"
        >
          <Wifi className="h-3.5 w-3.5 text-primary" />
          {testing ? 'Testing...' : 'Test Connection'}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { key: 'enabled', label: 'Enable WhatsApp Integration' },
          { key: 'autoSendEnabled', label: 'Automatic Invoice Delivery on Verified Payment' },
          { key: 'manualSendEnabled', label: 'Allow Manual Staff/Admin Invoice Sending' },
          { key: 'requireVerifiedPayment', label: 'Require Server-Verified Paid Status' },
          { key: 'requireCustomerConsent', label: 'Require Explicit Customer WhatsApp Consent' },
        ].map((toggle) => (
          <label
            key={toggle.key}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas/70 px-4 py-3 text-sm font-medium text-text"
          >
            <span>{toggle.label}</span>
            <input
              type="checkbox"
              checked={Boolean(form[toggle.key as keyof SettingsState])}
              onChange={(e) =>
                setForm({ ...form, [toggle.key]: e.target.checked } as SettingsState)
              }
              className="h-4 w-4 accent-primary"
            />
          </label>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="wa-max-retries" className="text-xs font-semibold text-muted uppercase">
            Max Queue Retries
          </label>
          <input
            id="wa-max-retries"
            type="number"
            min={0}
            max={10}
            value={form.maxRetries}
            onChange={(e) => setForm({ ...form, maxRetries: Number(e.target.value) || 0 })}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="wa-retry-delay" className="text-xs font-semibold text-muted uppercase">
            Base Retry Delay (ms)
          </label>
          <input
            id="wa-retry-delay"
            type="number"
            min={500}
            max={60000}
            value={form.retryDelayMs}
            onChange={(e) => setForm({ ...form, retryDelayMs: Number(e.target.value) || 3000 })}
            className="w-full rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="wa-template" className="text-xs font-semibold text-muted uppercase">
          Default Invoice Message Template
        </label>
        <textarea
          id="wa-template"
          rows={10}
          value={form.defaultMessage}
          onChange={(e) => setForm({ ...form, defaultMessage: e.target.value })}
          className="w-full rounded-xl border border-border bg-canvas p-3 font-mono text-xs text-text focus:border-primary focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs text-success font-medium">
          <CheckCircle2 className="h-4 w-4" />
          Template variables: {'{{customerName}}, {{invoiceNumber}}, {{orderId}}, {{totalAmount}}'}
        </span>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-secondary disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>
    </form>
  );
}
