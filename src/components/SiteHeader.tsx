import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GenreMenu } from './nav/GenreMenu';
import { ContinueNav } from './nav/ContinueNav';
import { SearchBox } from './nav/SearchBox';
import { AccountMenu } from './nav/AccountMenu';
import { NotificationBell } from './nav/NotificationBell';
import { ChevronDownIcon, CloseIcon, MenuIcon } from '@/components/ui/icons';
import { useGenreCounts } from '@/hooks/useGenres';
import { useAuth } from '@/lib/auth';
import { fetchMyShelf } from '@/lib/progress';

const quickLinkCls =
  'hidden items-center font-mono text-xs uppercase tracking-[0.08em] text-ink-muted transition-colors hover:text-ink md:inline-flex';

/** Drawer cho mobile — gom 2 dropdown (Thể loại, Đọc tiếp) + quick links để header gọn. */
function MobileDrawer({ onClose }: { onClose: () => void }) {
  const { data: genreData } = useGenreCounts();
  const genres = genreData ?? [];
  const { user } = useAuth();
  const { data: shelf } = useQuery({
    queryKey: ['shelf', user?.id],
    queryFn: fetchMyShelf,
    enabled: !!user,
  });
  const continueItems = (shelf ?? []).slice(0, 5);

  const [openGenres, setOpenGenres] = useState(true);
  const [openContinue, setOpenContinue] = useState(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Khóa scroll nền khi drawer mở
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 md:hidden">
      <button
        type="button"
        aria-label="Đóng menu"
        onClick={onClose}
        className="absolute inset-0 bg-ink-strong/30 backdrop-blur-[2px]"
      />
      <aside className="absolute right-0 top-0 flex h-dvh w-[86%] max-w-[340px] flex-col bg-surface shadow-2xl">
        {/* Drawer header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-hairline px-4">
          <Link
            to="/"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-ink-strong"
          >
            <img
              src="/favicon.svg"
              alt="Yuki Book"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-[9px] border border-hairline object-cover shadow-sm"
            />
            <span className="font-display text-[15px] font-semibold tracking-[-0.02em]">Yuki Book</span>
          </Link>
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full border border-hairline text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <nav className="space-y-5">
            {/* Quick links */}
            <div className="space-y-1">
              <p className="px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Khám phá
              </p>
              <Link
                to="/?sort=moi"
                onClick={onClose}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas"
              >
                Truyện mới
                <span className="font-mono text-xs text-ink-muted">›</span>
              </Link>
              <Link
                to="/#xep-hang"
                onClick={onClose}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas"
              >
                Xếp hạng
                <span className="font-mono text-xs text-ink-muted">›</span>
              </Link>
            </div>

            {/* Thể loại — accordion thay cho dropdown */}
            {genres.length > 0 && (
              <div className="rounded-xl border border-hairline bg-canvas/50">
                <button
                  type="button"
                  onClick={() => setOpenGenres((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-3 text-left"
                >
                  <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-strong">
                    Thể loại
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                      {genres.length}
                    </span>
                    <ChevronDownIcon
                      width={16}
                      height={16}
                      className={`text-ink-muted transition-transform duration-150 ${openGenres ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>
                {openGenres && (
                  <div className="border-t border-hairline p-1.5">
                    <Link
                      to="/"
                      onClick={onClose}
                      className="block rounded-md px-3 py-2 text-sm text-ink transition-colors hover:bg-surface"
                    >
                      Tất cả thể loại
                    </Link>
                    <div className="mt-1 max-h-[32vh] space-y-0.5 overflow-y-auto pr-1">
                      {genres.map((g) => (
                        <Link
                          key={g.name}
                          to={`/?genre=${encodeURIComponent(g.name)}`}
                          onClick={onClose}
                          className="flex items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm text-ink transition-colors hover:bg-surface"
                        >
                          <span className="truncate">{g.name}</span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                            {g.book_count}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Đọc tiếp — chỉ hiện khi có dữ liệu */}
            {user && continueItems.length > 0 && (
              <div className="rounded-xl border border-hairline bg-canvas/50">
                <button
                  type="button"
                  onClick={() => setOpenContinue((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-3 text-left"
                >
                  <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-strong">
                    Đọc tiếp
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                      {continueItems.length}
                    </span>
                    <ChevronDownIcon
                      width={16}
                      height={16}
                      className={`text-ink-muted transition-transform duration-150 ${openContinue ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>
                {openContinue && (
                  <div className="border-t border-hairline p-1.5">
                    {continueItems.map((item) => {
                      const book = item.book!;
                      const chapterIndex = item.chapter?.index ?? 1;
                      return (
                        <Link
                          key={item.book_id}
                          to={`/doc/${book.slug}/${chapterIndex}`}
                          onClick={onClose}
                          className="block rounded-md px-3 py-2 transition-colors hover:bg-surface"
                        >
                          <span className="block truncate text-sm font-medium text-ink">{book.title}</span>
                          <span className="block font-mono text-[11px] tabular-nums text-ink-muted">
                            Chương {chapterIndex}/{book.chapter_count} · {Math.round(item.scroll_pct * 100)}%
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>

        <div className="border-t border-hairline px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
            Yuki Book · Đọc truyện mượt, gọn trên mọi màn hình
          </p>
        </div>
      </aside>
    </div>
  );
}

/** Header đơn giản cho các trang ngoài Reader (Reader có toolbar riêng). */
export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Đóng drawer khi lên desktop
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => {
      if (mq.matches) setMobileOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6">
          <Link to="/" className="inline-flex shrink-0 items-center gap-2 text-ink-strong">
            <img
              src="/favicon.svg"
              alt="Yuki Book"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-[10px] border border-hairline bg-white object-cover shadow-sm sm:h-9 sm:w-9 sm:rounded-[11px]"
            />
            <span className="font-display text-[17px] font-semibold tracking-[-0.02em] sm:text-lg">
              Yuki Book
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            {/* Desktop: đủ chỗ cho 2 dropdown + quick links */}
            <div className="hidden items-center gap-3 md:flex">
              <Link to="/?sort=moi" className={quickLinkCls}>
                Truyện mới
              </Link>
              <Link to="/#xep-hang" className={quickLinkCls}>
                Xếp hạng
              </Link>
              <GenreMenu />
              <ContinueNav />
            </div>

            <SearchBox />
            <NotificationBell />
            <AccountMenu />

            {/* Mobile: 1 nút hamburger thay cho 2 dropdown rộng */}
            <button
              type="button"
              aria-label="Mở menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface text-ink-muted transition-colors hover:bg-canvas hover:text-ink md:hidden"
            >
              <MenuIcon width={18} height={18} />
            </button>
          </nav>
        </div>
      </header>

      {mobileOpen && <MobileDrawer onClose={() => setMobileOpen(false)} />}
    </>
  );
}
