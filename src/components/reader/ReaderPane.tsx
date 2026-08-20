import { useMemo, useRef, useState } from 'react';

export interface ChapterSelection {
  start: number;
  end: number;
  text: string;
}

interface ReaderPaneProps {
  title: string;
  content: string; // plain text, đoạn tách bằng \n\n
  selectionEditing?: boolean;
  onEditSelection?: (selection: ChapterSelection) => void;
}

/**
 * Khối text chính. Nội dung plain text → tách đoạn theo \n\n.
 * `content-visibility: auto` trên từng <p> (đặt trong .reader-prose)
 * để chương dài vẫn cuộn mượt mà không cần virtualize.
 */
export function ReaderPane({
  title,
  content,
  selectionEditing = false,
  onEditSelection,
}: ReaderPaneProps) {
  const paragraphs = useMemo(
    () => {
      const out: { text: string; start: number }[] = [];
      let cursor = 0;
      for (const raw of content.split(/\n{2,}/)) {
        const text = raw.trim();
        if (!text) {
          cursor += raw.length + 2;
          continue;
        }
        const start = content.indexOf(text, cursor);
        out.push({ text, start });
        cursor = start + text.length;
      }
      return out;
    },
    [content],
  );
  const articleRef = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<(ChapterSelection & { left: number; top: number }) | null>(null);

  function handleSelection() {
    if (!selectionEditing || !onEditSelection) return;
    const nativeSelection = window.getSelection();
    if (!nativeSelection || nativeSelection.rangeCount === 0 || nativeSelection.isCollapsed) {
      setSelection(null);
      return;
    }

    const range = nativeSelection.getRangeAt(0);
    if (!articleRef.current?.contains(range.commonAncestorContainer)) return;

    const getParagraph = (node: Node) => {
      const element = node instanceof Element ? node : node.parentElement;
      return element?.closest<HTMLElement>('[data-reader-start]');
    };
    const startParagraph = getParagraph(range.startContainer);
    const endParagraph = getParagraph(range.endContainer);
    if (!startParagraph || !endParagraph) return;

    const offsetInParagraph = (node: Node, offset: number, paragraph: HTMLElement) => {
      const before = range.cloneRange();
      before.selectNodeContents(paragraph);
      before.setEnd(node, offset);
      return before.toString().length;
    };
    const text = nativeSelection.toString();
    if (!text.trim()) return;

    const start = Number(startParagraph.dataset.readerStart) + offsetInParagraph(
      range.startContainer,
      range.startOffset,
      startParagraph,
    );
    const end = Number(endParagraph.dataset.readerStart) + offsetInParagraph(
      range.endContainer,
      range.endOffset,
      endParagraph,
    );
    const rect = range.getBoundingClientRect();
    setSelection({
      start,
      end,
      text,
      left: Math.min(Math.max(12, rect.left + rect.width / 2), window.innerWidth - 120),
      top: Math.max(12, rect.top - 44),
    });
  }

  return (
    <article
      ref={articleRef}
      className="reader-prose px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-14"
      onMouseUp={handleSelection}
      onKeyUp={handleSelection}
    >
      <header className="mb-12 border-b border-border pb-8 sm:mb-14">
        <h1 className="font-serif text-[clamp(1.75rem,4vw,2.4rem)] font-medium leading-[1.25] tracking-[-0.015em]">
          {title}
        </h1>
      </header>

      {paragraphs.map((p) => (
        <p key={p.start} data-reader-start={p.start}>{p.text}</p>
      ))}
      {selection && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            onEditSelection?.(selection);
            setSelection(null);
          }}
          className="fixed z-40 -translate-x-1/2 rounded-lg bg-text px-3 py-2 font-sans text-xs font-medium text-bg shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
          style={{ left: selection.left, top: selection.top }}
        >
          Sửa phần đã chọn
        </button>
      )}
    </article>
  );
}
