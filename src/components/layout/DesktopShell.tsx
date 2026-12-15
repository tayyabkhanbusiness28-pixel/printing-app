'use client';

import { Menu } from 'lucide-react';
import React, { useState } from 'react';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AppSidebar } from './AppSidebar';
import { MobileSidebar } from './MobileSidebar';

export function DesktopShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas text-text">
      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <AppSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile-only drawer trigger (hidden on desktop where Sidebar is visible) */}
        <div className="flex items-center px-4 pt-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-text shadow-xs hover:border-primary"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
