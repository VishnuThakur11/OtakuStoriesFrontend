'use client';

import {
  ArrowUpRight,
  BookOpen,
  Feather,
  Film,
  Image as ImageIcon,
  LogOut,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';

interface AdminShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/admin', label: 'Novels', icon: Feather, exact: true },
  { href: '/admin/novels/new', label: 'New Edition', icon: Plus, exact: true },
  { href: '/admin/videos', label: 'Videos', icon: Film, exact: false },
  { href: '/admin/users', label: 'Users & Watchers', icon: Users, exact: false },
  { href: '/admin/media', label: 'Media Assets', icon: ImageIcon, exact: false },
];

export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || '/admin')}`);
    } else if (user.role !== 'admin') {
      router.replace('/');
    }
  }, [loading, user, pathname, router]);

  if (loading || !user || user.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--text-muted)]">
        Verifying studio access...
      </div>
    );
  }

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    router.push('/');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--surface-page)]">
      {/* Studio Sidebar & Responsive Mobile Top Bar */}
      <aside className="border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--surface-card)] lg:w-64 lg:shrink-0 flex flex-col justify-between">
        <div>
          <div className="flex h-16 items-center justify-between px-4 sm:px-5 border-b border-[var(--border-subtle)]">
            <Link href="/admin" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md gold-button-gradient">
                <BookOpen className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display text-lg font-bold leading-none">Otaku Story</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                  Editorial Studio
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((p) => !p)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close studio menu' : 'Open studio menu'}
              className="inline-flex lg:hidden items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>Menu</span>
            </button>
          </div>

          {/* Desktop Sidebar Nav */}
          <nav aria-label="Studio navigation" className="hidden lg:flex lg:flex-col gap-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'gold-button-gradient font-semibold shadow-xs'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Mobile Expandable Drawer Nav */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-[var(--border-subtle)] bg-[var(--surface-page)] px-4 py-4 space-y-3">
              <nav aria-label="Mobile studio navigation" className="grid grid-cols-2 gap-2">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'gold-button-gradient shadow-xs'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
                >
                  <span>Storefront</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </Link>
              </nav>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{user.name}</p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="hidden lg:block border-t border-[var(--border-subtle)] p-4 space-y-3">
          <Link
            href="/"
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--surface-elevated)] transition-colors"
          >
            <span>Open Storefront</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </Link>

          <div className="flex items-center justify-between px-1">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{user.name}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Studio Content */}
      <div className="flex-1 min-w-0">
        <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/70 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-sm text-[var(--text-muted)]">{subtitle}</p>
              )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">{children}</div>
      </div>
    </div>
  );
}
