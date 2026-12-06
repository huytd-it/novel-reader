/**
 * Quản lý sách cho admin. Nội dung (tên, tác giả, mô tả, chương) quản lý ở
 * novel2epub; ở đây chỉ đổi xuất bản / nổi bật / trạng thái / thể loại.
 */

import { api, ApiError } from './http';
import type { Book, BookStatus } from './types';

export interface AdminBook extends Book {
  workshop_code: string | null;
  updated_at: string;
  youtube_playlist_id: string | null;
}

export function fetchAllBooksForAdmin(): Promise<AdminBook[]> {
  return api('GET', '/api/admin/books');
}

export async function fetchBookById(id: string): Promise<AdminBook | null> {
  const all = await fetchAllBooksForAdmin();
  return all.find((b) => b.id === id) ?? null;
}

export interface UpdateBookInput {
  genre?: string[] | null;
  status?: BookStatus;
  is_published?: boolean;
  is_featured?: boolean;
}

export async function updateBook(id: string, patch: UpdateBookInput): Promise<void> {
  await api('PATCH', `/api/admin/books/${id}`, {
    is_published: patch.is_published,
    is_featured: patch.is_featured,
    status: patch.status,
    genres: patch.genre ?? undefined,
  });
}

export async function deleteBook(_id: string): Promise<void> {
  throw new ApiError(400, 'Xoá truyện thực hiện ở novel2epub. Tại đây chỉ có thể ẩn (bỏ xuất bản).');
}

/** Thể loại hiện có trên mọi truyện (kể cả nháp) — gợi ý khi gõ. */
export async function fetchDistinctGenres(): Promise<string[]> {
  const all = await fetchAllBooksForAdmin();
  const set = new Set<string>();
  all.forEach((b) => b.genre?.forEach((g) => set.add(g)));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
}
