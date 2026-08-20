/**
 * src/lib/adminChapterContent.ts
 * Sửa nội dung chương cho admin. RLS 0011 cho phép admin SELECT/UPDATE
 * trực tiếp bảng `chapter_contents` (bình thường chỉ Edge Function get-chapter
 * đọc được, xem api.ts). Tìm & thay thế hàng loạt đi qua RPC (transaction,
 * không kéo nội dung đầy đủ về client khi chỉ cần đếm khớp). Lịch sử sửa
 * ghi tự động bởi trigger DB — client chỉ đọc được, không xoá/sửa được.
 */

import { supabase } from './supabase';
import { ApiError } from './api';

// Không import từ './epub': file đó kéo theo jszip + fast-xml-parser (chỉ
// admin-import cần), sẽ phình bundle chính vì BookDetail không lazy-load.
function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export interface ChapterContentEdit {
  id: number;
  chapter_id: string;
  editor_id: string | null;
  old_content: string;
  new_content: string;
  created_at: string;
}

export interface ChapterMatch {
  chapter_id: string;
  chapter_index: number;
  chapter_title: string;
  match_count: number;
}

/** Nội dung hiện tại của 1 chương — cho form sửa (RLS 0011). */
export async function fetchChapterContent(chapterId: string): Promise<string> {
  const { data, error } = await supabase
    .from('chapter_contents')
    .select('content')
    .eq('chapter_id', chapterId)
    .maybeSingle();

  if (error) throw new ApiError(500, error.message);
  if (!data) throw new ApiError(404, 'Không tìm thấy nội dung chương.');
  return data.content;
}

/** Lưu nội dung mới + cập nhật word_count. Lịch sử tự ghi bởi trigger DB. */
export async function updateChapterContent(
  chapterId: string,
  content: string,
): Promise<void> {
  const { error: contentErr } = await supabase
    .from('chapter_contents')
    .update({ content })
    .eq('chapter_id', chapterId);
  if (contentErr) throw new ApiError(500, contentErr.message);

  const { error: metaErr } = await supabase
    .from('chapters')
    .update({ word_count: countWords(content) })
    .eq('id', chapterId);
  if (metaErr) throw new ApiError(500, metaErr.message);
}

/** Lịch sử sửa của 1 chương, mới nhất trước. */
export async function fetchChapterEditHistory(
  chapterId: string,
): Promise<ChapterContentEdit[]> {
  const { data, error } = await supabase
    .from('chapter_content_edits')
    .select('*')
    .eq('chapter_id', chapterId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw new ApiError(500, error.message);
  return data ?? [];
}

/** Tên hiển thị của các editor trong lịch sử — profiles không có FK trực tiếp tới bảng edits nên join tay. */
export async function fetchEditorNames(
  editorIds: string[],
): Promise<Record<string, string>> {
  const ids = [...new Set(editorIds)].filter(Boolean);
  if (ids.length === 0) return {};

  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', ids);
  if (error) throw new ApiError(500, error.message);

  const out: Record<string, string> = {};
  for (const p of data ?? []) {
    out[p.id] = p.display_name ?? p.id.slice(0, 8);
  }
  return out;
}

/** Đếm số lần khớp (literal, phân biệt hoa/thường) theo từng chương — không kéo nội dung về client. */
export async function searchChapterContent(
  bookId: string,
  query: string,
): Promise<ChapterMatch[]> {
  const { data, error } = await supabase.rpc('admin_search_chapter_content', {
    p_book_id: bookId,
    p_query: query,
  });
  if (error) throw new ApiError(500, error.message);
  return (data ?? []) as ChapterMatch[];
}

/**
 * Thay thế hàng loạt trong toàn truyện (hoặc chỉ các chương đã chọn từ
 * preview). Trả về số chương đã đổi.
 */
export async function replaceChapterContent(
  bookId: string,
  query: string,
  replacement: string,
  chapterIds?: string[],
): Promise<number> {
  const { data, error } = await supabase.rpc('admin_replace_chapter_content', {
    p_book_id: bookId,
    p_query: query,
    p_replacement: replacement,
    p_chapter_ids: chapterIds && chapterIds.length > 0 ? chapterIds : null,
  });
  if (error) throw new ApiError(500, error.message);
  return data ?? 0;
}
