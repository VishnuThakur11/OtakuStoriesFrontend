'use client';

import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  List,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SafeHtmlBlock } from '@/components/book/SafeHtmlBlock';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api';
import type { Chapter, ChapterSummary, Novel, ReadingProgress } from '@/types/story';

type ReaderSurface = 'dark' | 'sepia' | 'light';

const SURFACE_STYLES: Record<
  ReaderSurface,
  { label: string; bg: string; card: string; border: string; text: string; muted: string }
> = {
  dark: {
    label: 'Dark',
    bg: 'bg-[#0e1322]',
    card: 'bg-[#151c31]',
    border: 'border-white/10',
    text: 'text-slate-100',
    muted: 'text-slate-400',
  },
  sepia: {
    label: 'Sepia',
    bg: 'bg-[#e6dac3]',
    card: 'bg-[#f4ead5]',
    border: 'border-[#d2c1a0]',
    text: 'text-[#312416]',
    muted: 'text-[#6c553e]',
  },
  light: {
    label: 'Light',
    bg: 'bg-[#f1f3f5]',
    card: 'bg-white',
    border: 'border-slate-200',
    text: 'text-slate-900',
    muted: 'text-slate-500',
  },
};

interface NovelReaderProps {
  novel: Novel;
  chapter: Chapter;
  toc: ChapterSummary[];
  prevChapterNumber: number | null;
  nextChapterNumber: number | null;
}

/**
 * Clean, lightweight Light Novel reader constrained to 65ch measure with font size,
 * line height, and Dark/Sepia/Light theme controls.
 */
export function NovelReader({
  novel,
  chapter,
  toc,
  prevChapterNumber,
  nextChapterNumber,
}: NovelReaderProps) {
  const { user } = useAuth();
  const [surface, setSurface] = useState<ReaderSurface>('light');
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [bookmarkMsg, setBookmarkMsg] = useState('');
  const bookmarkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const s = localStorage.getItem('otaku_novel_surface') as ReaderSurface | null;
      const fs = Number(localStorage.getItem('otaku_novel_fontsize'));
      const lh = Number(localStorage.getItem('otaku_novel_lineheight'));
      if (s && SURFACE_STYLES[s]) setSurface(s);
      if (fs >= 15 && fs <= 24) setFontSize(fs);
      if (lh >= 1.5 && lh <= 2.2) setLineHeight(lh);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('otaku_novel_surface', surface);
      localStorage.setItem('otaku_novel_fontsize', String(fontSize));
      localStorage.setItem('otaku_novel_lineheight', String(lineHeight));
    } catch {
      // Ignore storage errors
    }
  }, [surface, fontSize, lineHeight]);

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

    const timer = setTimeout(() => {
      void api.progress
        .save(novel._id, {
          currentChapterNumber: chapter.chapterNumber,
          currentPage: 1,
          scrollPercent: 100,
        })
        .then((res) => {
          if (active) setProgress(res.progress);
        })
        .catch(() => undefined);
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user, novel._id, chapter.chapterNumber]);

  const composedHtml = useMemo(() => {
    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const renderPlate = (ill: { imageUrl: string; caption?: string }) => {
      const alt = escapeHtml(ill.caption || chapter.title);
      const caption = ill.caption ? `<figcaption>${escapeHtml(ill.caption)}</figcaption>` : '';
      return `<figure><img src="${escapeHtml(ill.imageUrl)}" alt="${alt}" />${caption}</figure>`;
    };

    const startPlates = (chapter.illustrations ?? [])
      .filter((ill) => ill.placement === 'chapter-start')
      .map(renderPlate)
      .join('');

    const endPlates = (chapter.illustrations ?? [])
      .filter((ill) => ill.placement === 'chapter-end')
      .map(renderPlate)
      .join('');

    return `${startPlates}${chapter.content}${endPlates}`;
  }, [chapter.content, chapter.illustrations, chapter.title]);

  const showToast = (msg: string) => {
    setBookmarkMsg(msg);
    if (bookmarkTimerRef.current) window.clearTimeout(bookmarkTimerRef.current);
    bookmarkTimerRef.current = window.setTimeout(() => setBookmarkMsg(''), 2500);
  };

  const activeChapterBookmark = progress?.bookmarks.find(
    (b) => b.chapterNumber === chapter.chapterNumber
  );

  const handleBookmark = async () => {
    if (!user) {
      showToast('Sign in to bookmark');
      return;
    }
    try {
      if (activeChapterBookmark) {
        const res = await api.progress.removeBookmark(novel._id, activeChapterBookmark._id);
        setProgress(res.progress);
        showToast('Bookmark removed');
      } else {
        const res = await api.progress.addBookmark(novel._id, {
          chapterNumber: chapter.chapterNumber,
          pageNumber: 1,
          label: `Ch. ${chapter.chapterNumber}: ${chapter.title}`,
        });
        setProgress(res.progress);
        showToast('Chapter bookmarked');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update bookmark');
    }
  };

  const handleRemoveBookmark = async (bookmarkId: string) => {
    try {
      const res = await api.progress.removeBookmark(novel._id, bookmarkId);
      setProgress(res.progress);
    } catch {
      // Ignore silent failure
    }
  };

  const st = SURFACE_STYLES[surface];

  return (
    <div className={`min-h-screen transition-colors duration-200 ${st.bg} ${st.text}`}>
      {/* Header */}
      <header className={`sticky top-0 z-30 border-b ${st.border} ${st.card}`}>
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/series/${novel.slug}`}
              className={`inline-flex items-center gap-1.5 rounded-lg border ${st.border} px-2.5 py-1.5 text-xs font-medium ${st.muted} hover:opacity-80`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Series</span>
            </Link>
            <div className="truncate">
              <p className="truncate text-sm font-bold">{novel.title}</p>
              <p className={`truncate text-[11px] ${st.muted}`}>
                Chapter {chapter.chapterNumber}: {chapter.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {bookmarkMsg && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#b45309]">
                {bookmarkMsg}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleBookmark()}
              aria-label={activeChapterBookmark ? 'Remove bookmark' : 'Bookmark chapter'}
              aria-pressed={Boolean(activeChapterBookmark)}
              title={activeChapterBookmark ? 'Remove bookmark' : 'Bookmark this chapter'}
              className={`rounded-lg border ${st.border} p-2 cursor-pointer transition-colors ${
                activeChapterBookmark ? 'text-[#b45309] border-[#b45309]/50 bg-amber-500/10' : ''
              }`}
            >
              <Bookmark className={`h-4 w-4 ${activeChapterBookmark ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowToc(true)}
              aria-label="Chapter index"
              className={`rounded-lg border ${st.border} p-2 cursor-pointer`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((p) => !p)}
              aria-label="Typography settings"
              className={`inline-flex items-center gap-1.5 rounded-lg border ${st.border} px-2.5 py-1.5 text-xs font-semibold cursor-pointer`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reader</span>
            </button>
          </div>
        </div>

        {/* Typography & Theme Controls */}
        {showSettings && (
          <div className={`border-t ${st.border} ${st.card} px-4 py-3`}>
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className={st.muted}>Theme:</span>
                {(Object.keys(SURFACE_STYLES) as ReaderSurface[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSurface(key)}
                    className={`rounded-full border px-3 py-1 font-medium cursor-pointer ${
                      surface === key ? 'border-[#b45309] text-[#b45309]' : st.border
                    }`}
                  >
                    {SURFACE_STYLES[key].label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className={st.muted}>Font:</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(15, s - 1))}
                  className={`rounded border ${st.border} px-2 py-0.5 cursor-pointer`}
                >
                  A−
                </button>
                <span className="w-9 text-center tabular-nums">{fontSize}px</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                  className={`rounded border ${st.border} px-2 py-0.5 cursor-pointer`}
                >
                  A+
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className={st.muted}>Spacing:</span>
                {[1.65, 1.85, 2.05].map((lh) => (
                  <button
                    key={lh}
                    type="button"
                    onClick={() => setLineHeight(lh)}
                    className={`rounded border px-2 py-0.5 cursor-pointer ${
                      lineHeight === lh ? 'border-[#b45309] text-[#b45309]' : st.border
                    }`}
                  >
                    {lh}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Clean 65ch Reading Column */}
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <article className={`mx-auto rounded-2xl border ${st.border} ${st.card} p-6 sm:p-12 shadow-lg`}>
          <header className="mb-8 text-center">
            <p className={`text-[11px] font-bold uppercase tracking-[0.2em] ${st.muted}`}>
              Chapter {chapter.chapterNumber}
            </p>
            <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-bold">{chapter.title}</h1>
          </header>

          <div
            className="mx-auto max-w-[65ch]"
            style={{ fontSize: `${fontSize}px`, lineHeight }}
          >
            <SafeHtmlBlock html={composedHtml} />
          </div>

          <footer className={`mx-auto mt-12 flex max-w-[65ch] items-center justify-between border-t ${st.border} pt-6 text-xs`}>
            {prevChapterNumber ? (
              <Link
                href={`/read/${novel.slug}/${prevChapterNumber}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border ${st.border} px-3.5 py-2 font-semibold hover:opacity-80`}
              >
                <ChevronLeft className="h-4 w-4" />
                Chapter {prevChapterNumber}
              </Link>
            ) : (
              <span />
            )}

            {nextChapterNumber ? (
              <Link
                href={`/read/${novel.slug}/${nextChapterNumber}`}
                className="inline-flex items-center gap-1.5 rounded-lg gold-button-gradient px-4 py-2 font-bold"
              >
                Chapter {nextChapterNumber}
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link href={`/series/${novel.slug}`} className="font-semibold text-[#b45309] hover:underline">
                Back to Series Hub
              </Link>
            )}
          </footer>
        </article>
      </main>

      {/* Chapter Drawer */}
      {showToc && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/55">
          <aside className={`flex h-full w-[min(90vw,340px)] flex-col border-l ${st.border} ${st.card} p-5 overflow-y-auto`}>
            <div className="flex items-center justify-between border-b pb-3 border-current/15">
              <h2 className="text-sm font-bold uppercase tracking-wider">Chapters</h2>
              <button
                type="button"
                onClick={() => setShowToc(false)}
                aria-label="Close chapters"
                className="p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-3 space-y-1">
              {toc.map((ch) => (
                <li key={ch._id}>
                  <Link
                    href={`/read/${novel.slug}/${ch.chapterNumber}`}
                    onClick={() => setShowToc(false)}
                    className={`block rounded-lg px-3 py-2 text-xs ${
                      ch.chapterNumber === chapter.chapterNumber
                        ? 'gold-button-gradient font-bold'
                        : 'hover:bg-black/10 dark:hover:bg-white/5'
                    }`}
                  >
                    {ch.chapterNumber}. {ch.title}
                  </Link>
                </li>
              ))}
            </ul>

            {user && (
              <div className="mt-6 border-t border-current/15 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider mb-2">
                  Saved Bookmarks ({progress?.bookmarks.length ?? 0})
                </h3>
                {progress && progress.bookmarks.length > 0 ? (
                  <ul className="space-y-1.5">
                    {progress.bookmarks.map((bm) => (
                      <li
                        key={bm._id}
                        className={`flex items-center justify-between gap-2 rounded-lg border ${st.border} px-2.5 py-1.5 text-xs`}
                      >
                        <Link
                          href={`/read/${novel.slug}/${bm.chapterNumber}`}
                          onClick={() => setShowToc(false)}
                          className="truncate font-medium text-[#b45309] hover:underline"
                        >
                          {bm.label}
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleRemoveBookmark(bm._id)}
                          aria-label={`Remove ${bm.label}`}
                          className="shrink-0 p-1 text-rose-500 hover:opacity-75 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={`text-xs ${st.muted}`}>Tap the bookmark icon while reading to save chapters.</p>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
