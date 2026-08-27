import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchBookById,
  fetchDistinctGenres,
  updateBook,
  deleteBook,
} from '@/lib/adminBooks';
import {
  fetchChaptersForAdmin,
  deleteChapters,
  reindexChapters,
  planReindexByTitle,
  planReindexSequential,
  type ReindexItem,
  type ReindexPlan,
} from '@/lib/adminChapters';
import { detectChapterNumber } from '@/lib/chapterNumber';
import { stripDiacritics } from '@/lib/text';
import { adminSetBookGenres } from '@/lib/genres';
import type { BookStatus, ChapterMeta } from '@/lib/types';
import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { SortTh } from '@/components/ui/SortTh';
import { SearchIcon, PencilIcon } from '@/components/ui/icons';

export default function AdminBookEdit() {
  const { id = '' } = useParams();
  return (
    <AdminGate next={`/admin/books/${id}`} wide>
      <EditWorkspace id={id} />
    </AdminGate>
  );
}

function EditWorkspace({ id }: { id: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: book, isLoading } = useQuery({
    queryKey: ['admin-book', id],
    queryFn: () => fetchBookById(id),
    enabled: !!id,
  });

  const { data: genreSuggestions } = useQuery({
    queryKey: ['admin-genres'],
    queryFn: fetchDistinctGenres,
  });

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState<BookStatus>('ongoing');
  const [isPublished, setIsPublished] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!book) return;
    setTitle(book.title);
    setAuthor(book.author ?? '');
    setDescription(book.description ?? '');
    setGenre(book.genre?.join(', ') ?? '');
    setStatus(book.status);
    setIsPublished(book.is_published);
    setIsFeatured(book.is_featured ?? false);
  }, [book]);

  const save = useMutation({
    mutationFn: async () => {
      await updateBook(id, {
        title: title.trim(),
        author: author.trim() || null,
        description: description.trim() || null,
        status,
        is_published: isPublished,
        is_featured: isFeatured,
      });
      await adminSetBookGenres(
        id,
        genre
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
      );
    },
    onSuccess: () => {
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['admin-book', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
      void queryClient.invalidateQueries({ queryKey: ['book', book?.slug] });
      void queryClient.invalidateQueries({ queryKey: ['genres-counts'] });
    },
  });

  const remove = useMutation({
    mutationFn: () => deleteBook(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
      navigate('/admin/books');
    },
  });

  if (isLoading) return <Spinner label="Đang tải truyện…" />;

  if (!book) {
    return (
      <div className="py-16 text-center text-ink-muted">
        <p>Không tìm thấy truyện này.</p>
        <Link
          to="/admin/books"
          className="mt-3 inline-block text-ink underline underline-offset-4"
        >
          Về danh sách
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <Link
          to="/admin/books"
          className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted transition-colors hover:text-ink"
        >
          ← Quản lý truyện
        </Link>
        <h1 className="mt-3 font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">
          Sửa truyện
        </h1>
        <p className="mt-1 font-mono text-xs text-ink-muted">/truyen/{book.slug}</p>
      </header>

      <section className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-6">
        <Field label="Tựa">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Tác giả">
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Mô tả">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            className={inputCls}
          />
        </Field>

        <Field label="Thể loại (phân tách bằng dấu phẩy)">
          <input
            list="genre-suggestions"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            placeholder="Kiếm hiệp, Huyền huyễn, Trọng sinh"
            className={inputCls}
          />
          <datalist id="genre-suggestions">
            {genreSuggestions?.map((g) => <option key={g} value={g} />)}
          </datalist>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Trạng thái">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BookStatus)}
              className={inputCls}
            >
              <option value="ongoing">Đang ra</option>
              <option value="completed">Hoàn thành</option>
            </select>
          </Field>

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Hiển thị
            </span>
            <label className="flex items-center gap-2 py-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-ink-strong"
              />
              Publish (hiển thị công khai)
            </label>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="h-4 w-4 accent-ink-strong"
          />
          Tuyển chọn (đưa lên hero trang chủ)
        </label>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button
            variant="solid"
            disabled={!title.trim() || save.isPending}
            onClick={() => {
              setSaved(false);
              save.mutate();
            }}
          >
            {save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
          <Button
            variant="hairline"
            className="text-clay-red"
            onClick={() => setConfirmDelete(true)}
          >
            Xoá truyện
          </Button>
          {saved && !save.isPending && (
            <span className="text-sm text-clay-green">✓ Đã lưu</span>
          )}
          {save.isError && (
            <span className="text-sm text-clay-red">Có lỗi khi lưu.</span>
          )}
        </div>
      </section>

      <ChapterManager bookId={id} bookSlug={book.slug} />

      <ConfirmDialog
        open={confirmDelete}
        title={`Xoá "${book.title}"?`}
        body="Toàn bộ chương và nội dung của truyện này sẽ bị xoá vĩnh viễn. Không thể hoàn tác."
        confirmLabel="Xoá truyện"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

type ChapterConfirm = 'delete' | 'bytitle' | 'sequential' | null;
type ChapterErrorFilter = 'all' | 'no_number' | 'mismatch';
type ChapterSortKey = 'index' | 'title' | 'word_count';

const CHAPTER_PAGE_SIZE = 50;

/**
 * Quản lý chương: liệt kê (bảng, tìm/sắp xếp/phân trang/lọc lỗi thường gặp),
 * xoá chương rác, re-index hàng loạt. Sửa nội dung chuyển hướng sang trang
 * đọc (?edit=1) — tìm & thay thế cũng nằm ở đó, không mở modal ở đây nữa.
 */
function ChapterManager({ bookId, bookSlug }: { bookId: string; bookSlug: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: chapters, isLoading } = useQuery({
    queryKey: ['admin-chapters', bookId],
    queryFn: () => fetchChaptersForAdmin(bookId),
    enabled: !!bookId,
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<ChapterConfirm>(null);

  const [search, setSearch] = useState('');
  const [errorFilter, setErrorFilter] = useState<ChapterErrorFilter>('all');
  const [sortKey, setSortKey] = useState<ChapterSortKey>('index');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const list = useMemo(() => chapters ?? [], [chapters]);

  // Số detect từ tên từng chương (null = chương không có số → nghi là rác).
  const detectedById = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const c of list) m.set(c.id, detectChapterNumber(c.title));
    return m;
  }, [list]);

  const noNumberIds = useMemo(
    () => list.filter((c) => detectedById.get(c.id) === null).map((c) => c.id),
    [list, detectedById],
  );
  const mismatchCount = useMemo(
    () =>
      list.filter((c) => {
        const d = detectedById.get(c.id);
        return d !== null && d !== c.index;
      }).length,
    [list, detectedById],
  );
  // Số index bị "thủng" trong dải hiện tại (reader vẫn nhảy qua được).
  const gapCount =
    list.length > 0
      ? list[list.length - 1].index - list[0].index + 1 - list.length
      : 0;

  function toggleSort(key: ChapterSortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  }

  const hasFilters = !!search || errorFilter !== 'all';
  function resetFilters() {
    setSearch('');
    setErrorFilter('all');
    setPage(1);
  }

  const filtered = useMemo(() => {
    let out = list;

    const needle = stripDiacritics(search.trim().toLowerCase());
    if (needle) {
      out = out.filter(
        (c) =>
          stripDiacritics(c.title.toLowerCase()).includes(needle) ||
          String(c.index).includes(needle),
      );
    }

    if (errorFilter === 'no_number') {
      out = out.filter((c) => detectedById.get(c.id) === null);
    } else if (errorFilter === 'mismatch') {
      out = out.filter((c) => {
        const d = detectedById.get(c.id);
        return d !== null && d !== c.index;
      });
    }

    return [...out].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'title':
          cmp = a.title.localeCompare(b.title, 'vi');
          break;
        case 'word_count':
          cmp = (a.word_count ?? 0) - (b.word_count ?? 0);
          break;
        case 'index':
          cmp = a.index - b.index;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [list, search, errorFilter, detectedById, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / CHAPTER_PAGE_SIZE));
  const pageClamped = Math.min(page, totalPages);
  const paged = filtered.slice(
    (pageClamped - 1) * CHAPTER_PAGE_SIZE,
    pageClamped * CHAPTER_PAGE_SIZE,
  );

  const planTitle = useMemo(() => planReindexByTitle(list), [list]);
  const planSeq = useMemo(() => planReindexSequential(list), [list]);

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['admin-chapters', bookId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-book', bookId] });
    void queryClient.invalidateQueries({ queryKey: ['admin-books'] });
    void queryClient.invalidateQueries({ queryKey: ['chapters', bookId] });
  }

  const del = useMutation({
    mutationFn: () => deleteChapters(bookId, [...selected]),
    onSuccess: () => {
      setSelected(new Set());
      invalidate();
    },
  });

  const reindex = useMutation({
    mutationFn: (items: ReindexItem[]) => reindexChapters(bookId, items),
    onSuccess: invalidate,
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const busy = del.isPending || reindex.isPending;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-medium text-ink-strong">
            Quản lý chương ({list.length})
          </h2>
          {list.length > 0 && (
            <p className="mt-1 text-xs text-ink-muted">
              {noNumberIds.length} chương không có số trong tên ·{' '}
              {mismatchCount} chương index lệch số trong tên
              {gapCount > 0 && <> · thiếu {gapCount} số trong dải</>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="hairline"
            disabled={busy || noNumberIds.length === 0}
            onClick={() => setSelected(new Set(noNumberIds))}
          >
            Chọn chương không có số
          </Button>
          <Button
            variant="hairline"
            disabled={busy || selected.size === 0}
            className="text-clay-red"
            onClick={() => setConfirm('delete')}
          >
            Xoá {selected.size > 0 ? `${selected.size} chương` : 'chương'}
          </Button>
          <Button
            variant="hairline"
            disabled={busy || list.length === 0}
            onClick={() => setConfirm('bytitle')}
          >
            Re-index theo tên chương…
          </Button>
          <Button
            variant="hairline"
            disabled={busy || list.length === 0}
            onClick={() => setConfirm('sequential')}
          >
            Re-index tuần tự 1..{list.length}…
          </Button>
        </div>
      </header>

      {isLoading && <Spinner label="Đang tải danh sách chương…" />}
      {(del.isError || reindex.isError) && (
        <p className="text-sm text-clay-red">
          {(del.error ?? reindex.error)?.message ||
            'Có lỗi khi cập nhật chương. Thử tải lại trang.'}
        </p>
      )}

      {!isLoading && list.length === 0 && (
        <p className="py-6 text-center text-sm text-ink-muted">
          Truyện này chưa có chương nào.
        </p>
      )}

      {list.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[180px] flex-1">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                width={14}
                height={14}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên hoặc số chương…"
                className="w-full rounded-md border border-hairline bg-canvas py-2 pl-8 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-ink"
              />
            </div>
            <select
              value={errorFilter}
              onChange={(e) => {
                setErrorFilter(e.target.value as ChapterErrorFilter);
                setPage(1);
              }}
              className="rounded-md border border-hairline bg-canvas px-2.5 py-2 text-xs text-ink outline-none transition-colors focus:border-ink"
            >
              <option value="all">Tất cả chương</option>
              <option value="no_number">Không có số trong tên</option>
              <option value="mismatch">Lệch số trong tên</option>
            </select>
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="text-xs uppercase tracking-[0.05em] text-ink-muted underline-offset-2 hover:text-ink hover:underline"
              >
                Đặt lại
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              Không có chương nào khớp bộ lọc.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-hairline">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-hairline text-xs uppercase tracking-[0.06em] text-ink-muted">
                    <th className="w-10 px-4 py-3" />
                    <SortTh
                      label="#"
                      sortKey="index"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('index')}
                      className="w-16"
                    />
                    <SortTh
                      label="Tên chương"
                      sortKey="title"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('title')}
                    />
                    <th className="px-4 py-3 font-medium">Lỗi</th>
                    <SortTh
                      label="Từ"
                      sortKey="word_count"
                      activeKey={sortKey}
                      dir={sortDir}
                      onClick={() => toggleSort('word_count')}
                      className="w-20"
                    />
                    <th className="w-10 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {paged.map((c) => (
                    <ChapterRow
                      key={c.id}
                      chapter={c}
                      detected={detectedById.get(c.id) ?? null}
                      checked={selected.has(c.id)}
                      onToggle={() => toggle(c.id)}
                      onEdit={() => navigate(`/doc/${bookSlug}/${c.index}?edit=1`)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination page={pageClamped} totalPages={totalPages} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={confirm === 'delete'}
        title={`Xoá ${selected.size} chương đã chọn?`}
        body="Nội dung chương, bookmark và tiến độ đọc trỏ tới các chương này sẽ bị xoá vĩnh viễn. Không thể hoàn tác."
        confirmLabel="Xoá chương"
        danger
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          del.mutate();
        }}
      />
      <ReindexPreviewDialog
        open={confirm === 'bytitle'}
        title="Xem trước: re-index theo tên chương"
        note={'Số trong tên chương là nguồn chính — "Chương 10" sẽ nhận số 10. Chương không có số (hoặc số bị trùng) được lấp vào ô trống gần nhất sau chương đứng trước nó.'}
        plan={planTitle}
        showSource
        pending={reindex.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          reindex.mutate(planTitle.items);
        }}
      />
      <ReindexPreviewDialog
        open={confirm === 'sequential'}
        title={`Xem trước: re-index tuần tự 1..${list.length}`}
        note={`Đánh lại số toàn bộ chương thành 1..${list.length} theo thứ tự index hiện tại (bỏ mọi "lỗ" index).`}
        plan={planSeq}
        pending={reindex.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          reindex.mutate(planSeq.items);
        }}
      />
    </section>
  );
}

function ChapterRow({
  chapter,
  detected,
  checked,
  onToggle,
  onEdit,
}: {
  chapter: ChapterMeta;
  detected: number | null;
  checked: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const mismatch = detected !== null && detected !== chapter.index;
  return (
    <tr
      onClick={onEdit}
      className={`cursor-pointer border-b border-hairline transition-colors last:border-0 hover:bg-canvas ${
        checked ? 'bg-canvas' : ''
      }`}
    >
      <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="h-4 w-4 shrink-0 accent-ink-strong"
        />
      </td>
      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-ink-muted">
        #{chapter.index}
      </td>
      <td className="px-4 py-2.5">
        <span className="line-clamp-1 text-ink-strong">{chapter.title}</span>
      </td>
      <td className="px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {detected === null && (
            <span className="shrink-0 rounded-full bg-pale-yellow px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-yellow">
              Không có số
            </span>
          )}
          {mismatch && (
            <span className="shrink-0 rounded-full bg-pale-red px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-red">
              Tên: {detected}
            </span>
          )}
          {chapter.is_free && (
            <span className="shrink-0 rounded-full bg-pale-green px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-green">
              Free
            </span>
          )}
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[11px] text-ink-muted">
        {chapter.word_count ?? '—'}
      </td>
      <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onEdit}
          className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface hover:text-ink"
          aria-label={`Sửa nội dung chương ${chapter.index}`}
        >
          <PencilIcon width={14} height={14} />
        </button>
      </td>
    </tr>
  );
}

const PREVIEW_PAGE_SIZE = 100;

/**
 * Xem trước kế hoạch re-index trước khi áp: bảng "# cũ → # mới" cho từng
 * chương (sắp theo thứ tự mới), kèm bộ lọc chỉ xem chương đổi số / chương
 * phải tự đánh số. Re-index không hoàn tác được nên admin cần thấy đúng cái
 * mình sắp ghi đè, thay vì chỉ một con số tổng.
 */
function ReindexPreviewDialog({
  open,
  title,
  note,
  plan,
  showSource = false,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  note: string;
  plan: ReindexPlan;
  showSource?: boolean;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [onlyAuto, setOnlyAuto] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!open) return;
    setOnlyChanged(true);
    setOnlyAuto(false);
    setPage(1);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const rows = useMemo(() => {
    let out = plan.rows;
    if (onlyChanged) out = out.filter((r) => r.current !== r.index);
    if (onlyAuto) out = out.filter((r) => !r.fromTitle);
    return out;
  }, [plan.rows, onlyChanged, onlyAuto]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PREVIEW_PAGE_SIZE));
  const pageClamped = Math.min(page, totalPages);
  const paged = rows.slice(
    (pageClamped - 1) * PREVIEW_PAGE_SIZE,
    pageClamped * PREVIEW_PAGE_SIZE,
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        className="absolute inset-0 bg-black/30"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-2xl border-t border-hairline bg-surface shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[80vh] sm:w-[min(760px,92vw)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border">
        <div className="border-b border-hairline p-5">
          <h2 className="font-display text-base font-medium text-ink-strong">
            {title}
          </h2>
          <p className="mt-2 text-sm text-ink-muted">{note}</p>
          <p className="mt-2 text-xs text-ink-muted">
            <strong className="text-ink-strong">{plan.changed}</strong>/
            {plan.rows.length} chương đổi số
            {showSource && (
              <>
                {' '}
                · {plan.fromTitleCount} lấy số từ tên ·{' '}
                {plan.rows.length - plan.fromTitleCount} tự đánh số
                {plan.conflictCount > 0 && (
                  <> ({plan.conflictCount} do trùng số)</>
                )}
              </>
            )}
            {plan.gaps > 0 && <> · còn thiếu {plan.gaps} số trong dải</>}
          </p>
          {plan.changed > 0 && (
            <p className="mt-2 text-xs text-clay-red">
              URL /doc/… theo số cũ sẽ trỏ sang chương khác. Không thể hoàn tác.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 border-b border-hairline px-5 py-3 text-xs text-ink">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={onlyChanged}
              onChange={(e) => {
                setOnlyChanged(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 accent-ink-strong"
            />
            Chỉ chương đổi số
          </label>
          {showSource && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={onlyAuto}
                onChange={(e) => {
                  setOnlyAuto(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-ink-strong"
              />
              Chỉ chương tự đánh số
            </label>
          )}
          <span className="ml-auto font-mono text-ink-muted">
            {rows.length} dòng
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              {plan.changed === 0
                ? 'Mọi chương đã đúng số — không có gì để đánh lại.'
                : 'Không có chương nào khớp bộ lọc.'}
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-surface">
                <tr className="border-b border-hairline text-xs uppercase tracking-[0.06em] text-ink-muted">
                  <th className="w-16 py-3 text-right font-medium">Cũ</th>
                  <th className="w-16 py-3 pl-3 text-right font-medium">Mới</th>
                  <th className="py-3 pl-4 font-medium">Tên chương</th>
                  {showSource && (
                    <th className="w-28 py-3 font-medium">Nguồn số</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const changed = r.current !== r.index;
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-hairline last:border-0"
                    >
                      <td className="py-2 text-right font-mono text-xs text-ink-muted">
                        #{r.current}
                      </td>
                      <td
                        className={`py-2 pl-3 text-right font-mono text-xs ${
                          changed ? 'text-ink-strong' : 'text-ink-muted'
                        }`}
                      >
                        {changed ? '→ ' : ''}#{r.index}
                      </td>
                      <td className="py-2 pl-4">
                        <span className="line-clamp-1 text-ink-strong">
                          {r.title}
                        </span>
                      </td>
                      {showSource && (
                        <td className="py-2">
                          {r.fromTitle ? (
                            <span className="text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                              Từ tên
                            </span>
                          ) : (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] ${
                                r.conflict
                                  ? 'bg-pale-red text-clay-red'
                                  : 'bg-pale-yellow text-clay-yellow'
                              }`}
                            >
                              {r.conflict ? 'Trùng số' : 'Tự đánh'}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <Pagination
            page={pageClamped}
            totalPages={totalPages}
            onChange={setPage}
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-hairline p-5">
          <Button variant="hairline" onClick={onClose}>
            Huỷ
          </Button>
          <Button
            variant="solid"
            disabled={pending || plan.changed === 0}
            onClick={onConfirm}
          >
            {pending ? 'Đang áp dụng…' : `Áp dụng cho ${plan.changed} chương`}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputCls =
  'rounded-md border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink';
