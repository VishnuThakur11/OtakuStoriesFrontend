'use client';

import { ExternalLink } from 'lucide-react';
import { useMemo } from 'react';
import { parseVideoSource } from '@/lib/videoEmbed';

interface VideoPlayerProps {
  videoUrl: string;
  thumbnailUrl?: string;
  title: string;
  autoPlay?: boolean;
}

/**
 * Universal video player supporting YouTube embeds, Facebook embeds, and uploaded MP4/WebM files.
 */
export function VideoPlayer({
  videoUrl,
  thumbnailUrl,
  title,
  autoPlay = true,
}: VideoPlayerProps) {
  const source = useMemo(() => parseVideoSource(videoUrl), [videoUrl]);

  if (source.kind === 'youtube') {
    const src = autoPlay
      ? source.embedUrl
      : source.embedUrl.replace('autoplay=1', 'autoplay=0');

    return (
      <div className="bg-black">
        <iframe
          key={src}
          src={src}
          title={title}
          className="aspect-video w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  if (source.kind === 'facebook') {
    const src = autoPlay
      ? source.embedUrl
      : source.embedUrl.replace('autoplay=true', 'autoplay=false');

    return (
      <div className="bg-black">
        <iframe
          key={src}
          src={src}
          title={title}
          className="aspect-video w-full border-0"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
        />
        <div className="flex items-center justify-between bg-[#141210] px-4 py-2 text-[11px] text-stone-300">
          <span>Playing via Facebook Embed</span>
          <a
            href={source.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:underline"
          >
            Open on Facebook
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-black">
      <video
        key={source.mediaUrl}
        src={source.mediaUrl}
        poster={thumbnailUrl || undefined}
        controls
        autoPlay={autoPlay}
        playsInline
        className="aspect-video w-full"
      />
    </div>
  );
}
