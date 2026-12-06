import { api, apiMaybe, xsrfToken } from './http';
import type { ReadingProgress, ShelfItem } from './types';

/**
 * Lưu tiến độ đọc.
 * - Trong lúc đọc: `saveProgressDebounced` (debounce 2s).
 * - Khi rời trang: `flushProgressBeacon` (fetch keepalive) để ghi kịp trước khi tab đóng.
 */

interface ProgressPayload {
  book_id: string;
  chapter_id: string;
  scroll_pct: number;
  audio_pos_s?: number;
}

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: ProgressPayload | null = null;

export function saveProgressDebounced(payload: ProgressPayload, delay = 2000) {
  pending = payload;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    void api('PUT', '/api/progress', payload).catch(() => undefined);
    timer = null;
    pending = null;
  }, delay);
}

/** Ghi tiến độ đang chờ ngay khi rời trang (keepalive sống sót qua unload). */
export function flushProgressBeacon() {
  if (!pending) return;
  const body = JSON.stringify(pending);
  pending = null;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  void fetch('/api/progress', {
    method: 'PUT',
    keepalive: true,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-XSRF-TOKEN': xsrfToken(),
    },
    body,
  }).catch(() => undefined);
}

/** Kệ "Đọc tiếp": mọi truyện có tiến độ, mới đọc trước. */
export function fetchMyShelf(): Promise<ShelfItem[]> {
  return api('GET', '/api/progress');
}

export function fetchProgress(bookId: string): Promise<ReadingProgress | null> {
  return apiMaybe<ReadingProgress>(`/api/progress/${bookId}`).catch(() => null);
}
