import { api } from './http';
import { fetchMe } from './session';
import type { Profile } from './types';

/** Hồ sơ của user hiện tại (tham số giữ cho tương thích). */
export async function fetchMyProfile(_userId?: string): Promise<Profile | null> {
  const me = await fetchMe();
  return me
    ? { id: me.id, display_name: me.display_name, flagged: me.flagged, role: me.role, created_at: me.created_at }
    : null;
}

export async function updateDisplayName(_userId: string, displayName: string): Promise<void> {
  await api('PATCH', '/api/me', { display_name: displayName.trim() || null });
}
