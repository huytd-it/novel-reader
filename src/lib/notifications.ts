import { api } from './http';
import type { AppNotification } from './types';

export function fetchMyNotifications(limit = 20): Promise<AppNotification[]> {
  return api('GET', `/api/notifications?limit=${limit}`);
}

export async function markNotificationRead(id: string): Promise<void> {
  await api('POST', `/api/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api('POST', '/api/notifications/read-all');
}
