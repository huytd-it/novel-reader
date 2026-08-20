import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from '@/components/ui/icons';
import { useScrollProgress } from '@/hooks/useScrollProgress';

interface ReaderBottomBarProps {
  bookSlug: string;
  prevIndex: number | null;
  nextIndex: number | null;
  visible: boolean;
}

/**
 * Thanh điều hướng dưới: chương trước / vị trí hiện tại / chương sau.
 * Ẩn-hiện cùng nhịp với toolbar trên (useReaderChrome).
 */
export function ReaderBottomBar({
  bookSlug,
  prevIndex,
  nextIndex,
  visible,
}: ReaderBottomBarProps) {
  const pct = useScrollProgress();

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm transition-transform duration-200 ${
        visible ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-11 max-w-reader items-center justify-between px-2 sm:px-3">
        <NavLink
          to={prevIndex !== null ? `/doc/${bookSlug}/${prevIndex}` : null}
          label="Chương trước"
        >
          <ChevronLeft />
        </NavLink>

        <p className="font-sans text-xs tabular-nums text-muted" aria-label={`Đã đọc ${Math.round(pct * 100)} phần trăm`}>
          {Math.round(pct * 100)}%
        </p>

        <NavLink
          to={nextIndex !== null ? `/doc/${bookSlug}/${nextIndex}` : null}
          label="Chương sau"
        >
          <ChevronRight />
        </NavLink>
      </div>
    </div>
  );
}

function NavLink({
  to,
  label,
  children,
}: {
  to: string | null;
  label: string;
  children: React.ReactNode;
}) {
  const cls =
    'inline-flex h-9 items-center gap-1 rounded-lg px-2 font-sans text-xs font-medium transition-colors duration-150 active:translate-y-px';
  if (to === null) {
    return (
      <span className={`${cls} text-muted opacity-30`} aria-hidden>
        {children}
      </span>
    );
  }
  return (
    <Link to={to} aria-label={label} title={label} className={`${cls} text-text hover:bg-surface`}>
      {label === 'Chương trước' && <span className="hidden sm:inline">Trước</span>}
      {children}
      {label === 'Chương sau' && <span className="hidden sm:inline">Sau</span>}
    </Link>
  );
}
