import { ChevronDownIcon } from '@/components/ui/icons';

/** Header cột có thể sort — dùng chung cho các bảng admin (AdminBooks, AdminBookEdit). */
export function SortTh<K extends string>({
  label,
  sortKey,
  activeKey,
  dir,
  onClick,
  className = '',
}: {
  label: string;
  sortKey: K;
  activeKey: K;
  dir: 'asc' | 'desc';
  onClick: () => void;
  className?: string;
}) {
  const active = sortKey === activeKey;
  return (
    <th className={`px-4 py-3 font-medium ${className}`}>
      <button
        onClick={onClick}
        className={`inline-flex items-center gap-1 transition-colors hover:text-ink ${
          active ? 'text-ink' : ''
        }`}
      >
        {label}
        <ChevronDownIcon
          width={12}
          height={12}
          className={`transition-transform duration-150 ${
            active ? 'opacity-100' : 'opacity-0'
          } ${active && dir === 'asc' ? 'rotate-180' : ''}`}
        />
      </button>
    </th>
  );
}
