/**
 * src/lib/chapterNumber.ts
 * Detect số thứ tự chương từ tên chương ("Chương 10: ..." → 10) và đánh số
 * cho cả danh sách. Dùng chung cho luồng import EPUB (đánh index trước khi
 * ghi DB) và re-index hàng loạt ở trang quản lý chương — nhờ đó nhập từ
 * nhiều nguồn khác nhau vẫn khớp số chương, không bị lệch.
 */

import { stripDiacritics } from './text';

/**
 * Lấy số chương từ tên. Hỗ trợ: "Chương 10", "chuong 10:", "Chapter 10",
 * "Chap 10", "Ch.10", "10. Tên chương", "10", "Quyển 2 - Chương 15",
 * "第10章". Trả null nếu không tìm thấy số hợp lệ (>= 1).
 */
export function detectChapterNumber(title: string): number | null {
  const t = stripDiacritics(title).trim();

  // Đầu chuỗi: "chuong 10", "chapter 10", "chap 10", "ch. 10"
  let m = t.match(/^(?:chuong|chapter|chap|ch)\b[.\s]*0*(\d{1,6})\b/);
  // Đầu chuỗi là số: "10: Tên", "10. Tên", "10 - Tên", hoặc chỉ "10"
  if (!m) m = t.match(/^0*(\d{1,6})\s*(?:[.:\-–—)]|$)/);
  // Giữa chuỗi: "quyen 2 - chuong 15" → ưu tiên số đứng sau "chuong"
  if (!m) m = t.match(/\b(?:chuong|chapter|chap)\s*0*(\d{1,6})\b/);
  // Kiểu Trung: 第10章 / 第10回
  if (!m) m = title.match(/第\s*0*(\d{1,6})\s*[章回]/);
  if (!m) return null;

  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

export interface AssignedIndex {
  /** Số thứ tự sẽ dùng làm `chapters.index`. */
  index: number;
  /** true = lấy đúng số trong tên chương; false = tự đánh (lấp ô trống). */
  fromTitle: boolean;
  /**
   * true = tên chương CÓ số nhưng số đó đã bị chương trước giữ mất (trùng)
   * → đã fallback sang ô trống gần nhất. UI nên cảnh báo.
   */
  conflict: boolean;
}

/**
 * Đánh số cho danh sách tên chương theo thứ tự xuất hiện.
 *
 * Quy tắc: số trong tên là NGUỒN CHÍNH — "Chương 10" luôn nhận index 10, kể
 * cả khi trước nó có chương không số (giới thiệu, thông báo…). Vì vậy phải
 * giữ chỗ toàn bộ số detect được TRƯỚC, rồi mới lấp chương không số vào ô
 * trống còn lại; nếu lấp trước (quét một lượt, thấy đâu đánh đó) thì chương
 * giới thiệu sẽ chiếm mất số 1 và đẩy lệch cả truyện.
 *
 * Chương không có số (hoặc số bị chương trước giữ mất) nhận ô trống nhỏ nhất
 * còn lại tính từ ngay sau chương đứng trước nó — giữ được thứ tự xuất hiện
 * mà không bao giờ đè lên số đã giữ chỗ.
 */
export function assignChapterIndexes(titles: string[]): AssignedIndex[] {
  const detected = titles.map(detectChapterNumber);

  // Pha 1: giữ chỗ. Hai chương cùng số → chương xuất hiện trước giữ được số,
  // chương sau coi như không có số (conflict).
  const taken = new Set<number>();
  const claimed = detected.map((n) => {
    if (n === null || taken.has(n)) return null;
    taken.add(n);
    return n;
  });

  // Pha 2: lấp chương chưa có số vào ô trống.
  const out: AssignedIndex[] = [];
  let prev = 0;
  for (let i = 0; i < titles.length; i++) {
    const claim = claimed[i];
    let index = claim;
    if (index === null) {
      index = prev + 1;
      while (taken.has(index)) index += 1;
      taken.add(index);
    }
    out.push({
      index,
      fromTitle: claim !== null,
      conflict: claim === null && detected[i] !== null,
    });
    prev = index;
  }
  return out;
}
