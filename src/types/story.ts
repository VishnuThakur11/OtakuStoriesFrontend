export type UserRole = 'admin' | 'watcher';
export type UserStatus = 'active' | 'suspended';
export type PublishStatus = 'draft' | 'published';
export type SeriesFormat = 'light-novel' | 'comic';
export type StorageProvider = 'cloudinary' | 'local';
export type VideoCategory =
  | 'Story Recap'
  | 'Character Lore'
  | 'Worldbuilding'
  | 'Series Guide';

export interface ExplanationVideo {
  _id: string;
  title: string;
  slug: string;
  category: VideoCategory;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationLabel: string;
  novelId?: string;
  seriesTitle: string;
  playlistName?: string;
  playlistSlug?: string;
  episodeOrder?: number;
  viewsCount?: number;
  likesCount?: number;
  likedByCurrentUser?: boolean;
  status: PublishStatus;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoComment {
  _id: string;
  videoId: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoPlaylistSummary {
  slug: string;
  name: string;
  count: number;
}

export interface VideoWatchData {
  video: ExplanationVideo;
  playlistTitle: string;
  playlistVideos: ExplanationVideo[];
  relatedVideos: ExplanationVideo[];
  linkedNovel: {
    _id: string;
    title: string;
    slug: string;
    coverImageUrl: string;
    chapterCount: number;
    format?: SeriesFormat;
  } | null;
  comments: VideoComment[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface AdminUserRecord extends AuthUser {
  status: UserStatus;
  lastLoginAt: string | null;
  isNew: boolean;
  booksStarted: number;
}

export interface AdminUserStats {
  totalUsers: number;
  newLast7Days: number;
  watchersCount: number;
  adminsCount: number;
  suspendedCount: number;
}

export interface NovelCharacter {
  name: string;
  role: string;
  avatarUrl?: string;
}

export interface Novel {
  _id: string;
  title: string;
  slug: string;
  subtitle?: string;
  synopsis: string;
  coverImageUrl: string;
  format?: SeriesFormat;
  genres: string[];
  characters?: NovelCharacter[];
  status: PublishStatus;
  authorId: string;
  authorName: string;
  chapterCount: number;
  createdAt: string;
  updatedAt: string;
}

export type IllustrationPlacement = 'chapter-start' | 'chapter-end';

export interface ChapterIllustration {
  imageUrl: string;
  caption?: string;
  placement: IllustrationPlacement;
}

export interface Chapter {
  _id: string;
  novelId: string;
  chapterNumber: number;
  title: string;
  content: string;
  comicPages?: string[];
  illustrations: ChapterIllustration[];
  status: PublishStatus;
  wordCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChapterSummary {
  _id: string;
  chapterNumber: number;
  title: string;
  status: PublishStatus;
  wordCount?: number;
  illustrations?: ChapterIllustration[];
}

export interface Bookmark {
  _id: string;
  chapterNumber: number;
  pageNumber: number;
  label: string;
  createdAt: string;
}

export interface ReadingProgress {
  _id: string;
  userId: string;
  novelId: string | Novel;
  currentChapterNumber: number;
  currentPage: number;
  scrollPercent: number;
  bookmarks: Bookmark[];
  updatedAt: string;
}

export interface MediaAsset {
  _id: string;
  filename: string;
  originalName: string;
  url: string;
  provider: StorageProvider;
  publicId?: string;
  mimeType: string;
  sizeBytes: number;
  novelId?: string;
  createdAt: string;
}
