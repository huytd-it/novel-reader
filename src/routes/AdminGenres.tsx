import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchGenresWithCounts,
  adminAddGenre,
  adminRenameGenre,
  adminMergeGenres,
  adminDeleteGenre,
} from '@/lib/genres';
import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const inputCls =
  'rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink';

export default function AdminGenres() {
  return (
    <AdminGate next="/admin/genres" wide>
      <GenresWorkspace />
    </AdminGate>
  );
}

function GenresWorkspace() {
  const queryClient = useQueryClient();
  const { data: genres, isLoading } = useQuery({
    queryKey: ['genres-counts'],
    queryFn: fetchGenresWithCounts,
  });
  const rows = genres ?? [];

  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState('');
  const [mergeSources, setMergeSources] = useState<string[]>([]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['genres-counts'] });
    void queryClient.invalidateQueries({ queryKey: ['books'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-genres'] });
  };

  const add = useMutation({
    mutationFn: (name: string) => adminAddGenre(name),
    onSuccess: () => {
      setNewName('');
      invalidate();
    },
  });

  const rename = useMutation({
    mutationFn: ({ old, next }: { old: string; next: string }) =>
      adminRenameGenre(old, next),
    onSuccess: () => {
      setRenaming(null);
      invalidate();
    },
  });

  const merge = useMutation({
    mutationFn: () => adminMergeGenres(mergeTarget, mergeable),
    onSuccess: () => {
      setMergeTarget('');
      setMergeSources([]);
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (name: string) => adminDeleteGenre(name),
    onSuccess: () => {
      setPendingDelete(null);
      invalidate();
    },
  });

  const mergeable = mergeSources.filter((s) => s !== mergeTarget);
  const canMerge = mergeTarget && mergeable.length > 0;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
          Quản trị · Thể loại
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">
          Thể loại
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Thể loại được chuẩn hoá (không phân biệt hoa thường) và dùng chung cho
          mọi truyện.
        </p>
      </header>

      <form
        className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (newName.trim()) add.mutate(newName.trim());
        }}
      >
        <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
          Thêm thể loại
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={newName}
            maxLength={40}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tên thể loại, ví dụ Kiếm hiệp"
            className={`${inputCls} min-w-[220px] flex-1`}
          />
          <Button
            type="submit"
            variant="solid"
            disabled={!newName.trim() || add.isPending}
          >
            {add.isPending ? 'Đang thêm…' : 'Thêm'}
          </Button>
        </div>
      </form>

      {isLoading && <Spinner label="Đang tải thể loại…" />}
      {!isLoading && rows.length === 0 && (
        <p className="py-6 text-sm text-ink-muted">Chưa có thể loại nào.</p>
      )}
      {rows.length > 0 && (
        <ul className="overflow-hidden rounded-xl border border-hairline bg-surface">
          {rows.map((g) => (
            <li
              key={g.name}
              className="flex items-center gap-4 border-b border-hairline px-4 py-3 last:border-0"
            >
              {renaming === g.name ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (renameValue.trim()) rename.mutate({ old: g.name, next: renameValue.trim() });
                  }}
                >
                  <input
                    autoFocus
                    value={renameValue}
                    maxLength={40}
                    onChange={(e) => setRenameValue(e.target.value)}
                    className={`${inputCls} min-w-0 flex-1`}
                  />
                  <Button type="submit" variant="hairline" disabled={!renameValue.trim() || rename.isPending}>
                    Lưu
                  </Button>
                  <Button
                    variant="hairline"
                    onClick={() => setRenaming(null)}
                  >
                    Huỷ
                  </Button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-sm text-ink">
                    {g.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">
                    {g.book_count} truyện
                  </span>
                  <Button
                    variant="hairline"
                    onClick={() => {
                      setRenaming(g.name);
                      setRenameValue(g.name);
                    }}
                  >
                    Đổi tên
                  </Button>
                  <Button
                    variant="hairline"
                    className="text-clay-red"
                    onClick={() => setPendingDelete(g.name)}
                  >
                    Xoá
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-6">
        <h2 className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
          Gộp trùng
        </h2>
        <p className="text-sm text-ink-muted">
          Gộp các thể loại nguồn vào một thể loại đích (áp dụng đồng loạt trên
          mọi truyện, các nguồn sẽ bị xoá).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={mergeTarget}
            onChange={(e) => setMergeTarget(e.target.value)}
            className={`${inputCls} min-w-[160px]`}
          >
            <option value="">Thể loại đích…</option>
            {rows.map((g) => (
              <option key={g.name} value={g.name}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            multiple
            value={mergeSources}
            onChange={(e) =>
              setMergeSources(
                Array.from(e.target.selectedOptions, (o) => o.value),
              )
            }
            className={`${inputCls} min-w-[220px]`}
          >
            {rows
              .filter((g) => g.name !== mergeTarget)
              .map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
          </select>
          <Button
            variant="solid"
            disabled={!canMerge || merge.isPending}
            onClick={() => merge.mutate()}
          >
            {merge.isPending ? 'Đang gộp…' : 'Gộp'}
          </Button>
        </div>
        {mergeable.length > 0 && (
          <p className="font-mono text-xs text-ink-muted">
            Gộp {mergeable.join(', ')} → {mergeTarget}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Xoá thể loại?"
        body={
          pendingDelete
            ? `"${pendingDelete}" sẽ bị gỡ khỏi mọi truyện và không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xoá"
        danger
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete);
        }}
      />
    </div>
  );
}