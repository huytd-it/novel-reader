import { api } from './http';
import type { Bookmark, BookmarkWithContext } from './types';

/** Bookmark của user hiện tại trên 1 chương (nếu có). */
export function fetchBookmarkForChapter(chapterId: string): Promise<Bookmark | null> {
  return api('GET', `/api/bookmarks/chapter/${chapterId}`);
}

/** Toàn bộ bookmark của user, kèm chương + truyện. */
export function fetchMyBookmarks(): Promise<BookmarkWithContext[]> {
  return api('GET', '/api/bookmarks');
}

/** Thêm bookmark (upsert — double-tap không tạo trùng). */
export function addBookmark(chapterId: string, note?: string): Promise<Bookmark> {
  return api('POST', '/api/bookmarks', { chapter_id: chapterId, note: note ?? null });
}

export async function removeBookmark(id: string): Promise<void> {
  await api('DELETE', `/api/bookmarks/${id}`);
}

export async function updateBookmarkNote(id: string, note: string): Promise<void> {
  await api('PATCH', `/api/bookmarks/${id}`, { note: note.trim() || null });
}
