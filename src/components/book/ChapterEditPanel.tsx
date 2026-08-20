import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchChapterContent,
  fetchChapterEditHistory,
  fetchEditorNames,
  updateChapterContent,
} from '@/lib/adminChapterContent';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { CloseIcon, HistoryIcon } from '@/components/ui/icons';

interface ChapterEditPanelProps {
  bookId: string;
  chapterId: string;
  chapterIndex: number;
  chapterTitle: string;
  onClose: () => void;
}

/**
 * Modal sửa nội dung 1 chương — chỉ mở được khi admin bật "Chế độ sửa"
 * trên BookDetail. Có mini tìm & thay trong chương này, và lịch sử sửa
 * (ghi tự động bởi trigger DB, xem migration 0011).
 */
export function ChapterEditPanel({
  bookId,
  chapterId,
  chapterIndex,
  chapterTitle,
  onClose,
}: ChapterEditPanelProps) {
  const queryClient = useQueryClient();

  const contentQuery = useQuery({
    queryKey: ['admin-chapter-content', chapterId],
    queryFn: () => fetchChapterContent(chapterId),
  });

  const [content, setContent] = useState('');
  const [loadedContent, setLoadedContent] = useState('');
  const [find, setFind] = useState('');
  const [replace, setReplace] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (contentQuery.data === undefined) return;
    setContent(contentQuery.data);
    setLoadedContent(contentQuery.data);
  }, [contentQuery.data]);

  const dirty = content !== loadedContent;

  const matchCount = useMemo(() => {
    if (!find) return 0;
    return content.split(find).length - 1;
  }, [content, find]);

  function applyReplace() {
    if (!find || matchCount === 0) return;
    setContent(content.split(find).join(replace));
  }

  const save = useMutation({
    mutationFn: () => updateChapterContent(chapterId, content),
    onSuccess: () => {
      setLoadedContent(content);
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['admin-chapters', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['chapters', bookId] });
      void queryClient.invalidateQueries({
        queryKey: ['admin-chapter-content', chapterId],
      });
    },
  });

  function requestClose() {
    if (dirty && !window.confirm('Có thay đổi chưa lưu. Đóng và bỏ qua?')) return;
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Sửa nội dung chương ${chapterIndex}`}
    >
      <button
        className="absolute inset-0 bg-black/40"
        aria-label="Đóng"
        onClick={requestClose}
      />
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-xl">
        <header className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-xs uppercase tracking-[0.1em] text-ink-muted">
              Chương {chapterIndex}
            </p>
            <h2 className="truncate font-display text-lg font-medium text-ink-strong">
              {chapterTitle}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setShowHistory((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border border-hairline px-2.5 py-1.5 text-xs text-ink-muted transition-colors hover:text-ink ${
                showHistory ? 'bg-canvas text-ink' : ''
              }`}
            >
              <HistoryIcon width={14} height={14} />
              Lịch sử
            </button>
            <button
              onClick={requestClose}
              className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
              aria-label="Đóng"
            >
              <CloseIcon width={16} height={16} />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {contentQuery.isLoading && <Spinner label="Đang tải nội dung…" />}
          {contentQuery.isError && (
            <p className="text-sm text-clay-red">Không tải được nội dung chương.</p>
          )}

          {!contentQuery.isLoading && !contentQuery.isError && !showHistory && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-hairline bg-canvas p-2">
                <input
                  value={find}
                  onChange={(e) => setFind(e.target.value)}
                  placeholder="Tìm trong chương này…"
                  className="min-w-[140px] flex-1 rounded border border-hairline bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-ink"
                />
                <input
                  value={replace}
                  onChange={(e) => setReplace(e.target.value)}
                  placeholder="Thay bằng…"
                  className="min-w-[140px] flex-1 rounded border border-hairline bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-ink"
                />
                <Button
                  variant="hairline"
                  disabled={!find || matchCount === 0}
                  onClick={applyReplace}
                >
                  Thay tất cả ({matchCount})
                </Button>
              </div>

              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={18}
                spellCheck={false}
                className="w-full resize-y rounded-md border border-hairline bg-canvas px-3 py-2.5 font-serif text-sm leading-relaxed text-ink outline-none focus:border-ink"
              />
            </div>
          )}

          {showHistory && <EditHistory chapterId={chapterId} />}
        </div>

        <footer className="flex items-center justify-end gap-3 border-t border-hairline px-5 py-3.5">
          {saved && !save.isPending && !dirty && (
            <span className="text-sm text-clay-green">✓ Đã lưu</span>
          )}
          {save.isError && (
            <span className="text-sm text-clay-red">Có lỗi khi lưu.</span>
          )}
          <Button variant="hairline" onClick={requestClose}>
            Đóng
          </Button>
          <Button
            variant="solid"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setSaved(false);
              save.mutate();
            }}
          >
            {save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
        </footer>
      </div>
    </div>
  );
}

function EditHistory({ chapterId }: { chapterId: string }) {
  const historyQuery = useQuery({
    queryKey: ['admin-chapter-edit-history', chapterId],
    queryFn: () => fetchChapterEditHistory(chapterId),
  });

  const editorIds = useMemo(
    () => (historyQuery.data ?? []).map((e) => e.editor_id).filter((id): id is string => !!id),
    [historyQuery.data],
  );

  const namesQuery = useQuery({
    queryKey: ['admin-editor-names', editorIds],
    queryFn: () => fetchEditorNames(editorIds),
    enabled: editorIds.length > 0,
  });

  if (historyQuery.isLoading) return <Spinner label="Đang tải lịch sử…" />;
  if (historyQuery.isError) {
    return <p className="text-sm text-clay-red">Không tải được lịch sử sửa.</p>;
  }

  const edits = historyQuery.data ?? [];
  if (edits.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-ink-muted">
        Chương này chưa có lần sửa nào.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {edits.map((e) => {
        const delta = e.new_content.length - e.old_content.length;
        return (
          <li
            key={e.id}
            className="rounded-md border border-hairline bg-canvas p-3 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span>
                {new Date(e.created_at).toLocaleString('vi-VN')} ·{' '}
                {e.editor_id ? (namesQuery.data?.[e.editor_id] ?? 'Admin') : 'Không rõ'}
              </span>
              <span className={delta >= 0 ? 'text-clay-green' : 'text-clay-red'}>
                {delta >= 0 ? '+' : ''}
                {delta} ký tự
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
