import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAllBooksForAdmin,
  fetchDistinctGenres,
  updateBook,
  deleteBook,
} from '@/lib/adminBooks';
import type { Book } from '@/lib/types';
import { stripDiacritics } from '@/lib/text';
import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { SortTh } from '@/components/ui/SortTh';
import { SearchIcon, CloseIcon, ListIcon, GridIcon } from '@/components/ui/icons';

const PAGE_SIZE = 20;
type StatusFilter = 'all' | 'published' | 'draft';
type SortKey = 'title' | 'status' | 'chapter_count' | 'created_at';
type ViewMode = 'table' | 'grid';

export default function AdminBooks() {
  return (
    <AdminGate next="/admin/books" wide>
      <BooksWorkspace />
    </AdminGate>
  );
}

function BooksWorkspace() {
  const queryClient = useQueryClient();
  const [pendingDelete, setPendingDelete] = useState<Book | null>(null);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [genreFilter, setGenreFilter] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const { data: books, isLoading } = useQuery({
    queryKey: ['admin-books'],
    queryFn: fetchAllBooksForAdmin,
  });

  const { data: genres } = useQuery({
    queryKey: ['admin-genres'],
    queryFn: fetchDistinctGenres,
  });

  const togglePublish = useMutation({
    mutationFn: (book: Book) =>
      updateBook(book.id, { is_published: !book.is_published }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteBook(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const hasFilters = !!q || statusFilter !== 'all' || !!genreFilter;

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  }

  function resetFilters() {
    setQ('');
    setStatusFilter('all');
    setGenreFilter('');
    setPage(1);
  }

  const filtered = useMemo(() => {
    let list = books ?? [];

    const needle = stripDiacritics(q.trim().toLowerCase());
    if (needle) {
      list = list.filter(
        (b) =>
          stripDiacritics(b.title.toLowerCase()).includes(needle) ||
          stripDiacritics(b.slug.toLowerCase()).includes(needle),
      );
    }
    if (statusFilter !== 'all') {
      const wantPublished = statusFilter === 'published';
      list = list.filter((b) => b.is_published === wantPublished);
    }
    if (genreFilter) {
      list = list.filter((b) => b.genre?.includes(genreFilter));
    }

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title':
          cmp = a.title.localeCompare(b.title, 'vi');
          break;
        case 'status':
          cmp = Number(a.is_published) - Number(b.is_published);
          break;
        case 'chapter_count':
          cmp = a.chapter_count - b.chapter_count;
          break;
        case 'created_at':
          cmp = a.created_at.localeCompare(b.created_at);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [books, q, statusFilter, genreFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageClamped = Math.min(page, totalPages);
  const paged = filtered.slice(
    (pageClamped - 1) * PAGE_SIZE,
    pageClamped * PAGE_SIZE,
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
            Quản trị · Truyện
          </p>
          <h1 className="mt-3 font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">
            Quản lý truyện
          </h1>
        </div>
        <Link to="/admin/import">
          <Button variant="hairline">Nhập truyện mới</Button>
        </Link>
      </header>

      {isLoading && <Spinner label="Đang tải danh sách…" />}

      {books && books.length === 0 && (
        <p className="py-16 text-center text-ink-muted">
          Chưa có truyện nào. Vào "Nhập truyện mới" để bắt đầu.
        </p>
      )}

      {books && books.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                width={15}
                height={15}
              />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên hoặc slug…"
                className="w-full rounded-md border border-hairline bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-ink"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                setPage(1);
              }}
              className="rounded-md border border-hairline bg-surface px-2.5 py-2 text-xs text-ink outline-none transition-colors focus:border-ink"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="published">Đã publish</option>
              <option value="draft">Nháp</option>
            </select>
            {genres && genres.length > 0 && (
              <select
                value={genreFilter}
                onChange={(e) => {
                  setGenreFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-md border border-hairline bg-surface px-2.5 py-2 text-xs text-ink outline-none transition-colors focus:border-ink"
              >
                <option value="">Tất cả thể loại</option>
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.05em] text-ink-muted underline-offset-2 hover:text-ink hover:underline"
              >
                <CloseIcon width={13} height={13} />
                Đặt lại bộ lọc
              </button>
            )}
            <ViewToggle mode={viewMode} onChange={setViewMode} />
          </div>

          {filtered.length === 0 ? (
            <p className="py-16 text-center text-ink-muted">
              Không có truyện nào khớp bộ lọc.
            </p>
          ) : viewMode === 'table' ? (
            <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
              <table className="w-full min-w-[720px] table-fixed text-left text-sm">
                <colgroup>
                  <col className="w-[36%]" />
                  <col className="w-[16%]" />
                  <col className="w-[22%]" />
                  <col className="w-[10%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-hairline text-xs uppercase tracking-[0.06em] text-ink-muted">
                    <SortTh
                      label="Truyện"
                      sortKey="title"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('title')}
                    />
                    <SortTh
                      label="Trạng thái"
                      sortKey="status"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('status')}
                    />
                    <th className="px-4 py-3 font-medium">Thể loại</th>
                    <SortTh
                      label="Chương"
                      sortKey="chapter_count"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('chapter_count')}
                    />
                    <th className="px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {paged.map((book) => (
                    <tr
                      key={book.id}
                      className="border-b border-hairline last:border-0"
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/books/${book.id}`}
                          className="group block min-w-0"
                        >
                          <p className="truncate font-medium text-ink-strong group-hover:underline">
                            {book.title}
                          </p>
                          <p className="truncate font-mono text-xs text-ink-muted">
                            {book.slug}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap">
                          <StatusBadge
                            active={book.is_published}
                            onLabel="Publish"
                            offLabel="Nháp"
                          />
                          <span className="truncate font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                            {book.status === 'completed'
                              ? 'Hoàn thành'
                              : 'Đang ra'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <GenreTags genres={book.genre} max={2} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted">
                        {book.chapter_count}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2 whitespace-nowrap">
                          <Link to={`/admin/books/${book.id}`}>
                            <Button variant="hairline">Sửa</Button>
                          </Link>
                          <Button
                            variant="hairline"
                            disabled={togglePublish.isPending}
                            onClick={() => togglePublish.mutate(book)}
                          >
                            {book.is_published ? 'Ẩn' : 'Publish'}
                          </Button>
                          <Button
                            variant="hairline"
                            className="text-clay-red"
                            onClick={() => setPendingDelete(book)}
                          >
                            Xoá
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {paged.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  togglePending={togglePublish.isPending}
                  onTogglePublish={(b) => togglePublish.mutate(b)}
                  onDelete={(b) => setPendingDelete(b)}
                />
              ))}
            </div>
          )}

          <Pagination
            page={pageClamped}
            totalPages={totalPages}
            onChange={setPage}
          />
        </>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title={`Xoá "${pendingDelete?.title ?? ''}"?`}
        body="Toàn bộ chương và nội dung của truyện này sẽ bị xoá vĩnh viễn. Không thể hoàn tác."
        confirmLabel="Xoá truyện"
        danger
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete.id);
        }}
      />
    </div>
  );
}

function ViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <div className="ml-auto flex items-center gap-0.5 rounded-full border border-hairline p-0.5">
      <button
        type="button"
        aria-pressed={mode === 'table'}
        onClick={() => onChange('table')}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs uppercase tracking-[0.05em] transition-colors duration-150 ${
          mode === 'table'
            ? 'bg-ink-invert text-white'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <ListIcon width={14} height={14} />
        Bảng
      </button>
      <button
        type="button"
        aria-pressed={mode === 'grid'}
        onClick={() => onChange('grid')}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs uppercase tracking-[0.05em] transition-colors duration-150 ${
          mode === 'grid'
            ? 'bg-ink-invert text-white'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <GridIcon width={14} height={14} />
        Lưới
      </button>
    </div>
  );
}

function BookCard({
  book,
  togglePending,
  onTogglePublish,
  onDelete,
}: {
  book: Book;
  togglePending: boolean;
  onTogglePublish: (book: Book) => void;
  onDelete: (book: Book) => void;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-hairline bg-surface">
      <Link
        to={`/admin/books/${book.id}`}
        className="block aspect-[3/4] w-full shrink-0 overflow-hidden bg-canvas"
      >
        {book.cover_url ? (
          <img
            src={book.cover_url}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
            Không có ảnh
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link to={`/admin/books/${book.id}`} className="group block min-w-0">
          <p className="line-clamp-2 font-medium text-ink-strong group-hover:underline">
            {book.title}
          </p>
          <p className="truncate font-mono text-xs text-ink-muted">
            {book.slug}
          </p>
        </Link>
        <div className="flex items-center gap-1.5 overflow-hidden whitespace-nowrap">
          <StatusBadge
            active={book.is_published}
            onLabel="Publish"
            offLabel="Nháp"
          />
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
            {book.status === 'completed' ? 'Hoàn thành' : 'Đang ra'}
          </span>
        </div>
        <GenreTags genres={book.genre} max={3} />
        <p className="truncate font-mono text-xs text-ink-muted">
          {book.chapter_count} chương
        </p>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
          <Link to={`/admin/books/${book.id}`} className="flex-1">
            <Button variant="hairline" className="w-full">
              Sửa
            </Button>
          </Link>
          <Button
            variant="hairline"
            disabled={togglePending}
            onClick={() => onTogglePublish(book)}
          >
            {book.is_published ? 'Ẩn' : 'Publish'}
          </Button>
          <Button
            variant="hairline"
            className="text-clay-red"
            onClick={() => onDelete(book)}
          >
            Xoá
          </Button>
        </div>
      </div>
    </div>
  );
}

function GenreTags({
  genres,
  max = 2,
}: {
  genres: string[] | null | undefined;
  max?: number;
}) {
  if (!genres || genres.length === 0) {
    return <span className="text-xs text-ink-muted">—</span>;
  }
  const shown = genres.slice(0, max);
  const rest = genres.length - shown.length;
  return (
    <div className="flex flex-nowrap items-center gap-1 overflow-hidden">
      {shown.map((g) => (
        <span
          key={g}
          className="shrink-0 whitespace-nowrap rounded-full bg-pale-blue px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-blue"
        >
          {g}
        </span>
      ))}
      {rest > 0 && (
        <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-ink-muted">
          +{rest}
        </span>
      )}
    </div>
  );
}

function StatusBadge({
  active,
  onLabel,
  offLabel,
}: {
  active: boolean;
  onLabel: string;
  offLabel: string;
}) {
  return (
    <span
      className={`w-fit shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] ${
        active ? 'bg-pale-green text-clay-green' : 'bg-pale-yellow text-clay-yellow'
      }`}
    >
      {active ? onLabel : offLabel}
    </span>
  );
}
