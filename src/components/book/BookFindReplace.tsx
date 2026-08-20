import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  replaceChapterContent,
  searchChapterContent,
  type ChapterMatch,
} from '@/lib/adminChapterContent';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CloseIcon } from '@/components/ui/icons';

interface BookFindReplaceProps {
  bookId: string;
  onClose: () => void;
}

/**
 * Tìm & thay thế hàng loạt trong toàn truyện — literal, phân biệt hoa/thường
 * (xem RPC admin_search_chapter_content / admin_replace_chapter_content,
 * migration 0011). Preview số khớp theo từng chương trước khi áp dụng.
 */
export function BookFindReplace({ bookId, onClose }: BookFindReplaceProps) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [results, setResults] = useState<ChapterMatch[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  const search = useMutation({
    mutationFn: () => searchChapterContent(bookId, query),
    onSuccess: (data) => {
      setResults(data);
      setSelected(new Set(data.map((r) => r.chapter_id)));
      setAppliedCount(null);
    },
  });

  const apply = useMutation({
    mutationFn: () =>
      replaceChapterContent(bookId, query, replacement, [...selected]),
    onSuccess: (count) => {
      setAppliedCount(count);
      setResults(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-chapters', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['chapters', bookId] });
    },
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const totalMatches = (results ?? []).reduce((sum, r) => sum + r.match_count, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm & thay thế toàn truyện"
    >
      <button
        className="absolute inset-0 bg-black/40"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-xl">
        <header className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-4">
          <h2 className="font-display text-lg font-medium text-ink-strong">
            Tìm &amp; thay thế toàn truyện
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
            aria-label="Đóng"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Tìm
              </span>
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setResults(null);
                }}
                placeholder="Chuỗi cần tìm trong toàn truyện…"
                className="rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                Thay bằng
              </span>
              <input
                value={replacement}
                onChange={(e) => setReplacement(e.target.value)}
                placeholder="Để trống nếu muốn xoá"
                className="rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </label>

            <Button
              variant="hairline"
              disabled={!query.trim() || search.isPending}
              onClick={() => search.mutate()}
            >
              {search.isPending ? 'Đang tìm…' : 'Tìm trong toàn truyện'}
            </Button>

            {search.isError && (
              <p className="text-sm text-clay-red">Có lỗi khi tìm kiếm.</p>
            )}

            {results && results.length === 0 && (
              <p className="py-4 text-center text-sm text-ink-muted">
                Không tìm thấy “{query}” trong chương nào.
              </p>
            )}

            {results && results.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-ink-muted">
                  {totalMatches} lần khớp trong {results.length} chương. Bỏ chọn
                  chương không muốn áp dụng.
                </p>
                <div className="max-h-64 overflow-y-auto rounded-md border border-hairline">
                  {results.map((r) => (
                    <label
                      key={r.chapter_id}
                      className="flex cursor-pointer items-center gap-3 border-b border-hairline px-3 py-2 text-sm last:border-0"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(r.chapter_id)}
                        onChange={() => toggle(r.chapter_id)}
                        className="h-4 w-4 shrink-0 accent-ink-strong"
                      />
                      <span className="w-12 shrink-0 text-right font-mono text-xs text-ink-muted">
                        #{r.chapter_index}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-ink-strong">
                        {r.chapter_title}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-ink-muted">
                        {r.match_count}×
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {appliedCount !== null && (
              <p className="text-sm text-clay-green">
                ✓ Đã thay thế trong {appliedCount} chương.
              </p>
            )}
            {apply.isError && (
              <p className="text-sm text-clay-red">Có lỗi khi thay thế.</p>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-end gap-3 border-t border-hairline px-5 py-3.5">
          <Button variant="hairline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="solid"
            disabled={!results || selected.size === 0 || apply.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            {apply.isPending
              ? 'Đang thay thế…'
              : `Thay thế trong ${selected.size} chương`}
          </Button>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={`Thay thế trong ${selected.size} chương?`}
        body={`Mọi lần xuất hiện của "${query}" trong ${selected.size} chương đã chọn sẽ đổi thành "${replacement || '(rỗng)'}". Có thể xem lại từng chương trong lịch sử sửa, nhưng nên kiểm tra kỹ trước khi áp dụng.`}
        confirmLabel="Thay thế"
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => apply.mutate()}
      />
    </div>
  );
}
