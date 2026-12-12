'use client';

import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  List,
  ScrollText,
  Settings2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeHtmlBlock } from '@/components/book/SafeHtmlBlock';
import { useAuth } from '@/components/providers/AuthProvider';
import type { AmbientLightingPreset } from '@/components/three/SpatialReaderCanvas';
import { api } from '@/lib/api';
import { paginateChapterHtml } from '@/lib/sanitize';
import type { Chapter, ChapterSummary, Novel, ReadingProgress } from '@/types/story';

const SpatialReaderCanvas = dynamic(
  () =>
    import('@/components/three/SpatialReaderCanvas').then((m) => m.SpatialReaderCanvas),
  { ssr: false }
);

type ReaderTheme = 'paper' | 'white' | 'sepia' | 'night';
type ReaderMode = '3d-curve' | 'flat' | 'scroll';

const THEME_STYLES: Record<
  ReaderTheme,
  { label: string; swatch: string; outer: string; page: string; border: string; muted: string }
> = {
  night: {
    label: 'Obsidian',
    swatch: 'bg-[#16181e]',
    outer: 'bg-[#090b10] text-[#ece6da]',
    page: 'bg-[#121624] text-[#ece6da]',
    border: 'border-[#06b6d4]/25',
    muted: 'text-[#9d9483]',
  },
  paper: {
    label: 'Vellum',
    swatch: 'bg-[#fcf8ef]',
    outer: 'bg-[#e7dfd1] text-[#221c15]',
    page: 'bg-[#fcf8ef] text-[#221c15]',
    border: 'border-[#dcd1be]',
    muted: 'text-[#6a5e50]',
  },
  white: {
    label: 'Ivory',
    swatch: 'bg-white',
    outer: 'bg-[#eaecf0] text-[#18181b]',
    page: 'bg-white text-[#18181b]',
    border: 'border-[#dcdce2]',
    muted: 'text-[#62626d]',
  },
  sepia: {
    label: 'Sepia',
    swatch: 'bg-[#f4e8d1]',
    outer: 'bg-[#d9cab0] text-[#332415]',
    page: 'bg-[#f4e8d1] text-[#332415]',
    border: 'border-[#ceb998]',
    muted: 'text-[#6c533c]',
  },
};

interface BookReaderProps {
  novel: Novel;
  chapter: Chapter;
  toc: ChapterSummary[];
  prevChapterNumber: number | null;
  nextChapterNumber: number | null;
  initialPage?: number;
}

export function BookReader({
  novel,
  chapter,
  toc,
  prevChapterNumber,
  nextChapterNumber,
  initialPage = 1,
}: BookReaderProps) {
  const router = useRouter();
  const { user } = useAuth();

  const [mode, setMode] = useState<ReaderMode>('3d-curve');
  const [theme, setTheme] = useState<ReaderTheme>('night');
  const [twoPageSpread, setTwoPageSpread] = useState(true);
  const [fontSize, setFontSize] = useState(18);
  const [curvature, setCurvature] = useState(82);
  const [lighting, setLighting] = useState<AmbientLightingPreset>('amber-dusk');
  const [spatialHudVisible, setSpatialHudVisible] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);

  const [currentPage, setCurrentPage] = useState(initialPage);
  const [flipTrigger, setFlipTrigger] = useState<{ dir: 1 | -1; key: number } | null>(null);
  const [showToc, setShowToc] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [bookmarkFeedback, setBookmarkFeedback] = useState('');

  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('otaku_reader_theme') as ReaderTheme | null;
      const savedSize = Number(localStorage.getItem('otaku_reader_fontsize'));
      const savedMode = localStorage.getItem('otaku_reader_mode') as ReaderMode | null;
      if (savedTheme && THEME_STYLES[savedTheme]) setTheme(savedTheme);
      if (savedSize >= 15 && savedSize <= 24) setFontSize(savedSize);
      if (savedMode === '3d-curve' || savedMode === 'flat' || savedMode === 'scroll') {
        setMode(savedMode);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('otaku_reader_theme', theme);
      localStorage.setItem('otaku_reader_fontsize', String(fontSize));
      localStorage.setItem('otaku_reader_mode', mode);
    } catch {
      // Ignore storage failures
    }
  }, [theme, fontSize, mode]);

  // Ambient Web Audio score toggle (soft atmospheric harmonic pad, zero external files)
  useEffect(() => {
    if (!audioEnabled) {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      return;
    }

    try {
      const ctx = new window.AudioContext();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      masterGain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 1.4);
      masterGain.connect(ctx.destination);

      const freqs = [146.83, 220.0, 261.63]; // D3 - A3 - C4 calm ambient chord
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 480;
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.connect(filter);
        filter.connect(masterGain);
        osc.start();
      });
    } catch {
      setAudioEnabled(false);
    }

    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, [audioEnabled]);

  const composedHtml = useMemo(() => {
    const startPlates = (chapter.illustrations ?? [])
      .filter((ill) => ill.placement === 'chapter-start')
      .map(
        (ill) =>
          `<figure class="plate-illustration"><img src="${ill.imageUrl}" alt="${ill.caption || chapter.title}" />${
            ill.caption ? `<figcaption>${ill.caption}</figcaption>` : ''
          }</figure>`
      )
      .join('');

    const endPlates = (chapter.illustrations ?? [])
      .filter((ill) => ill.placement === 'chapter-end')
      .map(
        (ill) =>
          `<figure class="plate-illustration"><img src="${ill.imageUrl}" alt="${ill.caption || chapter.title}" />${
            ill.caption ? `<figcaption>${ill.caption}</figcaption>` : ''
          }</figure>`
      )
      .join('');

    return `${startPlates}${chapter.content}${endPlates}`;
  }, [chapter.content, chapter.illustrations, chapter.title]);

  const pages = useMemo(() => paginateChapterHtml(composedHtml, 210), [composedHtml]);
  const totalPages = pages.length;
  const clampedPage = Math.min(Math.max(1, currentPage), totalPages);
  const readingPercent = Math.round((clampedPage / totalPages) * 100);

  useEffect(() => {
    setCurrentPage(Math.min(Math.max(1, initialPage), totalPages));
  }, [chapter._id, initialPage, totalPages]);

  useEffect(() => {
    if (!user) return;
    void api.progress
      .getForNovel(novel._id)
      .then((res) => setProgress(res.progress))
      .catch(() => undefined);
  }, [user, novel._id]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      void api.progress
        .save(novel._id, {
          currentChapterNumber: chapter.chapterNumber,
          currentPage: clampedPage,
          scrollPercent: readingPercent,
        })
        .then((res) => setProgress(res.progress))
        .catch(() => undefined);
    }, 500);

    return () => clearTimeout(timer);
  }, [user, novel._id, chapter.chapterNumber, clampedPage, readingPercent]);

  const isSpreadActive = mode === '3d-curve' || (mode === 'flat' && twoPageSpread);
  const stepAmount = isSpreadActive ? 2 : 1;

  const goPrevPage = useCallback(() => {
    if (clampedPage > 1) {
      setFlipTrigger({ dir: -1, key: Date.now() });
      setCurrentPage(Math.max(1, clampedPage - stepAmount));
    } else if (prevChapterNumber) {
      router.push(`/novels/${novel.slug}/read/${prevChapterNumber}`);
    }
  }, [clampedPage, stepAmount, prevChapterNumber, router, novel.slug]);

  const goNextPage = useCallback(() => {
    if (clampedPage + (isSpreadActive ? 1 : 0) < totalPages) {
      setFlipTrigger({ dir: 1, key: Date.now() });
      setCurrentPage(Math.min(totalPages, clampedPage + stepAmount));
    } else if (nextChapterNumber) {
      router.push(`/novels/${novel.slug}/read/${nextChapterNumber}`);
    }
  }, [clampedPage, isSpreadActive, totalPages, stepAmount, nextChapterNumber, router, novel.slug]);

  useEffect(() => {
    if (mode === 'scroll') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNextPage();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevPage();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, goNextPage, goPrevPage]);

  const handleAddBookmark = async () => {
    if (!user) {
      setBookmarkFeedback('Sign in to bookmark');
      setTimeout(() => setBookmarkFeedback(''), 2500);
      return;
    }

    try {
      const res = await api.progress.addBookmark(novel._id, {
        chapterNumber: chapter.chapterNumber,
        pageNumber: clampedPage,
        label: `Ch. ${chapter.chapterNumber} · Page ${clampedPage}`,
      });
      setProgress(res.progress);
      setBookmarkFeedback('Page bookmarked');
      setTimeout(() => setBookmarkFeedback(''), 2000);
    } catch {
      setBookmarkFeedback('Could not bookmark');
      setTimeout(() => setBookmarkFeedback(''), 2000);
    }
  };

  const handleRemoveBookmark = async (bookmarkId: string) => {
    try {
      const res = await api.progress.removeBookmark(novel._id, bookmarkId);
      setProgress(res.progress);
    } catch {
      // Ignore error
    }
  };

  const leftPageIndex = isSpreadActive
    ? clampedPage % 2 === 0
      ? clampedPage - 2
      : clampedPage - 1
    : clampedPage - 1;
  const rightPageIndex = isSpreadActive ? leftPageIndex + 1 : -1;

  const styles = THEME_STYLES[theme];
  const characters =
    novel.characters && novel.characters.length > 0
      ? novel.characters
      : [{ name: novel.authorName, role: 'Author' }];

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        mode === '3d-curve' ? 'bg-[#090b10] text-[#f1f5f9]' : styles.outer
      }`}
    >
      {/* Thin Progress Line */}
      <div className="fixed inset-x-0 top-0 z-40 h-0.5 bg-white/10">
        <div
          className="h-full gold-button-gradient transition-all duration-300"
          style={{ width: `${readingPercent}%` }}
        />
      </div>

      {/* Top Spatial Header */}
      <header className="sticky top-0 z-30 border-b border-[#06b6d4]/20 bg-[#090b10]/85 backdrop-blur-xl text-[#f1f5f9]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/novels/${novel.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#06b6d4]/30 px-2.5 py-1 text-xs font-medium text-[#67e8f9] hover:bg-[#06b6d4]/15"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">3D Volume</span>
            </Link>
            <div className="truncate">
              <p className="truncate font-display text-base font-semibold leading-tight gold-text-gradient">
                {novel.title}
              </p>
              <p className="truncate text-[11px] text-[#94a3b8]">
                Chapter {chapter.chapterNumber} — {chapter.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {bookmarkFeedback && (
              <span className="hidden md:inline rounded-full bg-[#06b6d4]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#67e8f9]">
                {bookmarkFeedback}
              </span>
            )}

            <button
              type="button"
              onClick={() => setAudioEnabled((prev) => !prev)}
              aria-label={audioEnabled ? 'Mute ambient score' : 'Play ambient score'}
              title={audioEnabled ? 'Mute ambient score' : 'Play ambient score'}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
            >
              {audioEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#67e8f9]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleAddBookmark}
              aria-label="Bookmark page"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#06b6d4]" />
              <span className="hidden sm:inline">Bookmark</span>
            </button>

            <button
              type="button"
              onClick={() => setShowToc(true)}
              aria-label="Chapter index and bookmarks"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Chapters</span>
            </button>

            {mode !== '3d-curve' && (
              <button
                type="button"
                onClick={() => setShowSettings((prev) => !prev)}
                aria-label="Paper & typography settings"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Paper</span>
              </button>
            )}
          </div>
        </div>

        {/* Paper & Typography Settings Bar for Flat / Scroll modes */}
        {showSettings && mode !== '3d-curve' && (
          <div className="border-t border-[#06b6d4]/20 bg-[#121624] px-4 py-3">
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#94a3b8]">Surface:</span>
                {(Object.keys(THEME_STYLES) as ReaderTheme[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTheme(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium cursor-pointer ${
                      theme === key
                        ? 'border-[#06b6d4] text-[#67e8f9]'
                        : 'border-white/15 text-[#cbd5e1]'
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full border border-white/20 ${THEME_STYLES[key].swatch}`}
                    />
                    {THEME_STYLES[key].label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[#94a3b8]">Size:</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(15, s - 1))}
                  className="rounded border border-white/20 px-2 py-0.5 cursor-pointer"
                >
                  A−
                </button>
                <span className="w-8 text-center tabular-nums">{fontSize}px</span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                  className="rounded border border-white/20 px-2 py-0.5 cursor-pointer"
                >
                  A+
                </button>

                {mode === 'flat' && (
                  <button
                    type="button"
                    onClick={() => setTwoPageSpread((prev) => !prev)}
                    className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1 cursor-pointer ml-2"
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    {twoPageSpread ? '2-Page Spread' : '1-Page View'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Reading Stage */}
      <div className="relative flex-1 flex flex-col">
        {mode === '3d-curve' ? (
          <div className="relative flex-1 min-h-[calc(100vh-8.5rem)] overflow-hidden">
            <div className="absolute inset-0">
              <SpatialReaderCanvas
                novelTitle={novel.title}
                chapterNumber={chapter.chapterNumber}
                chapterTitle={chapter.title}
                leftHtml={pages[leftPageIndex] ?? ''}
                rightHtml={
                  rightPageIndex >= 0 && rightPageIndex < totalPages
                    ? pages[rightPageIndex]
                    : null
                }
                leftPageNum={leftPageIndex + 1}
                rightPageNum={
                  rightPageIndex >= 0 && rightPageIndex < totalPages
                    ? rightPageIndex + 1
                    : null
                }
                totalPages={totalPages}
                curvature={curvature}
                lighting={lighting}
                flipTrigger={flipTrigger}
                onPrevPage={goPrevPage}
                onNextPage={goNextPage}
              />
            </div>

            {/* Spatial Left & Right HUD Panels */}
            {spatialHudVisible && (
              <div className="relative z-10 mx-auto flex h-full max-w-7xl items-center justify-between px-4 py-6 pointer-events-none">
                {/* Left Spatial Controls HUD */}
                <aside className="hidden xl:flex pointer-events-auto spatial-glass w-64 flex-col gap-4 rounded-2xl p-4">
                  <div>
                    <p className="font-display text-lg font-semibold gold-text-gradient leading-snug">
                      {novel.title}
                    </p>
                    <p className="text-[11px] text-[#94a3b8]">
                      Ch. {chapter.chapterNumber} · {chapter.title}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-[#06b6d4]/20 pt-3">
                    <label
                      htmlFor="curvature-slider"
                      className="flex items-center justify-between text-[11px] font-medium text-[#cbd5e1]"
                    >
                      <span>3D Curvature Level</span>
                      <span className="tabular-nums text-[#67e8f9]">{curvature}%</span>
                    </label>
                    <input
                      id="curvature-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={curvature}
                      onChange={(e) => setCurvature(Number(e.target.value))}
                      className="w-full accent-[#06b6d4] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5 border-t border-[#06b6d4]/20 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                      Ambient Lighting
                    </p>
                    {(
                      [
                        { id: 'amber-dusk', label: 'Amber Dusk' },
                        { id: 'moonlit-indigo', label: 'Moonlit Indigo' },
                        { id: 'vellum-glow', label: 'Vellum Warm' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLighting(opt.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                          lighting === opt.id
                            ? 'bg-[#06b6d4]/20 text-[#67e8f9] border border-[#06b6d4]/40'
                            : 'text-[#cbd5e1] hover:bg-white/5'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {lighting === opt.id && <Sparkles className="h-3 w-3" />}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-[#06b6d4]/20 pt-3">
                    <button
                      type="button"
                      onClick={() => setAudioEnabled((prev) => !prev)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                        audioEnabled
                          ? 'border-[#06b6d4] bg-[#06b6d4]/15 text-[#67e8f9]'
                          : 'border-white/15 text-[#cbd5e1]'
                      }`}
                    >
                      <span>Immersive Audio</span>
                      <span>{audioEnabled ? 'Active' : 'Muted'}</span>
                    </button>
                  </div>
                </aside>

                <div className="flex-1" />

                {/* Right Characters & Quick Chapters HUD */}
                <aside className="hidden xl:flex pointer-events-auto spatial-glass w-64 flex-col gap-4 rounded-2xl p-4 max-h-[70vh]">
                  <div className="flex items-center gap-3">
                    {novel.coverImageUrl && (
                      <img
                        src={novel.coverImageUrl}
                        alt={novel.title}
                        className="h-14 w-10 rounded object-cover border border-[#06b6d4]/30 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-[#f1f5f9]">
                        {novel.title}
                      </p>
                      <p className="text-[11px] text-[#67e8f9]">
                        Ch. {chapter.chapterNumber} / {toc.length}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#06b6d4]/20 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                      Cast
                    </p>
                    <div className="mt-2 flex gap-2.5">
                      {characters.slice(0, 3).map((char, idx) => (
                        <div key={idx} className="flex flex-col items-center w-14 text-center">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#06b6d4] bg-[#181d2f] text-xs font-bold text-[#67e8f9]">
                            {char.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="mt-1 truncate w-full text-[10px] text-[#cbd5e1]">
                            {char.name.split(' ')[0]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#06b6d4]/20 pt-3 overflow-y-auto">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94a3b8] mb-2">
                      Chapters
                    </p>
                    <ul className="space-y-1">
                      {toc.map((item) => (
                        <li key={item._id}>
                          <Link
                            href={`/novels/${novel.slug}/read/${item.chapterNumber}`}
                            className={`block truncate rounded-lg px-2.5 py-1.5 text-xs ${
                              item.chapterNumber === chapter.chapterNumber
                                ? 'bg-[#06b6d4]/20 text-[#67e8f9] font-semibold border border-[#06b6d4]/40'
                                : 'text-[#cbd5e1] hover:bg-white/5'
                            }`}
                          >
                            Ch. {item.chapterNumber} — {item.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              </div>
            )}
          </div>
        ) : mode === 'flat' ? (
          /* Flat Classic 2D Book Mode */
          <div className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6 sm:py-8 flex-1 flex flex-col items-center justify-center">
            <div
              key={`${chapter._id}-${leftPageIndex}-${twoPageSpread}`}
              className={`animate-page-reveal relative w-full ${
                twoPageSpread ? 'max-w-6xl grid lg:grid-cols-2' : 'max-w-[740px]'
              } rounded-2xl border ${styles.border} ${styles.page} book-spread-shadow overflow-hidden`}
            >
              <div
                className={`flex min-h-[68vh] flex-col justify-between p-7 sm:p-11 ${
                  twoPageSpread ? `lg:border-r ${styles.border} book-gutter-left` : ''
                }`}
              >
                <div>
                  <div
                    className={`mb-6 flex items-center justify-between border-b ${styles.border} pb-3 text-[10px] uppercase tracking-[0.2em] ${styles.muted}`}
                  >
                    <span>{novel.title}</span>
                    <span>Chapter {chapter.chapterNumber}</span>
                  </div>

                  {leftPageIndex === 0 && (
                    <header className="mb-8 text-center">
                      <p className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${styles.muted}`}>
                        Chapter {chapter.chapterNumber}
                      </p>
                      <h1 className="mt-2 font-display text-3xl font-semibold">{chapter.title}</h1>
                    </header>
                  )}

                  <div style={{ fontSize: `${fontSize}px` }}>
                    <SafeHtmlBlock html={pages[leftPageIndex] ?? ''} />
                  </div>
                </div>

                <div
                  className={`mt-6 flex items-center justify-between border-t ${styles.border} pt-3 text-[11px] ${styles.muted}`}
                >
                  <span>{chapter.title}</span>
                  <span>
                    {leftPageIndex + 1} / {totalPages}
                  </span>
                </div>
              </div>

              {twoPageSpread && (
                <div className="hidden lg:flex min-h-[68vh] flex-col justify-between p-11 book-gutter-right">
                  <div>
                    <div
                      className={`mb-6 flex items-center justify-between border-b ${styles.border} pb-3 text-[10px] uppercase tracking-[0.2em] ${styles.muted}`}
                    >
                      <span>{chapter.title}</span>
                      <span>{novel.authorName}</span>
                    </div>

                    {rightPageIndex < totalPages ? (
                      <div style={{ fontSize: `${fontSize}px` }}>
                        <SafeHtmlBlock html={pages[rightPageIndex]} />
                      </div>
                    ) : (
                      <div className={`flex h-64 flex-col items-center justify-center text-center ${styles.muted}`}>
                        <p className="font-display text-xl italic">
                          End of Chapter {chapter.chapterNumber}
                        </p>
                        {nextChapterNumber && (
                          <Link
                            href={`/novels/${novel.slug}/read/${nextChapterNumber}`}
                            className="mt-4 rounded-xl gold-button-gradient px-5 py-2 text-xs font-bold uppercase tracking-wider"
                          >
                            Continue to Chapter {nextChapterNumber} →
                          </Link>
                        )}
                      </div>
                    )}
                  </div>

                  <div
                    className={`mt-6 flex items-center justify-between border-t ${styles.border} pt-3 text-[11px] ${styles.muted}`}
                  >
                    <span>Otaku Story Atelier</span>
                    <span>
                      {rightPageIndex < totalPages
                        ? `${rightPageIndex + 1} / ${totalPages}`
                        : 'End'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Vertical Webtoon / Scroll Mode */
          <div className="mx-auto w-full max-w-3xl px-4 py-8 pb-28">
            <article
              className={`rounded-2xl border ${styles.border} ${styles.page} p-7 sm:p-14 book-spread-shadow`}
            >
              <header className="mb-10 text-center">
                <p className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${styles.muted}`}>
                  Chapter {chapter.chapterNumber}
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold">
                  {chapter.title}
                </h1>
              </header>

              <div style={{ fontSize: `${fontSize}px` }}>
                <SafeHtmlBlock html={composedHtml} />
              </div>
            </article>
          </div>
        )}

        {/* Bottom Spatial Control Dock */}
        <div className="sticky bottom-4 z-30 mx-auto w-[min(95vw,920px)] px-2 pb-2">
          <div className="spatial-glass rounded-2xl px-4 py-3 text-[#f1f5f9] flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {prevChapterNumber ? (
                  <Link
                    href={`/novels/${novel.slug}/read/${prevChapterNumber}`}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#cbd5e1] hover:text-white"
                  >
                    ‹ Prev Ch.
                  </Link>
                ) : (
                  <span className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/30">
                    ‹ Prev Ch.
                  </span>
                )}

                <span className="font-medium text-[#67e8f9]">
                  Ch. {chapter.chapterNumber} — {chapter.title}
                </span>

                {nextChapterNumber ? (
                  <Link
                    href={`/novels/${novel.slug}/read/${nextChapterNumber}`}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#cbd5e1] hover:text-white"
                  >
                    Next Ch. ›
                  </Link>
                ) : (
                  <span className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/30">
                    Next Ch. ›
                  </span>
                )}
              </div>

              <span className="text-[11px] tabular-nums text-[#94a3b8]">
                Page {clampedPage} of {totalPages} ({readingPercent}%)
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Page Turn Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrevPage}
                  disabled={clampedPage <= 1 && !prevChapterNumber}
                  aria-label="Previous page"
                  className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextPage}
                  disabled={
                    clampedPage + (isSpreadActive ? 1 : 0) >= totalPages && !nextChapterNumber
                  }
                  aria-label="Next page"
                  className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* View Mode Switcher */}
              <div
                role="group"
                aria-label="Reading view mode"
                className="flex items-center rounded-xl border border-[#06b6d4]/30 bg-[#0b101d] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setMode('3d-curve')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                    mode === '3d-curve'
                      ? 'gold-button-gradient'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  3D Curve
                </button>
                <button
                  type="button"
                  onClick={() => setMode('flat')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                    mode === 'flat'
                      ? 'gold-button-gradient'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3 w-3" />
                  Flat
                </button>
                <button
                  type="button"
                  onClick={() => setMode('scroll')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                    mode === 'scroll'
                      ? 'gold-button-gradient'
                      : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <ScrollText className="h-3 w-3" />
                  Scroll
                </button>
              </div>

              {/* Spatial HUD Toggle */}
              {mode === '3d-curve' && (
                <button
                  type="button"
                  onClick={() => setSpatialHudVisible((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#06b6d4]/40 bg-[#06b6d4]/12 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#67e8f9] hover:bg-[#06b6d4]/20 cursor-pointer"
                >
                  {spatialHudVisible ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  Spatial HUD
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Table of Contents & Bookmarks Drawer */}
      {showToc && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <aside
            aria-label="Table of contents and bookmarks"
            className="flex h-full w-[min(90vw,360px)] flex-col border-l border-[#06b6d4]/30 bg-[#111420] p-6 text-[#f1f5f9] shadow-2xl overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#06b6d4]/20 pb-3.5">
              <h2 className="font-display text-xl font-semibold gold-text-gradient">Contents</h2>
              <button
                type="button"
                onClick={() => setShowToc(false)}
                aria-label="Close contents drawer"
                className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-1">
              {toc.map((item) => (
                <Link
                  key={item._id}
                  href={`/novels/${novel.slug}/read/${item.chapterNumber}`}
                  onClick={() => setShowToc(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                    item.chapterNumber === chapter.chapterNumber
                      ? 'gold-button-gradient font-semibold'
                      : 'text-[#cbd5e1] hover:bg-white/5'
                  }`}
                >
                  <span className="truncate">
                    {item.chapterNumber}. {item.title}
                  </span>
                </Link>
              ))}
            </div>

            {progress && progress.bookmarks.length > 0 && (
              <div className="mt-8">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                  Saved Bookmarks
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {progress.bookmarks.map((bm) => (
                    <li
                      key={bm._id}
                      className="flex items-center justify-between rounded-lg border border-[#06b6d4]/25 px-3 py-2 text-xs"
                    >
                      <Link
                        href={`/novels/${novel.slug}/read/${bm.chapterNumber}?page=${bm.pageNumber}`}
                        onClick={() => setShowToc(false)}
                        className="font-medium text-[#67e8f9] hover:underline"
                      >
                        {bm.label}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveBookmark(bm._id)}
                        aria-label={`Remove bookmark ${bm.label}`}
                        className="text-red-400 hover:opacity-75 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
