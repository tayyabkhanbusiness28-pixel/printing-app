import { CheckCircle2, Layers, Monitor, ShieldCheck, Usb } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

const PHASES = [
  { phase: 'Phase 1', title: 'Windows Desktop Next.js Frontend', status: 'Active' },
  { phase: 'Phase 2', title: 'MongoDB, Mongoose & HTTP-Only Auth', status: 'Scheduled' },
  { phase: 'Phase 3', title: 'Server Upload, Parsing & Pricing', status: 'Scheduled' },
  { phase: 'Phase 4', title: 'Server-Verified Online Payment Gateway', status: 'Scheduled' },
  { phase: 'Phase 5', title: 'Windows USB SmartPrint Agent', status: 'Scheduled' },
  { phase: 'Phase 6', title: 'Admin Dashboard & Recharts Analytics', status: 'Scheduled' },
  { phase: 'Phase 7', title: 'Security Hardening, Testing & Deployment', status: 'Scheduled' },
];

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-6 shadow-xs">
        <BrandLogo />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">About SmartPrint Pro</h1>
          <p className="text-sm text-muted">
            Print Smart. Work Better. — Modern Windows desktop-inspired print management platform.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <Monitor className="h-5 w-5 text-primary" />
          <h2 className="mt-3 text-base font-bold text-text">Windows 10 / 11 Compatible</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Built with a Windows 11 desktop layout and wrapper-aware window controls for Electron or Tauri deployments.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <Usb className="h-5 w-5 text-primary" />
          <h2 className="mt-3 text-base font-bold text-text">Hardware-Honest Spooler</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Distinguishes spooler submission from physical completion and never fakes printer readiness when offline.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <ShieldCheck className="h-5 w-5 text-success" />
          <h2 className="mt-3 text-base font-bold text-text">Server-Verified Pricing &amp; CSP</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            PKR quotes compute server-side, payments require webhook verification, and strict HTTP security headers protect every route.
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <h2 className="text-lg font-bold text-text">7-Phase Architecture Roadmap</h2>
        </div>
        <div className="mt-4 divide-y divide-border">
          {PHASES.map((item) => (
            <div key={item.phase} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold text-primary">{item.phase}</span>
                <span className="font-medium text-text">{item.title}</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  item.status === 'Active'
                    ? 'bg-success/10 text-success'
                    : 'border border-border bg-canvas text-muted'
                }`}
              >
                {item.status === 'Active' && <CheckCircle2 className="h-3 w-3" />}
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
