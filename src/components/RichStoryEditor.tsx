import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  buildStyledSegments,
  normalizeStyleRanges,
  type TextStyleRange,
} from '../lib/inlineText';

export interface SelectionRange {
  start: number;
  end: number;
}

export interface RichStoryEditorHandle {
  selectAll: () => void;
  focus: () => void;
  getSelection: () => SelectionRange;
  setSelection: (range: SelectionRange) => void;
}

interface RichStoryEditorProps {
  value: string;
  ranges: TextStyleRange[] | undefined;
  fontFamily: string;
  baseSizePx: number;
  baseColor: string;
  baseBold: boolean;
  baseItalic: boolean;
  baseLetterSpacingEm: number;
  textAlign: 'left' | 'center' | 'right';
  lineHeight: number;
  placeholder?: string;
  onChange: (nextText: string, nextRanges: TextStyleRange[]) => void;
  onSelectionChange: (sel: SelectionRange) => void;
  onShortcut?: (action: 'bold' | 'italic') => void;
}

function encodeStyleKey(range: TextStyleRange['style']): string {
  return JSON.stringify(range);
}

/**
 * Computes exact character offsets of the current DOM Selection inside `root`,
 * treating each DOM text node sequentially so offsets match `value` 1:1.
 */
function readDomSelection(root: HTMLElement): SelectionRange | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const domRange = sel.getRangeAt(0);
  if (!root.contains(domRange.startContainer) || !root.contains(domRange.endContainer)) {
    return null;
  }

  const offsetFor = (container: Node, nodeOffset: number): number => {
    if (container === root) {
      let total = 0;
      for (let i = 0; i < Math.min(nodeOffset, root.childNodes.length); i++) {
        const child = root.childNodes[i];
        total += child.nodeName === 'BR' ? 0 : (child.textContent?.length ?? 0);
      }
      return total;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let total = 0;
    let current = walker.nextNode();
    while (current) {
      if (current === container) {
        return total + nodeOffset;
      }
      total += current.textContent?.length ?? 0;
      current = walker.nextNode();
    }

    // Fallback when browser places selection on a span element
    if (container.nodeType === Node.ELEMENT_NODE) {
      const el = container as Element;
      const prefixRange = document.createRange();
      prefixRange.setStart(root, 0);
      prefixRange.setEnd(el, nodeOffset);
      return prefixRange.toString().length;
    }

    return total;
  };

  const a = offsetFor(domRange.startContainer, domRange.startOffset);
  const b = offsetFor(domRange.endContainer, domRange.endOffset);
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/**
 * Restores a plain-text character selection `{ start, end }` onto the DOM text nodes inside `root`.
 */
function writeDomSelection(root: HTMLElement, range: SelectionRange): void {
  const sel = window.getSelection();
  if (!sel) return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; start: number; end: number }> = [];
  let cursor = 0;
  let current = walker.nextNode();
  while (current) {
    const t = current as Text;
    const len = t.textContent?.length ?? 0;
    nodes.push({ node: t, start: cursor, end: cursor + len });
    cursor += len;
    current = walker.nextNode();
  }

  const targetStart = Math.max(0, Math.min(cursor, range.start));
  const targetEnd = Math.max(targetStart, Math.min(cursor, range.end));

  const domRange = document.createRange();
  if (nodes.length === 0) {
    domRange.setStart(root, 0);
    domRange.setEnd(root, 0);
  } else {
    const startEntry =
      nodes.find((n) => targetStart >= n.start && targetStart <= n.end) ??
      nodes[nodes.length - 1];
    const endEntry =
      nodes.find((n) => targetEnd >= n.start && targetEnd <= n.end) ??
      nodes[nodes.length - 1];
    domRange.setStart(startEntry.node, Math.max(0, targetStart - startEntry.start));
    domRange.setEnd(endEntry.node, Math.max(0, targetEnd - endEntry.start));
  }

  sel.removeAllRanges();
  sel.addRange(domRange);
}

/**
 * Walks the live DOM inside `root` to extract plain text and preserved inline style ranges.
 * Uses zero innerHTML — only reads `textContent` and explicit `data-style-json` attributes.
 */
function readDomContentAndRanges(root: HTMLElement): {
  text: string;
  ranges: TextStyleRange[];
} {
  let text = '';
  const ranges: TextStyleRange[] = [];

  const visit = (node: Node, inheritedStyle: TextStyleRange['style']) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const str = node.textContent ?? '';
      if (!str) return;
      const start = text.length;
      text += str;
      const end = text.length;
      if (Object.keys(inheritedStyle).length > 0 && end > start) {
        ranges.push({ start, end, style: { ...inheritedStyle } });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as HTMLElement;

    // Normalize browser-injected block/break tags back to clean '\n'
    if (el.tagName === 'BR') {
      if (!el.hasAttribute('data-sentinel')) {
        text += '\n';
      }
      return;
    }

    let style = inheritedStyle;
    const rawStyle = el.getAttribute('data-inline-style');
    if (rawStyle) {
      try {
        style = JSON.parse(rawStyle) as TextStyleRange['style'];
      } catch {
        style = inheritedStyle;
      }
    }

    const isBlock = el.tagName === 'DIV' || el.tagName === 'P';
    if (isBlock && text.length > 0 && !text.endsWith('\n')) {
      text += '\n';
    }

    for (let i = 0; i < el.childNodes.length; i++) {
      visit(el.childNodes[i], style);
    }
  };

  for (let i = 0; i < root.childNodes.length; i++) {
    visit(root.childNodes[i], {});
  }

  return {
    text,
    ranges: normalizeStyleRanges(ranges, text.length),
  };
}

/**
 * Rebuilds the safe DOM tree inside `root` using `document.createElement('span')` + `textContent`.
 * Never parses or injects raw HTML.
 */
function renderStyledDom(
  root: HTMLElement,
  text: string,
  ranges: TextStyleRange[] | undefined,
  baseSizePx: number
): void {
  const frag = document.createDocumentFragment();
  const segments = buildStyledSegments(text, ranges);

  for (const seg of segments) {
    const span = document.createElement('span');
    const st = seg.style;
    if (Object.keys(st).length > 0) {
      span.setAttribute('data-inline-style', encodeStyleKey(st));
    }
    if (st.isBold !== undefined) {
      span.style.fontWeight = st.isBold ? '700' : '400';
    }
    if (st.isItalic !== undefined) {
      span.style.fontStyle = st.isItalic ? 'italic' : 'normal';
    }
    if (st.sizePt !== undefined) {
      // Map point override proportionally to the editor's base pixel size (keep 1pt visual delta faithful)
      const ptScale = baseSizePx > 0 ? st.sizePt : 16;
      span.style.fontSize = `${ptScale * (96 / 72) * 0.92}px`;
    }
    if (st.color) {
      span.style.color = st.color;
    }
    if (st.letterSpacingEm !== undefined) {
      span.style.letterSpacing = `${st.letterSpacingEm}em`;
    }
    span.textContent = seg.text;
    frag.appendChild(span);
  }

  // Trailing sentinel BR lets browsers place caret on a trailing newline reliably
  if (text.endsWith('\n')) {
    const br = document.createElement('br');
    br.setAttribute('data-sentinel', 'true');
    frag.appendChild(br);
  }

  root.replaceChildren(frag);
}

/**
 * Safe, XSS-free inline rich-text editor allowing per-word Bold, Italic, Size,
 * Color, and Letter Spacing edits directly on highlighted words or the entire page.
 */
export const RichStoryEditor = forwardRef<RichStoryEditorHandle, RichStoryEditorProps>(
  function RichStoryEditor(
    {
      value,
      ranges,
      fontFamily,
      baseSizePx,
      baseColor,
      baseBold,
      baseItalic,
      baseLetterSpacingEm,
      textAlign,
      lineHeight,
      placeholder,
      onChange,
      onSelectionChange,
      onShortcut,
    },
    ref
  ) {
    const rootRef = useRef<HTMLDivElement>(null);
    const lastSelectionRef = useRef<SelectionRange>({ start: 0, end: 0 });
    const lastSnapshotRef = useRef<string>('');
    const isSyncingRef = useRef(false);

    const makeSnapshot = useCallback(
      (txt: string, r: TextStyleRange[] | undefined, szPx: number) =>
        `${szPx}|${txt}|${JSON.stringify(normalizeStyleRanges(r, txt.length))}`,
      []
    );

    const emitSelection = useCallback(() => {
      const root = rootRef.current;
      if (!root) return;
      const sel = readDomSelection(root);
      if (sel) {
        lastSelectionRef.current = sel;
        onSelectionChange(sel);
      }
    }, [onSelectionChange]);

    // Sync React props -> DOM only when content, ranges, or base font size changed externally
    useEffect(() => {
      const root = rootRef.current;
      if (!root) return;
      const snap = makeSnapshot(value, ranges, baseSizePx);
      if (snap === lastSnapshotRef.current) return;

      const hadFocus = document.activeElement === root;
      const savedSel = hadFocus ? readDomSelection(root) ?? lastSelectionRef.current : null;

      isSyncingRef.current = true;
      renderStyledDom(root, value, ranges, baseSizePx);
      lastSnapshotRef.current = snap;

      if (hadFocus && savedSel) {
        const clamped: SelectionRange = {
          start: Math.max(0, Math.min(value.length, savedSel.start)),
          end: Math.max(0, Math.min(value.length, savedSel.end)),
        };
        writeDomSelection(root, clamped);
        lastSelectionRef.current = clamped;
      }
      isSyncingRef.current = false;
    }, [value, ranges, baseSizePx, makeSnapshot]);

    // Listen to global selectionchange so mouse drag & mobile selection handles stay in sync
    useEffect(() => {
      const onGlobalSelectionChange = () => {
        if (isSyncingRef.current) return;
        const root = rootRef.current;
        if (!root || document.activeElement !== root) return;
        emitSelection();
      };
      document.addEventListener('selectionchange', onGlobalSelectionChange);
      return () => document.removeEventListener('selectionchange', onGlobalSelectionChange);
    }, [emitSelection]);

    useImperativeHandle(ref, () => ({
      selectAll: () => {
        const root = rootRef.current;
        if (!root) return;
        root.focus();
        const full: SelectionRange = { start: 0, end: value.length };
        writeDomSelection(root, full);
        lastSelectionRef.current = full;
        onSelectionChange(full);
      },
      focus: () => {
        rootRef.current?.focus();
      },
      getSelection: () => {
        const root = rootRef.current;
        if (root) {
          const live = readDomSelection(root);
          if (live) {
            lastSelectionRef.current = live;
            return live;
          }
        }
        return lastSelectionRef.current;
      },
      setSelection: (range: SelectionRange) => {
        const root = rootRef.current;
        if (!root) return;
        root.focus();
        const clamped: SelectionRange = {
          start: Math.max(0, Math.min(value.length, range.start)),
          end: Math.max(0, Math.min(value.length, range.end)),
        };
        writeDomSelection(root, clamped);
        lastSelectionRef.current = clamped;
        onSelectionChange(clamped);
      },
    }));

    const commitCurrentDom = (cursorOverride?: SelectionRange) => {
      const root = rootRef.current;
      if (!root) return;
      const { text: nextText, ranges: nextRanges } = readDomContentAndRanges(root);
      const nextSnap = makeSnapshot(nextText, nextRanges, baseSizePx);
      lastSnapshotRef.current = nextSnap;
      if (cursorOverride) {
        lastSelectionRef.current = cursorOverride;
      } else {
        const live = readDomSelection(root);
        if (live) lastSelectionRef.current = live;
      }
      onChange(nextText, nextRanges);
      if (cursorOverride) {
        onSelectionChange(cursorOverride);
      }
    };

    const handleInput = () => {
      if (isSyncingRef.current) return;
      commitCurrentDom();
      emitSelection();
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        onShortcut?.('bold');
        return;
      }
      if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        onShortcut?.('italic');
        return;
      }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const root = rootRef.current;
        if (!root) return;
        const full: SelectionRange = { start: 0, end: value.length };
        writeDomSelection(root, full);
        lastSelectionRef.current = full;
        onSelectionChange(full);
        return;
      }

      // Insert pure '\n' on Enter so paragraph structure never turns into nested <div>s
      if (e.key === 'Enter') {
        e.preventDefault();
        const root = rootRef.current;
        if (!root) return;
        const sel = readDomSelection(root) ?? lastSelectionRef.current;
        const nextText = `${value.slice(0, sel.start)}\n${value.slice(sel.end)}`;
        const nextPos = sel.start + 1;
        const nextRanges = normalizeStyleRanges(
          (ranges ?? []).map((r) => {
            const delta = 1 - (sel.end - sel.start);
            if (r.end <= sel.start) return r;
            if (r.start >= sel.end) return { ...r, start: r.start + delta, end: r.end + delta };
            return {
              ...r,
              start: Math.min(r.start, sel.start),
              end: Math.max(sel.start, r.end + delta),
            };
          }),
          nextText.length
        );
        const nextSel = { start: nextPos, end: nextPos };
        lastSelectionRef.current = nextSel;
        onChange(nextText, nextRanges);
        onSelectionChange(nextSel);
      }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const plain = e.clipboardData.getData('text/plain');
      if (!plain) return;
      const root = rootRef.current;
      if (!root) return;
      const sel = readDomSelection(root) ?? lastSelectionRef.current;
      const cleanInsert = plain.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const nextText = `${value.slice(0, sel.start)}${cleanInsert}${value.slice(sel.end)}`;
      const delta = cleanInsert.length - (sel.end - sel.start);
      const nextPos = sel.start + cleanInsert.length;
      const nextRanges = normalizeStyleRanges(
        (ranges ?? []).map((r) => {
          if (r.end <= sel.start) return r;
          if (r.start >= sel.end) return { ...r, start: r.start + delta, end: r.end + delta };
          return { ...r, end: Math.max(r.start, r.end + delta) };
        }),
        nextText.length
      );
      const nextSel = { start: nextPos, end: nextPos };
      lastSelectionRef.current = nextSel;
      onChange(nextText, nextRanges);
      onSelectionChange(nextSel);
    };

    const isEmpty = value.length === 0;

    return (
      <div className="relative flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden">
        {isEmpty && placeholder && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 px-4 sm:px-7 pt-4 sm:pt-6 text-[15px] sm:text-base text-slate-400 leading-relaxed font-sans select-none"
          >
            {placeholder}
          </div>
        )}
        <div
          ref={rootRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Story text"
          spellCheck
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onMouseUp={emitSelection}
          onTouchEnd={() => window.setTimeout(emitSelection, 40)}
          onKeyUp={emitSelection}
          style={{
            fontFamily,
            fontSize: `${baseSizePx}px`,
            color: baseColor,
            fontWeight: baseBold ? 700 : 400,
            fontStyle: baseItalic ? 'italic' : 'normal',
            letterSpacing: baseLetterSpacingEm ? `${baseLetterSpacingEm}em` : undefined,
            textAlign,
            lineHeight,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
          className="flex-1 min-h-0 w-full h-full px-4 sm:px-7 pt-4 sm:pt-6 pb-28 bg-white border-0 outline-none overflow-y-auto scroll-pt-6 scroll-pb-28 selection:bg-blue-200/80"
        />
      </div>
    );
  }
);
