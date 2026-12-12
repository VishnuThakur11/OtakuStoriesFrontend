'use client';

import {
  BookOpen,
  Feather,
  LogOut,
  Menu,
  Search,
  Upload,
  Users,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLiteMode } from '@/components/providers/LiteModeProvider';

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const { liteMode, toggleLiteMode } = useLiteMode();
  const pathname = usePathname();
  const router = useRouter();
  const [navSearch, setNavSearch] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    router.push('/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = navSearch.trim();
    setMobileOpen(false);
    router.push(q ? `/?q=${encodeURIComponent(q)}#videos` : '/#videos');
  };

  if (pathname.startsWith('/read/') || pathname.includes('/read/') || pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-900/10 bg-[#faf6f0]/95 backdrop-blur-xl text-[#1f1a17]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
        {/* Editorial Serif Wordmark */}
        <Link href="/" className="group flex items-baseline gap-1.5 shrink-0">
          <span className="font-display text-xl sm:text-2xl font-bold tracking-[0.06em] text-[#1f1a17]">
            OTAKU STORY
          </span>
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-xs bg-[#b91c1c] translate-y-[-8px] sm:translate-y-[-10px]"
          />
        </Link>

        {/* Center Editorial Links (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-stone-600"
        >
          <Link
            href="/"
            className={`transition-colors hover:text-[#1f1a17] ${
              pathname === '/' ? 'text-[#1f1a17] font-semibold' : ''
            }`}
          >
            Library
          </Link>
          <Link href="/#videos" className="transition-colors hover:text-[#1f1a17]">
            Videos
          </Link>
          <Link href="/#novels-manga" className="transition-colors hover:text-[#1f1a17]">
            Novels &amp; Manga
          </Link>
          <Link href="/series/crescent-moon-ink-academy" className="transition-colors hover:text-[#1f1a17]">
            Featured
          </Link>

          {user?.role === 'admin' && (
            <>
              <Link
                href="/upload"
                className="inline-flex items-center gap-1 text-[#9a3412] font-semibold hover:underline"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload</span>
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 text-stone-700 hover:text-[#1f1a17]"
              >
                <Feather className="h-3.5 w-3.5" />
                <span>Studio</span>
              </Link>
              <Link
                href="/admin/users"
                className="inline-flex items-center gap-1 text-stone-700 hover:text-[#1f1a17]"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Users</span>
              </Link>
            </>
          )}
        </nav>

        {/* Right: Pill Search + Lite Toggle + Vault / Mobile Drawer Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          <form onSubmit={handleSearchSubmit} className="relative hidden lg:block w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search..."
              aria-label="Search videos and novels"
              className="w-full rounded-full border border-stone-900/15 bg-white/80 pl-8 pr-3 py-1.5 text-xs text-[#1f1a17] placeholder:text-stone-400 outline-none focus:border-stone-900/40"
            />
          </form>

          <button
            type="button"
            onClick={toggleLiteMode}
            aria-pressed={liteMode}
            title={liteMode ? 'Lite Mode ON (low battery / fast 2D)' : 'Switch to Lite Mode'}
            className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              liteMode
                ? 'border-emerald-500/40 bg-emerald-50 text-emerald-700'
                : 'border-stone-900/15 bg-white/75 text-stone-700 hover:border-stone-900/40'
            }`}
          >
            {liteMode ? <Zap className="h-3 w-3" /> : <ZapOff className="h-3 w-3" />}
            <span>{liteMode ? 'Lite' : '3D'}</span>
          </button>

          {!loading && (
            <>
              {user ? (
                <div className="hidden md:flex items-center gap-2">
                  <Link
                    href={user.role === 'admin' ? '/admin' : '/#novels-manga'}
                    className="inline-flex items-center gap-2 rounded-full border border-stone-900/15 bg-white/80 px-3 py-1 text-xs"
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1f1a17] text-[10px] font-bold text-[#faf6f0]">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-semibold text-[#1f1a17]">{user.name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className="inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white/70 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-200/60 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                <div className="hidden md:flex items-center gap-2">
                  <Link
                    href="/login"
                    className="rounded-full px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-[#1f1a17] transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1f1a17] px-4 py-1.5 text-xs font-semibold text-[#faf6f0] shadow-xs hover:bg-[#342c27] transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Reader Vault</span>
                  </Link>
                </div>
              )}
            </>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex md:hidden items-center justify-center rounded-full border border-stone-900/15 bg-white p-2 text-[#1f1a17] cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-900/10 bg-[#faf6f0] px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search videos, novels, manga..."
              aria-label="Search archive"
              className="w-full rounded-full border border-stone-900/15 bg-white pl-9 pr-3 py-2 text-xs text-[#1f1a17] outline-none"
            />
          </form>

          <nav className="grid grid-cols-2 gap-2 text-xs font-medium">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl border border-stone-900/10 bg-white px-3 py-2.5 text-[#1f1a17]"
            >
              Library
            </Link>
            <Link
              href="/#videos"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl border border-stone-900/10 bg-white px-3 py-2.5 text-[#1f1a17]"
            >
              Videos
            </Link>
            <Link
              href="/#novels-manga"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl border border-stone-900/10 bg-white px-3 py-2.5 text-[#1f1a17]"
            >
              Novels &amp; Manga
            </Link>
            <button
              type="button"
              onClick={() => {
                toggleLiteMode();
                setMobileOpen(false);
              }}
              className="flex items-center justify-between rounded-xl border border-stone-900/10 bg-white px-3 py-2.5 text-[#1f1a17] cursor-pointer"
            >
              <span>Performance</span>
              <span className="font-bold text-[#9a3412]">{liteMode ? 'Lite' : '3D'}</span>
            </button>
          </nav>

          {user?.role === 'admin' && (
            <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
              <Link
                href="/upload"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-center text-[#9a3412]"
              >
                Upload
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-center text-[#1f1a17]"
              >
                Studio
              </Link>
              <Link
                href="/admin/users"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-center text-[#1f1a17]"
              >
                Users
              </Link>
            </div>
          )}

          {!loading && (
            <div className="flex items-center justify-between border-t border-stone-900/10 pt-3">
              {user ? (
                <>
                  <span className="text-xs font-semibold text-[#1f1a17]">
                    Signed in as {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-full border border-stone-900/15 bg-white px-4 py-1.5 text-xs font-medium text-[#1f1a17] cursor-pointer"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full border border-stone-900/15 bg-white px-4 py-2 text-xs font-semibold text-[#1f1a17]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full bg-[#1f1a17] px-4 py-2 text-xs font-semibold text-[#faf6f0]"
                  >
                    Reader Vault
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
