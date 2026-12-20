export type ParsedVideoSource =
  | {
      kind: 'youtube';
      videoId: string;
      embedUrl: string;
      defaultThumbnail: string;
      externalUrl: string;
    }
  | {
      kind: 'facebook';
      embedUrl: string;
      externalUrl: string;
    }
  | {
      kind: 'direct';
      mediaUrl: string;
    };

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

/**
 * Parses a video URL or relative path into a safe YouTube embed, Facebook embed,
 * or direct HTML5 video stream source.
 */
export function parseVideoSource(rawUrl: string): ParsedVideoSource {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { kind: 'direct', mediaUrl: '' };
  }

  // Relative uploaded paths (/videos/..., /uploads/...)
  if (trimmed.startsWith('/')) {
    return { kind: 'direct', mediaUrl: trimmed };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { kind: 'direct', mediaUrl: '' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { kind: 'direct', mediaUrl: '' };
  }

  const host = url.hostname.toLowerCase();

  // YouTube (watch, youtu.be, shorts, live, embed)
  const isYoutube =
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtube-nocookie.com' ||
    host.endsWith('.youtube-nocookie.com');

  if (isYoutube) {
    let videoId = '';
    const parts = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      videoId = parts[0] ?? '';
    } else if (url.pathname === '/watch') {
      videoId = url.searchParams.get('v') ?? '';
    } else if (
      parts[0] === 'shorts' ||
      parts[0] === 'live' ||
      parts[0] === 'embed' ||
      parts[0] === 'v'
    ) {
      videoId = parts[1] ?? '';
    }

    if (YOUTUBE_ID_RE.test(videoId)) {
      return {
        kind: 'youtube',
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`,
        defaultThumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        externalUrl: url.toString(),
      };
    }
  }

  // Facebook Videos, Watch & Reels
  const isFacebook =
    host === 'facebook.com' ||
    host.endsWith('.facebook.com') ||
    host === 'fb.watch' ||
    host === 'fb.com' ||
    host.endsWith('.fb.com');

  if (isFacebook) {
    const cleanUrl = url.toString();
    return {
      kind: 'facebook',
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        cleanUrl
      )}&show_text=false&autoplay=true`,
      externalUrl: cleanUrl,
    };
  }

  return { kind: 'direct', mediaUrl: url.toString() };
}

export function getVideoSourceBadge(url: string): 'YouTube' | 'Facebook' | 'Video File' {
  const parsed = parseVideoSource(url);
  if (parsed.kind === 'youtube') return 'YouTube';
  if (parsed.kind === 'facebook') return 'Facebook';
  return 'Video File';
}
