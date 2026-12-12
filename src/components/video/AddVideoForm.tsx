'use client';

import { CheckCircle2, Film, ImagePlus, Link2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { api } from '@/lib/api';
import { compressImageToWebP } from '@/lib/imageCompress';
import { parseVideoSource } from '@/lib/videoEmbed';
import type {
  ExplanationVideo,
  Novel,
  PublishStatus,
  VideoCategory,
  VideoPlaylistSummary,
} from '@/types/story';

interface AddVideoFormProps {
  existingSeries: Novel[];
  initialVideo?: ExplanationVideo | null;
  onCreated?: (video: ExplanationVideo) => void;
  onSaved?: (video: ExplanationVideo) => void;
  onCancel?: () => void;
}

type VideoInputMode = 'link' | 'upload';

/**
 * Shared Add/Edit Anime Explanation Video form supporting YouTube links, Facebook video links,
 * and direct MP4/WebM uploads (Cloudinary or local fallback).
 */
export function AddVideoForm({
  existingSeries,
  initialVideo = null,
  onCreated,
  onSaved,
  onCancel,
}: AddVideoFormProps) {
  const isEditing = Boolean(initialVideo);
  const [inputMode, setInputMode] = useState<VideoInputMode>('link');
  const [title, setTitle] = useState(initialVideo?.title ?? '');
  const [category, setCategory] = useState<VideoCategory>(
    initialVideo?.category ?? 'Story Recap'
  );
  const [durationLabel, setDurationLabel] = useState(initialVideo?.durationLabel ?? '10:00');
  const [novelId, setNovelId] = useState(initialVideo?.novelId ?? '');
  const [playlistName, setPlaylistName] = useState(initialVideo?.playlistName ?? '');
  const [episodeOrder, setEpisodeOrder] = useState(initialVideo?.episodeOrder ?? 1);
  const [playlists, setPlaylists] = useState<VideoPlaylistSummary[]>([]);
  const [description, setDescription] = useState(initialVideo?.description ?? '');
  const [videoUrl, setVideoUrl] = useState(initialVideo?.videoUrl ?? '');
  const [thumbnailUrl, setThumbnailUrl] = useState(initialVideo?.thumbnailUrl ?? '');
  const [status, setStatus] = useState<PublishStatus>(initialVideo?.status ?? 'published');

  useEffect(() => {
    if (!initialVideo) {
      setTitle('');
      setCategory('Story Recap');
      setDurationLabel('10:00');
      setNovelId('');
      setPlaylistName('');
      setEpisodeOrder(1);
      setDescription('');
      setVideoUrl('');
      setThumbnailUrl('');
      setStatus('published');
      return;
    }
    setTitle(initialVideo.title);
    setCategory(initialVideo.category);
    setDurationLabel(initialVideo.durationLabel || '10:00');
    setNovelId(initialVideo.novelId ?? '');
    setPlaylistName(initialVideo.playlistName ?? '');
    setEpisodeOrder(initialVideo.episodeOrder ?? 1);
    setDescription(initialVideo.description ?? '');
    setVideoUrl(initialVideo.videoUrl);
    setThumbnailUrl(initialVideo.thumbnailUrl ?? '');
    setStatus(initialVideo.status);
  }, [initialVideo]);

  useEffect(() => {
    api.videos
      .listPlaylists()
      .then((res) => setPlaylists(res.playlists))
      .catch(() => undefined);
  }, []);

  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const parsedSource = useMemo(() => parseVideoSource(videoUrl), [videoUrl]);
  const autoYoutubeThumb = parsedSource.kind === 'youtube' ? parsedSource.defaultThumbnail : '';
  const effectiveThumb =
    thumbnailUrl ||
    autoYoutubeThumb ||
    existingSeries.find((s) => s._id === novelId)?.coverImageUrl ||
    '/covers/crimson-moon-academy.jpg';

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setError('');
    try {
      const res = await api.media.uploadVideo(file, novelId || undefined);
      setVideoUrl(res.asset.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    setError('');
    try {
      const compressed = await compressImageToWebP(file, 1280, 0.85);
      const res = await api.media.upload(compressed, novelId || undefined);
      setThumbnailUrl(res.asset.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thumbnail upload failed');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim()) {
      setError('Paste a YouTube/Facebook video link or upload an MP4/WebM file.');
      return;
    }
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const linked = existingSeries.find((s) => s._id === novelId);
      if (initialVideo) {
        const res = await api.videos.update(initialVideo._id, {
          title: title.trim(),
          category,
          description: description.trim(),
          videoUrl: videoUrl.trim(),
          thumbnailUrl: effectiveThumb,
          durationLabel: durationLabel.trim() || '08:00',
          novelId: novelId || '',
          seriesTitle: linked?.title || 'Otaku Story Original',
          playlistName: playlistName.trim(),
          episodeOrder: Number(episodeOrder) || 1,
          status,
        });
        setSuccessMsg('Video changes saved!');
        onSaved?.(res.video);
      } else {
        const res = await api.videos.create({
          title: title.trim(),
          category,
          description: description.trim(),
          videoUrl: videoUrl.trim(),
          thumbnailUrl: effectiveThumb,
          durationLabel: durationLabel.trim() || '08:00',
          novelId: novelId || undefined,
          seriesTitle: linked?.title || 'Otaku Story Original',
          playlistName: playlistName.trim() || undefined,
          episodeOrder: Number(episodeOrder) || 1,
          status,
        });

        setSuccessMsg('Explanation video added and ready to play on your website!');
        setTitle('');
        setDescription('');
        setVideoUrl('');
        setThumbnailUrl('');
        setEpisodeOrder((n) => n + 1);
        onCreated?.(res.video);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save video');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section className="rounded-2xl border border-stone-900/10 bg-white p-6 shadow-xs space-y-5">
        {/* Source Mode Switch: Link (YouTube/Facebook) vs Upload MP4 */}
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-900/10 pb-4">
          <button
            type="button"
            onClick={() => setInputMode('link')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              inputMode === 'link'
                ? 'bg-[#1f1a17] text-[#faf6f0]'
                : 'border border-stone-900/15 bg-[#faf6f0] text-stone-700 hover:border-stone-900/40'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            YouTube / Facebook / URL Link
          </button>
          <button
            type="button"
            onClick={() => setInputMode('upload')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              inputMode === 'upload'
                ? 'bg-[#1f1a17] text-[#faf6f0]'
                : 'border border-stone-900/15 bg-[#faf6f0] text-stone-700 hover:border-stone-900/40'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            Upload Video File (MP4 / WebM)
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Source Input & Live Player Preview */}
          <div className="space-y-3">
            {inputMode === 'link' ? (
              <div className="space-y-2">
                <label htmlFor="video-url-link" className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                  YouTube or Facebook Video Link
                </label>
                <input
                  id="video-url-link"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://www.facebook.com/.../videos/..."
                  className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2.5 text-sm outline-none focus:border-stone-900/50"
                />
                <p className="text-[11px] text-stone-500">
                  Supports YouTube (`watch`, `youtu.be`, `shorts`), Facebook (`videos`, `watch`, `reel`, `fb.watch`), or direct MP4 URLs.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                  Upload Video File (up to 100 MB)
                </span>
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-900/25 bg-[#faf6f0] p-5 text-center cursor-pointer hover:bg-[#f2ebe1]/60">
                  {uploadingVideo ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-[#b45309]">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Uploading video...</span>
                    </div>
                  ) : (
                    <>
                      <Film className="h-6 w-6 text-[#b45309]" />
                      <span className="mt-1.5 text-xs font-semibold">
                        Click to choose MP4, WebM, or MOV
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleVideoFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            )}

            {/* Instant Embedded Player Preview */}
            {videoUrl.trim() ? (
              <div className="overflow-hidden rounded-xl border border-stone-900/15">
                <VideoPlayer
                  videoUrl={videoUrl}
                  thumbnailUrl={effectiveThumb}
                  title={title || 'Video preview'}
                  autoPlay={false}
                />
              </div>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-xl border border-stone-900/10 bg-[#faf6f0] text-xs text-stone-400">
                Player preview will appear here
              </div>
            )}
          </div>

          {/* 16:9 Thumbnail Poster */}
          <div className="space-y-2">
            <span className="block text-xs font-bold uppercase tracking-wider text-stone-600">
              16:9 Thumbnail Poster
            </span>
            <div className="overflow-hidden rounded-xl border border-stone-900/10 bg-[#faf6f0]">
              <img
                src={effectiveThumb}
                alt="Video poster preview"
                className="aspect-video w-full object-cover"
              />
            </div>
            <label className="flex w-full items-center justify-center gap-1.5 rounded-full border border-stone-900/20 bg-[#faf6f0] py-2 text-xs font-semibold cursor-pointer hover:border-stone-900/50">
              {uploadingThumb ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#b45309]" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5 text-[#b45309]" />
              )}
              <span>
                {uploadingThumb
                  ? 'Compressing...'
                  : autoYoutubeThumb && !thumbnailUrl
                  ? 'Override Auto YouTube Thumbnail'
                  : 'Upload Custom Thumbnail'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleThumbUpload}
                className="sr-only"
              />
            </label>
            <input
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="Or paste custom thumbnail URL (optional)"
              aria-label="Custom thumbnail URL"
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-xs outline-none focus:border-stone-900/50"
            />
          </div>
        </div>

        {/* Video Details */}
        <div className="grid gap-4 sm:grid-cols-2 pt-2">
          <div>
            <label htmlFor="video-title" className="block text-xs font-medium text-stone-700 mb-1">
              Video Title
            </label>
            <input
              id="video-title"
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Episode 01 Explained: The Blank Scroll Secret"
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm outline-none focus:border-stone-900/50"
            />
          </div>

          <div>
            <label htmlFor="video-category" className="block text-xs font-medium text-stone-700 mb-1">
              Category
            </label>
            <select
              id="video-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as VideoCategory)}
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-sm"
            >
              <option value="Story Recap">Story Recap</option>
              <option value="Character Lore">Character Lore</option>
              <option value="Worldbuilding">Worldbuilding</option>
              <option value="Series Guide">Series Guide</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="video-series" className="block text-xs font-medium text-stone-700 mb-1">
              Linked Series (optional)
            </label>
            <select
              id="video-series"
              value={novelId}
              onChange={(e) => setNovelId(e.target.value)}
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-sm"
            >
              <option value="">Standalone Anime Explanation</option>
              {existingSeries.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="video-duration" className="block text-xs font-medium text-stone-700 mb-1">
              Duration Label
            </label>
            <input
              id="video-duration"
              type="text"
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              placeholder="12:40"
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="video-status" className="block text-xs font-medium text-stone-700 mb-1">
              Visibility
            </label>
            <select
              id="video-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PublishStatus)}
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3 py-2 text-sm"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="video-playlist" className="block text-xs font-medium text-stone-700 mb-1">
              Playlist Name (optional — group episodes together)
            </label>
            <input
              id="video-playlist"
              type="text"
              list="existing-video-playlists"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="e.g., Veil of Souls Explained"
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm outline-none focus:border-stone-900/50"
            />
            <datalist id="existing-video-playlists">
              {playlists.map((p) => (
                <option key={p.slug} value={p.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="video-ep-order" className="block text-xs font-medium text-stone-700 mb-1">
              Playlist Episode #
            </label>
            <input
              id="video-ep-order"
              type="number"
              min={1}
              value={episodeOrder}
              onChange={(e) => setEpisodeOrder(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="video-desc" className="block text-xs font-medium text-stone-700 mb-1">
            Explanation Summary
          </label>
          <textarea
            id="video-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what viewers will learn in this explanation video..."
            className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2 text-sm outline-none focus:border-stone-900/50"
          />
        </div>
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
          <Link href="/#videos" className="font-bold underline">
            View on Homepage →
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting || uploadingVideo || uploadingThumb}
          className="flex-1 rounded-full bg-[#1f1a17] py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-[#faf6f0] hover:bg-[#382f2a] disabled:opacity-60 cursor-pointer"
        >
          {submitting
            ? 'Saving Video...'
            : isEditing
            ? 'Save Video Changes'
            : 'Publish Explanation Video'}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-stone-900/20 bg-white px-6 py-3.5 text-xs font-semibold text-[#1f1a17] hover:bg-stone-100 cursor-pointer"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
