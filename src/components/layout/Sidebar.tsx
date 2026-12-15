'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileUp,
  Info,
  LayoutDashboard,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface NavSubItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  children?: NavSubItem[];
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    id: 'printing',
    href: '/print',
    label: 'Print Documents',
    icon: FileUp,
    children: [
      { href: '/print', label: 'New Print Job', icon: FileUp },
      { href: '/history', label: 'Print History', icon: Clock },
    ],
  },
  {
    id: 'billing',
    href: '/payments',
    label: 'Payment & Plans',
    icon: CreditCard,
    children: [
      { href: '/payments', label: 'Plans & Checkout', icon: CreditCard },
      { href: '/invoices', label: 'PDF Invoices', icon: FileSpreadsheet },
    ],
  },
  {
    id: 'whatsapp',
    href: '/whatsapp',
    label: 'WhatsApp Hub',
    icon: MessageSquare,
    badge: 'Baileys',
    children: [
      { href: '/whatsapp', label: 'QR & Messages', icon: MessageSquare },
      { href: '/customers', label: 'Customers & Consent', icon: Users },
    ],
  },
  { id: 'settings', href: '/settings', label: 'Settings', icon: Settings },
  { id: 'about', href: '/about', label: 'About', icon: Info },
];

function WindowsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M2 3.5L10.5 2.3V11.2H2V3.5ZM11.7 2.1L22 0.7V11.2H11.7V2.1ZM2 12.4H10.5V21.5L2 20.3V12.4ZM11.7 12.4H22V23L11.7 21.6V12.4Z" />
    </svg>
  );
}

export function SidebarContent({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const [search, setSearch] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    printing: true,
    billing: true,
    whatsapp: true,
  });
  const [sessionUser, setSessionUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.session) {
          setSessionUser({ name: data.session.name, role: data.session.role });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SIDEBAR_NAV_ITEMS;
    return SIDEBAR_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.children?.some((c) => c.label.toLowerCase().includes(q)),
    );
  }, [search]);

  function isItemActive(item: NavItem): boolean {
    if (pathname === item.href) return true;
    if (item.id === 'dashboard' && pathname === '/') return true;
    return Boolean(item.children?.some((c) => pathname === c.href));
  }

  function toggleGroup(id: string) {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="relative flex h-full flex-col justify-between overflow-visible bg-gradient-to-b from-sidebar via-[#0E172A] to-[#0A1120] px-3 py-4 text-white select-none">
      {/* Subtle Top Blue Radial Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-40 w-full bg-gradient-to-b from-primary/20 to-transparent"
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {/* Brand Row + Collapse Toggle */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } gap-2 px-1 py-1`}
        >
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-95"
          >
            <BrandLogo size={collapsed ? 'sm' : 'md'} />
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                className="min-w-0"
              >
                <div className="truncate text-base font-bold tracking-tight text-white">
                  SmartPrint Pro
                </div>
                <div className="truncate text-[11px] font-medium text-slate-300/80">
                  Print Smart. Work Better.
                </div>
              </motion.div>
            )}
          </Link>

          {onToggleCollapse && !collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Expand button when collapsed */}
        {onToggleCollapse && collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mx-auto mt-3 flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-primary hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {/* Sidebar Search Pill (Expanded Only) */}
        {!collapsed && (
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              aria-label="Search sidebar navigation"
              className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-2 pr-3 pl-8 text-xs text-white placeholder:text-slate-400 transition-colors focus:border-secondary/60 focus:bg-white/10 focus:outline-none"
            />
          </div>
        )}

        <div className="my-3.5 h-px bg-white/10" />

        {/* Navigation Links with V11 Active Pill & Tree Sub-Items */}
        <nav
          aria-label="Main Navigation"
          className={`flex-1 space-y-1.5 ${collapsed ? 'overflow-visible' : 'overflow-y-auto pr-0.5'}`}
        >
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            const hasChildren = Boolean(item.children?.length);
            const groupOpen = Boolean(openGroups[item.id]);

            return (
              <div
                key={item.id}
                className="relative"
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <div className="relative flex items-center">
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`relative flex w-full items-center ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-2xl text-sm font-medium transition-colors`}
                  >
                    {/* V11 Animated Active White Pill with LayoutId */}
                    {active && (
                      <motion.span
                        layoutId="smartprint-v11-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-2xl bg-white shadow-[0_6px_20px_rgba(8,102,245,0.28)]"
                      />
                    )}

                    <span
                      className={`relative z-10 flex min-w-0 items-center gap-3 ${
                        active ? 'font-bold text-sidebar' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-primary' : 'text-slate-300'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {!collapsed && item.badge && !hasChildren && (
                      <span
                        className={`relative z-10 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active
                            ? 'bg-primary/15 text-primary'
                            : 'bg-white/10 text-secondary'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>

                  {/* Sub-tree chevron button */}
                  {!collapsed && hasChildren && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(item.id)}
                      aria-label={`Toggle ${item.label} submenu`}
                      className={`relative z-10 -ml-8 mr-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        active
                          ? 'text-sidebar hover:bg-sidebar/10'
                          : 'text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          groupOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* V11 Floating Tooltip When Collapsed */}
                <AnimatePresence>
                  {collapsed && hoveredId === item.id && (
                    <motion.div
                      initial={{ opacity: 0, x: -6, scale: 0.96 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -4, scale: 0.96 }}
                      transition={{ duration: 0.14 }}
                      className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-xl border border-white/15 bg-sidebar px-3 py-1.5 text-xs font-semibold text-white shadow-xl"
                    >
                      {item.label}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* V11 Collapsible Sub-Navigation Tree */}
                <AnimatePresence initial={false}>
                  {!collapsed && hasChildren && (groupOpen || search.trim().length > 0) && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="mt-1 ml-5 space-y-0.5 overflow-hidden border-l border-white/15 pl-3"
                    >
                      {item.children?.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = pathname === sub.href;
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={onNavigate}
                            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              subActive
                                ? 'bg-primary/25 font-semibold text-white'
                                : 'text-slate-400 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <SubIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{sub.label}</span>
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Bottom V11 Upgrade / Windows Compatible Card + User Footer */}
      <div className="relative z-10 mt-4 space-y-2.5">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Link
              href="/payments"
              title="Upgrade Plan"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-secondary hover:bg-primary hover:text-white"
            >
              <Sparkles className="h-4 w-4" />
            </Link>
            <Link
              href={sessionUser ? '/settings' : '/login'}
              title={sessionUser ? sessionUser.name : 'Sign In'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-bold text-white"
            >
              {sessionUser ? sessionUser.name.slice(0, 2).toUpperCase() : <User className="h-4 w-4" />}
            </Link>
          </div>
        ) : (
          <>
            {/* Windows Compatible & Quick Plan Card */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/25 text-secondary">
                    <WindowsIcon />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">Windows Compatible</p>
                    <p className="truncate text-[10px] text-slate-300/80">Windows 10 / 11 Desktop</p>
                  </div>
                </div>
                <Link
                  href="/payments"
                  onClick={onNavigate}
                  className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-sidebar transition-colors hover:bg-blue-50"
                >
                  Plans
                </Link>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-400">
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span>USB Agent &amp; Baileys Ready</span>
              </div>
            </div>

            {/* User Profile Pill */}
            <Link
              href={sessionUser ? '/settings' : '/login'}
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 transition-colors hover:bg-white/10"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-xs font-bold text-white">
                {sessionUser ? sessionUser.name.slice(0, 2).toUpperCase() : 'SP'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-white">
                  {sessionUser ? sessionUser.name : 'Sign in to SmartPrint'}
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {sessionUser ? `Role: ${sessionUser.role}` : 'Click to open login'}
                </div>
              </div>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 264 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      className="relative z-20 hidden shrink-0 border-r border-slate-800/60 bg-sidebar lg:block"
    >
      <div className="sticky top-0 h-screen">
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
        />
      </div>
    </motion.aside>
  );
}
