import { api } from './http';
import type { BookListEntry, BookListStatus } from './types';

export async function fetchBookListStatus(bookId: string): Promise<BookListStatus | null> {
  const res = await api<{ status: BookListStatus | null }>('GET', `/api/book-lists/${bookId}`);
  return res.status;
}

export async function setBookListStatus(bookId: string, status: BookListStatus): Promise<void> {
  await api('PUT', `/api/book-lists/${bookId}`, { status });
}

export async function removeFromBookList(bookId: string): Promise<void> {
  await api('DELETE', `/api/book-lists/${bookId}`);
}

/** Tủ sách của user theo trạng thái, kèm metadata truyện. */
export function fetchMyBookList(status: BookListStatus): Promise<BookListEntry[]> {
  return api('GET', `/api/book-lists?status=${status}`);
}
