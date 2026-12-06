import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchBookById, fetchDistinctGenres, updateBook } from '@/lib/adminBooks';
import type { BookStatus } from '@/lib/types';
import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

export default function AdminBookEdit() {
  const { id = '' } = useParams();
  return (
    <AdminGate next={`/admin/books/${id}`}>
      <EditBook id={id} />
    </AdminGate>
  );
}

const inputCls =
  'w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-ink';

/** Nội dung (tên, tác giả, mô tả, chương) quản lý ở novel2epub — ở đây chỉ hiển thị. */
function EditBook({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { data: book, isLoading } = useQuery({
    queryKey: ['admin-book', id],
    queryFn: () => fetchBookById(id),
    enabled: !!id,
  });
  const { data: genreSuggestions } = useQuery({ queryKey: ['admin-genres'], queryFn: fetchDistinctGenres });

  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState<BookStatus>('ongoing');
  const [isPublished, setIsPublished] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!book) return;
    setGenre(book.genre?.join(', ') ?? '');
    setStatus(book.status);
    setIsPublished(book.is_published);
    setIsFeatured(book.is_featured ?? false);
  }, [book]);

  const save = useMutation({
    mutationFn: () =>
      updateBook(id, {
        status,
        is_published: isPublished,
        is_featured: isFeatured,
        genre: genre.split(',').map((g) => g.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      setSaved(true);
      for (const key of [['admin-book', id], ['admin-books'], ['books'], ['book', book?.slug], ['genres-counts']]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });

  if (isLoading) return <Spinner label="Đang tải truyện…" />;
  if (!book) {
    return (
      <div className="py-16 text-center text-ink-muted">
        <p>Không tìm thấy truyện này.</p>
        <Link to="/admin/books" className="mt-3 inline-block text-ink underline underline-offset-4">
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
        <h1 className="mt-3 font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">{book.title}</h1>
        <p className="mt-1 font-mono text-xs text-ink-muted">
          /truyen/{book.slug}
          {book.workshop_code ? ` · ${book.workshop_code}` : ''} · {book.chapter_count} chương
        </p>
        <p className="mt-3 max-w-2xl text-sm text-ink-muted">
          Tên, tác giả, mô tả và nội dung chương được quản lý ở novel2epub và tự đồng bộ khi xuất bản. Sửa
          chương trên trang đọc sẽ tạo đề xuất gửi về novel2epub.
        </p>
      </header>

      <section className="flex flex-col gap-5 rounded-xl border border-hairline bg-surface p-6">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-ink-strong">Thể loại (phân tách bằng dấu phẩy)</span>
          <input value={genre} onChange={(e) => setGenre(e.target.value)} className={inputCls} list="genre-list" />
          <datalist id="genre-list">
            {genreSuggestions?.map((g) => <option key={g} value={g} />)}
          </datalist>
        </label>

        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-ink-strong">Trạng thái</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as BookStatus)} className={inputCls}>
            <option value="ongoing">Đang ra</option>
            <option value="completed">Hoàn thành</option>
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
          Xuất bản (hiện với độc giả)
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          Nổi bật trên trang chủ
        </label>

        <div className="flex items-center gap-3">
          <Button variant="solid" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Đang lưu…' : 'Lưu'}
          </Button>
          {saved && !save.isPending && <span className="text-sm text-ink-muted">Đã lưu.</span>}
          {save.isError && <span className="text-sm text-clay-red">{(save.error as Error).message}</span>}
        </div>
      </section>
    </div>
  );
}
