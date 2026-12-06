import { api } from './http';
import type { Profile, ReadsPerBook, ReadsPerDay } from './types';

export function fetchReadsPerDay(days = 30): Promise<ReadsPerDay[]> {
  return api('GET', `/api/admin/analytics/reads-per-day?days=${days}`);
}

export function fetchReadsPerBook(days = 30): Promise<ReadsPerBook[]> {
  return api('GET', `/api/admin/analytics/reads-per-book?days=${days}`);
}

interface FlaggedUser {
  id: number;
  email: string;
  display_name: string | null;
  role: string;
  flagged: boolean;
  created_at: string;
}

export async function fetchFlaggedProfiles(): Promise<Profile[]> {
  const rows = await api<FlaggedUser[]>('GET', '/api/admin/users/flagged');
  return rows.map((u) => ({
    id: String(u.id),
    display_name: u.display_name ?? u.email,
    flagged: u.flagged,
    role: u.role,
    created_at: u.created_at,
  }));
}

export async function setFlagged(userId: string, flagged: boolean): Promise<void> {
  await api('PUT', `/api/admin/users/${userId}/flag`, { flagged });
}
