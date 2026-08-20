import { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchBookBySlug, fetchChapterList, fetchMyRole } from '@/lib/api';
import { fetchProgress } from '@/lib/progress';
import { useAuth } from '@/lib/auth';
import { useSeo } from '@/lib/seo';
import { stripDiacritics } from '@/lib/text';
import { SiteHeader } from '@/components/SiteHeader';
import { BookActions } from '@/components/book/BookActions';
import { Reviews } from '@/components/book/Reviews';
import { StarRating } from '@/components/book/StarRating';
import { ChapterEditPanel } from '@/components/book/ChapterEditPanel';
import { BookFindReplace } from '@/components/book/BookFindReplace';
import { Reveal } from '@/components/ui/Reveal';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import {
  CheckIcon,
  LockIcon,
  SearchIcon,
  ChevronDownIcon,
  PencilIcon,
} from '@/components/ui/icons';

// Xoay vòng pastel cho tag thể loại để tạo nhịp màu nhẹ.
const GENRE_TONES = [
  'bg-pale-blue text-clay-blue',
  'bg-pale-green text-clay-green',
  'bg-pale-yellow text-clay-yellow',
  'bg-pale-red text-clay-red',
];

export default function BookDetail() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [chapterQuery, setChapterQuery] = useState('');
  const [chapterOrder, setChapterOrder] = useState<'asc' | 'desc'>('asc');
  const [editMode, setEditMode] = useState(false);
  const [editingChapter, setEditingChapter] = useState<{
    id: string;
    index: number;
    title: string;
  } | null>(null);
  const [showFindReplace, setShowFindReplace] = useState(false);

  const roleQuery = useQuery({
    queryKey: ['my-role', user?.id],
    queryFn: () => fetchMyRole(user!.id),
    enabled: !!user,
  });
  const isAdmin = roleQuery.data === 'admin';

  const bookQuery = useQuery({
    queryKey: ['book', slug],
    queryFn: () => fetchBookBySlug(slug),
    enabled: !!slug,
  });
  const book = bookQuery.data;

  const chaptersQuery = useQuery({
    queryKey: ['chapters', book?.id],
    queryFn: () => fetchChapterList(book!.id),
    enabled: !!book?.id,
  });

  const progressQuery = useQuery({
    queryKey: ['progress', book?.id, user?.id],
    queryFn: () => fetchProgress(book!.id),
    enabled: !!book?.id && !!user,
  });

  const canonical =
    typeof window !== 'undefined' ? window.location.href : undefined;
  useSeo({
    title: book?.title,
    description:
      book?.description ??
      (book ? `Đọc truyện ${book.title}${book.author ? ` của ${book.author}` : ''}.` : undefined),
    image: book?.cover_url,
    type: 'book',
    canonical,
    jsonLd: book
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'Book',
            name: book.title,
            ...(book.author && {
              author: { '@type': 'Person', name: book.author },
            }),
            ...(book.cover_url && { image: book.cover_url }),
            ...(book.description && { description: book.description }),
            ...(book.genre?.length && { genre: book.genre }),
            bookFormat: 'https://schema.org/EBook',
            inLanguage: 'vi',
            url: canonical,
            ...((book.rating_count ?? 0) > 0 && {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: book.rating_avg,
                reviewCount: book.rating_count,
              },
            }),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Thư viện',
                item: window.location.origin + '/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: book.title,
                item: canonical,
              },
            ],
          },
        ]
      : undefined,
  });

  const chapters = chaptersQuery.data ?? [];
  const progress = progressQuery.data;
  const resumeChapter = progress
    ? chapters.find((c) => c.id === progress.chapter_id)
    : undefined;
  // Truyện chữ đọc tuyến tính: chương trước vị trí hiện tại coi là đã đọc.
  const currentIndex = resumeChapter?.index;

  const visibleChapters = useMemo(() => {
    const needle = stripDiacritics(chapterQuery.trim().toLowerCase());
    const list = needle
      ? chapters.filter((c) =>
          stripDiacritics(c.title.toLowerCase()).includes(needle),
        )
      : chapters;
    const sorted = [...list].sort((a, b) =>
      chapterOrder === 'asc' ? a.index - b.index : b.index - a.index,
    );
    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chaptersQuery.data ref đã ổn định, chapters chỉ là fallback []
  }, [chaptersQuery.data, chapterQuery, chapterOrder]);

  if (bookQuery.isLoading) {
    return (
      <Shell>
        <Spinner label="Đang tải truyện…" />
      </Shell>
    );
  }

  if (bookQuery.isError || !book) {
    return (
      <Shell>
        <div className="py-24 text-center text-ink-muted">
          <p>Không tìm thấy truyện này.</p>
          <Link
            to="/"
            className="mt-3 inline-block text-ink underline underline-offset-4"
          >
            Về thư viện
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <Reveal>
        <div className="mb-14 flex flex-col gap-8 sm:flex-row">
          <div className="mx-auto w-44 shrink-0 sm:mx-0">
            <div className="card-lift aspect-[3/4] overflow-hidden rounded-xl border border-hairline bg-surface">
              {book.cover_url ? (
                <img
                  src={book.cover_url}
                  alt={`Bìa ${book.title}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-center font-display text-lg leading-tight tracking-[-0.02em] text-ink-muted">
                  {book.title}
                </div>
              )}
            </div>
          </div>

          <div className="flex-1">
            <h1 className="font-display text-3xl font-medium leading-[1.1] tracking-[-0.03em] text-ink-strong md:text-4xl">
              {book.title}
            </h1>
            {book.author && (
              <p className="mt-2 text-sm text-ink-muted">{book.author}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.05em] ${
                  book.status === 'completed'
                    ? 'bg-pale-green text-clay-green'
                    : 'bg-pale-blue text-clay-blue'
                }`}
              >
                {book.status === 'completed' ? 'Hoàn thành' : 'Đang ra'}
              </span>
              <span className="font-mono text-xs text-ink-muted">
                {book.chapter_count} chương
              </span>
              {(book.rating_count ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <StarRating value={book.rating_avg ?? 0} size={14} />
                  <span className="font-mono text-xs text-ink-muted">
                    {book.rating_avg?.toFixed(1)} ({book.rating_count})
                  </span>
                </span>
              )}
              {book.genre?.map((g, i) => (
                <span
                  key={g}
                  className={`rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.05em] ${
                    GENRE_TONES[i % GENRE_TONES.length]
                  }`}
                >
                  {g}
                </span>
              ))}
            </div>

            {book.description && (
              <p className="mt-6 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-ink">
                {book.description}
              </p>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              {resumeChapter ? (
                <Button
                  variant="solid"
                  onClick={() =>
                    navigate(`/doc/${book.slug}/${resumeChapter.index}`)
                  }
                >
                  Đọc tiếp — Chương {resumeChapter.index}
                </Button>
              ) : (
                chapters.length > 0 && (
                  <Button
                    variant="solid"
                    onClick={() => navigate(`/doc/${book.slug}/1`)}
                  >
                    Đọc từ đầu
                  </Button>
                )
              )}
              <BookActions bookId={book.id} />
            </div>
          </div>
        </div>
      </Reveal>

      <section>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
          <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-ink-strong">
            Mục lục
          </h2>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                onClick={() => setEditMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.05em] transition-colors ${
                  editMode
                    ? 'bg-pale-blue text-clay-blue'
                    : 'border border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                <PencilIcon width={12} height={12} />
                Chế độ sửa {editMode ? '· Bật' : ''}
              </button>
            )}
            <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
              {chapters.length} chương
            </span>
          </div>
        </div>

        {isAdmin && editMode && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-md border border-hairline bg-canvas px-3 py-2.5">
            <p className="text-xs text-ink-muted">
              Chế độ sửa đang bật — bấm biểu tượng bút để sửa nội dung 1 chương.
            </p>
            <Button variant="hairline" onClick={() => setShowFindReplace(true)}>
              Tìm &amp; thay thế toàn truyện
            </Button>
          </div>
        )}

        {chapters.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                width={15}
                height={15}
              />
              <input
                type="text"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="Tìm chương theo tên…"
                className="w-full rounded-md border border-hairline bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-ink"
              />
            </div>
            <button
              onClick={() =>
                setChapterOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-hairline bg-surface px-3 py-2 text-xs uppercase tracking-[0.05em] text-ink-muted transition-colors hover:text-ink"
            >
              {chapterOrder === 'asc' ? 'Cũ nhất trước' : 'Mới nhất trước'}
              <ChevronDownIcon
                width={13}
                height={13}
                className={`transition-transform duration-150 ${
                  chapterOrder === 'desc' ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        )}

        {chaptersQuery.isLoading && <Spinner label="Đang tải mục lục…" />}
        {chapters.length > 0 && visibleChapters.length === 0 && (
          <p className="py-10 text-center text-sm text-ink-muted">
            Không tìm thấy chương nào khớp “{chapterQuery}”.
          </p>
        )}
        {visibleChapters.length > 0 && (
          <ul>
            {visibleChapters.map((c) => {
              const isRead =
                currentIndex !== undefined && c.index < currentIndex;
              const isCurrent = c.index === currentIndex;
              return (
              <li key={c.id} className="flex items-center border-b border-hairline">
                <Link
                  to={`/doc/${book.slug}/${c.index}`}
                  className="flex flex-1 items-center gap-4 py-3.5 transition-colors duration-150 hover:bg-surface"
                >
                  <span className="w-8 shrink-0 font-mono text-xs tabular-nums text-ink-muted">
                    {c.index.toString().padStart(2, '0')}
                  </span>
                  <span
                    className={`flex-1 text-sm ${isRead ? 'text-ink-muted' : 'text-ink'}`}
                  >
                    {c.title}
                  </span>
                  {isRead && (
                    <CheckIcon
                      className="shrink-0 text-ink-muted"
                      width={15}
                      height={15}
                      aria-label="Đã đọc"
                    />
                  )}
                  {isCurrent && (
                    <span className="rounded-full bg-pale-blue px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-blue">
                      Đang đọc
                    </span>
                  )}
                  {c.is_free ? (
                    <span className="rounded-full bg-pale-green px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] text-clay-green">
                      Miễn phí
                    </span>
                  ) : (
                    <LockIcon
                      className="shrink-0 text-ink-muted"
                      width={15}
                      height={15}
                    />
                  )}
                </Link>
                {isAdmin && editMode && (
                  <button
                    onClick={() =>
                      setEditingChapter({ id: c.id, index: c.index, title: c.title })
                    }
                    className="ml-2 shrink-0 rounded-md p-2 text-ink-muted transition-colors hover:bg-surface hover:text-ink"
                    aria-label={`Sửa nội dung chương ${c.index}`}
                  >
                    <PencilIcon width={15} height={15} />
                  </button>
                )}
              </li>
              );
            })}
          </ul>
        )}
      </section>

      <Reviews
        bookId={book.id}
        bookSlug={book.slug}
        canReview={(currentIndex ?? 0) >= 3}
      />

      {isAdmin && editingChapter && (
        <ChapterEditPanel
          bookId={book.id}
          chapterId={editingChapter.id}
          chapterIndex={editingChapter.index}
          chapterTitle={editingChapter.title}
          onClose={() => setEditingChapter(null)}
        />
      )}
      {isAdmin && showFindReplace && (
        <BookFindReplace bookId={book.id} onClose={() => setShowFindReplace(false)} />
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-6 py-14">{children}</main>
    </div>
  );
}
