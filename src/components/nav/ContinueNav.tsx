import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { fetchMyShelf } from '@/lib/progress';
import { NavPopover } from './NavPopover';
import { ChevronDownIcon } from '@/components/ui/icons';

const triggerCls =
  'inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.08em] text-ink-muted transition-colors hover:text-ink';

/** Dropdown "Đọc tiếp": truyện có tiến độ, mới đọc trước. Ẩn khi chưa đăng nhập / kệ rỗng. */
export function ContinueNav() {
  const { user } = useAuth();
  const { data: shelf } = useQuery({
    queryKey: ['shelf', user?.id],
    queryFn: fetchMyShelf,
    enabled: !!user,
  });
  const items = (shelf ?? []).slice(0, 5);
  if (!user || items.length === 0) return null;

  return (
    <NavPopover
      align="left"
      triggerClassName={triggerCls}
      trigger={(open) => (
        <>
          <span>Đọc tiếp</span>
          <ChevronDownIcon
            width={14}
            height={14}
            className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        </>
      )}
    >
      {items.map((item) => {
        const book = item.book!;
        const chapterIndex = item.chapter?.index ?? 1;
        return (
          <Link
            key={item.book_id}
            to={`/doc/${book.slug}/${chapterIndex}`}
            className="block rounded-md px-3 py-1.5 text-sm text-ink transition-colors hover:bg-canvas"
          >
            <span className="block truncate">{book.title}</span>
            <span className="block font-mono text-[10px] tabular-nums text-ink-muted">
              Chương {chapterIndex}/{book.chapter_count} ·{' '}
              {Math.round(item.scroll_pct * 100)}%
            </span>
          </Link>
        );
      })}
    </NavPopover>
  );
}