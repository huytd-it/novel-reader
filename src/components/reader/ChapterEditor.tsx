import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchChapterContent,
  fetchChapterEditHistory,
  fetchEditorNames,
  updateChapterContent,
} from '@/lib/adminChapterContent';
import { Spinner } from '@/components/ui/Spinner';
import { HistoryIcon } from '@/components/ui/icons';

interface ChapterEditorProps {
  bookId: string;
  bookSlug: string;
  chapterId: string;
  chapterIndex: number;
  compact?: boolean;
}

/**
 * Sửa nội dung chương tại chỗ trong trang đọc (thay cho modal riêng) — chỉ
 * render khi Reader đã xác nhận admin + editMode bật. Có mini tìm & thay
 * trong chương này; tìm & thay toàn truyện là ReaderToolbar → BookFindReplace.
 */
export function ChapterEditor({
  bookId,
  bookSlug,
  chapterId,
  chapterIndex,
  compact = false,
}: ChapterEditorProps) {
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
    setSaved(false);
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
      void queryClient.invalidateQueries({ queryKey: ['chapter', bookSlug, chapterIndex] });
      void queryClient.invalidateQueries({ queryKey: ['admin-chapters', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['chapters', bookId] });
      void queryClient.invalidateQueries({
        queryKey: ['admin-chapter-content', chapterId],
      });
    },
  });

  return (
    <div className={`mx-auto max-w-reader px-5 pb-8 pt-4 sm:px-0 ${compact ? '' : 'sm:pt-0'}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        {!compact && (
          <p className="font-sans text-xs uppercase tracking-wide text-muted">
            Đang sửa chương {chapterIndex}
          </p>
        )}
        <button
          onClick={() => setShowHistory((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted transition-colors hover:text-text ${
            compact ? 'ml-auto' : ''
          } ${
            showHistory ? 'bg-surface text-text' : ''
          }`}
        >
          <HistoryIcon width={13} height={13} />
          Lịch sử
        </button>
      </div>

      {contentQuery.isLoading && <Spinner label="Đang tải nội dung…" />}
      {contentQuery.isError && (
        <p className="text-sm text-clay-red">Không tải được nội dung chương.</p>
      )}

      {!contentQuery.isLoading && !contentQuery.isError && showHistory && (
        <EditHistory chapterId={chapterId} />
      )}

      {!contentQuery.isLoading && !contentQuery.isError && !showHistory && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-2">
            <input
              value={find}
              onChange={(e) => setFind(e.target.value)}
              placeholder="Tìm trong chương này…"
              className="min-w-[120px] flex-1 rounded border border-border bg-bg px-2.5 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
            <input
              value={replace}
              onChange={(e) => setReplace(e.target.value)}
              placeholder="Thay bằng…"
              className="min-w-[120px] flex-1 rounded border border-border bg-bg px-2.5 py-1.5 text-sm text-text outline-none focus:border-accent"
            />
            <button
              disabled={!find || matchCount === 0}
              onClick={applyReplace}
              className="rounded-lg border border-border px-3 py-1.5 text-sm text-text transition-colors hover:bg-bg disabled:opacity-40"
            >
              Thay tất cả ({matchCount})
            </button>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={20}
            spellCheck={false}
            style={{ fontFamily: 'var(--reader-font)' }}
            className="w-full resize-y rounded-lg border border-border bg-surface px-4 py-3 text-[17px] leading-relaxed text-text outline-none focus:border-accent"
          />

          <div className="flex items-center justify-end gap-3">
            {saved && !save.isPending && !dirty && (
              <span className="text-sm text-clay-green">✓ Đã lưu</span>
            )}
            {save.isError && (
              <span className="text-sm text-clay-red">Có lỗi khi lưu.</span>
            )}
            <button
              disabled={!dirty || save.isPending}
              onClick={() => {
                setSaved(false);
                save.mutate();
              }}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </div>
        </div>
      )}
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
      <p className="py-8 text-center text-sm text-muted">
        Chương này chưa có lần sửa nào.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {edits.map((e) => {
        const delta = e.new_content.length - e.old_content.length;
        return (
          <li
            key={e.id}
            className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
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
