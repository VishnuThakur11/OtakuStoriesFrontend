'use client';

import { useParams } from 'next/navigation';
import { SeriesDetailView } from '@/components/series/SeriesDetailView';

export default function NovelDetailPage() {
  const params = useParams<{ slug: string }>();
  return <SeriesDetailView slug={params.slug} />;
}
