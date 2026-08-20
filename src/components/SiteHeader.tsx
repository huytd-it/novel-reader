import { Link } from 'react-router-dom';
import { GenreMenu } from './nav/GenreMenu';
import { ContinueNav } from './nav/ContinueNav';
import { SearchBox } from './nav/SearchBox';
import { AccountMenu } from './nav/AccountMenu';
import { NotificationBell } from './nav/NotificationBell';

const quickLinkCls =
  'hidden items-center font-mono text-xs uppercase tracking-[0.08em] text-ink-muted transition-colors hover:text-ink sm:inline-flex';

/** Header đơn giản cho các trang ngoài Reader (Reader có toolbar riêng). */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-6">
        <Link
          to="/"
          className="shrink-0 font-display text-lg font-medium tracking-[-0.02em] text-ink-strong"
        >
          Đọc Truyện
        </Link>
        <nav className="flex items-center gap-3">
          <Link to="/?sort=moi" className={quickLinkCls}>
            Truyện mới
          </Link>
          <Link to="/#xep-hang" className={quickLinkCls}>
            Xếp hạng
          </Link>
          <GenreMenu />
          <ContinueNav />
          <SearchBox />
          <NotificationBell />
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
