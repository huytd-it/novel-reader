import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  prepareEpub,
  adminImport,
  slugify,
  type PreparedImport,
  type AdminImportResult,
  type ImportChapter,
  type ImportMode,
} from '@/lib/admin';
import {
  assignChapterIndexes,
  detectChapterNumber,
  type AssignedIndex,
} from '@/lib/chapterNumber';
import { AdminGate } from '@/components/admin/AdminGate';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

const PREVIEW_COUNT = 5;

export default function AdminImport() {
  return (
    <AdminGate next="/admin/import" wide>
      <ImportWorkspace />
    </AdminGate>
  );
}

/** Parse "từ/đến chương" — chuỗi rỗng = không giới hạn. */
function parseBound(s: string): number | null {
  const n = Number(s.trim());
  return s.trim() !== '' && Number.isSafeInteger(n) && n >= 1 ? n : null;
}

interface ChapterRow {
  pos: number; // vị trí trong file EPUB
  title: string;
  content: string;
  included: boolean; // còn được tick (chưa bị loại tay)
  assigned: AssignedIndex | null; // null khi bị loại tay
  selected: boolean; // included && nằm trong range → sẽ nhập
}

interface QueuedEpub {
  id: string;
  file: File;
  status: 'parsing' | 'ready' | 'importing' | 'imported' | 'error';
  prepared?: PreparedImport;
  error?: string;
  result?: AdminImportResult;
}

function ImportWorkspace() {
  const fileRef = useRef<HTMLInputElement>(null);

  const [prepared, setPrepared] = useState<PreparedImport | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueuedEpub[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Trường cấu hình import.
  const [slug, setSlug] = useState('');
  const [titleOverride, setTitleOverride] = useState('');
  const [authorOverride, setAuthorOverride] = useState('');
  const [free, setFree] = useState(0);
  const [publish, setPublish] = useState(true);
  const [mode, setMode] = useState<ImportMode>('replace');

  // Chọn chương: loại tay (checkbox) + cắt theo range số chương.
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');

  const [importing, setImporting] = useState(false);
  const [batchImporting, setBatchImporting] = useState(false);
  const [result, setResult] = useState<AdminImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  function resetImportForm(nextPrepared: PreparedImport) {
    setPrepared(nextPrepared);
    setSlug(slugify(nextPrepared.parsed.metaTitle));
    setTitleOverride('');
    setAuthorOverride('');
    setFree(Math.ceil(nextPrepared.parsed.chapters.length / 2));
    setPublish(true);
    setMode('replace');
    setExcluded(new Set());
    setRangeFrom('');
    setRangeTo('');
    setResult(null);
    setImportError(null);
  }

  function selectQueuedEpub(item: QueuedEpub) {
    if (item.status !== 'ready' || !item.prepared) return;
    setActiveId(item.id);
    resetImportForm(item.prepared);
  }

  function isEpub(file: File) {
    return (
      file.name.toLowerCase().endsWith('.epub') ||
      file.type === 'application/epub+zip'
    );
  }

  async function addFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    const epubFiles = files.filter(isEpub);
    const rejectedCount = files.length - epubFiles.length;

    if (rejectedCount > 0) {
      setParseError('Chỉ hỗ trợ file EPUB (.epub).');
    } else {
      setParseError(null);
    }
    if (epubFiles.length === 0) return;

    const existing = new Set(queue.map((item) => item.id));
    const newItems = epubFiles
      .map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}`,
        file,
        status: 'parsing' as const,
      }))
      .filter((item) => !existing.has(item.id));

    if (newItems.length === 0) return;
    setQueue((prev) => [...prev, ...newItems]);
    setParsing(true);
    setResult(null);
    setImportError(null);

    const readyItems: QueuedEpub[] = [];
    let shouldSelectFirst = prepared === null;
    for (const item of newItems) {
      try {
        const nextPrepared = await prepareEpub(item.file);
        const readyItem: QueuedEpub = {
          ...item,
          status: 'ready',
          prepared: nextPrepared,
        };
        readyItems.push(readyItem);
        setQueue((prev) =>
          prev.map((queued) =>
            queued.id === item.id ? readyItem : queued,
          ),
        );
        if (shouldSelectFirst) {
          setActiveId(item.id);
          resetImportForm(nextPrepared);
          shouldSelectFirst = false;
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không đọc được file EPUB.';
        setQueue((prev) =>
          prev.map((queued) =>
            queued.id === item.id
              ? { ...queued, status: 'error', error: message }
              : queued,
          ),
        );
      }
    }
    setParsing(false);
    await importQueuedItems(readyItems);
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) void addFiles(e.target.files);
    e.target.value = '';
  }

  function removeQueuedEpub(id: string) {
    setQueue((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) {
      setActiveId(null);
      setPrepared(null);
      setResult(null);
      setImportError(null);
    }
  }

  function defaultImportInput(nextPrepared: PreparedImport) {
    const assigned = assignChapterIndexes(
      nextPrepared.parsed.chapters.map((chapter) => chapter.title),
    );
    const importChapters: ImportChapter[] = nextPrepared.parsed.chapters.map(
      (chapter, pos) => ({
        title: chapter.title,
        content: chapter.content,
        index: assigned[pos].index,
      }),
    );

    return {
      slug: slugify(nextPrepared.parsed.metaTitle),
      title: nextPrepared.parsed.metaTitle,
      author: nextPrepared.parsed.metaAuthor || undefined,
      free: Math.ceil(importChapters.length / 2),
      publish: true,
      mode: 'replace' as const,
      chapters: importChapters,
      parsed: nextPrepared.parsed,
      coverBase64: nextPrepared.coverBase64,
    };
  }

  async function importQueuedItems(items: QueuedEpub[]) {
    if (items.length === 0) return;

    setBatchImporting(true);
    for (const item of items) {
      setQueue((prev) =>
        prev.map((queued) =>
          queued.id === item.id ? { ...queued, status: 'importing' } : queued,
        ),
      );
      try {
        const res = await adminImport(defaultImportInput(item.prepared!));
        setQueue((prev) =>
          prev.map((queued) =>
            queued.id === item.id
              ? { ...queued, status: 'imported', result: res, error: undefined }
              : queued,
          ),
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Có lỗi khi nhập truyện.';
        setQueue((prev) =>
          prev.map((queued) =>
            queued.id === item.id
              ? { ...queued, status: 'error', error: message }
              : queued,
          ),
        );
      }
    }
    setBatchImporting(false);
  }

  async function importQueueWithDefaults() {
    const items = queue.filter(
      (item) => item.status === 'ready' && item.prepared,
    );
    await importQueuedItems(items);
  }

  const chapters = useMemo(() => prepared?.parsed.chapters ?? [], [prepared]);

  // Đánh số các chương còn tick (số trong tên là chính, chương không số lấp
  // ô trống), rồi cắt theo range. Bỏ tick chương rác → số được đánh lại.
  const rows: ChapterRow[] = useMemo(() => {
    const includedPos = chapters
      .map((_, i) => i)
      .filter((i) => !excluded.has(i));
    const assigned = assignChapterIndexes(
      includedPos.map((i) => chapters[i].title),
    );
    const byPos = new Map<number, AssignedIndex>();
    includedPos.forEach((pos, k) => byPos.set(pos, assigned[k]));

    const from = parseBound(rangeFrom);
    const to = parseBound(rangeTo);

    return chapters.map((ch, i) => {
      const a = byPos.get(i) ?? null;
      const inRange =
        a !== null &&
        (from === null || a.index >= from) &&
        (to === null || a.index <= to);
      return {
        pos: i,
        title: ch.title,
        content: ch.content,
        included: a !== null,
        assigned: a,
        selected: inRange,
      };
    });
  }, [chapters, excluded, rangeFrom, rangeTo]);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const fromTitleCount = selectedRows.filter(
    (r) => r.assigned?.fromTitle,
  ).length;
  const noNumberPositions = useMemo(
    () =>
      chapters
        .map((ch, i) => ({ i, num: detectChapterNumber(ch.title) }))
        .filter((x) => x.num === null)
        .map((x) => x.i),
    [chapters],
  );

  function toggleRow(pos: number) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(pos)) next.delete(pos);
      else next.add(pos);
      return next;
    });
  }

  async function onImport() {
    if (!prepared || selectedRows.length === 0) return;
    setImporting(true);
    setImportError(null);
    setResult(null);
    try {
      const importChapters: ImportChapter[] = selectedRows.map((r) => ({
        title: r.title,
        content: r.content,
        index: r.assigned!.index,
      }));
      const res = await adminImport({
        slug,
        title: titleOverride.trim() || prepared.parsed.metaTitle,
        author: authorOverride.trim() || prepared.parsed.metaAuthor || undefined,
        free,
        publish,
        mode,
        chapters: importChapters,
        parsed: prepared.parsed,
        coverBase64: prepared.coverBase64,
      });
      setResult(res);
      if (activeId) {
        setQueue((prev) =>
          prev.map((item) =>
            item.id === activeId
              ? { ...item, status: 'imported', result: res, error: undefined }
              : item,
          ),
        );
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Có lỗi khi nhập truyện.',
      );
    } finally {
      setImporting(false);
    }
  }

  const slugValid = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  const canImport =
    !!prepared && slugValid && !importing && selectedRows.length > 0;
  const readyQueueCount = queue.filter((item) => item.status === 'ready').length;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-ink-muted">
          Quản trị · Nhập truyện
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium tracking-[-0.02em] text-ink-strong">
          Nhập truyện từ EPUB
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Chọn một file <code className="font-mono">.epub</code>. Truyện được
          phân tích ngay trong trình duyệt: số chương lấy từ tên chương
          (&ldquo;Chương 10&rdquo; → 10) để nhập từ nhiều nguồn không bị lệch,
          có thể bỏ chương rác và cắt range trước khi ghi vào cơ sở dữ liệu.
        </p>
      </header>

      {/* ---- Chọn file ---- */}
      <div>
        <input
          ref={fileRef}
          type="file"
          accept=".epub,application/epub+zip"
          multiple
          onChange={onPickFile}
          className="hidden"
        />
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void addFiles(e.dataTransfer.files);
          }}
          className={`group flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center outline-none transition-colors focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/20 ${
            isDragging
              ? 'border-ink bg-canvas'
              : 'border-hairline bg-surface hover:border-ink-muted hover:bg-canvas'
          }`}
        >
          <span className="font-display text-lg font-medium text-ink-strong">
            Kéo thả EPUB vào đây
          </span>
          <span className="mt-1 text-sm text-ink-muted">
            hoặc bấm để chọn nhiều tệp cùng lúc
          </span>
          <span className="mt-3 font-mono text-xs text-ink-muted">
            Chỉ nhận .epub · phân tích xong sẽ tự động upload và nhập
          </span>
        </div>
        {queue.length > 0 && (
          <div className="mt-3 overflow-hidden rounded-xl border border-hairline bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2">
              <span className="text-xs text-ink-muted">
                {queue.length} tệp trong hàng chờ
                {parsing && ' · Đang phân tích…'}
              </span>
              <Button
                variant="solid"
                disabled={
                  parsing || batchImporting || importing || readyQueueCount === 0
                }
                onClick={() => void importQueueWithDefaults()}
                className="px-3 py-1.5 text-xs"
              >
                {batchImporting
                  ? 'Đang nhập hàng chờ…'
                  : `Nhập ${readyQueueCount} tệp mặc định`}
              </Button>
            </div>
            <p className="border-b border-hairline px-4 py-2 text-xs text-ink-muted">
              Mặc định: nhập toàn bộ chương, miễn phí 50%, public và thay nội dung cũ nếu trùng slug.
            </p>
            <div className="divide-y divide-hairline">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 px-4 py-3 text-sm ${
                    item.id === activeId ? 'bg-canvas' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={item.status !== 'ready'}
                    onClick={() => selectQueuedEpub(item)}
                    className="min-w-0 flex-1 text-left disabled:cursor-default"
                  >
                    <span className="block truncate font-medium text-ink-strong">
                      {item.file.name}
                    </span>
                    <span className={`mt-0.5 block text-xs ${item.status === 'error' ? 'text-clay-red' : 'text-ink-muted'}`}>
                      {item.status === 'parsing' && 'Đang phân tích'}
                      {item.status === 'ready' && (item.id === activeId ? 'Đang chỉnh sửa' : 'Sẵn sàng để xem lại')}
                      {item.status === 'importing' && 'Đang upload và nhập với cấu hình mặc định'}
                      {item.status === 'imported' && `Đã nhập ${item.result?.chapters ?? 0} chương`}
                      {item.status === 'error' && item.error}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQueuedEpub(item.id)}
                    disabled={item.status === 'importing'}
                    className="shrink-0 text-xs text-ink-muted underline underline-offset-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label={`Bỏ ${item.file.name} khỏi hàng chờ`}
                  >
                    Bỏ
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {parsing && <Spinner label="Đang phân tích EPUB…" />}
        {parseError && (
          <p className="mt-3 text-sm text-clay-red">{parseError}</p>
        )}
      </div>

      {prepared && !parsing && (
        <>
          {/* ---- Metadata + cấu hình ---- */}
          <section className="rounded-xl border border-hairline bg-surface p-6">
            <div className="flex gap-5">
              <div className="h-40 w-28 shrink-0 overflow-hidden rounded-md border border-hairline bg-canvas">
                {prepared.coverDataUrl ? (
                  <img
                    src={prepared.coverDataUrl}
                    alt="Ảnh bìa"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-2 text-center text-[11px] text-ink-muted">
                    Không có ảnh bìa
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-ink-muted">Tựa gốc</dt>
                  <dd className="truncate text-ink-strong">
                    {prepared.parsed.metaTitle}
                  </dd>
                  <dt className="text-ink-muted">Tác giả gốc</dt>
                  <dd className="truncate">
                    {prepared.parsed.metaAuthor || '—'}
                  </dd>
                  <dt className="text-ink-muted">Số chương trong file</dt>
                  <dd className="font-mono">{chapters.length}</dd>
                  <dt className="text-ink-muted">Sẽ nhập</dt>
                  <dd className="font-mono">
                    {selectedRows.length}
                    {selectedRows.length > 0 && (
                      <span className="text-ink-muted">
                        {' '}
                        (số {selectedRows[0].assigned!.index} →{' '}
                        {selectedRows[selectedRows.length - 1].assigned!.index})
                      </span>
                    )}
                  </dd>
                </dl>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Slug (URL)" hint={!slugValid ? 'Slug không hợp lệ' : undefined}>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="ten-truyen"
                  className={inputCls(!slugValid)}
                />
              </Field>
              <Field label="Số chương free (index ≤ N)">
                <input
                  type="number"
                  min={0}
                  value={free}
                  onChange={(e) => setFree(Math.max(0, Number(e.target.value)))}
                  className={inputCls(false)}
                />
              </Field>
              <Field label="Ghi đè tựa (tùy chọn)">
                <input
                  value={titleOverride}
                  onChange={(e) => setTitleOverride(e.target.value)}
                  placeholder={prepared.parsed.metaTitle}
                  className={inputCls(false)}
                />
              </Field>
              <Field label="Ghi đè tác giả (tùy chọn)">
                <input
                  value={authorOverride}
                  onChange={(e) => setAuthorOverride(e.target.value)}
                  placeholder={prepared.parsed.metaAuthor || 'Không rõ'}
                  className={inputCls(false)}
                />
              </Field>
              <Field label="Chế độ ghi (khi slug đã tồn tại)">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ImportMode)}
                  className={inputCls(false)}
                >
                  <option value="replace">
                    Thay toàn bộ chương hiện có
                  </option>
                  <option value="merge">
                    Gộp theo số chương (giữ chương hiện có)
                  </option>
                </select>
              </Field>
            </div>

            <label className="mt-4 flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={publish}
                onChange={(e) => setPublish(e.target.checked)}
                className="h-4 w-4 accent-ink-strong"
              />
              Public ngay (hiển thị công khai). Bỏ chọn để giữ nháp.
              {mode === 'merge' && (
                <span className="text-xs text-ink-muted">
                  (merge vào truyện có sẵn sẽ giữ nguyên trạng thái publish)
                </span>
              )}
            </label>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="solid"
                disabled={!canImport}
                onClick={() => void onImport()}
              >
                {importing
                  ? 'Đang nhập…'
                  : `Nhập ${selectedRows.length} chương vào DB`}
              </Button>
              {importError && (
                <span className="text-sm text-clay-red">{importError}</span>
              )}
            </div>

            {result && (
              <div className="mt-4 rounded-lg border border-hairline bg-canvas p-4 text-sm">
                <p className="font-medium text-ink-strong">
                  ✓ Đã nhập {result.chapters} chương
                  {result.published ? ' (đã publish)' : ' (nháp)'}.
                </p>
                <p className="mt-1 text-ink-muted">
                  {result.coverUrl ? 'Đã tải ảnh bìa. ' : 'Không có ảnh bìa. '}
                  <Link
                    to={`/truyen/${result.slug}`}
                    className="text-ink underline underline-offset-2"
                  >
                    Xem trang truyện →
                  </Link>{' '}
                  ·{' '}
                  <Link
                    to={`/admin/books/${result.bookId}`}
                    className="text-ink underline underline-offset-2"
                  >
                    Quản lý chương →
                  </Link>
                </p>
              </div>
            )}
          </section>

          {/* ---- Chọn chương ---- */}
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-medium text-ink-strong">
                  Chọn chương ({selectedRows.length}/{chapters.length})
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  {fromTitleCount} chương lấy số từ tên ·{' '}
                  {selectedRows.length - fromTitleCount} chương tự đánh số ·{' '}
                  {noNumberPositions.length} chương không có số trong tên
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="hairline"
                  onClick={() => setExcluded(new Set())}
                >
                  Chọn tất cả
                </Button>
                <Button
                  variant="hairline"
                  disabled={noNumberPositions.length === 0}
                  onClick={() =>
                    setExcluded(
                      (prev) => new Set([...prev, ...noNumberPositions]),
                    )
                  }
                >
                  Bỏ chương không có số
                </Button>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              <span className="text-ink-muted">Range số chương:</span>
              <input
                type="number"
                min={1}
                value={rangeFrom}
                onChange={(e) => setRangeFrom(e.target.value)}
                placeholder="Từ"
                className={`w-24 ${inputCls(false)}`}
              />
              <span className="text-ink-muted">→</span>
              <input
                type="number"
                min={1}
                value={rangeTo}
                onChange={(e) => setRangeTo(e.target.value)}
                placeholder="Đến"
                className={`w-24 ${inputCls(false)}`}
              />
              {(rangeFrom || rangeTo) && (
                <button
                  className="text-xs text-ink underline underline-offset-2"
                  onClick={() => {
                    setRangeFrom('');
                    setRangeTo('');
                  }}
                >
                  Xoá range
                </button>
              )}
            </div>

            <div className="max-h-[28rem] overflow-y-auto rounded-xl border border-hairline bg-surface">
              {rows.map((row) => (
                <label
                  key={row.pos}
                  className={`flex cursor-pointer items-center gap-3 border-b border-hairline px-4 py-2 text-sm last:border-0 ${
                    row.selected ? '' : 'opacity-45'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={row.included}
                    onChange={() => toggleRow(row.pos)}
                    className="h-4 w-4 shrink-0 accent-ink-strong"
                  />
                  <span className="w-14 shrink-0 text-right font-mono text-xs text-ink-muted">
                    {row.assigned ? `#${row.assigned.index}` : '—'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ink-strong">
                    {row.title}
                  </span>
                  {row.assigned && !row.assigned.fromTitle && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-[0.05em] ${
                        row.assigned.conflict
                          ? 'bg-pale-red text-clay-red'
                          : 'bg-pale-yellow text-clay-yellow'
                      }`}
                    >
                      {row.assigned.conflict ? 'Số trùng' : 'Tự đánh số'}
                    </span>
                  )}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              &ldquo;Tự đánh số&rdquo; = tên chương không có số (hoặc số đã bị
              chương khác giữ) nên phải lấp vào ô trống còn lại. Chương có số
              trong tên luôn giữ đúng số đó. Bỏ tick chương rác (giới thiệu,
              thông báo nghỉ…) để dải số không bị thủng.
            </p>
          </section>

          {/* ---- Xem trước nội dung ---- */}
          <section>
            <h2 className="mb-3 font-display text-lg font-medium text-ink-strong">
              Xem trước {Math.min(PREVIEW_COUNT, selectedRows.length)} chương
              đầu sẽ nhập
            </h2>
            <div className="flex flex-col gap-3">
              {selectedRows.slice(0, PREVIEW_COUNT).map((row) => (
                <ChapterPreview
                  key={row.pos}
                  index={row.assigned!.index}
                  title={row.title}
                  content={row.content}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function ChapterPreview({
  index,
  title,
  content,
}: {
  index: number;
  title: string;
  content: string;
}) {
  const [open, setOpen] = useState(false);
  const paragraphs = useMemo(
    () => content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
    [content],
  );
  const shown = open ? paragraphs : paragraphs.slice(0, 3);

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="rounded-lg border border-hairline bg-surface p-4"
    >
      <summary className="cursor-pointer list-none">
        <span className="font-mono text-xs uppercase tracking-wide text-ink-muted">
          Chương {index}
        </span>
        <span className="ml-2 font-medium text-ink-strong">{title}</span>
        <span className="ml-2 font-mono text-xs text-ink-muted">
          · {paragraphs.length} đoạn
        </span>
      </summary>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-ink">
        {shown.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {!open && paragraphs.length > 3 && (
          <p className="text-ink-muted">… (mở để xem đầy đủ)</p>
        )}
      </div>
    </details>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </span>
      {children}
      {hint && <span className="text-xs text-clay-red">{hint}</span>}
    </label>
  );
}

function inputCls(invalid: boolean): string {
  return `rounded-md border bg-canvas px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink ${
    invalid ? 'border-clay-red' : 'border-hairline'
  }`;
}
