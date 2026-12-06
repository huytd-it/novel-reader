import { api, ApiError } from './http';
import type { Review } from './types';

export function fetchBookReviews(bookId: string): Promise<Review[]> {
  return api('GET', `/api/books/${bookId}/reviews`);
}

export async function fetchMyReview(bookId: string): Promise<Review | null> {
  try {
    return await api<Review | null>('GET', `/api/reviews/mine/${bookId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}

export async function upsertReview(
  bookId: string,
  rating: number,
  body: string,
  authorName: string | null,
): Promise<void> {
  await api('PUT', `/api/reviews/${bookId}`, { rating, body, author_name: authorName });
}

export async function deleteReview(bookId: string): Promise<void> {
  await api('DELETE', `/api/reviews/${bookId}`);
}
