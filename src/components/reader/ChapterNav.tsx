import { Link } from 'react-router-dom';
import { ListIcon } from '@/components/ui/icons';

interface ChapterNavProps {
  bookSlug: string;
  prevIndex: number | null;
  prevTitle?: string;
  nextIndex: number | null;
  nextTitle?: string;
  onOpenToc: () => void;
}

/**
 * Khối kết chương: 2 card cân xứng Chương trước / Chương sau (kèm tên chương
 * nếu có), giữa là nút Mục lục mở TocPanel tại chỗ.
 */
export function ChapterNav({
  bookSlug,
  prevIndex,
  prevTitle,
  nextIndex,
  nextTitle,
  onOpenToc,
}: ChapterNavProps) {
  return (
    <nav className="mx-auto max-w-reader px-5 pb-10 sm:px-8 sm:pb-14">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-t border-border pt-7 sm:gap-6 sm:pt-8">
        {prevIndex !== null ? (
          <Link
            to={`/doc/${bookSlug}/${prevIndex}`}
            className="group min-w-0 py-2 transition-colors duration-150 active:translate-y-px"
          >
            <span className="block font-sans text-xs font-medium text-muted">
              ← Trước
            </span>
            <span className="mt-1 block truncate font-serif text-sm font-medium group-hover:text-accent">
              {prevTitle}
            </span>
          </Link>
        ) : (
          <div className="min-w-0 py-2">
            <p className="font-sans text-xs text-muted">Đầu truyện</p>
          </div>
        )}

        <button
          onClick={onOpenToc}
          aria-label="Mở mục lục"
          title="Mục lục"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 font-sans text-sm font-medium text-muted transition-colors duration-150 hover:bg-surface hover:text-text active:scale-[0.98]"
        >
          <ListIcon width={18} height={18} />
          <span>Mục lục</span>
        </button>

        {nextIndex !== null ? (
          <Link
            to={`/doc/${bookSlug}/${nextIndex}`}
            className="group min-w-0 py-2 text-right transition-colors duration-150 active:translate-y-px"
          >
            <span className="block font-sans text-xs font-medium text-muted">
              Sau →
            </span>
            {nextTitle ? (
              <span className="mt-1 block truncate font-serif text-sm font-medium group-hover:text-accent">
                {nextTitle}
              </span>
            ) : null}
          </Link>
        ) : (
          <div className="min-w-0 py-2 text-right">
            <p className="font-sans text-xs text-muted">Chương mới nhất</p>
          </div>
        )}
      </div>
    </nav>
  );
}
