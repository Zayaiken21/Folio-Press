/**
 * Pure, XSS-free inline rich-text styling helpers based on character ranges.
 * Plain `bodyText` remains the single source of truth; styling is stored as
 * disjoint, normalized `{ start, end, style }` spans overlaid onto `bodyText`.
 */

export interface InlineTextStyle {
  isBold?: boolean;
  isItalic?: boolean;
  /** Font size override in points (1–96pt). */
  sizePt?: number;
  /** Text hex color override (e.g. "#0f172a"). */
  color?: string;
  /** Tracking override in em units (-0.04 to 0.15). */
  letterSpacingEm?: number;
}

export interface TextStyleRange {
  start: number;
  end: number;
  style: InlineTextStyle;
}

export interface StyledTextSegment {
  text: string;
  start: number;
  end: number;
  style: InlineTextStyle;
}

function clampSizePt(val: number): number {
  return Math.round(Math.min(96, Math.max(1, val)) * 2) / 2;
}

function cleanStyle(style: InlineTextStyle): InlineTextStyle {
  const out: InlineTextStyle = {};
  if (style.isBold !== undefined) out.isBold = style.isBold;
  if (style.isItalic !== undefined) out.isItalic = style.isItalic;
  if (style.sizePt !== undefined && Number.isFinite(style.sizePt)) {
    out.sizePt = clampSizePt(style.sizePt);
  }
  if (style.color !== undefined && style.color.trim()) {
    out.color = style.color.trim();
  }
  if (style.letterSpacingEm !== undefined && Number.isFinite(style.letterSpacingEm)) {
    out.letterSpacingEm = Math.round(Math.min(0.15, Math.max(-0.04, style.letterSpacingEm)) * 1000) / 1000;
  }
  return out;
}

export function isStyleEmpty(style: InlineTextStyle): boolean {
  return (
    style.isBold === undefined &&
    style.isItalic === undefined &&
    style.sizePt === undefined &&
    style.color === undefined &&
    style.letterSpacingEm === undefined
  );
}

export function stylesEqual(a: InlineTextStyle, b: InlineTextStyle): boolean {
  return (
    a.isBold === b.isBold &&
    a.isItalic === b.isItalic &&
    a.sizePt === b.sizePt &&
    (a.color ?? '').toLowerCase() === (b.color ?? '').toLowerCase() &&
    a.letterSpacingEm === b.letterSpacingEm
  );
}

/**
 * Normalizes potentially overlapping or unsorted style ranges into sorted,
 * strictly disjoint spans with adjacent identical styles merged.
 */
export function normalizeStyleRanges(
  ranges: TextStyleRange[] | undefined,
  textLength: number
): TextStyleRange[] {
  if (!ranges || ranges.length === 0 || textLength <= 0) return [];

  const valid = ranges
    .map((r) => ({
      start: Math.max(0, Math.min(textLength, Math.floor(r.start))),
      end: Math.max(0, Math.min(textLength, Math.floor(r.end))),
      style: cleanStyle(r.style),
    }))
    .filter((r) => r.end > r.start && !isStyleEmpty(r.style));

  if (valid.length === 0) return [];

  const pointsSet = new Set<number>();
  for (const r of valid) {
    pointsSet.add(r.start);
    pointsSet.add(r.end);
  }
  const points = Array.from(pointsSet).sort((a, b) => a - b);

  const out: TextStyleRange[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const s = points[i];
    const e = points[i + 1];
    if (e <= s) continue;

    // Later ranges override earlier ones on shared keys
    const merged: InlineTextStyle = {};
    for (const r of valid) {
      if (r.start <= s && r.end >= e) {
        if (r.style.isBold !== undefined) merged.isBold = r.style.isBold;
        if (r.style.isItalic !== undefined) merged.isItalic = r.style.isItalic;
        if (r.style.sizePt !== undefined) merged.sizePt = r.style.sizePt;
        if (r.style.color !== undefined) merged.color = r.style.color;
        if (r.style.letterSpacingEm !== undefined) merged.letterSpacingEm = r.style.letterSpacingEm;
      }
    }

    if (isStyleEmpty(merged)) continue;

    const prev = out[out.length - 1];
    if (prev && prev.end === s && stylesEqual(prev.style, merged)) {
      prev.end = e;
    } else {
      out.push({ start: s, end: e, style: merged });
    }
  }

  return out;
}

/**
 * Applies a partial inline style patch to `[start, end]`, splitting/merging ranges cleanly.
 * Pass explicit `null` in `patch` to clear a specific style property inside `[start, end]`.
 */
export function applyInlineStyleToRange(
  ranges: TextStyleRange[] | undefined,
  textLength: number,
  start: number,
  end: number,
  patch: {
    isBold?: boolean | null;
    isItalic?: boolean | null;
    sizePt?: number | null;
    color?: string | null;
    letterSpacingEm?: number | null;
  }
): TextStyleRange[] {
  const s = Math.max(0, Math.min(textLength, Math.floor(Math.min(start, end))));
  const e = Math.max(0, Math.min(textLength, Math.floor(Math.max(start, end))));
  const base = normalizeStyleRanges(ranges, textLength);
  if (e <= s) return base;

  const pointsSet = new Set<number>([s, e]);
  for (const r of base) {
    pointsSet.add(r.start);
    pointsSet.add(r.end);
  }
  const points = Array.from(pointsSet).sort((a, b) => a - b);

  const out: TextStyleRange[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (b <= a) continue;

    const existing = base.find((r) => r.start <= a && r.end >= b);
    const nextStyle: InlineTextStyle = existing ? { ...existing.style } : {};

    if (a >= s && b <= e) {
      if (patch.isBold === null) delete nextStyle.isBold;
      else if (patch.isBold !== undefined) nextStyle.isBold = patch.isBold;

      if (patch.isItalic === null) delete nextStyle.isItalic;
      else if (patch.isItalic !== undefined) nextStyle.isItalic = patch.isItalic;

      if (patch.sizePt === null) delete nextStyle.sizePt;
      else if (patch.sizePt !== undefined) nextStyle.sizePt = patch.sizePt;

      if (patch.color === null) delete nextStyle.color;
      else if (patch.color !== undefined) nextStyle.color = patch.color;

      if (patch.letterSpacingEm === null) delete nextStyle.letterSpacingEm;
      else if (patch.letterSpacingEm !== undefined) nextStyle.letterSpacingEm = patch.letterSpacingEm;
    }

    const cleaned = cleanStyle(nextStyle);
    if (isStyleEmpty(cleaned)) continue;

    const prev = out[out.length - 1];
    if (prev && prev.end === a && stylesEqual(prev.style, cleaned)) {
      prev.end = b;
    } else {
      out.push({ start: a, end: b, style: cleaned });
    }
  }

  return out;
}

/** Removes all custom inline styling inside `[start, end]`. */
export function clearInlineStylesInRange(
  ranges: TextStyleRange[] | undefined,
  textLength: number,
  start: number,
  end: number
): TextStyleRange[] {
  return applyInlineStyleToRange(ranges, textLength, start, end, {
    isBold: null,
    isItalic: null,
    sizePt: null,
    color: null,
    letterSpacingEm: null,
  });
}

/**
 * Scales every character inside `[start, end]` relative to its OWN current size
 * so mixed-size selections (e.g. a 4pt word and a 3pt word) keep their individual
 * size differences instead of flattening everything to a single number.
 */
export function scaleSizesInRange(
  ranges: TextStyleRange[] | undefined,
  textLength: number,
  start: number,
  end: number,
  deltaPt: number,
  baseSizePt: number
): TextStyleRange[] {
  const s = Math.max(0, Math.min(textLength, Math.floor(Math.min(start, end))));
  const e = Math.max(0, Math.min(textLength, Math.floor(Math.max(start, end))));
  const base = normalizeStyleRanges(ranges, textLength);
  if (e <= s || deltaPt === 0) return base;

  const pointsSet = new Set<number>([s, e]);
  for (const r of base) {
    pointsSet.add(r.start);
    pointsSet.add(r.end);
  }
  const points = Array.from(pointsSet).sort((a, b) => a - b);

  const out: TextStyleRange[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (b <= a) continue;

    const existing = base.find((r) => r.start <= a && r.end >= b);
    const nextStyle: InlineTextStyle = existing ? { ...existing.style } : {};

    if (a >= s && b <= e) {
      const currentPt = existing?.style.sizePt ?? baseSizePt;
      nextStyle.sizePt = clampSizePt(currentPt + deltaPt);
    }

    const cleaned = cleanStyle(nextStyle);
    if (isStyleEmpty(cleaned)) continue;

    const prev = out[out.length - 1];
    if (prev && prev.end === a && stylesEqual(prev.style, cleaned)) {
      prev.end = b;
    } else {
      out.push({ start: a, end: b, style: cleaned });
    }
  }

  return out;
}

/**
 * Splits `text` into contiguous non-overlapping segments covering `[0, text.length]`.
 * Unstyled regions have `style: {}`.
 */
export function buildStyledSegments(
  text: string,
  ranges: TextStyleRange[] | undefined
): StyledTextSegment[] {
  if (!text) return [];
  const norm = normalizeStyleRanges(ranges, text.length);
  if (norm.length === 0) {
    return [{ text, start: 0, end: text.length, style: {} }];
  }

  const out: StyledTextSegment[] = [];
  let cursor = 0;
  for (const r of norm) {
    if (r.start > cursor) {
      out.push({
        text: text.slice(cursor, r.start),
        start: cursor,
        end: r.start,
        style: {},
      });
    }
    out.push({
      text: text.slice(r.start, r.end),
      start: r.start,
      end: r.end,
      style: r.style,
    });
    cursor = r.end;
  }

  if (cursor < text.length) {
    out.push({
      text: text.slice(cursor),
      start: cursor,
      end: text.length,
      style: {},
    });
  }

  return out;
}

/** Slices and shifts style ranges for a substring `[from, to)` of the original text. */
export function sliceStyleRanges(
  ranges: TextStyleRange[] | undefined,
  from: number,
  to: number
): TextStyleRange[] {
  if (!ranges || ranges.length === 0 || to <= from) return [];
  const out: TextStyleRange[] = [];
  for (const r of ranges) {
    const s = Math.max(from, r.start);
    const e = Math.min(to, r.end);
    if (e > s) {
      out.push({ start: s - from, end: e - from, style: { ...r.style } });
    }
  }
  return normalizeStyleRanges(out, to - from);
}

/**
 * Adjusts style ranges cleanly when plain text is edited via a standard input/textarea
 * using common-prefix / common-suffix diffing.
 */
export function shiftRangesForTextEdit(
  oldText: string,
  newText: string,
  ranges: TextStyleRange[] | undefined
): TextStyleRange[] {
  if (!ranges || ranges.length === 0) return [];
  if (oldText === newText) return normalizeStyleRanges(ranges, newText.length);

  let prefix = 0;
  const minLen = Math.min(oldText.length, newText.length);
  while (prefix < minLen && oldText[prefix] === newText[prefix]) prefix++;

  let suffix = 0;
  while (
    suffix < oldText.length - prefix &&
    suffix < newText.length - prefix &&
    oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]
  ) {
    suffix++;
  }

  const oldEnd = oldText.length - suffix;
  const newEnd = newText.length - suffix;
  const delta = newEnd - oldEnd;

  const adjusted: TextStyleRange[] = [];
  for (const r of ranges) {
    if (r.end <= prefix) {
      adjusted.push({ ...r });
    } else if (r.start >= oldEnd) {
      adjusted.push({ start: r.start + delta, end: r.end + delta, style: { ...r.style } });
    } else {
      // Overlaps edited region: keep prefix/suffix portions and extend insertions if fully inside
      const nextStart = r.start < prefix ? r.start : Math.min(newEnd, r.start);
      const nextEnd = r.end > oldEnd ? r.end + delta : r.start < prefix && r.end > prefix ? newEnd : Math.min(newEnd, r.end);
      if (nextEnd > nextStart) {
        adjusted.push({ start: nextStart, end: nextEnd, style: { ...r.style } });
      }
    }
  }

  return normalizeStyleRanges(adjusted, newText.length);
}

/**
 * Resolves the effective uniform inline style across `[start, end]`, falling back
 * to `baseStyle` when a property has no inline override on the selection.
 */
export function getSelectionStyleState(
  ranges: TextStyleRange[] | undefined,
  textLength: number,
  start: number,
  end: number,
  baseStyle: Required<InlineTextStyle>
): {
  isBold: boolean;
  isItalic: boolean;
  sizePt: number;
  minSizePt: number;
  maxSizePt: number;
  color: string;
  letterSpacingEm: number;
  hasMixedSize: boolean;
  hasMixedBold: boolean;
  hasMixedItalic: boolean;
  hasMixedColor: boolean;
  hasMixedSpacing: boolean;
  hasInlineOverrides: boolean;
} {
  const s = Math.max(0, Math.min(textLength, Math.floor(Math.min(start, end))));
  const e = Math.max(0, Math.min(textLength, Math.floor(Math.max(start, end))));
  const norm = normalizeStyleRanges(ranges, textLength);

  if (e <= s) {
    return {
      ...baseStyle,
      minSizePt: baseStyle.sizePt,
      maxSizePt: baseStyle.sizePt,
      hasMixedSize: false,
      hasMixedBold: false,
      hasMixedItalic: false,
      hasMixedColor: false,
      hasMixedSpacing: false,
      hasInlineOverrides: norm.length > 0,
    };
  }

  const slices = sliceStyleRanges(norm, s, e);
  const segLen = e - s;
  const covered: Array<{ style: InlineTextStyle }> = [];
  let cursor = 0;
  for (const sl of slices) {
    if (sl.start > cursor) covered.push({ style: {} });
    covered.push({ style: sl.style });
    cursor = sl.end;
  }
  if (cursor < segLen) covered.push({ style: {} });

  const boldValues = new Set(covered.map((c) => (c.style.isBold ?? baseStyle.isBold) === true));
  const italicValues = new Set(covered.map((c) => (c.style.isItalic ?? baseStyle.isItalic) === true));
  const sizeList = covered.map((c) => c.style.sizePt ?? baseStyle.sizePt);
  const sizes = new Set(sizeList);
  const colors = new Set(covered.map((c) => (c.style.color ?? baseStyle.color).toLowerCase()));
  const spacings = new Set(covered.map((c) => c.style.letterSpacingEm ?? baseStyle.letterSpacingEm));

  const firstSize = sizeList[0] ?? baseStyle.sizePt;
  const firstColor = covered[0]?.style.color ?? baseStyle.color;
  const firstSpacing = covered[0]?.style.letterSpacingEm ?? baseStyle.letterSpacingEm;

  return {
    isBold: boldValues.size === 1 && boldValues.has(true),
    isItalic: italicValues.size === 1 && italicValues.has(true),
    sizePt: firstSize,
    minSizePt: Math.min(...sizeList),
    maxSizePt: Math.max(...sizeList),
    color: firstColor,
    letterSpacingEm: firstSpacing,
    hasMixedSize: sizes.size > 1,
    hasMixedBold: boldValues.size > 1,
    hasMixedItalic: italicValues.size > 1,
    hasMixedColor: colors.size > 1,
    hasMixedSpacing: spacings.size > 1,
    hasInlineOverrides: slices.length > 0,
  };
}

export const STARTER_STORY_PLACEHOLDER = 'Write your story or chapter text here...';

export function isUntouchedStoryPlaceholder(text?: string): boolean {
  const t = (text || '').trim();
  return t.length === 0 || t === STARTER_STORY_PLACEHOLDER;
}

const BULLET_LINE_RE = /^\s*(?:[•·▪◦●▸–—*-]\s+|\d+[.)]\s+)/;
const LIST_MARKER_EXTRACT_RE = /^(\s*)([•·▪◦●▸*-]|\d+[.)])(\s+)(.*)$/;
const SENTENCE_END_RE = /[.!?;:)"'”’\]…]$/;

const ALWAYS_DANGLING_END_RE =
  /\b(?:a|an|the|and|or|but|of|at|for|with|by|from|that|which|who|as|its|they|their|your)$/i;
const LOWER_DANGLING_END_RE =
  /\b(?:in|on|to|is|are|was|were|be|it|we|you|us|up|out|off|not|do|does|did)$/;
const MINOR_TITLE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'as', 'vs', 'via', 'nor',
]);

function looksLikeTitleCaseHeading(trimmed: string): boolean {
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 2) return false;
  let majorCount = 0;
  let capCount = 0;
  for (const raw of words) {
    const clean = raw.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    if (!clean) continue;
    const isFirst = raw === words[0];
    if (!isFirst && MINOR_TITLE_WORDS.has(clean.toLowerCase())) continue;
    majorCount++;
    if (/^[A-Z]/.test(clean)) capCount++;
  }
  return majorCount >= 2 && capCount / majorCount >= 0.75;
}

function looksLikeSubheadingLine(trimmed: string, nextTrimmed: string): boolean {
  if (!trimmed || !nextTrimmed) return false;
  if (trimmed.length > 68) return false;
  if (BULLET_LINE_RE.test(trimmed)) return false;
  if (SENTENCE_END_RE.test(trimmed)) return false;
  if (/^[,;—–]/.test(trimmed)) return false;
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount > 11) return false;
  // Next line looks like body prose (starts with letter/quote)
  if (!/^[A-Za-z"'“‘]/.test(nextTrimmed)) return false;
  // Reject lowercase-only fragments like "in practice it"
  if (!/^[A-Z]/.test(trimmed)) return false;
  // Always reject dangling articles, conjunctions, and pure prepositions
  if (ALWAYS_DANGLING_END_RE.test(trimmed)) return false;
  // Reject lowercase trailing verbs/pronouns (mid-sentence wraps)
  if (LOWER_DANGLING_END_RE.test(trimmed)) return false;
  // If ending in a capitalized short verb/pronoun (e.g. "What a Business Model Actually Is"),
  // require genuine Title Case so normal sentence wraps don't accidentally break.
  if (/\b(?:Is|Are|Was|Were|Be|It|We|You|Us|Up|In|On|To|Out|Off|Not|Do|Does|Did)$/.test(trimmed)) {
    return looksLikeTitleCaseHeading(trimmed);
  }
  return true;
}

/**
 * Unwraps stray mid-paragraph hard `\n` breaks into single spaces `' '` while keeping the
 * EXACT same string length (1-to-1 char substitution) so every `bodyStyleRanges` offset stays valid!
 * Blank-line breaks (`\n\n`), bullet/numbered lists, dialogue dashes, and paragraph-opening
 * subheadings are preserved intact.
 */
export function normalizeProseLineBreaks(raw: string): string {
  if (!raw || !raw.includes('\n')) return raw;

  const chars = raw.split('');
  const lineStarts: number[] = [0];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '\n') lineStarts.push(i + 1);
  }

  for (let idx = 0; idx < lineStarts.length - 1; idx++) {
    const start = lineStarts[idx];
    const nlPos = lineStarts[idx + 1] - 1;
    const nextStart = lineStarts[idx + 1];
    const nextEnd = idx + 2 < lineStarts.length ? lineStarts[idx + 2] - 1 : raw.length;

    const lineText = raw.slice(start, nlPos);
    const nextLineText = raw.slice(nextStart, nextEnd);
    const trimmed = lineText.trim();
    const nextTrimmed = nextLineText.trim();

    // Preserve blank lines (paragraph breaks)
    if (!trimmed || !nextTrimmed) continue;

    // Preserve bullet/numbered list starts or explicit dialogue/signature lines
    if (BULLET_LINE_RE.test(nextLineText) || BULLET_LINE_RE.test(lineText)) continue;
    if (/^[—–]/.test(nextTrimmed)) continue;

    // Preserve colon lead-ins before lists/quotes
    if (trimmed.endsWith(':')) continue;

    // Check if current line opened a paragraph block (preceded by start-of-text or blank line)
    const prevStart = idx > 0 ? lineStarts[idx - 1] : -1;
    const prevTrimmed = idx > 0 ? raw.slice(prevStart, start - 1).trim() : '';
    const isBlockOpener = idx === 0 || prevTrimmed.length === 0;
    if (isBlockOpener && looksLikeSubheadingLine(trimmed, nextTrimmed)) continue;

    // Replace stray mid-paragraph '\n' with a single space (preserves exact char offsets!)
    chars[nlPos] = ' ';
  }

  return chars.join('');
}

export type EditorialBlockKind = 'subheading' | 'paragraph' | 'bullet' | 'blank';

export interface EditorialBlock {
  kind: EditorialBlockKind;
  /** Offset [start, end) inside the normalized text string (preserving inline style offsets). */
  start: number;
  end: number;
  /** Raw text slice inside normalized string (for bullet blocks, excludes the marker prefix when using textStart). */
  textStart: number;
  bulletMarker?: string;
}

/**
 * Parses normalized prose text into clean editorial blocks (subheadings, bullets, paragraphs, blanks)
 * with exact offsets into the input string so rich inline styling stays 100% intact.
 */
export function parseEditorialBlocks(normalizedText: string): EditorialBlock[] {
  if (!normalizedText) return [];

  const blocks: EditorialBlock[] = [];
  const lineStarts: number[] = [0];
  for (let i = 0; i < normalizedText.length; i++) {
    if (normalizedText[i] === '\n') lineStarts.push(i + 1);
  }

  for (let idx = 0; idx < lineStarts.length; idx++) {
    const start = lineStarts[idx];
    const end = idx + 1 < lineStarts.length ? lineStarts[idx + 1] - 1 : normalizedText.length;
    const line = normalizedText.slice(start, end);
    const trimmed = line.trim();

    if (!trimmed) {
      // Collapse consecutive blanks into one visual break
      if (blocks.length > 0 && blocks[blocks.length - 1].kind !== 'blank') {
        blocks.push({ kind: 'blank', start, end, textStart: start });
      }
      continue;
    }

    const bulletMatch = line.match(LIST_MARKER_EXTRACT_RE);
    if (bulletMatch) {
      const markerRaw = bulletMatch[2];
      const prefixLen = bulletMatch[1].length + markerRaw.length + bulletMatch[3].length;
      const prettyMarker =
        markerRaw === '-' || markerRaw === '*' || markerRaw === '•' || markerRaw === '·'
          ? '•'
          : markerRaw;
      blocks.push({
        kind: 'bullet',
        start,
        end,
        textStart: start + prefixLen,
        bulletMarker: prettyMarker,
      });
      continue;
    }

    const prevEnd = idx > 0 ? start - 1 : 0;
    const prevStart = idx > 0 ? lineStarts[idx - 1] : 0;
    const prevTrimmed = idx > 0 ? normalizedText.slice(prevStart, prevEnd).trim() : '';
    const isBlockOpener = idx === 0 || prevTrimmed.length === 0;

    const nextStart = idx + 1 < lineStarts.length ? lineStarts[idx + 1] : normalizedText.length;
    const nextEnd = idx + 2 < lineStarts.length ? lineStarts[idx + 2] - 1 : normalizedText.length;
    const nextTrimmed = idx + 1 < lineStarts.length ? normalizedText.slice(nextStart, nextEnd).trim() : '';

    if (isBlockOpener && looksLikeSubheadingLine(trimmed, nextTrimmed)) {
      blocks.push({ kind: 'subheading', start, end, textStart: start });
    } else {
      blocks.push({ kind: 'paragraph', start, end, textStart: start });
    }
  }

  // Trim trailing blank marker
  while (blocks.length > 0 && blocks[blocks.length - 1].kind === 'blank') {
    blocks.pop();
  }
  return blocks;
}
