'use client';

import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { AddVideoForm } from '@/components/video/AddVideoForm';
import { api } from '@/lib/api';
import { compressImageToWebP } from '@/lib/imageCompress';
import type { Novel, PublishStatus, SeriesFormat } from '@/types/story';

interface UploadedPage {
  name: string;
  url: string;
}

type UploadPortalTab = 'series' | 'video';

function UploadPortalContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab: UploadPortalTab =
    searchParams.get('tab') === 'video' ? 'video' : 'series';

  const [portalTab, setPortalTab] = useState<UploadPortalTab>(initialTab);
  const [existingSeries, setExistingSeries] = useState<Novel[]>([]);
  const [targetMode, setTargetMode] = useState<'new' | string>('new');

  // Series metadata state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [format, setFormat] = useState<SeriesFormat>('comic');
  const [genresText, setGenresText] = useState('Action, Fantasy');
  const [status, setStatus] = useState<PublishStatus>('published');
  const [coverUrl, setCoverUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);

  // Chapter state
  const [chapterTitle, setChapterTitle] = useState('');
  const [novelText, setNovelText] = useState('');
  const [comicPages, setComicPages] = useState<UploadedPage[]>([]);
  const [batchProgress, setBatchProgress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [successSlug, setSuccessSlug] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login?redirect=%2Fupload');
    } else if (user.role !== 'admin') {
      router.replace('/');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (user?.role === 'admin') {
      api.novels
        .listAllAdmin()
        .then((res) => setExistingSeries(res.novels))
        .catch(() => undefined);
    }
  }, [user]);

  const selectedExisting = existingSeries.find((n) => n._id === targetMode);
  const activeFormat: SeriesFormat = selectedExisting?.format ?? format;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError('');
    try {
      const compressed = await compressImageToWebP(file, 900, 0.85);
      const res = await api.media.upload(compressed);
      setCoverUrl(res.asset.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleBatchComicPages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    setError('');
    const uploaded: UploadedPage[] = [];

    for (let i = 0; i < files.length; i += 1) {
      setBatchProgress(`Compressing & uploading page ${i + 1} / ${files.length}...`);
      const compressed = await compressImageToWebP(files[i], 1150, 0.84);
      const res = await api.media.upload(compressed);
      uploaded.push({ name: files[i].name, url: res.asset.url });
    }

    setComicPages((prev) => [...prev, ...uploaded]);
    setBatchProgress('');
    e.target.value = '';
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    setComicPages((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleSeriesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessSlug('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      let targetId = targetMode;
      let targetSlug = selectedExisting?.slug ?? '';

      if (targetMode === 'new') {
        const genres = genresText
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean);

        const created = await api.novels.create({
          title,
          subtitle,
          synopsis,
          coverImageUrl: coverUrl,
          format,
          genres,
          status,
        });
        targetId = created.novel._id;
        targetSlug = created.novel.slug;
      }

      if (chapterTitle.trim() || novelText.trim() || comicPages.length > 0) {
        const effectiveTitle = chapterTitle.trim() || 'Chapter 1';
        const htmlContent =
          activeFormat === 'comic'
            ? `<p>${effectiveTitle} — Illustrated Comic Chapter (${comicPages.length} pages).</p>`
            : novelText
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
                .join('\n') || `<p>${effectiveTitle}</p>`;

        await api.chapters.create(targetId, {
          title: effectiveTitle,
          content: htmlContent,
          comicPages: activeFormat === 'comic' ? comicPages.map((p) => p.url) : [],
          status,
        });
      }

      setSuccessMsg('Series saved and ready!');
      setSuccessSlug(targetSlug);
      setChapterTitle('');
      setNovelText('');
      setComicPages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish series');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center text-sm text-stone-600">
        Checking creator permissions...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#1f1a17] pb-20">
      <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-900/10 pb-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#b45309]">
              Creator Upload Studio
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Publish Books &amp; Explanation Videos
            </h1>
          </div>
          <Link
            href="/admin"
            className="rounded-full border border-stone-900/20 bg-white px-4 py-2 text-xs font-semibold text-[#1f1a17] shadow-xs hover:border-stone-900/50"
          >
            Full Admin Studio
          </Link>
        </div>

        {/* Content Type Tabs */}
        <div className="mt-6 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPortalTab('series');
              setError('');
              setSuccessMsg('');
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              portalTab === 'series'
                ? 'bg-[#1f1a17] text-[#faf6f0]'
                : 'border border-stone-900/15 bg-white text-stone-700 hover:border-stone-900/40'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Light Novel / Comic
          </button>
          <button
            type="button"
            onClick={() => {
              setPortalTab('video');
              setError('');
              setSuccessMsg('');
            }}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              portalTab === 'video'
                ? 'bg-[#1f1a17] text-[#faf6f0]'
                : 'border border-stone-900/15 bg-white text-stone-700 hover:border-stone-900/40'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            Anime Explanation Video
          </button>
        </div>

        {portalTab === 'series' ? (
          <form onSubmit={handleSeriesSubmit} className="mt-6 space-y-6">
            {/* Target Series Selection */}
            <section className="rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs space-y-4">
              <label htmlFor="target-series" className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                Destination Series
              </label>
              <select
                id="target-series"
                value={targetMode}
                onChange={(e) => setTargetMode(e.target.value)}
                className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2.5 text-sm outline-none focus:border-stone-900/50"
              >
                <option value="new">+ Create New Series</option>
                {existingSeries.map((s) => (
                  <option key={s._id} value={s._id}>
                    Add Chapter to: {s.title} ({s.format === 'comic' ? 'Comic' : 'Light Novel'})
                  </option>
                ))}
              </select>

              {targetMode === 'new' && (
                <div className="grid gap-5 pt-2 md:grid-cols-[170px_1fr]">
                  <div className="space-y-2.5">
                    <div className="aspect-[2/3] overflow-hidden rounded-xl border border-stone-900/10 bg-[#f2ebe1] flex items-center justify-center">
                      {coverUrl ? (
                        <img src={coverUrl} alt="Cover preview" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-xs text-stone-500 px-3 text-center">WebP Cover</span>
                      )}
                    </div>
                    <label className="flex w-full items-center justify-center gap-1.5 rounded-full border border-stone-900/20 bg-[#faf6f0] py-2 text-xs font-semibold cursor-pointer hover:border-stone-900/50">
                      {uploadingCover ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5 text-[#b45309]" />
                      )}
                      <span>{uploadingCover ? 'Compressing...' : 'Upload Cover'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCoverUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <div className="space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="upload-format" className="block text-xs font-medium text-stone-700 mb-1">
                          Format
                        </label>
                        <select
                          id="upload-format"
                          value={format}
                          onChange={(e) => setFormat(e.target.value as SeriesFormat)}
                          className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-sm"
                        >
                          <option value="comic">Comic / Manga (Batch Images)</option>
                          <option value="light-novel">Light Novel (Text / Markdown)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="upload-status" className="block text-xs font-medium text-stone-700 mb-1">
                          Visibility
                        </label>
                        <select
                          id="upload-status"
                          value={status}
                          onChange={(e) => setStatus(e.target.value as PublishStatus)}
                          className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-sm"
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="upload-title" className="block text-xs font-medium text-stone-700 mb-1">
                        Series Title
                      </label>
                      <input
                        id="upload-title"
                        type="text"
                        required
                        minLength={2}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g., Echoes of Kyoto"
                        className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm outline-none focus:border-stone-900/50"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        placeholder="Subtitle (optional)"
                        aria-label="Subtitle"
                        className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm"
                      />
                      <input
                        type="text"
                        value={genresText}
                        onChange={(e) => setGenresText(e.target.value)}
                        placeholder="Action, Fantasy, Sci-Fi"
                        aria-label="Genres"
                        className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm"
                      />
                    </div>

                    <textarea
                      rows={3}
                      required
                      minLength={10}
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      placeholder="Series synopsis..."
                      aria-label="Synopsis"
                      className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm outline-none focus:border-stone-900/50"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Chapter Content */}
            <section className="rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider">
                {activeFormat === 'comic'
                  ? 'Comic Chapter & Batch WebP Upload'
                  : 'Light Novel Chapter Editor'}
              </h2>

              <div>
                <label htmlFor="chapter-title" className="block text-xs font-medium text-stone-700 mb-1">
                  Chapter Title {targetMode === 'new' ? '(optional if creating series only)' : ''}
                </label>
                <input
                  id="chapter-title"
                  type="text"
                  required={targetMode !== 'new'}
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                  placeholder="e.g., Chapter 1: First Bloom"
                  className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2.5 text-sm outline-none focus:border-stone-900/50"
                />
              </div>

              {activeFormat === 'comic' ? (
                <div className="space-y-4">
                  <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-900/25 bg-[#faf6f0] p-6 text-center cursor-pointer hover:bg-[#f2ebe1]/60">
                    <Upload className="h-6 w-6 text-[#b45309]" />
                    <span className="mt-2 text-xs font-semibold">
                      Select multiple comic pages (auto-sorted &amp; compressed to WebP)
                    </span>
                    <span className="mt-1 text-[11px] text-stone-500">
                      Example: 001.png, 002.png, 003.png
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleBatchComicPages}
                      className="sr-only"
                    />
                  </label>

                  {batchProgress && (
                    <p className="text-xs font-semibold text-[#b45309]">{batchProgress}</p>
                  )}

                  {comicPages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {comicPages.map((pg, idx) => (
                        <div
                          key={`${pg.url}-${idx}`}
                          className="rounded-xl border border-stone-900/10 bg-[#faf6f0] p-2 space-y-2"
                        >
                          <img
                            src={pg.url}
                            alt={pg.name}
                            className="aspect-[3/4] w-full rounded object-cover"
                          />
                          <div className="flex items-center justify-between text-[10px] text-stone-600">
                            <span className="truncate">#{idx + 1} {pg.name}</span>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => movePage(idx, -1)}
                                className="p-0.5 hover:text-[#1f1a17] cursor-pointer"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => movePage(idx, 1)}
                                className="p-0.5 hover:text-[#1f1a17] cursor-pointer"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setComicPages((p) => p.filter((_, i) => i !== idx))
                                }
                                className="p-0.5 text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="novel-prose" className="block text-xs font-medium text-stone-700 mb-1">
                    Chapter Text / Paragraphs
                  </label>
                  <textarea
                    id="novel-prose"
                    rows={10}
                    value={novelText}
                    onChange={(e) => setNovelText(e.target.value)}
                    placeholder="Write your chapter paragraphs separated by blank lines..."
                    className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-4 py-3 font-serif text-sm leading-relaxed outline-none focus:border-stone-900/50"
                  />
                </div>
              )}
            </section>

            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </p>
            )}

            {successMsg && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  {successMsg}
                </span>
                {successSlug && (
                  <Link href={`/series/${successSlug}`} className="font-bold underline">
                    Open Series →
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || Boolean(batchProgress)}
              className="w-full rounded-full bg-[#1f1a17] py-3.5 text-xs font-bold uppercase tracking-wider text-[#faf6f0] hover:bg-[#382f2a] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish to Library'}
            </button>
          </form>
        ) : (
          <div className="mt-6">
            <AddVideoForm existingSeries={existingSeries} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function CreatorUploadPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center text-sm text-stone-500">
          Loading Upload Studio...
        </div>
      }
    >
      <UploadPortalContent />
    </Suspense>
  );
}
