import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { stripDiacritics } from '@/lib/text';
import type { ChapterMeta } from '@/lib/types';
import { IconButton } from '@/components/ui/IconButton';
import { CloseIcon, SearchIcon, LockIcon, CheckIcon } from '@/components/ui/icons';

interface TocPanelProps {
  open: boolean;
  onClose: () => void;
  bookSlug: string;
  chapters: ChapterMeta[];
  currentIndex: number;
  /** Đang ở chế độ sửa → giữ ?edit=1 khi nhảy sang chương khác. */
  editMode?: boolean;
}

/**
 * Mục lục trong trang đọc — thay cho việc điều hướng về trang truyện chỉ để
 * chọn chương khác. Mobile/tablet: sheet mở bằng nút "Mục lục". Desktop
 * (xl+): sidebar cố định, luôn hiển thị, không phụ thuộc `open`.
 */
export function TocPanel({
  open,
  onClose,
  bookSlug,
  chapters,
  currentIndex,
  editMode = false,
}: TocPanelProps) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  const visible = useMemo(() => {
    const needle = stripDiacritics(q.trim().toLowerCase());
    if (!needle) return chapters;
    return chapters.filter(
      (c) =>
        stripDiacritics(c.title.toLowerCase()).includes(needle) ||
        String(c.index).includes(needle),
    );
  }, [chapters, q]);

  function go(index: number) {
    onClose();
    navigate(`/doc/${bookSlug}/${index}${editMode ? '?edit=1' : ''}`);
  }

  return (
    <>
      {/* Mobile/tablet: sheet, chỉ render khi mở. Ẩn hẳn từ xl trở lên vì
          sidebar bên dưới đã luôn hiển thị. */}
      {open && (
        <div
          className="fixed inset-0 z-40 xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mục lục"
        >
          <button
            className="absolute inset-0 bg-black/30"
            aria-label="Đóng mục lục"
            onClick={onClose}
          />
          <div className="sheet-panel absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-2xl border-t border-border bg-surface shadow-xl sm:inset-x-auto sm:bottom-4 sm:left-1/2 sm:top-4 sm:w-[420px] sm:-translate-x-1/2 sm:rounded-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="font-sans text-base font-semibold">Mục lục</h2>
                <p className="mt-0.5 text-xs text-muted">
                  Chương {currentIndex} · {chapters.length} chương
                </p>
              </div>
              <IconButton label="Đóng" onClick={onClose}>
                <CloseIcon />
              </IconButton>
            </div>
            <TocSearch q={q} onChange={setQ} />
            <TocList chapters={visible} query={q} currentIndex={currentIndex} onGo={go} />
          </div>
        </div>
      )}

      {/* Desktop: sidebar cố định ở lề trái, đủ rộng để đọc tiêu đề dài mà
          không lấn vào cột nội dung chính. */}
      <aside
        className="fixed inset-y-0 left-0 z-20 hidden w-[19rem] flex-col overflow-hidden border-r border-border bg-surface pt-12 xl:flex"
        aria-label="Mục lục"
      >
        <div className="px-5 py-4">
          <h2 className="font-sans text-sm font-semibold">Mục lục</h2>
          <p className="mt-1 text-xs text-muted">
            Chương {currentIndex} · {chapters.length} chương
          </p>
        </div>
        <TocSearch q={q} onChange={setQ} />
        <TocList chapters={visible} query={q} currentIndex={currentIndex} onGo={go} />
      </aside>
    </>
  );
}

function TocSearch({
  q,
  onChange,
}: {
  q: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative shrink-0 px-4 pt-2">
      <SearchIcon
        className="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 text-muted"
        width={15}
        height={15}
      />
      <input
        type="text"
        value={q}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Tìm chương theo tên hoặc số…"
        className="w-full rounded-lg border border-border bg-bg py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-accent"
      />
    </div>
  );
}

function TocList({
  chapters,
  query,
  currentIndex,
  onGo,
}: {
  chapters: ChapterMeta[];
  query: string;
  currentIndex: number;
  onGo: (index: number) => void;
}) {
  const currentRef = useRef<HTMLLIElement>(null);

  // Cuộn tới chương đang đọc mỗi khi panel/sidebar hiện lên hoặc đổi chương.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ cần chạy khi currentIndex đổi, không phải mỗi lần chapters/query đổi tham chiếu
  }, [currentIndex]);

  if (chapters.length === 0) {
    return (
      <p className="flex-1 py-10 text-center text-sm text-muted">
        Không tìm thấy chương nào khớp “{query}”.
      </p>
    );
  }

  return (
    <div className="toc-scroll mt-2 flex-1 overflow-y-auto px-2 pb-2">
      <ul className="space-y-0.5">
        {chapters.map((c) => {
          const isCurrent = c.index === currentIndex;
          return (
            <li key={c.id} ref={isCurrent ? currentRef : undefined}>
              <button
                onClick={() => onGo(c.index)}
                className={`flex w-full items-center gap-2 rounded-lg border-l-2 px-2.5 py-2 text-left text-sm transition-colors duration-150 ${
                  isCurrent
                    ? 'border-accent bg-bg font-medium text-text'
                    : 'border-transparent text-text hover:bg-bg'
                }`}
              >
                <span className={`w-8 shrink-0 font-sans text-xs tabular-nums ${isCurrent ? 'text-accent' : 'text-muted'}`}>
                  {c.index}
                </span>
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                {isCurrent && <CheckIcon width={14} height={14} className="shrink-0" />}
                {!c.is_free && !isCurrent && (
                  <LockIcon width={13} height={13} className="shrink-0 text-muted" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
