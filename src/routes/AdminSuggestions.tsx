import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSuggestions, type EditSuggestion } from '@/lib/suggestions';
import { AdminGate } from '@/components/admin/AdminGate';
import { Spinner } from '@/components/ui/Spinner';

const TABS: { key: EditSuggestion['status']; label: string }[] = [
  { key: 'pending', label: 'Đang chờ' },
  { key: 'applied', label: 'Đã áp dụng' },
  { key: 'rejected', label: 'Đã từ chối' },
];

/** Đề xuất sửa từ độc giả. Duyệt (áp dụng / từ chối) thực hiện ở novel2epub. */
export default function AdminSuggestions() {
  return (
    <AdminGate next="/admin/suggestions">
      <SuggestionList />
    </AdminGate>
  );
}

function SuggestionList() {
  const [tab, setTab] = useState<EditSuggestion['status']>('pending');
  const { data, isLoading } = useQuery({ queryKey: ['admin-suggestions', tab], queryFn: () => fetchSuggestions(tab) });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">Đề xuất sửa</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Độc giả đề xuất sửa từng dòng. novel2epub nhận đề xuất, bạn duyệt ở đó rồi xuất bản lại.
        </p>
      </header>
      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === t.key ? 'bg-ink-invert text-white' : 'text-ink-muted hover:bg-surface'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {isLoading && <Spinner label="Đang tải…" />}
      {data && data.length === 0 && <p className="py-10 text-center text-sm text-ink-muted">Không có đề xuất nào.</p>}
      <ul className="flex flex-col gap-3">
        {data?.map((s) => (
          <li key={s.id} className="rounded-xl border border-hairline bg-surface p-4 text-sm">
            <p className="font-mono text-xs text-ink-muted">
              #{s.id} · Chương {s.chapter_index}: {s.chapter_title} · dòng {s.line_index + 1}
              {s.workshop_line !== null ? ` (xưởng: ${s.workshop_line})` : ''}
              {!s.base_is_current && ' · chương đã đổi sau đề xuất'}
            </p>
            <p className="mt-2 text-clay-red line-through decoration-1">{s.old_text}</p>
            <p className="mt-1 text-ink">{s.new_text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
