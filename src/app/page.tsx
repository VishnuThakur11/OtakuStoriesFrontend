'use client';

import Lenis from 'lenis';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Film,
  ListVideo,
  Play,
  Plus,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { BookCard } from '@/components/book/BookCard';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLiteMode } from '@/components/providers/LiteModeProvider';
import { PlaylistSelectorModal } from '@/components/video/PlaylistSelectorModal';
import { api } from '@/lib/api';
import type {
  ExplanationVideo,
  Novel,
  ReadingProgress,
  SeriesFormat,
  VideoCategory,
} from '@/types/story';

const HeroStageCanvas = dynamic(
  () => import('@/components/three/HeroStageCanvas').then((m) => m.HeroStageCanvas),
  { ssr: false }
);

const VIDEO_CATEGORIES: Array<{ label: string; value: '' | VideoCategory }> = [
  { label: 'All Videos', value: '' },
  { label: 'Story Recaps', value: 'Story Recap' },
  { label: 'Character Lore', value: 'Character Lore' },
  { label: 'Series Guide', value: 'Series Guide' },
  { label: 'Worldbuilding', value: 'Worldbuilding' },
];

function HomeShowcaseContent() {
  const { user } = useAuth();
  const { liteMode } = useLiteMode();
  const router = useRouter();
  const searchParams = useSearchParams();
  const navQuery = searchParams.get('q') ?? '';

  const deferredNavQuery = useDeferredValue(navQuery);

  const [novels, setNovels] = useState<Novel[]>([]);
  const [videos, setVideos] = useState<ExplanationVideo[]>([]);
  const [progressList, setProgressList] = useState<ReadingProgress[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<'' | VideoCategory>('');
  const [selectedFormat, setSelectedFormat] = useState<'' | SeriesFormat>('');
  const [selectedPlaylistModal, setSelectedPlaylistModal] = useState<{
    title: string;
    videos: ExplanationVideo[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (liteMode) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [liteMode]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.novels.listPublished(), api.videos.listPublished()])
      .then(([novelRes, videoRes]) => {
        if (!active) return;
        setNovels(novelRes.novels);
        setVideos(videoRes.videos);
      })
      .catch(() => {
        if (active) setError('Unable to connect to the archive backend.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProgressList([]);
      return;
    }
    api.progress
      .list()
      .then((res) => setProgressList(res.progress))
      .catch(() => undefined);
  }, [user]);

  // O(1) indexed hash maps for progress, novels, and linked videos
  const progressByNovelId = useMemo(() => {
    const map = new Map<string, { chapter: number; percent: number }>();
    for (const item of progressList) {
      const id = typeof item.novelId === 'string' ? item.novelId : item.novelId?._id;
      if (id) {
        map.set(id, {
          chapter: item.currentChapterNumber,
          percent: item.scrollPercent,
        });
      }
    }
    return map;
  }, [progressList]);

  const { novelById, novelByLowerTitle } = useMemo(() => {
    const byId = new Map<string, Novel>();
    const byTitle = new Map<string, Novel>();
    for (const n of novels) {
      byId.set(n._id, n);
      byTitle.set(n.title.toLowerCase(), n);
    }
    return { novelById: byId, novelByLowerTitle: byTitle };
  }, [novels]);

  const { videoByNovelId, videoByLowerSeries } = useMemo(() => {
    const byNovelId = new Map<string, ExplanationVideo>();
    const bySeries = new Map<string, ExplanationVideo>();
    for (const v of videos) {
      if (v.novelId && !byNovelId.has(v.novelId)) {
        byNovelId.set(v.novelId, v);
      }
      const key = v.seriesTitle.toLowerCase();
      if (!bySeries.has(key)) {
        bySeries.set(key, v);
      }
    }
    return { videoByNovelId: byNovelId, videoByLowerSeries: bySeries };
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = deferredNavQuery.trim().toLowerCase();
    return videos.filter((vid) => {
      const matchesCat = !selectedCategory || vid.category === selectedCategory;
      const matchesQuery =
        !q ||
        vid.title.toLowerCase().includes(q) ||
        vid.description.toLowerCase().includes(q) ||
        vid.seriesTitle.toLowerCase().includes(q) ||
        (vid.playlistName?.toLowerCase().includes(q) ?? false);
      return matchesCat && matchesQuery;
    });
  }, [videos, selectedCategory, deferredNavQuery]);

  // Collapse videos sharing the same playlist into one selectable playlist card
  const videoShelfItems = useMemo(() => {
    type VideoShelfItem =
      | { kind: 'single'; key: string; video: ExplanationVideo }
      | { kind: 'playlist'; key: string; title: string; videos: ExplanationVideo[] };

    const groups = new Map<string, { title: string; videos: ExplanationVideo[] }>();
    const order: Array<{ type: 'single'; video: ExplanationVideo } | { type: 'playlist'; key: string }> = [];

    for (const vid of filteredVideos) {
      const playlistTitle = vid.playlistName?.trim() ?? '';
      const playlistKey = (vid.playlistSlug?.trim() || playlistTitle).toLowerCase();

      if (!playlistKey) {
        order.push({ type: 'single', video: vid });
        continue;
      }

      const existing = groups.get(playlistKey);
      if (existing) {
        existing.videos.push(vid);
      } else {
        groups.set(playlistKey, {
          title: playlistTitle || vid.seriesTitle || 'Playlist',
          videos: [vid],
        });
        order.push({ type: 'playlist', key: playlistKey });
      }
    }

    const result: VideoShelfItem[] = [];
    for (const entry of order) {
      if (entry.type === 'single') {
        result.push({ kind: 'single', key: entry.video._id, video: entry.video });
      } else {
        const group = groups.get(entry.key)!;
        if (group.videos.length === 1) {
          const only = group.videos[0];
          result.push({ kind: 'single', key: only._id, video: only });
        } else {
          const sorted = [...group.videos].sort((a, b) => {
            const epDiff = (a.episodeOrder ?? 1) - (b.episodeOrder ?? 1);
            if (epDiff !== 0) return epDiff;
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          });
          result.push({
            kind: 'playlist',
            key: `playlist:${entry.key}`,
            title: group.title,
            videos: sorted,
          });
        }
      }
    }
    return result;
  }, [filteredVideos]);

  const filteredNovels = useMemo(() => {
    const q = deferredNavQuery.trim().toLowerCase();
    return novels.filter((novel) => {
      const matchesFormat = !selectedFormat || (novel.format ?? 'light-novel') === selectedFormat;
      const matchesQuery =
        !q ||
        novel.title.toLowerCase().includes(q) ||
        novel.synopsis.toLowerCase().includes(q) ||
        novel.authorName.toLowerCase().includes(q);
      return matchesFormat && matchesQuery;
    });
  }, [novels, selectedFormat, deferredNavQuery]);

  const safeIdx = novels.length > 0 ? activeIndex % novels.length : 0;
  const activeNovel = novels[safeIdx] ?? null;
  const activeProgress = activeNovel ? progressByNovelId.get(activeNovel._id) : undefined;

  const activeLinkedVideo = useMemo(() => {
    if (!activeNovel) return videos[0] ?? null;
    return (
      videoByNovelId.get(activeNovel._id) ??
      videoByLowerSeries.get(activeNovel.title.toLowerCase()) ??
      videos[0] ??
      null
    );
  }, [activeNovel, videos, videoByNovelId, videoByLowerSeries]);

  const handleWatchHeroVideo = () => {
    if (activeLinkedVideo) {
      router.push(`/videos/${activeLinkedVideo.slug}`);
    } else {
      document.getElementById('videos')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenNovel = useCallback(
    (slug: string) => {
      router.push(`/series/${slug}`);
    },
    [router]
  );

  return (
    <div className="bg-[#faf6f0] text-[#1f1a17] min-h-screen overflow-x-hidden">
      {/* 1. Variant 1A Hero: Shinkai Sakura Veranda + Editorial Serif + 3 Floating 3D Books */}
      <section className="relative overflow-hidden border-b border-stone-900/10 bg-[#faf6f0]">
        {/* Painterly Sakura Courtyard Backdrop with smooth cream feathering on mobile & desktop */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src="/covers/hero-sakura-veranda.jpg"
            alt=""
            className="h-full w-full object-cover object-right opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#faf6f0]/95 via-[#faf6f0]/75 to-[#faf6f0]/20 lg:hidden" />
          <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#faf6f0] via-[#faf6f0]/88 to-transparent w-[62%]" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#faf6f0] to-transparent" />
        </div>

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-4 sm:gap-6 px-4 py-8 sm:px-8 lg:min-h-[540px] lg:grid-cols-[0.92fr_1.08fr] lg:gap-6 lg:py-8">
          {/* Left Editorial Column with min-w-0 preventing mobile horizontal grid blowout */}
          <div className="relative pl-6 sm:pl-12 max-w-xl w-full min-w-0 py-2">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute left-0 top-4 font-serif text-3xl sm:text-5xl tracking-[0.28em] text-[#1f1a17]/[0.09]"
              style={{ writingMode: 'vertical-rl' }}
            >
              物語
            </span>

            {activeNovel ? (
              <>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#b45309]">
                  {activeNovel.genres[0] ?? 'Collector Edition'} · Vol.{' '}
                  {String(safeIdx + 1).padStart(2, '0')}
                </p>

                <h1 className="mt-2.5 font-display text-3xl sm:text-5xl lg:text-[54px] font-bold uppercase tracking-tight leading-[1.04] text-[#1f1a17] break-words">
                  {activeNovel.title}
                </h1>

                <p className="mt-3.5 text-sm leading-relaxed text-stone-700 line-clamp-2">
                  {activeNovel.synopsis}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/read/${activeNovel.slug}/${activeProgress?.chapter ?? 1}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1f1a17] px-6 py-2.5 text-xs font-semibold text-[#faf6f0] shadow-md shadow-stone-900/15 hover:bg-[#382f2a] transition-colors"
                  >
                    <span>
                      {activeProgress
                        ? `Continue Ch. ${activeProgress.chapter}`
                        : 'Read Chapter 1'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <button
                    type="button"
                    onClick={handleWatchHeroVideo}
                    className="inline-flex items-center gap-2 rounded-full border border-stone-900/20 bg-[#faf6f0]/90 px-5 py-2.5 text-xs font-semibold text-[#1f1a17] backdrop-blur-xs hover:border-stone-900/50 cursor-pointer transition-colors"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    Watch Explanation Video
                  </button>
                </div>

                {/* Minimal Stepper & 3D Series Inspection Link */}
                <div className="mt-7 flex flex-wrap items-center gap-4 text-xs text-stone-600">
                  {novels.length > 1 && (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIndex((prev) => (prev - 1 + novels.length) % novels.length)
                        }
                        aria-label="Previous featured volume"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-900/15 bg-white/80 text-[#1f1a17] hover:border-stone-900/45 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular-nums font-semibold tracking-wider text-stone-700">
                        {String(safeIdx + 1).padStart(2, '0')} /{' '}
                        {String(novels.length).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveIndex((prev) => (prev + 1) % novels.length)}
                        aria-label="Next featured volume"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-900/15 bg-white/80 text-[#1f1a17] hover:border-stone-900/45 cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <Link
                    href={`/series/${activeNovel.slug}`}
                    className="font-medium text-stone-600 underline-offset-4 hover:text-[#1f1a17] hover:underline"
                  >
                    Open Series &amp; 3D Inspector →
                  </Link>
                </div>
              </>
            ) : (
              <div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#1f1a17]">
                  OTAKU STORY ATELIER
                </h1>
                <p className="mt-3 text-sm text-stone-600">
                  {loading
                    ? 'Opening library veranda...'
                    : 'Sign in as Admin to upload illustrated volumes and anime explanation videos.'}
                </p>
              </div>
            )}
          </div>

          {/* Right Stage: 3 Floating Hardcover Books over White Marble Plinth */}
          <div className="relative h-[320px] sm:h-[440px] lg:h-[500px] w-full min-w-0 overflow-hidden">
            {liteMode ? (
              <div className="flex h-full items-center justify-center gap-3 px-4">
                {novels.slice(0, 3).map((n, idx) => (
                  <Link
                    key={n._id}
                    href={`/series/${n.slug}`}
                    className={`overflow-hidden rounded-r-lg shadow-xl transition-transform hover:-translate-y-1 ${
                      idx === 1 ? 'h-64 w-44 z-10' : 'h-52 w-36'
                    }`}
                  >
                    <img
                      src={n.coverImageUrl || '/covers/crimson-moon-academy.jpg'}
                      alt={n.title}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <HeroStageCanvas
                novels={novels}
                activeIndex={safeIdx}
                onSelectNovel={setActiveIndex}
                onOpenNovel={handleOpenNovel}
              />
            )}
          </div>
        </div>
      </section>

      {/* 2. Anime Explanations & Lore Videos Section */}
      <section id="videos" className="below-fold-section mx-auto max-w-7xl px-4 py-10 sm:py-14 sm:px-8">
        <div className="flex flex-col gap-4 pb-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1a17]">
              Anime Explanations &amp; Lore Videos
            </h2>
            {user?.role === 'admin' && (
              <Link
                href="/upload?tab=video"
                className="inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#1f1a17] hover:border-stone-900/40"
              >
                <Plus className="h-3 w-3" />
                Upload Video
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {VIDEO_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.value;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1f1a17] text-[#faf6f0]'
                      : 'border border-stone-900/15 bg-white/80 text-stone-700 hover:border-stone-900/40'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {navQuery && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-stone-900/10 bg-white px-4 py-2 text-xs text-stone-600">
            <span>
              Filtering by search: <strong className="text-[#1f1a17]">{navQuery}</strong>
            </span>
            <Link href="/#videos" className="font-semibold text-[#9a3412] hover:underline">
              Clear search
            </Link>
          </div>
        )}

        {loading ? (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-video animate-pulse rounded-2xl bg-stone-200/80" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-stone-200/70" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-sm text-rose-700">
            {error}
          </div>
        ) : videoShelfItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-900/20 bg-white/75 p-14 text-center">
            <Film className="mx-auto h-9 w-9 text-stone-400" />
            <h3 className="mt-3 font-display text-xl font-semibold text-[#1f1a17]">
              No explanation videos match yet
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              {user?.role === 'admin'
                ? 'Upload your first MP4 or WebM anime explanation video in the Creator Upload Studio.'
                : 'Try clearing the category or search filter above.'}
            </p>
            {user?.role === 'admin' && (
              <Link
                href="/upload?tab=video"
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#1f1a17] px-5 py-2 text-xs font-semibold text-[#faf6f0]"
              >
                <Plus className="h-3.5 w-3.5" />
                Upload Video
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {videoShelfItems.map((item) => {
              if (item.kind === 'playlist') {
                const lead = item.videos[0];
                return (
                  <article key={item.key} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlaylistModal({ title: item.title, videos: item.videos })
                      }
                      className="relative w-full text-left cursor-pointer"
                    >
                      {/* Stacked playlist card layers */}
                      <div
                        aria-hidden="true"
                        className="absolute -top-2 inset-x-3 h-full rounded-2xl border border-stone-900/10 bg-[#e8dfd0]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute -top-1 inset-x-1.5 h-full rounded-2xl border border-stone-900/10 bg-[#f0e9dd]"
                      />
                      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-stone-900/15 bg-[#e8e0d2] shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg">
                        <img
                          src={lead.thumbnailUrl || '/covers/crimson-moon-academy.jpg'}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />

                        <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#1f1a17]/85 px-2.5 py-1 text-[11px] font-semibold text-[#faf6f0] backdrop-blur-xs">
                          <ListVideo className="h-3 w-3" />
                          Playlist · {item.videos.length} Videos
                        </span>

                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/25"
                        >
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-[#1f1a17] shadow-md backdrop-blur-md transition-transform group-hover:scale-110">
                            <Play className="h-5 w-5 fill-current translate-x-0.5" />
                          </span>
                        </span>

                        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-[#1f1a17]/85 px-2 py-0.5 text-[11px] font-semibold text-[#faf6f0]">
                          {item.videos.length} Episodes
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPlaylistModal({ title: item.title, videos: item.videos })
                      }
                      className="mt-3 text-left font-display text-lg font-bold leading-snug text-[#1f1a17] hover:text-[#9a3412] transition-colors cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {lead.category} · {item.videos.length} videos · Click to select episode
                    </p>
                  </article>
                );
              }

              const vid = item.video;
              return (
                <article key={vid._id} className="group flex flex-col">
                  <Link
                    href={`/videos/${vid.slug}`}
                    className="relative aspect-video w-full overflow-hidden rounded-2xl border border-stone-900/10 bg-[#e8e0d2] shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg text-left"
                  >
                    <img
                      src={vid.thumbnailUrl || '/covers/crimson-moon-academy.jpg'}
                      alt={vid.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />

                    <span
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center bg-black/10 transition-colors group-hover:bg-black/20"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-[#1f1a17] shadow-md backdrop-blur-md transition-transform group-hover:scale-110">
                        <Play className="h-5 w-5 fill-current translate-x-0.5" />
                      </span>
                    </span>

                    <span className="absolute bottom-2.5 right-2.5 rounded-md bg-[#1f1a17]/85 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#faf6f0]">
                      {vid.durationLabel || '05:00'}
                    </span>
                  </Link>

                  <Link
                    href={`/videos/${vid.slug}`}
                    className="mt-3 font-display text-lg font-bold leading-snug text-[#1f1a17] hover:text-[#9a3412] transition-colors"
                  >
                    {vid.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {vid.playlistName || vid.seriesTitle} · {vid.category}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Novels & Manga Showcase Section */}
      <section
        id="novels-manga"
        className="below-fold-section mx-auto max-w-7xl border-t border-stone-900/10 px-4 py-10 sm:py-14 sm:px-8"
      >
        <div className="flex flex-col gap-4 pb-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1f1a17]">
              Novels &amp; Manga
            </h2>
            {user?.role === 'admin' && (
              <Link
                href="/upload"
                className="inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#1f1a17] hover:border-stone-900/40"
              >
                <Plus className="h-3 w-3" />
                Add Series
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { label: 'All Works', value: '' },
                { label: 'Light Novels', value: 'light-novel' },
                { label: 'Manga & Comics', value: 'comic' },
              ] as const
            ).map((opt) => {
              const active = selectedFormat === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSelectedFormat(opt.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1f1a17] text-[#faf6f0]'
                      : 'border border-stone-900/15 bg-white/80 text-stone-700 hover:border-stone-900/40'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="aspect-[2/3] animate-pulse rounded-r-xl rounded-l-sm bg-stone-200/80"
              />
            ))}
          </div>
        ) : filteredNovels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-900/20 bg-white/75 p-12 text-center">
            <BookOpen className="mx-auto h-9 w-9 text-stone-400" />
            <h3 className="mt-3 font-display text-xl font-semibold text-[#1f1a17]">
              No matching novels or manga
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              Try switching filters or upload a new volume in the Creator Studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-7 sm:grid-cols-3 lg:grid-cols-5">
            {filteredNovels.map((novel) => {
              const prog = progressByNovelId.get(novel._id);
              return (
                <BookCard
                  key={novel._id}
                  novel={novel}
                  resumeChapter={prog?.chapter}
                  progressPercent={prog?.percent}
                />
              );
            })}
          </div>
        )}
      </section>

      {selectedPlaylistModal && (
        <PlaylistSelectorModal
          playlistTitle={selectedPlaylistModal.title}
          videos={selectedPlaylistModal.videos}
          onClose={() => setSelectedPlaylistModal(null)}
        />
      )}
    </div>
  );
}

export default function LibraryHomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center text-sm text-stone-500">
          Loading Atelier...
        </div>
      }
    >
      <HomeShowcaseContent />
    </Suspense>
  );
}
