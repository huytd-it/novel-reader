import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchChapter, fetchBookBySlug, fetchChapterList, ApiError } from '@/lib/api';
import { fetchProgress, saveProgressDebounced, flushProgressBeacon } from '@/lib/progress';
import { useAuth } from '@/lib/auth';
import { useReaderChrome } from '@/hooks/useReaderChrome';
import { useChapterBookmark } from '@/hooks/useChapterBookmark';
import { useSeo } from '@/lib/seo';
import { ReaderPane, type ChapterSelection } from '@/components/reader/ReaderPane';
import { ReaderToolbar } from '@/components/reader/ReaderToolbar';
import { ReaderProgressBar } from '@/components/reader/ReaderProgressBar';
import { ReaderBottomBar } from '@/components/reader/ReaderBottomBar';
import { SettingsSheet } from '@/components/reader/SettingsSheet';
import { ChapterNav } from '@/components/reader/ChapterNav';
import { TocPanel } from '@/components/reader/TocPanel';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { CloseIcon } from '@/components/ui/icons';
import { lineAt, submitSuggestion } from '@/lib/suggestions';

export default function Reader() {
  const { bookSlug = '', chapterIndex = '1' } = useParams();
  const index = Number(chapterIndex);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  // Đọc ?edit=1 chỉ để khởi tạo — sau đó là state React thuần, vẫn giữ
  // nguyên khi chuyển chương (Reader không unmount giữa các route /doc/...).
  const [editMode, setEditMode] = useState(() => searchParams.get('edit') === '1');
  const [selectionEdit, setSelectionEdit] = useState<ChapterSelection | null>(null);
  const restoredRef = useRef(false);
  const prefetchedRef = useRef(false);

  // Mọi người đã đăng nhập đều có thể đề xuất sửa (novel2epub duyệt).
  const canSuggest = !!user;
  const [suggestionSent, setSuggestionSent] = useState(false);

  // Ẩn/hiện toolbar + bottom bar (cuộn xuống ẩn, cuộn lên hiện, tap toggle).
  const { visible: chromeVisible, toggle: toggleChrome } = useReaderChrome();

  // Metadata truyện (cho tiêu đề toolbar + book_id lưu tiến độ).
  const { data: book } = useQuery({
    queryKey: ['book', bookSlug],
    queryFn: () => fetchBookBySlug(bookSlug),
    enabled: !!bookSlug,
  });

  // Danh sách chương (map index → chapter_id lưu tiến độ, tên chương kế).
  const { data: chapterList } = useQuery({
    queryKey: ['chapters', book?.id],
    queryFn: () => fetchChapterList(book!.id),
    enabled: !!book?.id,
  });

  // Nội dung chương — qua Edge Function.
  const {
    data: chapter,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['chapter', bookSlug, index],
    queryFn: () => fetchChapter(bookSlug, index),
    enabled: !!bookSlug && Number.isFinite(index) && index >= 1,
    retry: (count, err) => {
      // Không retry lỗi 401/404/429 — vô nghĩa.
      if (err instanceof ApiError && [401, 404, 429].includes(err.status)) {
        return false;
      }
      return count < 1;
    },
  });

  const currentChapterId = chapterList?.find((c) => c.index === index)?.id;
  const chapterBookmark = useChapterBookmark(currentChapterId);
  const selectionEditMutation = useMutation({
    mutationFn: (s: { chapterId: string; lineIndex: number; oldText: string; newText: string }) =>
      submitSuggestion(s.chapterId, s.lineIndex, s.oldText, s.newText),
    onSuccess: () => {
      setSelectionEdit(null);
      setSuggestionSent(true);
      window.setTimeout(() => setSuggestionSent(false), 4000);
    },
  });

  useSeo({
    title:
      chapter && book
        ? `${chapter.title} — ${book.title}`
        : book?.title,
    description: book?.description ?? undefined,
    type: 'article',
  });
  const prevTitle =
    chapter?.prevIndex !== null && chapter?.prevIndex !== undefined
      ? chapterList?.find((c) => c.index === chapter.prevIndex)?.title
      : undefined;
  const nextTitle =
    chapter?.nextIndex !== null && chapter?.nextIndex !== undefined
      ? chapterList?.find((c) => c.index === chapter.nextIndex)?.title
      : undefined;

  // ---- Reset khi đổi chương ----
  useEffect(() => {
    restoredRef.current = false;
    prefetchedRef.current = false;
    window.scrollTo(0, 0);
  }, [index]);

  // ---- Khôi phục vị trí scroll từ tiến độ (chỉ chương đang lưu) ----
  useEffect(() => {
    // Chờ có currentChapterId (chapterList đã tải) trước khi đánh dấu đã khôi
    // phục — nếu không, so khớp chapter_id sẽ trượt và không bao giờ thử lại.
    if (!chapter || restoredRef.current || !user || !book || !currentChapterId)
      return;
    restoredRef.current = true;

    void fetchProgress(book.id).then((progress) => {
      if (
        progress &&
        progress.chapter_id === currentChapterId &&
        progress.scroll_pct > 0.02
      ) {
        const target =
          progress.scroll_pct *
          (document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: target, behavior: 'auto' });
      }
    });
  }, [chapter, user, book, currentChapterId]);

  // ---- Lưu tiến độ (debounce) + prefetch chương kế khi đọc quá 50% ----
  useEffect(() => {
    if (!chapter || !book || !currentChapterId) return;

    const onScroll = () => {
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? window.scrollY / scrollable : 0;
      const clamped = Math.min(1, Math.max(0, pct));

      saveProgressDebounced({
        book_id: book.id,
        chapter_id: currentChapterId,
        scroll_pct: clamped,
      });

      // Prefetch chương index+1 khi đọc quá 50%.
      if (
        !prefetchedRef.current &&
        clamped > 0.5 &&
        chapter.nextIndex !== null
      ) {
        prefetchedRef.current = true;
        void queryClient.prefetchQuery({
          queryKey: ['chapter', bookSlug, chapter.nextIndex],
          queryFn: () => fetchChapter(bookSlug, chapter.nextIndex!),
        });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [chapter, book, currentChapterId, bookSlug, queryClient]);

  // ---- Ghi tiến độ bằng beacon khi rời trang ----
  useEffect(() => {
    if (!user) return;
    const onHide = () => flushProgressBeacon();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user]);

  // ---- Phím tắt ← / → chuyển chương (bỏ qua khi đang gõ input) ----
  useEffect(() => {
    if (!chapter || settingsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      )
        return;
      if (e.key === 'ArrowLeft' && chapter.prevIndex !== null) {
        navigate(`/doc/${bookSlug}/${chapter.prevIndex}`);
      } else if (e.key === 'ArrowRight' && chapter.nextIndex !== null) {
        navigate(`/doc/${bookSlug}/${chapter.nextIndex}`);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chapter, bookSlug, navigate, settingsOpen]);

  // ---- Tap giữa màn hình → toggle toolbar + bottom bar ----
  const onContentClick = useCallback(
    (e: React.MouseEvent) => {
      // Bỏ qua nếu bấm vào link/nút/ô nhập (đang sửa nội dung chương).
      if ((e.target as HTMLElement).closest('a,button,input,textarea')) return;
      const midStart = window.innerWidth * 0.25;
      const midEnd = window.innerWidth * 0.75;
      if (e.clientX >= midStart && e.clientX <= midEnd) {
        toggleChrome();
      }
    },
    [toggleChrome],
  );

  // ---- Trạng thái lỗi ----
  if (error instanceof ApiError && error.status === 401) {
    return (
      <ErrorState
        title="Chương này cần đăng nhập"
        message="Đăng nhập để tiếp tục đọc các chương tiếp theo."
        action={
          <Link to={`/dang-nhap?next=/doc/${bookSlug}/${index}`}>
            <Button>Đăng nhập</Button>
          </Link>
        }
      />
    );
  }
  if (error instanceof ApiError && error.status === 429) {
    return (
      <ErrorState
        title="Bạn đang đọc quá nhanh"
        message="Nghỉ một chút rồi thử lại nhé."
        action={
          <Button onClick={() => window.location.reload()}>Thử lại</Button>
        }
      />
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Không tải được chương"
        message="Chương có thể không tồn tại hoặc có lỗi mạng."
        action={
          <Button onClick={() => navigate(`/truyen/${bookSlug}`)}>
            Về mục lục
          </Button>
        }
      />
    );
  }

  return (
    <div className="min-h-dvh overflow-x-clip bg-bg text-text">
      <ReaderProgressBar />
      <ReaderToolbar
        bookTitle={book?.title ?? '…'}
        bookSlug={bookSlug}
        visible={chromeVisible}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenToc={() => setTocOpen(true)}
        bookmarked={chapterBookmark.bookmarked}
        onToggleBookmark={
          chapterBookmark.enabled ? chapterBookmark.toggle : undefined
        }
        isAdmin={canSuggest}
        editMode={editMode}
        onToggleEdit={() => setEditMode((v) => !v)}
      />

      {/* padding-top để chừa chỗ toolbar */}
      <main
        className="pb-[calc(3rem+env(safe-area-inset-bottom))] pt-12"
        aria-label={chapter ? `Đang đọc ${chapter.title}` : 'Đang tải chương'}
        onClick={onContentClick}
      >
        {isLoading || !chapter ? (
          <ReaderLoadingState />
        ) : (
          <div
            key={index}
            className="chapter-fade-enter chapter-fade-enter-active"
          >
            <ReaderPane
              title={chapter.title}
              content={chapter.content}
              selectionEditing={canSuggest && editMode}
              onEditSelection={setSelectionEdit}
            />
            <ChapterNav
              bookSlug={bookSlug}
              prevIndex={chapter.prevIndex}
              prevTitle={prevTitle}
              nextIndex={chapter.nextIndex}
              nextTitle={nextTitle}
              onOpenToc={() => setTocOpen(true)}
            />
          </div>
        )}
      </main>

      {chapter && (
        <ReaderBottomBar
          bookSlug={bookSlug}
          prevIndex={chapter.prevIndex}
          nextIndex={chapter.nextIndex}
          visible={chromeVisible}
        />
      )}

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <TocPanel
        open={tocOpen}
        onClose={() => setTocOpen(false)}
        bookSlug={bookSlug}
        chapters={chapterList ?? []}
        currentIndex={index}
        editMode={editMode}
      />
      {canSuggest && editMode && selectionEdit && chapter && (
        <SuggestionDialog
          content={chapter.content}
          selection={selectionEdit}
          pending={selectionEditMutation.isPending}
          error={selectionEditMutation.error instanceof Error ? selectionEditMutation.error.message : null}
          onClose={() => setSelectionEdit(null)}
          onSave={(line, replacement) =>
            selectionEditMutation.mutate({
              chapterId: chapter.id,
              lineIndex: line.index,
              oldText: line.text,
              newText: replacement,
            })
          }
        />
      )}
      {suggestionSent && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-border bg-surface px-4 py-2 text-sm shadow-lg"
        >
          Đã gửi đề xuất sửa. Cảm ơn bạn!
        </div>
      )}
    </div>
  );
}

/** Đề xuất sửa nguyên dòng chứa đoạn được bôi đen (đơn vị khớp với xưởng dịch). */
function SuggestionDialog({
  content,
  selection,
  pending,
  error,
  onClose,
  onSave,
}: {
  content: string;
  selection: ChapterSelection;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (line: { index: number; text: string }, replacement: string) => void;
}) {
  const line = lineAt(content, selection.start);
  const original = line?.text ?? '';
  const [replacement, setReplacement] = useState(original);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-black/35 sm:items-center sm:justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Đề xuất sửa dòng"
    >
      <button
        className="absolute inset-0 cursor-default"
        aria-label="Đóng trình sửa"
        onClick={onClose}
      />
      <section className="relative w-full max-w-2xl rounded-t-xl border border-border bg-surface shadow-xl sm:rounded-xl">
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-sans text-sm font-semibold">Đề xuất sửa dòng</h2>
            <p className="mt-0.5 text-xs text-muted">Đề xuất được gửi về xưởng dịch để duyệt.</p>
          </div>
          <IconButton label="Đóng trình sửa" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div className="space-y-3 p-4 sm:p-5">
          <div className="max-h-28 overflow-y-auto rounded-lg bg-bg px-3 py-2 text-sm leading-6 text-muted">
            {original}
          </div>
          <label className="block text-sm font-medium text-text" htmlFor="selection-replacement">
            Dòng sau khi sửa
          </label>
          <textarea
            id="selection-replacement"
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
            rows={6}
            autoFocus
            className="w-full resize-y rounded-lg border border-border bg-bg px-3 py-2.5 text-[16px] leading-6 text-text outline-none focus:border-accent"
          />
          {error && <p className="text-sm text-clay-red">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-bg hover:text-text">
              Hủy
            </button>
            <button
              disabled={pending || !line || replacement.trim() === original}
              onClick={() => line && onSave(line, replacement)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {pending ? 'Đang gửi…' : 'Gửi đề xuất'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function ErrorState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-5 py-12 text-center">
      <div className="w-full max-w-md border-y border-border py-10 sm:py-12">
        <span className="font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
          Trình đọc
        </span>
        <h1 className="mt-4 font-serif text-2xl font-medium leading-snug sm:text-3xl">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted">
          {message}
        </p>
        <div className="mt-7">{action}</div>
      </div>
    </main>
  );
}

function ReaderLoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-reader px-5 pb-24 pt-16 sm:px-0 sm:pt-24"
    >
      <span className="sr-only">Đang tải chương…</span>
      <div className="h-3 w-24 animate-pulse rounded-full bg-border" />
      <div className="mt-8 h-9 w-4/5 animate-pulse rounded bg-surface" />
      <div className="mt-12 space-y-5" aria-hidden>
        <div className="h-4 w-full animate-pulse rounded bg-surface" />
        <div className="h-4 w-[94%] animate-pulse rounded bg-surface" />
        <div className="h-4 w-[86%] animate-pulse rounded bg-surface" />
        <div className="h-4 w-full animate-pulse rounded bg-surface" />
        <div className="h-4 w-[78%] animate-pulse rounded bg-surface" />
      </div>
    </div>
  );
}
