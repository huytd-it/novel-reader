// Kiểu dữ liệu dùng chung, khớp với schema Postgres (0001_init.sql).

export type BookStatus = 'ongoing' | 'completed';

export interface Book {
  id: string;
  slug: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  description: string | null;
  genre: string[] | null;
  status: BookStatus;
  is_published: boolean;
  is_featured?: boolean;
  chapter_count: number;
  created_at: string;
  // Điểm đánh giá tổng hợp (0009) — có khi query kèm.
  rating_avg?: number | null;
  rating_count?: number | null;
  youtube_playlist_id?: string | null;
}

/** Một mục trong bảng xếp hạng "Hot" (RPC popular_books, 0007). */
export interface PopularBook {
  id: string;
  slug: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  status: BookStatus;
  chapter_count: number;
  reads: number;
  trend: '↑' | '↓' | '→';
}

export interface Review {
  id: string;
  user_id: string;
  book_id: string;
  rating: number;
  body: string | null;
  author_name: string | null;
  created_at: string;
  updated_at: string;
}

export type BookListStatus = 'reading' | 'want' | 'read';

export interface BookListEntry {
  user_id: string;
  book_id: string;
  status: BookListStatus;
  updated_at: string;
  book?: Book | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  book_id: string | null;
  chapter_id: string | null;
  kind: 'new_chapter' | 'system';
  title: string;
  is_read: boolean;
  created_at: string;
  book?: { slug: string } | null;
  chapter?: { index: number } | null;
}

export type AnnouncementKind = 'info' | 'warning' | 'success';

export interface Announcement {
  id: string;
  message: string;
  kind: AnnouncementKind;
  is_active: boolean;
  created_at: string;
}

export interface ChapterMeta {
  id: string;
  book_id: string;
  index: number;
  title: string;
  is_free: boolean;
  word_count: number | null;
  created_at: string;
  /** Chương đã có video/audio công khai. */
  has_audio?: boolean;
}

/** Video/audio phủ chương (YouTube): phát từ `start_s`. */
export interface ChapterAudio {
  provider: 'youtube' | 'audio_file';
  external_id: string;
  episode: number | null;
  start_s: number;
  end_s: number | null;
  /** Nội dung chương đã đổi sau khi TTS. */
  stale: boolean;
}

/** Payload của GET /api/books/{slug}/chapters/{index}. */
export interface ChapterContent {
  id: string;
  book_id: string;
  audio: ChapterAudio[];
  title: string;
  index: number;
  content: string;
  prevIndex: number | null;
  nextIndex: number | null;
}

export interface ReadingProgress {
  user_id: string;
  book_id: string;
  chapter_id: string;
  scroll_pct: number;
  updated_at: string;
}

export interface Profile {
  id: string;
  display_name: string | null;
  flagged: boolean;
  role: string;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  chapter_id: string;
  note: string | null;
  created_at: string;
}

/**
 * Bookmark kèm ngữ cảnh chương/truyện (PostgREST embed qua FK
 * bookmarks.chapter_id → chapters, chapters.book_id → books).
 * `book` null khi truyện chưa publish (RLS books) → UI lọc bỏ.
 */
export interface BookmarkWithContext extends Bookmark {
  chapter: {
    id: string;
    index: number;
    title: string;
    book: Pick<Book, 'id' | 'slug' | 'title' | 'cover_url'> | null;
  } | null;
}

/** Một mục trên kệ "Đọc tiếp": reading_progress embed book + chapter. */
export interface ShelfItem extends ReadingProgress {
  book: Book | null; // null khi truyện unpublish → UI lọc bỏ
  chapter: Pick<ChapterMeta, 'id' | 'index' | 'title'> | null;
}

/** Kết quả RPC admin_reads_per_day. */
export interface ReadsPerDay {
  day: string;
  total: number;
  unique_users: number;
}

/** Kết quả RPC admin_reads_per_book. */
export interface ReadsPerBook {
  book_id: string;
  title: string;
  slug: string;
  total: number;
}
