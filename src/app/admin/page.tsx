'use client';

import { BookOpen, Eye, Film, Plus, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { api } from '@/lib/api';
import type { AdminUserStats, Novel } from '@/types/story';

export default function AdminDashboardPage() {
  const [novels, setNovels] = useState<Novel[]>([]);
  const [userStats, setUserStats] = useState<AdminUserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Novel | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [novelsRes, usersRes] = await Promise.all([
        api.novels.listAllAdmin(),
        api.users.list().catch(() => null),
      ]);
      setNovels(novelsRes.novels);
      if (usersRes) setUserStats(usersRes.stats);
    } catch {
      // AdminShell handles redirecting unauthenticated sessions
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleToggleStatus = async (novel: Novel) => {
    const nextStatus = novel.status === 'published' ? 'draft' : 'published';
    const { novel: updated } = await api.novels.update(novel._id, { status: nextStatus });
    setNovels((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await api.novels.remove(deleteTarget._id);
    setNovels((prev) => prev.filter((n) => n._id !== deleteTarget._id));
    setDeleteTarget(null);
  };

  const publishedCount = novels.filter((n) => n.status === 'published').length;
  const draftCount = novels.length - publishedCount;
  const totalPublishedChapters = novels.reduce((sum, n) => sum + n.chapterCount, 0);

  return (
    <AdminShell
      title="Editorial Catalog"
      subtitle="Manage serialized novels, cover artwork, chapters, and publication status."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/videos"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--surface-elevated)]"
          >
            <Film className="h-4 w-4 text-[var(--accent-primary)]" />
            Add Video
          </Link>
          <Link
            href="/admin/novels/new"
            className="inline-flex items-center gap-2 rounded-xl gold-button-gradient px-4 py-2.5 text-sm font-semibold shadow-xs hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            New Novel
          </Link>
        </div>
      }
    >
      {/* KPI Overview */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Published Volumes</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{publishedCount}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Draft Editions</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">{draftCount}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">Published Chapters</p>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {totalPublishedChapters}
          </p>
        </div>
        <Link
          href="/admin/users"
          className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 hover:border-[var(--accent-primary)]/50 transition-colors"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[var(--text-muted)]">Registered Users</p>
            <Users className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="mt-1 font-display text-3xl font-semibold tabular-nums">
            {userStats?.totalUsers ?? '—'}
          </p>
          {userStats && userStats.newLast7Days > 0 && (
            <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              +{userStats.newLast7Days} new this week
            </p>
          )}
        </Link>
      </section>

      {/* Novels List */}
      <section className="mt-8">
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-2xl bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : novels.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)] p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
            <h2 className="mt-3 font-display text-2xl font-semibold">Begin your first volume</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Create a novel, upload cover art, and write illustrated chapters.
            </p>
            <Link
              href="/admin/novels/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl gold-button-gradient px-5 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Create Novel
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {novels.map((novel) => (
              <article
                key={novel._id}
                className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:flex-row sm:items-center sm:justify-between transition-colors hover:border-[var(--text-muted)]/40"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-24 w-16 shrink-0 overflow-hidden rounded-r-md rounded-l-[2px] border border-[var(--border-subtle)] bg-[#231b18]">
                    {novel.coverImageUrl ? (
                      <img
                        src={novel.coverImageUrl}
                        alt={novel.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-1.5 text-center font-display text-[11px] text-amber-100">
                        {novel.title}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          novel.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {novel.status}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {novel.chapterCount} published{' '}
                        {novel.chapterCount === 1 ? 'chapter' : 'chapters'}
                      </span>
                    </div>

                    <h2 className="mt-1 truncate font-display text-xl font-semibold">
                      {novel.title}
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-sm text-[var(--text-muted)]">
                      {novel.synopsis}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(novel)}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    {novel.status === 'published' ? 'Move to Draft' : 'Publish'}
                  </button>

                  <Link
                    href={`/novels/${novel.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Link>

                  <Link
                    href={`/admin/novels/${novel._id}`}
                    className="rounded-lg gold-button-gradient px-3.5 py-1.5 text-xs font-semibold hover:opacity-90"
                  >
                    Open Studio
                  </Link>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(novel)}
                    aria-label={`Delete ${novel.title}`}
                    className="rounded-lg border border-red-500/30 p-1.5 text-red-600 hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this novel?"
        description={`"${deleteTarget?.title ?? ''}" and all of its chapters will be permanently deleted.`}
        confirmLabel="Delete Novel"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
