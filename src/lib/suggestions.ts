import { api } from './http';

export interface EditSuggestion {
  id: number;
  chapter_uid: string;
  book_uid: string;
  chapter_index: number;
  chapter_title: string;
  base_is_current: boolean;
  line_index: number;
  workshop_line: number | null;
  old_text: string;
  new_text: string;
  status: 'pending' | 'applied' | 'rejected';
  created_at: string;
}

/** Gửi đề xuất sửa một dòng (dòng không rỗng thứ `lineIndex` của nội dung chương). */
export async function submitSuggestion(
  chapterId: string,
  lineIndex: number,
  oldText: string,
  newText: string,
): Promise<void> {
  await api('POST', `/api/chapters/${chapterId}/suggestions`, {
    line_index: lineIndex,
    old_text: oldText,
    new_text: newText,
  });
}

export function fetchSuggestions(status: EditSuggestion['status'] = 'pending'): Promise<EditSuggestion[]> {
  return api('GET', `/api/admin/suggestions?status=${status}`);
}

/** Dòng (không rỗng) chứa vị trí `offset` trong nội dung chương. */
export function lineAt(content: string, offset: number): { index: number; text: string } | null {
  let index = -1;
  let cursor = 0;
  for (const raw of content.split('\n')) {
    const end = cursor + raw.length;
    if (raw.trim()) index += 1;
    if (offset >= cursor && offset <= end) {
      return raw.trim() ? { index, text: raw.trim() } : null;
    }
    cursor = end + 1;
  }
  return null;
}
