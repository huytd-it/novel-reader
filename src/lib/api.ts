import { api, apiMaybe, qs, ApiError } from './http';
import { fetchMe } from './session';
import type { Book, ChapterMeta, ChapterContent } from './types';

export { ApiError };

// ---- Catalog công khai (Cloudflare cache được) ----

export function fetchPublishedBooks(genre?: string): Promise<Book[]> {
  return api('GET', `/api/books${qs({ genre, limit: 200 })}`);
}

/** Tìm kiếm server-side, không phân biệt dấu. */
export function searchBooks(q: string, limit = 24, offset = 0): Promise<Book[]> {
  return api('GET', `/api/books/search${qs({ q, limit, offset })}`);
}

export type BookSort = 'moi' | 'danhgia' | 'chuong';

export interface BookFilter {
  genres?: string[];
  status?: 'ongoing' | 'completed';
  minChapters?: number;
  sort?: BookSort;
}

export function fetchFilteredBooks(filter: BookFilter): Promise<Book[]> {
  return api(
    'GET',
    `/api/books${qs({
      genres: filter.genres?.join(','),
      status: filter.status,
      min_chapters: filter.minChapters,
      sort: filter.sort,
      limit: 200,
    })}`,
  );
}

export function fetchBookBySlug(slug: string): Promise<Book | null> {
  return apiMaybe(`/api/books/${encodeURIComponent(slug)}`);
}

/** Vai trò của user hiện tại (tham số giữ cho tương thích, không dùng). */
export async function fetchMyRole(_userId?: string): Promise<string | null> {
  const me = await fetchMe();
  return me?.role ?? null;
}

/** Mục lục; nhận id hoặc slug của truyện. */
export async function fetchChapterList(bookIdOrSlug: string): Promise<ChapterMeta[]> {
  return (await apiMaybe<ChapterMeta[]>(`/api/books/${encodeURIComponent(bookIdOrSlug)}/chapters`)) ?? [];
}

// ---- Nội dung chương (có khóa: chương không miễn phí cần đăng nhập) ----

export async function fetchChapter(bookSlug: string, chapterIndex: number): Promise<ChapterContent> {
  try {
    return await api<ChapterContent>(
      'GET',
      `/api/books/${encodeURIComponent(bookSlug)}/chapters/${chapterIndex}`,
    );
  } catch (e) {
    if (e instanceof ApiError) throw new ApiError(e.status, messageForStatus(e.status, e.message));
    throw e;
  }
}

function messageForStatus(status: number, fallback: string): string {
  switch (status) {
    case 401:
      return 'Chương này cần đăng nhập để đọc.';
    case 404:
      return 'Không tìm thấy chương.';
    case 429:
      return 'Bạn đang đọc quá nhanh. Nghỉ một chút rồi thử lại nhé.';
    default:
      return fallback || 'Có lỗi xảy ra khi tải chương.';
  }
}
