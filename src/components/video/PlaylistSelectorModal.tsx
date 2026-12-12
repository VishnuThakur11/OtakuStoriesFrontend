'use client';

import { Film, ListVideo, Play, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { getVideoSourceBadge } from '@/lib/videoEmbed';
import type { ExplanationVideo } from '@/types/story';

interface PlaylistSelectorModalProps {
  playlistTitle: string;
  videos: ExplanationVideo[];
  onClose: () => void;
}

/**
 * Editorial modal listing all episodes inside a video playlist so watchers can pick
 * any episode to open in the dedicated watch & comments room.
 */
export function PlaylistSelectorModal({
  playlistTitle,
  videos,
  onClose,
}: PlaylistSelectorModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const firstVideo = videos[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="playlist-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-stone-900/15 bg-[#faf6f0] text-[#1f1a17] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-900/10 bg-white/80 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#b45309]">
              <ListVideo className="h-3.5 w-3.5" />
              <span>Playlist · {videos.length} Videos</span>
            </div>
            <h3
              id="playlist-modal-title"
              className="mt-1 font-display text-xl sm:text-2xl font-bold leading-snug text-[#1f1a17] truncate"
            >
              {playlistTitle}
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {firstVideo && (
              <Link
                href={`/videos/${firstVideo.slug}`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#1f1a17] px-4 py-2 text-xs font-semibold text-[#faf6f0] hover:bg-[#382f2a] transition-colors"
              >
                <Play className="h-3 w-3 fill-current" />
                Play All
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close playlist videos"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-900/15 bg-white text-stone-700 hover:border-stone-900/40 hover:text-[#1f1a17] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Video Selection List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {videos.map((vid, idx) => {
            const sourceBadge = getVideoSourceBadge(vid.videoUrl);
            return (
              <Link
                key={vid._id}
                href={`/videos/${vid.slug}`}
                onClick={onClose}
                className="group flex items-center gap-3.5 sm:gap-4 rounded-2xl border border-stone-900/10 bg-white p-2.5 sm:p-3 transition-all hover:border-stone-900/35 hover:shadow-md"
              >
                <span className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-bold tabular-nums text-stone-600 group-hover:bg-[#1f1a17] group-hover:text-[#faf6f0] transition-colors">
                  {idx + 1}
                </span>

                <div className="relative aspect-video w-32 sm:w-40 shrink-0 overflow-hidden rounded-xl bg-stone-200">
                  <img
                    src={vid.thumbnailUrl || '/covers/crimson-moon-academy.jpg'}
                    alt={vid.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#1f1a17] shadow-sm">
                      <Play className="h-3.5 w-3.5 fill-current translate-x-0.5" />
                    </span>
                  </span>
                  <span className="absolute bottom-1.5 right-1.5 rounded bg-[#1f1a17]/85 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#faf6f0]">
                    {vid.durationLabel || '05:00'}
                  </span>
                </div>

                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    <span>Ep. {vid.episodeOrder ?? idx + 1}</span>
                    <span>·</span>
                    <span>{vid.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5 text-[#b45309]">
                      <Film className="h-2.5 w-2.5" />
                      {sourceBadge}
                    </span>
                  </div>
                  <h4 className="mt-1 font-display text-sm sm:text-base font-bold leading-snug text-[#1f1a17] group-hover:text-[#9a3412] line-clamp-1">
                    {vid.title}
                  </h4>
                  {vid.description && (
                    <p className="mt-1 text-xs text-stone-600 line-clamp-2">
                      {vid.description}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
