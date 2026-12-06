import { NavLink } from 'react-router-dom';

const ITEMS = [
  { to: '/admin/books', label: 'Truyện' },
  { to: '/admin/analytics', label: 'Thống kê' },
  { to: '/admin/announcements', label: 'Thông báo' },
  { to: '/admin/genres', label: 'Thể loại' },
  { to: '/admin/suggestions', label: 'Đề xuất sửa' },
] as const;

/** Left nav cố định cho mọi trang /admin/* — bọc bởi AdminGate khi đã xác thực admin. */
export function AdminNav() {
  return (
    <nav className="hidden shrink-0 lg:sticky lg:top-24 lg:block lg:w-48 lg:self-start">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
        Quản trị
      </p>
      <ul className="flex flex-col gap-0.5">
        {ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-ink-invert text-white'
                    : 'text-ink-muted hover:bg-surface hover:text-ink'
                }`
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
