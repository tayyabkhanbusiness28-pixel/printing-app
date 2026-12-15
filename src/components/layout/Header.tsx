'use client';

import { LogIn, Menu, Minus, Square, Wifi, WifiOff, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useWorkspace } from '@/lib/store/workspace-store';
import type { SystemStatusResponse } from '@/types/smartprint';

interface DesktopBridge {
  minimize?: () => void;
  maximize?: () => void;
  close?: () => void;
}

declare global {
  interface Window {
    electronAPI?: DesktopBridge;
    __TAURI__?: unknown;
  }
}

export function Header({
  status,
  onOpenMobileNav,
}: {
  status: SystemStatusResponse | null;
  onOpenMobileNav: () => void;
}) {
  const { pushToast } = useWorkspace();
  const [desktopMode, setDesktopMode] = useState<'Browser' | 'Electron' | 'Tauri'>('Browser');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.electronAPI) setDesktopMode('Electron');
    else if (window.__TAURI__) setDesktopMode('Tauri');
    else setDesktopMode('Browser');
  }, []);

  function handleWindowAction(action: 'minimize' | 'maximize' | 'close') {
    if (desktopMode === 'Electron' && window.electronAPI?.[action]) {
      window.electronAPI[action]?.();
      return;
    }
    pushToast({
      variant: 'info',
      title: 'Browser Desktop Mode',
      description: `Window ${action} is only executed inside the Electron or Tauri desktop shell.`,
    });
  }

  const isConnected = Boolean(status?.ok);
  const isPrinterReady = Boolean(status?.printer?.connected);

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-card/95 px-3 backdrop-blur sm:px-5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas text-text hover:bg-primary/5 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <BrandLogo size="sm" />
        <span className="text-sm font-bold tracking-tight text-text">SmartPrint Pro</span>
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            isConnected
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-border bg-canvas text-muted'
          }`}
          title={status?.printer?.detail || 'Checking connection...'}
        >
          {isConnected ? (
            <Wifi className="h-3.5 w-3.5 text-success" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-muted" />
          )}
          <span className="hidden sm:inline">
            {isConnected ? (isPrinterReady ? 'Connected (USB)' : 'Connected') : 'Connecting...'}
          </span>
        </div>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-text transition-colors hover:border-primary hover:text-primary"
        >
          <LogIn className="h-3.5 w-3.5 text-primary" />
          <span>Sign In</span>
        </Link>

        {/* Windows Desktop Window Controls */}
        <div className="flex items-center gap-1 border-l border-border pl-2">
          <button
            type="button"
            onClick={() => handleWindowAction('minimize')}
            aria-label="Minimize window"
            title={desktopMode === 'Browser' ? 'Desktop wrapper control (Browser mode)' : 'Minimize'}
            className="flex h-7 w-7 items-center justify-center rounded text-muted transition-colors hover:bg-canvas hover:text-text"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleWindowAction('maximize')}
            aria-label="Maximize window"
            title={desktopMode === 'Browser' ? 'Desktop wrapper control (Browser mode)' : 'Maximize'}
            className="flex h-7 w-7 items-center justify-center rounded text-muted transition-colors hover:bg-canvas hover:text-text"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => handleWindowAction('close')}
            aria-label="Close window"
            title={desktopMode === 'Browser' ? 'Desktop wrapper control (Browser mode)' : 'Close'}
            className="flex h-7 w-7 items-center justify-center rounded text-muted transition-colors hover:bg-danger hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
