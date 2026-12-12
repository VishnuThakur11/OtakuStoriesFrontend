'use client';

import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Play,
  Rotate3d,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api';
import type { ChapterSummary, ExplanationVideo, Novel, ReadingProgress } from '@/types/story';

const InspectableVolumeCanvas = dynamic(
  () =>
    import('@/components/three/InspectableVolumeCanvas').then(
      (m) => m.InspectableVolumeCanvas
    ),
  { ssr: false }
);

export function SeriesDetailView({ slug }: { slug: string }) {
  const { user } = useAuth();
  const [novel, setNovel] = useState<Novel | null>(null);
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [linkedVideos, setLinkedVideos] = useState<ExplanationVideo[]>([]);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspectOpen, setInspectOpen] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.novels
      .getBySlug(slug)
      .then((res) => {
        if (!active) return;
        setNovel(res.novel);
        setChapters(res.chapters);
        api.videos
          .listPublished({ novelId: res.novel._id })
          .then((v) => {
            if (active) setLinkedVideos(v.videos);
          })
          .catch(() => undefined);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load series.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!user || !novel) return;
    api.progress
      .getForNovel(novel._id)
      .then((res) => setProgress(res.progress))
      .catch(() => undefined);
  }, [user, novel]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (inspectOpen && !dialog.open) {
      dialog.showModal();
    } else if (!inspectOpen && dialog.open) {
      dialog.close();
    }
  }, [inspectOpen]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-80 animate-pulse rounded-2xl bg-stone-200/80" />
      </div>
    );
  }

  if (error || !novel) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1f1a17]">Series Not Found</h1>
        <p className="mt-2 text-sm text-stone-600">{error}</p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#b45309] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    );
  }

  const firstChapter = chapters[0]?.chapterNumber;
  const resumeChapter = progress?.currentChapterNumber ?? firstChapter;
  const isComic = novel.format === 'comic';

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#1f1a17] pb-16">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-[#1f1a17] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Library
        </Link>

        {/* Fast 2D Series Overview Card */}
        <section className="mt-5 grid gap-8 rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs sm:p-8 md:grid-cols-[240px_1fr]">
          <div className="space-y-3">
            <div className="mx-auto w-52 md:w-full aspect-[2/3] overflow-hidden rounded-xl border border-stone-900/10 bg-[#f2ebe1]">
              {novel.coverImageUrl ? (
                <img
                  src={novel.coverImageUrl}
                  alt={`Cover of ${novel.title}`}
                  loading="eager"
                  width={480}
                  height={720}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-center font-bold text-stone-700">
                  {novel.title}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInspectOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-stone-900/20 bg-[#faf6f0] py-2.5 text-xs font-semibold text-[#1f1a17] hover:border-stone-900/50 transition-colors cursor-pointer"
            >
              <Rotate3d className="h-4 w-4 text-[#b45309]" />
              Inspect 3D Volume
            </button>
          </div>

          <div className="flex flex-col justify-between min-w-0">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#fef3c7] border border-amber-300/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9a3412]">
                  {isComic ? 'Comic / Manga' : 'Light Novel'}
                </span>
                {novel.genres.map((genre) => (
                  <span
                    key={genre}
                    className="rounded-full border border-stone-200 bg-[#faf6f0] px-2.5 py-0.5 text-[10px] font-medium text-stone-700"
                  >
                    {genre}
                  </span>
                ))}
              </div>

              <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1f1a17]">
                {novel.title}
              </h1>
              {novel.subtitle && (
                <p className="mt-1 text-sm italic text-stone-600">{novel.subtitle}</p>
              )}
              <p className="mt-2 text-xs text-stone-600">
                Creator: <strong className="text-[#1f1a17]">{novel.authorName}</strong> ·{' '}
                {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}
              </p>

              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {novel.synopsis}
              </p>

              {novel.characters && novel.characters.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {novel.characters.map((c, idx) => (
                    <div
                      key={`${c.name}-${idx}`}
                      className="flex items-center gap-2 rounded-full border border-stone-900/10 bg-[#faf6f0] pr-3 pl-1 py-1 text-xs"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1f1a17] text-[10px] font-bold text-[#faf6f0]">
                        {c.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="font-medium text-[#1f1a17]">{c.name}</span>
                      <span className="text-[10px] text-stone-500">({c.role})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {resumeChapter ? (
                <Link
                  href={`/read/${novel.slug}/${resumeChapter}${
                    progress?.currentPage ? `?page=${progress.currentPage}` : ''
                  }`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1f1a17] px-6 py-2.5 text-xs font-semibold text-[#faf6f0] hover:bg-[#382f2a]"
                >
                  <BookOpen className="h-4 w-4" />
                  {progress
                    ? `Continue Chapter ${progress.currentChapterNumber}`
                    : `Read Chapter ${resumeChapter}`}
                </Link>
              ) : (
                <span className="rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-500">
                  Chapters coming soon
                </span>
              )}

              {linkedVideos.length > 0 && (
                <Link
                  href={`/videos/${linkedVideos[0].slug}`}
                  className="inline-flex items-center gap-2 rounded-full border border-stone-900/20 bg-[#faf6f0] px-4 py-2.5 text-xs font-semibold text-[#1f1a17] hover:border-stone-900/50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Explanation Video ({linkedVideos.length})
                </Link>
              )}

              {user?.role === 'admin' && (
                <Link
                  href={`/admin/novels/${novel._id}`}
                  className="rounded-full border border-stone-900/20 bg-[#faf6f0] px-4 py-2.5 text-xs font-semibold text-stone-700 hover:border-stone-900/50"
                >
                  Edit in Studio
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Chapter List & Bookmarks */}
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
          <section className="rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1f1a17]">
              Chapters ({chapters.length})
            </h2>

            {chapters.length === 0 ? (
              <p className="mt-4 text-sm text-stone-500">No chapters published yet.</p>
            ) : (
              <ol className="mt-4 divide-y divide-stone-900/10">
                {chapters.map((ch) => {
                  const isRead =
                    progress !== null && ch.chapterNumber < progress.currentChapterNumber;
                  const isCurrent =
                    progress !== null && ch.chapterNumber === progress.currentChapterNumber;

                  return (
                    <li key={ch._id}>
                      <Link
                        href={`/read/${novel.slug}/${ch.chapterNumber}`}
                        className="flex items-center justify-between py-3.5 text-[#1f1a17] hover:text-[#9a3412] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#faf6f0] border border-stone-900/10 text-xs font-bold">
                            {ch.chapterNumber}
                          </span>
                          <span className="truncate text-sm font-medium">{ch.title}</span>
                          {isRead && (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Read
                            </span>
                          )}
                          {isCurrent && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#b45309]">
                              Reading
                            </span>
                          )}
                        </div>

                        <span className="ml-4 inline-flex shrink-0 items-center gap-1 text-xs text-stone-500">
                          <Clock className="h-3.5 w-3.5" />
                          {isComic ? 'Visual Ch.' : `${Math.max(1, Math.round((ch.wordCount ?? 200) / 220))}m`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <aside className="rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs h-fit">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#1f1a17]">
              <Bookmark className="h-4 w-4 text-[#b45309]" />
              Bookmarks
            </h2>

            {!user ? (
              <p className="mt-3 text-xs leading-relaxed text-stone-600">
                <Link href="/login" className="font-semibold text-[#b45309] hover:underline">
                  Sign in
                </Link>{' '}
                to track Read / Unread progress and save page bookmarks.
              </p>
            ) : progress && progress.bookmarks.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {progress.bookmarks.map((bm) => (
                  <li key={bm._id}>
                    <Link
                      href={`/read/${novel.slug}/${bm.chapterNumber}?page=${bm.pageNumber}`}
                      className="block rounded-lg border border-stone-900/10 bg-[#faf6f0] px-3 py-2 text-xs text-[#1f1a17] hover:border-stone-900/40"
                    >
                      {bm.label}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-stone-500">No bookmarks saved yet.</p>
            )}
          </aside>
        </div>
      </div>

      {/* On-Demand 3D Model Inspection Modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onClose={() => setInspectOpen(false)}
        onCancel={(e) => {
          e.preventDefault();
          setInspectOpen(false);
        }}
        className="m-auto w-[min(94vw,760px)] rounded-2xl border border-stone-900/15 bg-[#faf6f0] p-0 text-[#1f1a17] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-3.5 bg-white">
          <h1 id={dialogTitleId} className="font-display text-sm font-bold">
            3D Volume Inspector — {novel.title}
          </h1>
          <button
            type="button"
            autoFocus
            onClick={() => setInspectOpen(false)}
            aria-label="Close 3D inspector"
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100 hover:text-[#1f1a17] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="h-[440px] w-full bg-gradient-to-b from-[#fffaf2] via-[#faf6f0] to-[#f2ebe1]">
          {inspectOpen && <InspectableVolumeCanvas novel={novel} />}
        </div>
      </dialog>
    </div>
  );
}
