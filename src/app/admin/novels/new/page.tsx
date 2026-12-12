'use client';

import { ArrowLeft, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { ImageUploadButton } from '@/components/editor/ImageUploadButton';
import { ApiError, api } from '@/lib/api';

export default function NewNovelPage() {
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genresText, setGenresText] = useState('Fantasy, Light Novel');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const genres = genresText
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean);

    try {
      const { novel } = await api.novels.create({
        title,
        subtitle,
        synopsis,
        coverImageUrl,
        genres,
        status,
      });
      router.push(`/admin/novels/${novel._id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create novel');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminShell
      title="Create New Novel"
      subtitle="Design the cover edition and back-cover blurb, then write chapters."
      actions={
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--surface-elevated)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Catalog
        </Link>
      }
    >
      <form
        onSubmit={handleSubmit}
        className="grid gap-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8 md:grid-cols-[220px_1fr]"
      >
        <div className="space-y-3">
          <div className="aspect-[2/3] w-full overflow-hidden rounded-r-xl rounded-l-[3px] border border-[var(--border-subtle)] bg-gradient-to-br from-[#231b18] via-[#342620] to-[#171311] book-cover-shadow">
            {coverImageUrl ? (
              <img
                src={coverImageUrl}
                alt="Book cover preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col justify-between p-4 text-[#f4ede2]">
                <span className="text-[10px] uppercase tracking-[0.2em] text-amber-200/75">
                  Cover Preview
                </span>
                <p className="font-display text-xl font-semibold leading-snug">
                  {title || 'Your Novel Title'}
                </p>
                <BookOpen className="h-4 w-4 text-amber-100/70" />
              </div>
            )}
          </div>

          <ImageUploadButton
            label="Upload Cover Art"
            onUploaded={(asset) => setCoverImageUrl(asset.url)}
            className="w-full justify-center"
          />
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="novel-title" className="block text-sm font-medium mb-1.5">
              Book Title
            </label>
            <input
              id="novel-title"
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Lanterns Above Kurogane Station"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label htmlFor="novel-subtitle" className="block text-sm font-medium mb-1.5">
              Subtitle / Volume (optional)
            </label>
            <input
              id="novel-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g., Volume I: The Midnight Timetable"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label htmlFor="novel-synopsis" className="block text-sm font-medium mb-1.5">
              Synopsis / Back Cover Blurb
            </label>
            <textarea
              id="novel-synopsis"
              required
              minLength={10}
              rows={5}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Describe the world, characters, and premise of your story..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="novel-genres" className="block text-sm font-medium mb-1.5">
                Genres (comma separated)
              </label>
              <input
                id="novel-genres"
                type="text"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div>
              <label htmlFor="novel-status" className="block text-sm font-medium mb-1.5">
                Visibility
              </label>
              <select
                id="novel-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="draft">Draft (Admin only)</option>
                <option value="published">Published (Visible to Watchers)</option>
              </select>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl gold-button-gradient px-6 py-2.5 text-sm font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Creating Book...' : 'Create Book & Open Chapter Studio'}
            </button>
          </div>
        </div>
      </form>
    </AdminShell>
  );
}
