import { api } from './http';

export interface AuthUser {
  /** id số của novel-platform, giữ dạng chuỗi cho query key/so sánh. */
  id: string;
  email: string;
  name: string;
  display_name: string | null;
  avatar_url: string | null;
  role: 'user' | 'admin';
  flagged: boolean;
  created_at: string;
}

type RawUser = (Omit<AuthUser, 'id'> & { id: number }) | null;

export function toAuthUser(raw: RawUser): AuthUser | null {
  return raw ? { ...raw, id: String(raw.id) } : null;
}

export async function fetchMe(): Promise<AuthUser | null> {
  const me = await api<{ user: RawUser }>('GET', '/api/me');
  return toAuthUser(me.user);
}

/** Gửi magic link tới email; link mở /auth/xac-nhan. */
export function sendMagicLink(email: string, next: string): Promise<{ sent: boolean }> {
  return api('POST', '/api/auth/magic-link', { email, next });
}

/** Xác nhận magic link (POST — bộ quét link của hộp thư không đốt mất token). */
export async function consumeMagicLink(token: string): Promise<{ user: AuthUser | null; next: string }> {
  const res = await api<{ user: RawUser; next: string }>('POST', '/api/auth/magic-link/consume', { token });
  return { user: toAuthUser(res.user), next: res.next };
}

export function googleLoginUrl(next: string): string {
  return `/auth/google/redirect?next=${encodeURIComponent(next)}`;
}

export async function logout(): Promise<void> {
  await api('POST', '/api/auth/logout');
}
