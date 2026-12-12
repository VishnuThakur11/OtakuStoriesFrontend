'use client';

import { useEffect, useRef } from 'react';
import { safeSetChapterHtml } from '@/lib/sanitize';

interface SafeHtmlBlockProps {
  html: string;
  className?: string;
}

/**
 * Renders sanitized chapter HTML into the DOM using native setHTML() with DOMPurify fallback.
 */
export function SafeHtmlBlock({ html, className = '' }: SafeHtmlBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const node = containerRef.current;
    if (!node) return;

    void safeSetChapterHtml(node, html).then(() => {
      if (cancelled) return;
    });

    return () => {
      cancelled = true;
    };
  }, [html]);

  return <div ref={containerRef} className={`book-prose ${className}`} />;
}
