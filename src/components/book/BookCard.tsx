import { ArrowUpRight, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { optimizeImageUrl } from '@/lib/api';
import type { Novel } from '@/types/story';

interface BookCardProps {
  novel: Novel;
  resumeChapter?: number;
  progressPercent?: number;
}

/**
 * Renders a novel or comic as a 3D hardcover volume with realistic page edges.
 */
export function BookCard({ novel, resumeChapter, progressPercent }: BookCardProps) {
  return (
    <article className="group flex flex-col">
      <Link
        href={`/series/${novel.slug}`}
        className="book-3d-wrap block aspect-[2/3] w-full transition-transform duration-300 group-hover:-translate-y-2"
      >
        <div className="relative h-full w-full overflow-hidden rounded-r-xl rounded-l-[3px] border border-[var(--border-subtle)] bg-gradient-to-br from-[#f6efe4] via-[#ede3d4] to-[#e4d7c3] book-cover-shadow">
          {novel.coverImageUrl ? (
            <img
              src={optimizeImageUrl(novel.coverImageUrl, 480)}
              alt={`Cover of ${novel.title}`}
              loading="lazy"
              decoding="async"
              width={400}
              height={600}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full flex-col justify-between p-5 text-[#1f1a17]">
              <div className="flex items-center justify-between border-b border-stone-900/15 pb-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#b45309]">
                  Otaku Story
                </span>
                <span className="text-[10px] text-stone-500">{novel.chapterCount} ch.</span>
              </div>
              <div className="my-auto py-2">
                <h3 className="font-display text-2xl font-semibold leading-tight line-clamp-4">
                  {novel.title}
                </h3>
                {novel.subtitle && (
                  <p className="mt-2 font-serif text-xs italic text-stone-600 line-clamp-2">
                    {novel.subtitle}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-stone-900/15 pt-3 text-[11px] text-stone-700">
                <span className="truncate pr-2">{novel.authorName}</span>
                <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </div>
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/50 via-white/20 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3.5 right-3 flex items-end justify-between gap-2 opacity-0 transition-all duration-300 group-hover:opacity-100"
          >
            <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
              {novel.format === 'comic' ? 'Comic · ' : ''}
              {novel.chapterCount} {novel.chapterCount === 1 ? 'Chapter' : 'Chapters'}
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0e1322] shadow-md">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </Link>

      <div className="mt-4 flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#b45309]">
            <span className="truncate">
              {novel.genres[0] ?? (novel.format === 'comic' ? 'Comic' : 'Light Novel')}
            </span>
            <span className="shrink-0 text-stone-500">{novel.chapterCount} ch.</span>
          </div>
          <Link
            href={`/series/${novel.slug}`}
            className="mt-1 block font-display text-lg font-semibold leading-snug text-[#1f1a17] hover:text-[#b45309] transition-colors line-clamp-2"
          >
            {novel.title}
          </Link>
          <p className="mt-0.5 text-xs text-stone-500">{novel.authorName}</p>
        </div>

        {resumeChapter && (
          <div className="mt-3">
            {typeof progressPercent === 'number' && (
              <div className="mb-1.5 h-1 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-[#1f1a17]"
                  style={{ width: `${Math.max(8, progressPercent)}%` }}
                />
              </div>
            )}
            <Link
              href={`/read/${novel.slug}/${resumeChapter}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#b45309] hover:underline"
            >
              Resume Ch. {resumeChapter} →
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
