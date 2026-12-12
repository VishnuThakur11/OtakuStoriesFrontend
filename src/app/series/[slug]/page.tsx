'use client';

import { useParams } from 'next/navigation';
import { SeriesDetailView } from '@/components/series/SeriesDetailView';

export default function SeriesDetailPage() {
  const params = useParams<{ slug: string }>();
  return <SeriesDetailView slug={params.slug} />;
}
