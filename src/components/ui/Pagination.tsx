import { Button } from '@/components/ui/Button';

/** Prev/Next tối giản, dùng chung cho các table admin phân trang client-side. */
export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3 pt-4">
      <span className="font-mono text-xs text-ink-muted">
        Trang {page} / {totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="hairline"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Trước
        </Button>
        <Button
          variant="hairline"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Sau
        </Button>
      </div>
    </div>
  );
}
