import { api } from './http';

export async function isFollowing(bookId: string): Promise<boolean> {
  const res = await api<{ following: boolean }>('GET', `/api/follows/${bookId}`);
  return res.following;
}

export async function followBook(bookId: string): Promise<void> {
  await api('PUT', `/api/follows/${bookId}`);
}

export async function unfollowBook(bookId: string): Promise<void> {
  await api('DELETE', `/api/follows/${bookId}`);
}
