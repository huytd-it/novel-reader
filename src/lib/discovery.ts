import { api, qs } from './http';
import type { Announcement, Book, PopularBook } from './types';

/** Truyện được admin gắn cờ tuyển chọn (hero carousel). */
export function fetchFeaturedBooks(): Promise<Book[]> {
  return api('GET', '/api/books?featured=true&limit=20');
}

/** Bảng xếp hạng "Hot" theo cửa sổ ngày. */
export function fetchPopularBooks(days = 7, limit = 10): Promise<PopularBook[]> {
  return api('GET', `/api/books/popular${qs({ days, limit })}`);
}

/** Truyện đã hoàn thành — cho module "Hoàn thành". */
export function fetchCompletedBooks(limit = 12): Promise<Book[]> {
  return api('GET', `/api/books${qs({ status: 'completed', limit })}`);
}

/** Thông báo đang bật (announcement bar). */
export function fetchActiveAnnouncement(): Promise<Announcement | null> {
  return api('GET', '/api/announcements/active');
}

// ---- Admin: quản lý thông báo ----

export function fetchAllAnnouncements(): Promise<Announcement[]> {
  return api('GET', '/api/admin/announcements');
}

export async function createAnnouncement(message: string, kind: Announcement['kind']): Promise<void> {
  await api('POST', '/api/admin/announcements', { message: message.trim(), kind });
}

export async function setAnnouncementActive(id: string, isActive: boolean): Promise<void> {
  await api('PATCH', `/api/admin/announcements/${id}`, { is_active: isActive });
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await api('DELETE', `/api/admin/announcements/${id}`);
}
