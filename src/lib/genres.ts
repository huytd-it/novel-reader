/**
 * src/lib/genres.ts
 * Thể loại chuẩn hoá (spec 2026-08-21): đọc `genres_with_counts` cho dropdown
 * nav + trang quản lý; các RPC admin thêm/đổi tên/gộp/xoá. Mọi tên trả về đều
 * là tên chuẩn trong bảng `genres` nên không còn lỗi hoa-thường tạo 2 dòng.
 */

import { supabase } from './supabase';
import { ApiError } from './api';

export interface GenreCount {
  name: string;
  book_count: number;
}

/** Mọi thể loại chuẩn kèm số sách đã publish — nav + trang quản lý. */
export async function fetchGenresWithCounts(): Promise<GenreCount[]> {
  const { data, error } = await supabase.rpc('genres_with_counts');
  if (error) throw new ApiError(500, error.message);
  const list = (data ?? []) as GenreCount[];
  return list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

async function adminRpc(name: string, params: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc(name, params);
  if (error) throw new ApiError(500, error.message);
}

export function adminAddGenre(name: string): Promise<void> {
  return adminRpc('admin_add_genre', { p_name: name });
}

export function adminRenameGenre(oldName: string, newName: string): Promise<void> {
  return adminRpc('admin_rename_genre', { p_old: oldName, p_new: newName });
}

export function adminMergeGenres(target: string, sources: string[]): Promise<void> {
  return adminRpc('admin_merge_genres', { p_target: target, p_sources: sources });
}

export function adminDeleteGenre(name: string): Promise<void> {
  return adminRpc('admin_delete_genre', { p_name: name });
}

export function adminSetBookGenres(bookId: string, genres: string[]): Promise<void> {
  return adminRpc('admin_set_book_genres', { p_book_id: bookId, p_genres: genres });
}