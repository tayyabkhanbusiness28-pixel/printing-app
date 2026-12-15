'use client';

import { CheckCircle2, Plus, ShieldOff, Users } from 'lucide-react';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AdminAuthGate } from '@/components/ui/AdminAuthGate';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { CustomerRecord } from '@/services/whatsapp-repository';

function CustomersManager() {
  const { pushToast } = useWorkspace();
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    whatsappConsent: true,
  });

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/customers', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.customers)) {
        setCustomers(data.customers);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, consentSource: 'admin-desk' }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      pushToast({ variant: 'error', title: 'Error', description: data.error });
      return;
    }
    pushToast({ variant: 'success', title: `Customer ${data.customer.name} added` });
    setForm({ name: '', email: '', phoneNumber: '', whatsappConsent: true });
    setShowAdd(false);
    await loadCustomers();
  }

  async function toggleConsent(cust: CustomerRecord) {
    if (!cust.phoneNumber) {
      pushToast({
        variant: 'warning',
        title: 'Phone required',
        description: 'Customer needs a WhatsApp phone number to opt in.',
      });
      return;
    }
    const res = await fetch(`/api/customers/${encodeURIComponent(cust.customerId)}/consent`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: cust.phoneNumber,
        whatsappConsent: !cust.whatsappConsent,
        consentSource: 'admin-portal',
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      pushToast({
        variant: 'success',
        title: `Consent ${data.customer.whatsappConsent ? 'Enabled' : 'Revoked'}`,
        description: cust.name,
      });
      await loadCustomers();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">
            Customers &amp; WhatsApp Consent
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage customer WhatsApp numbers, explicit opt-in consent, and manual invoice dispatches.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/invoices"
            className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold text-text hover:border-primary"
          >
            Open Invoices
          </Link>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-secondary"
          >
            <Plus className="h-4 w-4" />
            Add Customer
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => void handleAddCustomer(e)}
          className="grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-xs sm:grid-cols-3"
        >
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
          <input
            type="text"
            required
            placeholder="WhatsApp (e.g. 923001234567)"
            value={form.phoneNumber}
            onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
            className="rounded-xl border border-border bg-canvas px-3 py-2 text-sm text-text"
          />
          <label className="flex items-center gap-2 text-xs font-medium text-text sm:col-span-2">
            <input
              type="checkbox"
              checked={form.whatsappConsent}
              onChange={(e) => setForm({ ...form, whatsappConsent: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>Customer consented to receive SmartPrint Pro PDF bills on WhatsApp</span>
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-secondary"
            >
              Save Customer
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        {loading ? (
          <div className="py-8 text-center text-sm text-muted">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-canvas/50 p-10 text-center">
            <Users className="h-9 w-9 text-muted/60" />
            <p className="mt-2 text-sm font-semibold text-text">No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-muted uppercase">
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5 pr-3">WhatsApp Number</th>
                  <th className="py-2.5 pr-3">Consent</th>
                  <th className="py-2.5 pr-3">Source / Date</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.customerId} className="hover:bg-canvas/50">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-text">{c.name}</div>
                      <div className="text-xs text-muted">{c.email}</div>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-muted">{c.role}</td>
                    <td className="py-3 pr-3 font-mono text-xs text-text">
                      {c.phoneNumber || '—'}
                    </td>
                    <td className="py-3 pr-3">
                      {c.whatsappConsent && !c.revokedAt ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                          <CheckCircle2 className="h-3 w-3" />
                          Opted In
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 text-xs font-semibold text-muted border border-border">
                          <ShieldOff className="h-3 w-3" />
                          No Consent
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs text-muted">
                      {c.consentSource || '—'}
                      {c.consentDate ? ` (${new Date(c.consentDate).toLocaleDateString()})` : ''}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void toggleConsent(c)}
                        className="rounded-lg border border-border bg-canvas px-3 py-1 text-xs font-semibold text-text hover:border-primary"
                      >
                        {c.whatsappConsent ? 'Revoke Consent' : 'Grant Consent'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <AdminAuthGate title="Customer Consent Directory">
      {() => <CustomersManager />}
    </AdminAuthGate>
  );
}
