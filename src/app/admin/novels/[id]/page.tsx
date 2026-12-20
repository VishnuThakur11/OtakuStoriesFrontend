'use client';

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ChapterEditor } from '@/components/editor/ChapterEditor';
import { ImageUploadButton } from '@/components/editor/ImageUploadButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ApiError, api } from '@/lib/api';
import type { Chapter, ChapterIllustration, Novel, PublishStatus } from '@/types/story';

export default function AdminNovelStudioPage() {
  const params = useParams<{ id: string }>();
  const novelId = params.id;

  const [novel, setNovel] = useState<Novel | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string | 'new'>('new');
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingChapter, setSavingChapter] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleteChapterTarget, setDeleteChapterTarget] = useState<Chapter | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genresText, setGenresText] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [novelStatus, setNovelStatus] = useState<PublishStatus>('draft');

  const loadNovelData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.novels.getByIdAdmin(novelId);
      setNovel(res.novel);
      setChapters(res.chapters);
      setTitle(res.novel.title);
      setSubtitle(res.novel.subtitle ?? '');
      setSynopsis(res.novel.synopsis);
      setGenresText(res.novel.genres.join(', '));
      setCoverImageUrl(res.novel.coverImageUrl);
      setNovelStatus(res.novel.status);
      if (res.chapters.length > 0) {
        setSelectedChapterId((prev) =>
          prev !== 'new' && res.chapters.some((c) => c._id === prev)
            ? prev
            : res.chapters[0]._id
        );
      } else {
        setSelectedChapterId('new');
      }
    } catch {
      setError('Could not load novel studio.');
    } finally {
      setLoading(false);
    }
  }, [novelId]);

  useEffect(() => {
    void loadNovelData();
  }, [loadNovelData]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2500);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    setError('');
    try {
      const genres = genresText
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);
      const { novel: updated } = await api.novels.update(novelId, {
        title,
        subtitle,
        synopsis,
        coverImageUrl,
        genres,
        status: novelStatus,
      });
      setNovel(updated);
      flashNotice('Book details saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save book details');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveChapter = async (payload: {
    title: string;
    content: string;
    illustrations: ChapterIllustration[];
    status: PublishStatus;
  }) => {
    setSavingChapter(true);
    setError('');
    try {
      if (selectedChapterId === 'new') {
        const { chapter } = await api.chapters.create(novelId, payload);
        setChapters((prev) => [...prev, chapter]);
        setSelectedChapterId(chapter._id);
        flashNotice(`Chapter ${chapter.chapterNumber} created.`);
      } else {
        const { chapter } = await api.chapters.update(
          novelId,
          selectedChapterId,
          payload
        );
        setChapters((prev) => prev.map((c) => (c._id === chapter._id ? chapter : c)));
        flashNotice(`Chapter ${chapter.chapterNumber} saved.`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save chapter');
    } finally {
      setSavingChapter(false);
    }
  };

  const handleMoveChapter = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= chapters.length) return;

    const reordered = [...chapters];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const { chapters: updated } = await api.chapters.reorder(
      novelId,
      reordered.map((c) => c._id)
    );
    setChapters(updated);
    flashNotice('Chapter order updated.');
  };

  const handleConfirmDeleteChapter = async () => {
    if (!deleteChapterTarget) return;
    await api.chapters.remove(novelId, deleteChapterTarget._id);
    setDeleteChapterTarget(null);
    await loadNovelData();
    flashNotice('Chapter deleted.');
  };

  const activeChapter =
    selectedChapterId === 'new'
      ? null
      : chapters.find((c) => c._id === selectedChapterId) ?? null;

  return (
    <AdminShell
      title={novel?.title ?? 'Novel Studio'}
      subtitle={novel ? `${chapters.length} total chapters · ${novel.status}` : 'Loading edition...'}
      actions={
        <div className="flex items-center gap-2.5">
          {notice && (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {notice}
            </span>
          )}
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Catalog
          </Link>
          {novel && (
            <Link
              href={`/novels/${novel.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
            >
              <Eye className="h-3.5 w-3.5" />
              View as Book
            </Link>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="py-12 text-sm text-[var(--text-muted)]">Loading Novel Studio...</div>
      ) : !novel ? (
        <div className="py-12 text-center">
          <p className="text-red-600">{error || 'Novel not found'}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {error && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {/* Book Cover & Metadata Editor */}
          <details className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
            <summary className="cursor-pointer font-display text-lg font-semibold">
              Book Details &amp; Cover Art
            </summary>

            <form onSubmit={handleSaveMeta} className="mt-5 grid gap-6 md:grid-cols-[180px_1fr]">
              <div className="space-y-2.5">
                <div className="aspect-[2/3] overflow-hidden rounded-r-xl rounded-l-[3px] border border-[var(--border-subtle)] bg-[#231b18]">
                  {coverImageUrl ? (
                    <img
                      src={coverImageUrl}
                      alt={title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-3 text-center font-display text-xs text-amber-100">
                      No cover uploaded
                    </div>
                  )}
                </div>
                <ImageUploadButton
                  novelId={novelId}
                  label="Change Cover"
                  onUploaded={(asset) => setCoverImageUrl(asset.url)}
                  className="w-full justify-center"
                />
              </div>

              <div className="space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-title" className="block text-xs font-semibold mb-1">
                      Title
                    </label>
                    <input
                      id="edit-title"
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-subtitle" className="block text-xs font-semibold mb-1">
                      Subtitle
                    </label>
                    <input
                      id="edit-subtitle"
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-synopsis" className="block text-xs font-semibold mb-1">
                    Synopsis
                  </label>
                  <textarea
                    id="edit-synopsis"
                    rows={3}
                    required
                    value={synopsis}
                    onChange={(e) => setSynopsis(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-genres" className="block text-xs font-semibold mb-1">
                      Genres
                    </label>
                    <input
                      id="edit-genres"
                      type="text"
                      value={genresText}
                      onChange={(e) => setGenresText(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-status" className="block text-xs font-semibold mb-1">
                      Book Visibility
                    </label>
                    <select
                      id="edit-status"
                      value={novelStatus}
                      onChange={(e) => setNovelStatus(e.target.value as PublishStatus)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingMeta}
                  className="inline-flex items-center gap-1.5 rounded-xl gold-button-gradient px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingMeta ? 'Saving...' : 'Save Book Details'}
                </button>
              </div>
            </form>
          </details>

          {/* Chapter Index + Prose Editor */}
          <div className="grid gap-6 lg:grid-cols-[270px_1fr]">
            <aside className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 h-fit">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-lg font-semibold">Chapters</h2>
                <button
                  type="button"
                  onClick={() => setSelectedChapterId('new')}
                  className="inline-flex items-center gap-1 rounded-lg gold-button-gradient px-2.5 py-1 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>

              {chapters.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4">
                  No chapters yet. Write Chapter 1 on the right.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {chapters.map((ch, idx) => (
                    <li
                      key={ch._id}
                      className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                        selectedChapterId === ch._id
                          ? 'bg-[var(--surface-elevated)] font-semibold'
                          : 'hover:bg-[var(--surface-elevated)]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedChapterId(ch._id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate">
                          {ch.chapterNumber}. {ch.title}
                        </p>
                        <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                          {ch.status} · {ch.wordCount}w
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveChapter(idx, -1)}
                          aria-label="Move chapter up"
                          className="rounded p-1 hover:bg-[var(--surface-card)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === chapters.length - 1}
                          onClick={() => void handleMoveChapter(idx, 1)}
                          aria-label="Move chapter down"
                          className="rounded p-1 hover:bg-[var(--surface-card)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteChapterTarget(ch)}
                          aria-label={`Delete chapter ${ch.chapterNumber}`}
                          className="rounded p-1 text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </aside>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6">
              <ChapterEditor
                novelId={novelId}
                initialTitle={activeChapter?.title ?? ''}
                initialContent={activeChapter?.content ?? '<p>Begin writing your chapter...</p>'}
                initialIllustrations={activeChapter?.illustrations ?? []}
                initialStatus={activeChapter?.status ?? 'published'}
                saving={savingChapter}
                onSave={handleSaveChapter}
              />
            </section>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteChapterTarget)}
        title="Delete this chapter?"
        description={`Chapter ${deleteChapterTarget?.chapterNumber ?? ''}: "${
          deleteChapterTarget?.title ?? ''
        }" will be permanently removed.`}
        confirmLabel="Delete Chapter"
        onConfirm={() => void handleConfirmDeleteChapter()}
        onCancel={() => setDeleteChapterTarget(null)}
      />
    </AdminShell>
  );
}
