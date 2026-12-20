'use client';

import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ScrollText,
  Square,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api';
import type { Chapter, ChapterSummary, Novel, ReadingProgress } from '@/types/story';

type ComicMode = 'webtoon' | 'single' | 'double';

interface ComicReaderProps {
  novel: Novel;
  chapter: Chapter;
  toc: ChapterSummary[];
  prevChapterNumber: number | null;
  nextChapterNumber: number | null;
  initialPage?: number;
}

/**
 * Lightweight comic/manga reader supporting vertical webtoon scroll, single page, and
 * double-page spreads, preloading only the next 1-2 pages at a time.
 */
export function ComicReader({
  novel,
  chapter,
  prevChapterNumber,
  nextChapterNumber,
  initialPage = 1,
}: ComicReaderProps) {
  const router = useRouter();
  const { user } = useAuth();
  const pages = chapter.comicPages?.length ? chapter.comicPages : [];

  const [mode, setMode] = useState<ComicMode>('webtoon');
  const [pageIndex, setPageIndex] = useState(
    Math.min(Math.max(0, initialPage - 1), Math.max(0, pages.length - 1))
  );
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [bookmarkMsg, setBookmarkMsg] = useState('');
  const bookmarkTimerRef = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (!user) {
      setProgress(null);
      return;
    }
    let active = true;
    void api.progress
      .getForNovel(novel._id)
      .then((res) => {
        if (active) setProgress(res.progress);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, novel._id]);

  // Preload only the next 1-2 comic pages in paged modes
  useEffect(() => {
    if (mode === 'webtoon' || pages.length === 0) return;
    const step = mode === 'double' ? 2 : 1;
    const candidates = [pages[pageIndex + step], pages[pageIndex + step + 1]].filter(Boolean);
    candidates.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [mode, pageIndex, pages]);

  // Save watcher reading progress
  useEffect(() => {
    if (!user || pages.length === 0) return;
    const pct = Math.round(((pageIndex + 1) / pages.length) * 100);
    const timer = setTimeout(() => {
      void api.progress
        .save(novel._id, {
          currentChapterNumber: chapter.chapterNumber,
          currentPage: pageIndex + 1,
          scrollPercent: pct,
        })
        .then((res) => setProgress(res.progress))
        .catch(() => undefined);
    }, 500);
    return () => clearTimeout(timer);
  }, [user, novel._id, chapter.chapterNumber, pageIndex, pages.length]);

  const stepAmount = mode === 'double' ? 2 : 1;

  const goPrev = useCallback(() => {
    if (pageIndex > 0) {
      setPageIndex((p) => Math.max(0, p - stepAmount));
    } else if (prevChapterNumber) {
      router.push(`/read/${novel.slug}/${prevChapterNumber}`);
    }
  }, [pageIndex, stepAmount, prevChapterNumber, router, novel.slug]);

  const goNext = useCallback(() => {
    if (pageIndex + stepAmount < pages.length) {
      setPageIndex((p) => Math.min(pages.length - 1, p + stepAmount));
    } else if (nextChapterNumber) {
      router.push(`/read/${novel.slug}/${nextChapterNumber}`);
    }
  }, [pageIndex, stepAmount, pages.length, nextChapterNumber, router, novel.slug]);

  useEffect(() => {
    if (mode === 'webtoon') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, goNext, goPrev]);

  const showToast = (msg: string) => {
    setBookmarkMsg(msg);
    if (bookmarkTimerRef.current) window.clearTimeout(bookmarkTimerRef.current);
    bookmarkTimerRef.current = window.setTimeout(() => setBookmarkMsg(''), 2500);
  };

  const activePageBookmark = progress?.bookmarks.find(
    (b) => b.chapterNumber === chapter.chapterNumber && b.pageNumber === pageIndex + 1
  );

  const handleBookmark = async () => {
    if (!user) {
      showToast('Sign in to bookmark');
      return;
    }
    try {
      if (activePageBookmark) {
        const res = await api.progress.removeBookmark(novel._id, activePageBookmark._id);
        setProgress(res.progress);
        showToast('Bookmark removed');
      } else {
        const res = await api.progress.addBookmark(novel._id, {
          chapterNumber: chapter.chapterNumber,
          pageNumber: pageIndex + 1,
          label: `Ch. ${chapter.chapterNumber} · Page ${pageIndex + 1}`,
        });
        setProgress(res.progress);
        showToast('Bookmarked');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update bookmark');
    }
  };

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#1f1a17] flex flex-col">
      {/* Top Toolbar */}
      <header className="sticky top-0 z-30 border-b border-stone-900/10 bg-[#faf6f0]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/series/${novel.slug}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-900/15 bg-white px-3 py-1.5 text-xs font-medium text-[#1f1a17] hover:border-stone-900/45"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Series</span>
            </Link>
            <div className="truncate">
              <p className="truncate text-sm font-bold">{novel.title}</p>
              <p className="truncate text-[11px] text-stone-500">
                Ch. {chapter.chapterNumber}: {chapter.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {bookmarkMsg && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#b45309]">
                {bookmarkMsg}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleBookmark()}
              aria-label={activePageBookmark ? 'Remove page bookmark' : 'Bookmark page'}
              aria-pressed={Boolean(activePageBookmark)}
              className={`rounded-full border p-2 cursor-pointer transition-colors ${
                activePageBookmark
                  ? 'border-[#b45309]/50 bg-amber-50 text-[#b45309]'
                  : 'border-stone-900/15 bg-white text-stone-700 hover:text-[#1f1a17]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${activePageBookmark ? 'fill-current' : ''}`} />
            </button>

            <div className="flex items-center rounded-full border border-stone-900/15 bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode('webtoon')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer ${
                  mode === 'webtoon' ? 'bg-[#1f1a17] text-[#faf6f0]' : 'text-stone-600 hover:text-[#1f1a17]'
                }`}
              >
                <ScrollText className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Webtoon</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer ${
                  mode === 'single' ? 'bg-[#1f1a17] text-[#faf6f0]' : 'text-stone-600 hover:text-[#1f1a17]'
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Single</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('double')}
                className={`hidden md:inline-flex items-center gap-1 rounded-full px-2.5 py-1 cursor-pointer ${
                  mode === 'double' ? 'bg-[#1f1a17] text-[#faf6f0]' : 'text-stone-600 hover:text-[#1f1a17]'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Double</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Comic Canvas */}
      <div className="flex-1 mx-auto w-full max-w-5xl px-2 py-6">
        {pages.length === 0 ? (
          <div className="rounded-2xl border border-stone-900/10 bg-white p-12 text-center text-sm text-stone-500">
            No comic pages uploaded for this chapter yet.
          </div>
        ) : mode === 'webtoon' ? (
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-1">
            {pages.map((src, idx) => (
              <img
                key={`${src}-${idx}`}
                src={src}
                alt={`Page ${idx + 1}`}
                loading={idx < 2 ? 'eager' : 'lazy'}
                className="w-full h-auto rounded-sm bg-white shadow-sm"
              />
            ))}
          </div>
        ) : (
          <div
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
              touchStartX.current = null;
              if (dx < -45) goNext();
              if (dx > 45) goPrev();
            }}
            className="relative flex min-h-[75vh] items-center justify-center select-none"
          >
            {/* Left & Right Tap Zones */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous page"
              className="absolute inset-y-0 left-0 w-1/4 z-10 cursor-w-resize"
            />
            <button
              type="button"
              onClick={goNext}
              aria-label="Next page"
              className="absolute inset-y-0 right-0 w-1/4 z-10 cursor-e-resize"
            />

            <div
              className={`grid gap-2 ${
                mode === 'double' && pages[pageIndex + 1] ? 'grid-cols-2 max-w-5xl' : 'max-w-2xl'
              }`}
            >
              <img
                src={pages[pageIndex]}
                alt={`Page ${pageIndex + 1}`}
                className="max-h-[82vh] w-auto mx-auto rounded-lg border border-stone-900/10 bg-white shadow-md"
              />
              {mode === 'double' && pages[pageIndex + 1] && (
                <img
                  src={pages[pageIndex + 1]}
                  alt={`Page ${pageIndex + 2}`}
                  className="max-h-[82vh] w-auto mx-auto rounded-lg border border-stone-900/10 bg-white shadow-md"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Chapter & Page Bar */}
      <footer className="sticky bottom-0 z-20 border-t border-stone-900/10 bg-[#faf6f0]/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between text-xs">
          {prevChapterNumber ? (
            <Link
              href={`/read/${novel.slug}/${prevChapterNumber}`}
              className="inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white px-3.5 py-1.5 text-[#1f1a17] hover:border-stone-900/45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Ch. {prevChapterNumber}
            </Link>
          ) : (
            <span />
          )}

          {mode !== 'webtoon' && pages.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={goPrev}
                className="rounded-full border border-stone-900/15 bg-white p-1.5 text-stone-700 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums text-stone-600">
                Page {pageIndex + 1} / {pages.length}
              </span>
              <button
                type="button"
                onClick={goNext}
                className="rounded-full border border-stone-900/15 bg-white p-1.5 text-stone-700 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {nextChapterNumber ? (
            <Link
              href={`/read/${novel.slug}/${nextChapterNumber}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#1f1a17] px-4 py-1.5 font-semibold text-[#faf6f0]"
            >
              Ch. {nextChapterNumber}
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <Link href={`/series/${novel.slug}`} className="font-semibold text-[#b45309] hover:underline">
              Series Hub
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
