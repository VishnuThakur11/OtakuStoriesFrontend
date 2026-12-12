import { Bookmark, Star } from 'lucide-react';
import Link from 'next/link';
import type { Novel } from '@/types/story';

interface SeriesCarouselProps {
  id?: string;
  title: string;
  variant: 'comic' | 'novel';
  items: Novel[];
  seeAllHref?: string;
  progressMap?: Map<string, { chapter: number; percent: number }>;
  emptyMessage?: string;
}

/**
 * Lightweight 2D HTML/CSS shelf of comic and light novel cards.
 * Comics render as crisp landscape cards; Light Novels render as angled 3D standing hardcovers.
 */
export function SeriesCarousel({
  id,
  title,
  variant,
  items,
  seeAllHref,
  progressMap,
  emptyMessage = 'No titles in this shelf yet.',
}: SeriesCarouselProps) {
  return (
    <section id={id} className="mt-9">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
          {title}
        </h2>
        {seeAllHref && (
          <Link
            href={seeAllHref}
            className="text-xs font-semibold text-cyan-400 hover:underline"
          >
            See All →
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-[#151821] p-8 text-center text-xs text-slate-400">
          {emptyMessage}
        </div>
      ) : variant === 'comic' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((item, idx) => {
            const prog = progressMap?.get(item._id);
            const tones = [
              'border-rose-400/35 bg-rose-500/20 text-rose-300',
              'border-cyan-400/35 bg-cyan-500/20 text-cyan-300',
              'border-violet-400/35 bg-violet-500/20 text-violet-300',
            ];
            const badgeClass = tones[idx % tones.length];

            return (
              <article
                key={item._id}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141722] transition-all duration-200 hover:-translate-y-1 hover:border-cyan-400/50"
              >
                <Link
                  href={`/series/${item.slug}`}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#1a1f2e]"
                >
                  {item.coverImageUrl ? (
                    <img
                      src={item.coverImageUrl}
                      alt={item.title}
                      loading="lazy"
                      width={400}
                      height={300}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-3 text-center text-xs font-bold text-slate-300">
                      {item.title}
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#141722] to-transparent"
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <Link
                    href={`/series/${item.slug}`}
                    className="block text-xs sm:text-sm font-bold leading-snug text-slate-100 group-hover:text-cyan-300 transition-colors line-clamp-2 uppercase tracking-tight"
                  >
                    {item.title}
                  </Link>

                  <div className="mt-3 flex items-center justify-between gap-2 text-[10px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                      <Star className="h-3 w-3 fill-amber-400" />
                      4.9
                    </span>

                    <Link
                      href={
                        prog
                          ? `/read/${item.slug}/${prog.chapter}`
                          : `/series/${item.slug}`
                      }
                      className={`rounded border px-2 py-0.5 font-semibold ${badgeClass}`}
                    >
                      {prog
                        ? `Ch. ${prog.chapter}`
                        : `Ch. ${item.chapterCount || 1} · ${idx < 2 ? 'HOT' : 'NEW'}`}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Light Novels Row: 3D Standing Hardcover Books matching the Aniverse screenshot */
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((item) => {
            const prog = progressMap?.get(item._id);
            return (
              <article
                key={item._id}
                className="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#141722] p-3.5 transition-colors hover:border-cyan-400/45"
              >
                <Link
                  href={`/series/${item.slug}`}
                  className="standing-book-stage flex justify-center py-2.5"
                >
                  <div className="standing-book-3d w-28 sm:w-32 aspect-[2/3] rounded-r-md rounded-l-[2px] border border-white/20 bg-[#1b2238] overflow-visible">
                    {item.coverImageUrl ? (
                      <img
                        src={item.coverImageUrl}
                        alt={item.title}
                        loading="lazy"
                        width={260}
                        height={390}
                        className="h-full w-full rounded-r-md object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-3 text-center text-xs font-bold text-slate-200">
                        {item.title}
                      </div>
                    )}
                  </div>
                </Link>

                <div className="mt-2">
                  <Link
                    href={`/series/${item.slug}`}
                    className="block text-xs sm:text-sm font-bold leading-snug text-slate-100 group-hover:text-cyan-300 transition-colors line-clamp-2"
                  >
                    {item.title}
                  </Link>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Vol. 1 ·{' '}
                      <strong className="text-amber-400">★ 4.9</strong>
                    </span>
                    <Link
                      href={
                        prog
                          ? `/read/${item.slug}/${prog.chapter}`
                          : `/series/${item.slug}`
                      }
                      aria-label={`Open ${item.title}`}
                      className="text-slate-400 hover:text-cyan-300"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
