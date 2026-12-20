'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ComicReader } from '@/components/ComicReader';
import { NovelReader } from '@/components/NovelReader';
import { api } from '@/lib/api';
import type { Chapter, ChapterSummary, Novel } from '@/types/story';

function ReadSeriesChapterContent() {
  const params = useParams<{ slug: string; chapter: string }>();
  const searchParams = useSearchParams();
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);
  const chapterNum = Number(params.chapter);

  const [data, setData] = useState<{
    novel: Novel;
    chapter: Chapter;
    toc: ChapterSummary[];
    prevChapterNumber: number | null;
    nextChapterNumber: number | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!Number.isInteger(chapterNum) || chapterNum < 1) {
      setError('Invalid chapter number.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    api.chapters
      .getByNumber(params.slug, chapterNum)
      .then((res) => {
        if (!active) return;
        setData({
          novel: res.novel,
          chapter: res.chapter,
          toc: res.toc,
          prevChapterNumber: res.navigation.prevChapterNumber,
          nextChapterNumber: res.navigation.nextChapterNumber,
        });
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'This chapter is not published yet.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.slug, chapterNum]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf6f0] text-sm text-stone-600">
        Loading chapter...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#faf6f0] px-4 py-24 text-center text-[#1f1a17]">
        <h1 className="text-2xl font-bold">Chapter unavailable</h1>
        <p className="mt-2 text-sm text-stone-600">{error}</p>
        <Link
          href={`/series/${params.slug}`}
          className="mt-6 inline-block text-sm font-semibold text-[#b45309] hover:underline"
        >
          Return to Series Hub
        </Link>
      </div>
    );
  }

  const isComic =
    data.novel.format === 'comic' && (data.chapter.comicPages?.length ?? 0) > 0;

  if (isComic) {
    return (
      <ComicReader
        novel={data.novel}
        chapter={data.chapter}
        toc={data.toc}
        prevChapterNumber={data.prevChapterNumber}
        nextChapterNumber={data.nextChapterNumber}
        initialPage={initialPage}
      />
    );
  }

  return (
    <NovelReader
      novel={data.novel}
      chapter={data.chapter}
      toc={data.toc}
      prevChapterNumber={data.prevChapterNumber}
      nextChapterNumber={data.nextChapterNumber}
    />
  );
}

export default function ReadSeriesChapterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center text-sm text-stone-500">
          Loading reading room...
        </div>
      }
    >
      <ReadSeriesChapterContent />
    </Suspense>
  );
}
