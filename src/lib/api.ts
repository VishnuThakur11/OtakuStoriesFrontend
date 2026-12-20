import type {
  AdminUserRecord,
  AdminUserStats,
  AuthUser,
  Chapter,
  ChapterIllustration,
  ChapterSummary,
  ExplanationVideo,
  MediaAsset,
  Novel,
  PublishStatus,
  ReadingProgress,
  SeriesFormat,
  StorageProvider,
  UserRole,
  UserStatus,
  VideoCategory,
  VideoComment,
  VideoPlaylistSummary,
  VideoWatchData,
} from '@/types/story';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') ?? 'http://localhost:5001/api';

const TOKEN_STORAGE_KEY = 'otaku_story_auth_token';

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function hasStoredToken(): boolean {
  return Boolean(getStoredToken());
}

/**
 * Rewrites Cloudinary URLs on-the-fly to responsive WebP/AVIF thumbnails to keep page loads light.
 */
export function optimizeImageUrl(url: string | undefined, width = 560): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return url;
  }
  if (url.includes('/image/upload/f_auto')) {
    return url;
  }
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
}

function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const inflightGetRequests = new Map<string, Promise<unknown>>();
const clientGetCache = new Map<string, { value: unknown; expiresAt: number }>();
const CLIENT_CACHE_TTL_MS = 15_000;

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isGet = method === 'GET';
  const cacheKey = `${method}:${path}`;

  if (!isGet) {
    // Invalidate short-lived GET cache & home snapshot cleanly after any content mutation
    clientGetCache.clear();
    if (typeof window !== 'undefined' && !path.startsWith('/progress')) {
      try {
        window.localStorage.removeItem('otaku_home_snapshot_v1');
      } catch {
        // Ignore storage errors
      }
    }
  } else {
    const cached = clientGetCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value as T;
    }
    const pending = inflightGetRequests.get(cacheKey);
    if (pending) {
      return pending as Promise<T>;
    }
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const authToken = getStoredToken();
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  const isPublicCatalogGet =
    isGet &&
    (path === '/novels' ||
      path.startsWith('/novels?') ||
      path === '/videos' ||
      path.startsWith('/videos?'));

  const exec = async (): Promise<T> => {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: 'include',
      headers,
      cache: isPublicCatalogGet ? 'default' : 'no-store',
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        res.status,
        typeof payload?.error === 'string' ? payload.error : 'Request failed',
        payload?.details
      );
    }

    if (isGet && (path === '/novels' || path === '/videos' || path.startsWith('/videos?'))) {
      clientGetCache.set(cacheKey, {
        value: payload,
        expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      });
    }

    return payload as T;
  };

  if (!isGet) {
    return exec();
  }

  const promise = exec().finally(() => {
    inflightGetRequests.delete(cacheKey);
  });
  inflightGetRequests.set(cacheKey, promise);
  return promise;
}

export const api = {
  auth: {
    me: async () => {
      const res = await request<{ user: AuthUser | null }>('/auth/me');
      if (!res.user) {
        setStoredToken(null);
      }
      return res;
    },
    login: async (body: { email: string; password: string }) => {
      const res = await request<{ user: AuthUser; token?: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (res.token) setStoredToken(res.token);
      return res;
    },
    register: async (body: { name: string; email: string; password: string }) => {
      const res = await request<{ user: AuthUser; token?: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (res.token) setStoredToken(res.token);
      return res;
    },
    logout: async () => {
      setStoredToken(null);
      return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    },
  },

  novels: {
    listPublished: (params?: { q?: string; genre?: string }) => {
      const search = new URLSearchParams();
      if (params?.q) search.set('q', params.q);
      if (params?.genre) search.set('genre', params.genre);
      const qs = search.toString();
      return request<{ novels: Novel[] }>(`/novels${qs ? `?${qs}` : ''}`);
    },
    getBySlug: (slug: string) =>
      request<{ novel: Novel; chapters: ChapterSummary[] }>(`/novels/${encodeURIComponent(slug)}`),
    listAllAdmin: () => request<{ novels: Novel[] }>('/novels/admin/all'),
    getByIdAdmin: (id: string) =>
      request<{ novel: Novel; chapters: Chapter[] }>(`/novels/admin/${encodeURIComponent(id)}`),
    create: (body: {
      title: string;
      subtitle?: string;
      synopsis: string;
      coverImageUrl?: string;
      format?: SeriesFormat;
      genres?: string[];
      status?: PublishStatus;
    }) =>
      request<{ novel: Novel }>('/novels', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: string,
      body: Partial<{
        title: string;
        subtitle: string;
        synopsis: string;
        coverImageUrl: string;
        format: SeriesFormat;
        genres: string[];
        status: PublishStatus;
      }>
    ) =>
      request<{ novel: Novel }>(`/novels/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/novels/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  chapters: {
    getByNumber: (novelIdOrSlug: string, chapterNumber: number) =>
      request<{
        novel: Novel;
        chapter: Chapter;
        toc: ChapterSummary[];
        navigation: {
          prevChapterNumber: number | null;
          nextChapterNumber: number | null;
          totalChapters: number;
        };
      }>(`/novels/${encodeURIComponent(novelIdOrSlug)}/chapters/${chapterNumber}`),
    create: (
      novelId: string,
      body: {
        title: string;
        content: string;
        comicPages?: string[];
        illustrations?: ChapterIllustration[];
        status?: PublishStatus;
      }
    ) =>
      request<{ chapter: Chapter }>(`/novels/${encodeURIComponent(novelId)}/chapters`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      novelId: string,
      chapterId: string,
      body: Partial<{
        title: string;
        content: string;
        comicPages: string[];
        illustrations: ChapterIllustration[];
        status: PublishStatus;
        chapterNumber: number;
      }>
    ) =>
      request<{ chapter: Chapter }>(
        `/novels/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(body),
        }
      ),
    reorder: (novelId: string, orderedChapterIds: string[]) =>
      request<{ chapters: Chapter[] }>(
        `/novels/${encodeURIComponent(novelId)}/chapters/reorder`,
        {
          method: 'PUT',
          body: JSON.stringify({ orderedChapterIds }),
        }
      ),
    remove: (novelId: string, chapterId: string) =>
      request<{ ok: boolean }>(
        `/novels/${encodeURIComponent(novelId)}/chapters/${encodeURIComponent(chapterId)}`,
        {
          method: 'DELETE',
        }
      ),
  },

  media: {
    list: (novelId?: string) => {
      const qs = novelId ? `?novelId=${encodeURIComponent(novelId)}` : '';
      return request<{ assets: MediaAsset[]; storageProvider: StorageProvider }>(`/media${qs}`);
    },
    upload: (file: File, novelId?: string) => {
      const form = new FormData();
      form.append('image', file);
      if (novelId) form.append('novelId', novelId);
      return request<{ asset: MediaAsset; storageProvider: StorageProvider }>('/media/upload', {
        method: 'POST',
        body: form,
      });
    },
    uploadVideo: (file: File, novelId?: string) => {
      const form = new FormData();
      form.append('video', file);
      if (novelId) form.append('novelId', novelId);
      return request<{ asset: MediaAsset; storageProvider: StorageProvider }>(
        '/media/upload-video',
        {
          method: 'POST',
          body: form,
        }
      );
    },
    remove: (assetId: string) =>
      request<{ ok: boolean }>(`/media/${encodeURIComponent(assetId)}`, {
        method: 'DELETE',
      }),
  },

  progress: {
    list: () => request<{ progress: ReadingProgress[] }>('/progress'),
    getForNovel: (novelId: string) =>
      request<{ progress: ReadingProgress | null }>(
        `/progress/${encodeURIComponent(novelId)}`
      ),
    save: (
      novelId: string,
      body: { currentChapterNumber: number; currentPage: number; scrollPercent: number }
    ) =>
      request<{ progress: ReadingProgress }>(`/progress/${encodeURIComponent(novelId)}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    addBookmark: (
      novelId: string,
      body: { chapterNumber: number; pageNumber: number; label: string }
    ) =>
      request<{ progress: ReadingProgress }>(
        `/progress/${encodeURIComponent(novelId)}/bookmarks`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      ),
    removeBookmark: (novelId: string, bookmarkId: string) =>
      request<{ progress: ReadingProgress }>(
        `/progress/${encodeURIComponent(novelId)}/bookmarks/${encodeURIComponent(bookmarkId)}`,
        { method: 'DELETE' }
      ),
  },

  videos: {
    listPublished: (params?: {
      q?: string;
      category?: string;
      novelId?: string;
      playlist?: string;
    }) => {
      const search = new URLSearchParams();
      if (params?.q) search.set('q', params.q);
      if (params?.category) search.set('category', params.category);
      if (params?.novelId) search.set('novelId', params.novelId);
      if (params?.playlist) search.set('playlist', params.playlist);
      const qs = search.toString();
      return request<{ videos: ExplanationVideo[] }>(`/videos${qs ? `?${qs}` : ''}`);
    },
    listPlaylists: () => request<{ playlists: VideoPlaylistSummary[] }>('/videos/playlists'),
    getWatchData: (slug: string) =>
      request<VideoWatchData>(`/videos/${encodeURIComponent(slug)}`),
    listAllAdmin: () => request<{ videos: ExplanationVideo[] }>('/videos/admin/all'),
    create: (body: {
      title: string;
      category?: VideoCategory;
      description?: string;
      videoUrl: string;
      thumbnailUrl?: string;
      durationLabel?: string;
      novelId?: string;
      seriesTitle?: string;
      playlistName?: string;
      episodeOrder?: number;
      status?: PublishStatus;
    }) =>
      request<{ video: ExplanationVideo }>('/videos', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: string,
      body: Partial<{
        title: string;
        category: VideoCategory;
        description: string;
        videoUrl: string;
        thumbnailUrl: string;
        durationLabel: string;
        novelId: string;
        seriesTitle: string;
        playlistName: string;
        episodeOrder: number;
        status: PublishStatus;
      }>
    ) =>
      request<{ video: ExplanationVideo }>(`/videos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/videos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    addComment: (slug: string, body: string) =>
      request<{ comment: VideoComment }>(`/videos/${encodeURIComponent(slug)}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    deleteComment: (slug: string, commentId: string) =>
      request<{ ok: boolean }>(
        `/videos/${encodeURIComponent(slug)}/comments/${encodeURIComponent(commentId)}`,
        {
          method: 'DELETE',
        }
      ),
    toggleLike: (slug: string) =>
      request<{ liked: boolean; likesCount: number }>(
        `/videos/${encodeURIComponent(slug)}/like`,
        {
          method: 'POST',
        }
      ),
  },

  users: {
    list: (params?: { q?: string; role?: string; status?: string }) => {
      const search = new URLSearchParams();
      if (params?.q) search.set('q', params.q);
      if (params?.role) search.set('role', params.role);
      if (params?.status) search.set('status', params.status);
      const qs = search.toString();
      return request<{ users: AdminUserRecord[]; stats: AdminUserStats }>(
        `/users${qs ? `?${qs}` : ''}`
      );
    },
    create: (body: { name: string; email: string; password: string; role: UserRole }) =>
      request<{ user: AdminUserRecord }>('/users', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: string, body: { role?: UserRole; status?: UserStatus }) =>
      request<{ user: AuthUser }>(`/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    remove: (id: string) =>
      request<{ ok: boolean }>(`/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },
};
