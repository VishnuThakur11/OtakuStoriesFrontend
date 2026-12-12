'use client';

import { ExternalLink, Film, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AddVideoForm } from '@/components/video/AddVideoForm';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { api } from '@/lib/api';
import { getVideoSourceBadge } from '@/lib/videoEmbed';
import type { ExplanationVideo, Novel } from '@/types/story';

export default function AdminVideosPage() {
  const [videos, setVideos] = useState<ExplanationVideo[]>([]);
  const [novels, setNovels] = useState<Novel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingVideo, setEditingVideo] = useState<ExplanationVideo | null>(null);
  const [previewVideo, setPreviewVideo] = useState<ExplanationVideo | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExplanationVideo | null>(null);

  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const previewTitleId = useId();
  const formTopRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [videosRes, novelsRes] = await Promise.all([
        api.videos.listAllAdmin(),
        api.novels.listAllAdmin(),
      ]);
      setVideos(videosRes.videos);
      setNovels(novelsRes.novels);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const dialog = previewDialogRef.current;
    if (!dialog) return;
    if (previewVideo && !dialog.open) {
      dialog.showModal();
    } else if (!previewVideo && dialog.open) {
      dialog.close();
    }
  }, [previewVideo]);

  const handleStartEdit = (video: ExplanationVideo) => {
    setEditingVideo(video);
    setShowAddForm(false);
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleStatus = async (video: ExplanationVideo) => {
    const nextStatus = video.status === 'published' ? 'draft' : 'published';
    const { video: updated } = await api.videos.update(video._id, { status: nextStatus });
    setVideos((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await api.videos.remove(deleteTarget._id);
    setVideos((prev) => prev.filter((v) => v._id !== deleteTarget._id));
    if (editingVideo?._id === deleteTarget._id) {
      setEditingVideo(null);
    }
    setDeleteTarget(null);
  };

  const isFormOpen = showAddForm || Boolean(editingVideo);

  return (
    <AdminShell
      title="Explanation Videos"
      subtitle="Add YouTube links, Facebook video links, or uploaded MP4 recaps playable directly on Otaku Story."
      actions={
        <button
          type="button"
          onClick={() => {
            if (isFormOpen) {
              setShowAddForm(false);
              setEditingVideo(null);
            } else {
              setEditingVideo(null);
              setShowAddForm(true);
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl gold-button-gradient px-4 py-2.5 text-sm font-semibold shadow-xs hover:opacity-90 cursor-pointer"
        >
          {isFormOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {isFormOpen ? 'Close Form' : 'Add Video'}
        </button>
      }
    >
      <div ref={formTopRef}>
        {isFormOpen && (
          <div className="mb-8 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#1f1a17]">
              {editingVideo ? `Editing: ${editingVideo.title}` : 'Add New Explanation Video'}
            </h2>
            <AddVideoForm
              existingSeries={novels}
              initialVideo={editingVideo}
              onCreated={(created) => {
                setVideos((prev) => [created, ...prev]);
                setShowAddForm(false);
              }}
              onSaved={(updated) => {
                setVideos((prev) => prev.map((v) => (v._id === updated._id ? updated : v)));
                setEditingVideo(null);
              }}
              onCancel={() => {
                setShowAddForm(false);
                setEditingVideo(null);
              }}
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-[var(--surface-elevated)]" />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)] p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h2 className="mt-3 font-display text-2xl font-semibold">No explanation videos yet</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Click &ldquo;Add Video&rdquo; to paste a YouTube or Facebook video link, or upload an MP4 file.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {videos.map((vid) => {
            const sourceLabel = getVideoSourceBadge(vid.videoUrl);
            return (
              <article
                key={vid._id}
                className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewVideo(vid)}
                    className="relative h-16 w-28 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] cursor-pointer group"
                  >
                    <img
                      src={vid.thumbnailUrl || '/covers/crimson-moon-academy.jpg'}
                      alt={vid.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40">
                      <Play className="h-4 w-4 fill-white text-white" />
                    </span>
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          vid.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {vid.status}
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                        {sourceLabel}
                      </span>
                      {vid.playlistName && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#9a3412]">
                          {vid.playlistName} · Ep. {vid.episodeOrder ?? 1}
                        </span>
                      )}
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {vid.category} · {vid.durationLabel}
                      </span>
                    </div>
                    <h2 className="mt-1 truncate font-display text-lg font-bold">{vid.title}</h2>
                    <p className="truncate text-xs text-[var(--text-muted)]">{vid.seriesTitle}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(vid)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <Link
                    href={`/videos/${vid.slug}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-elevated)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Watch Page
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleToggleStatus(vid)}
                    className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    {vid.status === 'published' ? 'Move to Draft' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewVideo(vid)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f1a17] px-3.5 py-1.5 text-xs font-semibold text-[#faf6f0] hover:bg-[#382f2a] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(vid)}
                    aria-label={`Delete ${vid.title}`}
                    className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Video Player Preview Dialog */}
      <dialog
        ref={previewDialogRef}
        aria-labelledby={previewTitleId}
        onClose={() => setPreviewVideo(null)}
        onCancel={(e) => {
          e.preventDefault();
          setPreviewVideo(null);
        }}
        className="m-auto w-[min(94vw,840px)] rounded-2xl border border-stone-900/15 bg-[#faf6f0] p-0 text-[#1f1a17] shadow-2xl overflow-hidden"
      >
        {previewVideo && (
          <div>
            <div className="flex items-center justify-between border-b border-stone-900/10 bg-white px-5 py-3.5">
              <div className="min-w-0 pr-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#b45309]">
                  {getVideoSourceBadge(previewVideo.videoUrl)} · {previewVideo.category}
                </p>
                <h1 id={previewTitleId} className="truncate font-display text-lg font-bold">
                  {previewVideo.title}
                </h1>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setPreviewVideo(null)}
                aria-label="Close preview"
                className="rounded-full p-2 text-stone-500 hover:bg-stone-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VideoPlayer
              videoUrl={previewVideo.videoUrl}
              thumbnailUrl={previewVideo.thumbnailUrl}
              title={previewVideo.title}
              autoPlay
            />
          </div>
        )}
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Explanation Video"
        description={`Remove "${deleteTarget?.title ?? ''}" from your website archive?`}
        confirmLabel="Delete Video"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
