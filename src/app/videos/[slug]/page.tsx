'use client';

import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ListVideo,
  MessageSquare,
  Play,
  Share2,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { VideoPlayer } from '@/components/video/VideoPlayer';
import { api } from '@/lib/api';
import { getVideoSourceBadge } from '@/lib/videoEmbed';
import type { VideoComment, VideoWatchData } from '@/types/story';

export default function VideoWatchPage() {
  const params = useParams<{ slug: string }>();
  const { user } = useAuth();

  const [data, setData] = useState<VideoWatchData | null>(null);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [likesCount, setLikesCount] = useState(0);
  const [liked, setLiked] = useState(false);

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.videos
      .getWatchData(params.slug)
      .then((res) => {
        if (!active) return;
        setData(res);
        setComments(res.comments);
        setLikesCount(res.video.likesCount ?? 0);
        setLiked(Boolean(res.video.likedByCurrentUser));
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load explanation video.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.slug]);

  const handleToggleLike = async () => {
    if (!user || !data) return;
    try {
      const res = await api.videos.toggleLike(data.video.slug);
      setLiked(res.liked);
      setLikesCount(res.likesCount);
    } catch {
      // Ignore silent failure
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !commentText.trim()) return;
    setPostingComment(true);
    setCommentError('');
    try {
      const { comment } = await api.videos.addComment(data.video.slug, commentText.trim());
      setComments((prev) => [comment, ...prev]);
      setCommentText('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Unable to post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!data) return;
    try {
      await api.videos.deleteComment(data.video.slug, commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch {
      // Ignore silent failure
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#faf6f0] px-4 py-10 sm:px-8">
        <div className="mx-auto max-w-7xl grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="aspect-video animate-pulse rounded-2xl bg-stone-200/80" />
          <div className="h-96 animate-pulse rounded-2xl bg-stone-200/70" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#faf6f0] px-4 py-24 text-center text-[#1f1a17]">
        <h1 className="font-display text-3xl font-bold">Video unavailable</h1>
        <p className="mt-2 text-sm text-stone-600">{error}</p>
        <Link
          href="/#videos"
          className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#1f1a17] px-5 py-2.5 text-xs font-semibold text-[#faf6f0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Videos
        </Link>
      </div>
    );
  }

  const { video, playlistTitle, playlistVideos, relatedVideos, linkedNovel } = data;
  const currentPlaylistIdx = playlistVideos.findIndex((item) => item._id === video._id);
  const prevPlaylistVideo =
    currentPlaylistIdx > 0 ? playlistVideos[currentPlaylistIdx - 1] : null;
  const nextPlaylistVideo =
    currentPlaylistIdx >= 0 && currentPlaylistIdx < playlistVideos.length - 1
      ? playlistVideos[currentPlaylistIdx + 1]
      : null;

  return (
    <div className="min-h-screen bg-[#faf6f0] text-[#1f1a17] pb-20 overflow-x-hidden">
      <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-8">
        {/* Back Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <Link
            href="/#videos"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-[#1f1a17]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Videos &amp; Library
          </Link>

          {playlistVideos.length > 1 && (
            <div className="flex items-center gap-2 text-xs">
              {prevPlaylistVideo && (
                <Link
                  href={`/videos/${prevPlaylistVideo.slug}`}
                  className="inline-flex items-center gap-1 rounded-full border border-stone-900/15 bg-white px-3 py-1 font-medium hover:border-stone-900/40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Link>
              )}
              {nextPlaylistVideo && (
                <Link
                  href={`/videos/${nextPlaylistVideo.slug}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#1f1a17] px-3.5 py-1 font-semibold text-[#faf6f0] hover:bg-[#382f2a]"
                >
                  Next Video
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start">
          {/* Primary Watch Column */}
          <div className="min-w-0 space-y-6">
            {/* Embedded / Native Video Player */}
            <div className="overflow-hidden rounded-2xl border border-stone-900/15 bg-black shadow-lg">
              <VideoPlayer
                videoUrl={video.videoUrl}
                thumbnailUrl={video.thumbnailUrl}
                title={video.title}
                autoPlay
              />
            </div>

            {/* Video Title & Actions Bar */}
            <div className="rounded-2xl border border-stone-900/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#b45309]">
                <span>{getVideoSourceBadge(video.videoUrl)}</span>
                <span>·</span>
                <span>{video.category}</span>
                {video.playlistName && (
                  <>
                    <span>·</span>
                    <span>{video.playlistName}</span>
                  </>
                )}
              </div>

              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-tight text-[#1f1a17]">
                {video.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-stone-900/10 pt-4">
                <div className="text-xs text-stone-500">
                  <strong className="text-[#1f1a17]">{video.authorName}</strong> ·{' '}
                  <span>{(video.viewsCount ?? 1).toLocaleString()} views</span> ·{' '}
                  <span>{video.durationLabel}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleLike()}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        liked
                          ? 'bg-[#1f1a17] text-[#faf6f0]'
                          : 'border border-stone-900/15 bg-[#faf6f0] text-[#1f1a17] hover:border-stone-900/45'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{likesCount}</span>
                    </button>
                  ) : (
                    <Link
                      href={`/login?redirect=/videos/${encodeURIComponent(video.slug)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-stone-900/15 bg-[#faf6f0] px-4 py-1.5 text-xs font-semibold text-[#1f1a17] hover:border-stone-900/45"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{likesCount}</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-900/15 bg-[#faf6f0] px-4 py-1.5 text-xs font-semibold text-[#1f1a17] hover:border-stone-900/45 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Link Copied' : 'Share'}</span>
                  </button>

                  {linkedNovel && (
                    <Link
                      href={`/series/${linkedNovel.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1f1a17] px-4 py-1.5 text-xs font-semibold text-[#faf6f0] hover:bg-[#382f2a]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Read {linkedNovel.title}
                    </Link>
                  )}
                </div>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {video.description || 'Story explanation and lore breakdown on Otaku Story.'}
              </p>
            </div>

            {/* Viewer Comments Section */}
            <section className="rounded-2xl border border-stone-900/10 bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#b45309]" />
                <h2 className="font-display text-xl font-bold text-[#1f1a17]">
                  Discussion &amp; Comments ({comments.length})
                </h2>
              </div>

              {user ? (
                <form onSubmit={handlePostComment} className="mt-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1f1a17] text-xs font-bold text-[#faf6f0]">
                      {user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="flex-1 space-y-2">
                      <textarea
                        rows={2}
                        maxLength={1500}
                        required
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder={`Share your theory or reaction as ${user.name}...`}
                        aria-label="Write a comment"
                        className="w-full rounded-xl border border-stone-900/15 bg-[#faf6f0] px-3.5 py-2.5 text-sm outline-none focus:border-stone-900/50"
                      />
                      {commentError && (
                        <p className="text-xs text-rose-600">{commentError}</p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={postingComment || !commentText.trim()}
                          className="rounded-full bg-[#1f1a17] px-5 py-2 text-xs font-semibold text-[#faf6f0] hover:bg-[#382f2a] disabled:opacity-50 cursor-pointer"
                        >
                          {postingComment ? 'Posting...' : 'Post Comment'}
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-900/10 bg-[#faf6f0] px-4 py-3 text-xs text-stone-600">
                  <span>Sign in to post comments, theories, and upvote explanation videos.</span>
                  <Link
                    href={`/login?redirect=/videos/${encodeURIComponent(video.slug)}`}
                    className="rounded-full bg-[#1f1a17] px-4 py-1.5 font-semibold text-[#faf6f0]"
                  >
                    Sign In to Comment
                  </Link>
                </div>
              )}

              {comments.length === 0 ? (
                <p className="mt-6 text-center text-xs text-stone-500 py-4">
                  No comments yet. Be the first reader to start the discussion!
                </p>
              ) : (
                <ul className="mt-6 divide-y divide-stone-900/10">
                  {comments.map((c) => {
                    const canDelete =
                      user && (user.role === 'admin' || user.id === c.userId);
                    return (
                      <li key={c._id} className="flex items-start gap-3 py-4">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-900/15 bg-[#faf6f0] text-xs font-bold text-[#1f1a17]">
                          {c.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#1f1a17]">
                                {c.authorName}
                              </span>
                              {c.authorRole === 'admin' && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#9a3412]">
                                  Creator
                                </span>
                              )}
                              <span className="text-[11px] text-stone-400">
                                {new Date(c.createdAt).toLocaleDateString()}
                              </span>
                            </div>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(c._id)}
                                aria-label="Delete comment"
                                className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                            {c.body}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right Sidebar: Playlist Queue & Related Videos */}
          <aside className="min-w-0 space-y-6">
            {/* Active Playlist Card */}
            <section className="rounded-2xl border border-stone-900/10 bg-white overflow-hidden shadow-xs">
              <div className="border-b border-stone-900/10 bg-[#f6f0e6] px-4 py-3.5">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#b45309]">
                  <ListVideo className="h-3.5 w-3.5" />
                  <span>Playlist</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-[#1f1a17] truncate">
                  {playlistTitle}
                </h2>
                <p className="text-[11px] text-stone-500">
                  {currentPlaylistIdx >= 0
                    ? `Playing ${currentPlaylistIdx + 1} / ${playlistVideos.length} videos`
                    : `${playlistVideos.length} videos in collection`}
                </p>
              </div>

              <div className="max-h-[420px] divide-y divide-stone-900/10 overflow-y-auto">
                {playlistVideos.map((item, idx) => {
                  const isCurrent = item._id === video._id;
                  return (
                    <Link
                      key={item._id}
                      href={`/videos/${item.slug}`}
                      className={`flex items-center gap-3 p-3 transition-colors ${
                        isCurrent ? 'bg-[#faf6f0]' : 'hover:bg-[#faf6f0]/70'
                      }`}
                    >
                      <span className="w-5 shrink-0 text-center text-[11px] font-bold text-stone-400">
                        {isCurrent ? (
                          <Play className="mx-auto h-3 w-3 fill-[#b45309] text-[#b45309]" />
                        ) : (
                          idx + 1
                        )}
                      </span>

                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-stone-900/10 bg-[#eee6d8]">
                        <img
                          src={item.thumbnailUrl || '/covers/crimson-moon-academy.jpg'}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 rounded bg-[#1f1a17]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#faf6f0]">
                          {item.durationLabel}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`line-clamp-2 text-xs font-semibold leading-snug ${
                            isCurrent ? 'text-[#9a3412]' : 'text-[#1f1a17]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-stone-500">
                          {item.category}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* More Videos Outside This Playlist */}
            {relatedVideos.length > 0 && (
              <section className="rounded-2xl border border-stone-900/10 bg-white p-4 shadow-xs space-y-3">
                <h2 className="font-display text-base font-bold text-[#1f1a17]">
                  More Explanations
                </h2>
                <div className="space-y-3">
                  {relatedVideos.slice(0, 4).map((rel) => (
                    <Link
                      key={rel._id}
                      href={`/videos/${rel.slug}`}
                      className="group flex items-center gap-3"
                    >
                      <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border border-stone-900/10 bg-[#eee6d8]">
                        <img
                          src={rel.thumbnailUrl || '/covers/kurogane-station.jpg'}
                          alt={rel.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute bottom-1 right-1 rounded bg-[#1f1a17]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#faf6f0]">
                          {rel.durationLabel}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1f1a17] group-hover:text-[#9a3412]">
                          {rel.title}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-stone-500">
                          {rel.playlistName || rel.seriesTitle}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
