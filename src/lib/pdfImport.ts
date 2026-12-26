import type { BookConfig, KdpMetrics } from './kdpSpecs';
import {
  getCssFontFamily,
  makeDefaultPage,
  PAGE_NUMBER_RESERVE_IN,
  type BookPageItem,
} from './bookModel';
import {
  isStyleEmpty,
  normalizeStyleRanges,
  stylesEqual,
  type InlineTextStyle,
  type TextStyleRange,
} from './inlineText';

export type PdfChapterMode = 'single_chapter' | 'multi_chapter';
export type PdfContentKind =
  | 'story'
  | 'guide_workbook'
  | 'activity_craft'
  | 'devotional_journal';

export interface ImportedBoldRange {
  start: number;
  end: number;
}

export interface ImportedTextBlock {
  kind: 'heading' | 'subheading' | 'paragraph' | 'bullet';
  text: string;
  isBold: boolean;
  isItalic?: boolean;
  /** Preserved non-neutral text color from the PDF (e.g. "#1d2f4f"). */
  textColor?: string;
  fontSize?: number;
  /** Optional inline bold lead-in character length (keeps bold sentence starters styled without creating chapters). */
  boldLeadInLen?: number;
  /** Optional inline bold spans inside the block text (preserves bold emphasis anywhere in a paragraph or bullet). */
  inlineBoldRanges?: ImportedBoldRange[];
  /** Full inline rich-text spans (bold, italic, and non-neutral text colors) inside the block text. */
  inlineStyleRanges?: TextStyleRange[];
  /** Source PDF page index (1-based) for duplicate tracing & diagnostics. */
  sourcePage?: number;
}

export interface PdfImportParseResult {
  fileName: string;
  sourcePageCount: number;
  totalWords: number;
  boldHeadings: string[];
  subheadings: string[];
  blocks: ImportedTextBlock[];
  /** Dominant body font size detected in the source PDF (used to scale non-chapter headings proportionally). */
  sourceBodyFontSize?: number;
  /** Number of source PDF pages skipped because they were blank or template/notes scaffolds. */
  templatePagesRemoved: number;
  /** Number of repeated running header/footer lines automatically stripped. */
  runningHeadersRemoved: number;
  /** Number of inline bold lead-ins kept safely inside paragraphs instead of split into chapters. */
  inlineBoldLeadInsKept: number;
  /** Number of preserved non-neutral text colors (e.g. navy headings or colored callouts). */
  coloredSpansKept: number;
  /** Number of preserved italic / bold-italic spans. */
  italicSpansKept: number;
  /** Auto-detected PDF structure so non-story uploads format cleanly for their book type. */
  detectedContentKind: PdfContentKind;
  /** Suggested single-chapter title taken from the opening heading or cleaned filename. */
  suggestedChapterTitle: string;
}

export type PdfImportLayoutMode = 'standard' | 'words_and_illustration';

export interface DuplicateAnalysisResult {
  /** Pages that contain fresh, non-duplicate content ready to import. */
  uniquePages: BookPageItem[];
  /** Pages skipped because matching content already exists in the book. */
  duplicateCount: number;
  /** Titles/snippets of the matched duplicate pages for user clarity. */
  duplicatePreviews: string[];
  /** Best existing page ID right after which "Resume where I left off" should insert new pages. */
  resumeAfterPageId: string | null;
  /** Existing 1-based page number of the last matched duplicate (if any). */
  resumeAfterPageIndex: number;
}

const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'mt',
  'vs',
  'etc',
  'eg',
  'ie',
  'fig',
  'ch',
  'no',
  'vol',
]);

const STRONG_CHAPTER_REGEX =
  /^(chapter|ch\.?|part|prologue|epilogue|introduction|foreword|preface|conclusion|appendix|afterword|acknowledgments|acknowledgements)(\s+([0-9]+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)\b|\s*[:.\-–—]|$)/i;

const NON_CHAPTER_LABEL_REGEX =
  /^(step|tip|note|warning|remember|example|key\s+takeaway|takeaway|summary|materials|supplies|instructions|directions|activity|exercise|prompt|reflection|prayer|verse|scripture|question|checklist|goal|task|rule|bonus|try\s+this|what\s+you\s+need|how\s+to)\b/i;

const TEMPLATE_NOISE_PATTERNS: RegExp[] = [
  /^notes?$/i,
  /^date\s*[:_.\-–—]*\s*topic\s*[:_.\-–—]*$/i,
  /^date\s*[:_.\-–—]*$/i,
  /^topic\s*[:_.\-–—]*$/i,
  /^page\s+\d+(\s+of\s+\d+)?$/i,
  /^table\s+of\s+contents$/i,
  /^contents$/i,
  /^this\s+book\s+belongs\s+to\b/i,
  /^start\s+typing\s+your\s+chapter\s+text\s+here\b/i,
  /^once\s+upon\s+a\s+time,\s+a\s+bright\s+new\s+adventure\s+began\b/i,
  /^empty\s+chapter\s+page\b/i,
  /^created\s+by\b.*date\b/i,
  /^color\s+front\s*[·•]\s*cut\s+out\b/i,
  /^doodle\s*&\s*note\s*grid$/i,
];

/**
 * Detects whether a single extracted line is template scaffolding / placeholder chrome
 * rather than genuine story, guide, workbook, or activity content.
 * Meaningful fill-in prompt lines (like "Reflection: ______") are preserved!
 */
export function isTemplateNoiseLine(raw: string): boolean {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return true;
  // Keep standalone fill-in lines only if they contain letters/words (skip blank separator lines)
  if (!/[a-z0-9]/i.test(cleaned)) return true;
  if (TEMPLATE_NOISE_PATTERNS.some((re) => re.test(cleaned))) return true;
  return false;
}

/**
 * Derives a clean, human-readable chapter title from a PDF filename
 * (e.g. "chapter-3-trust-and-courage.pdf" -> "Chapter 3: Trust and Courage").
 */
export function inferChapterTitleFromFileName(fileName: string): string {
  const base = fileName
    .replace(/\.pdf$/i, '')
    .replace(/__+.*$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return '';
  const chMatch = base.match(/^(chapter|ch|part)\s*(\d+)\s*(.+)?$/i);
  if (chMatch) {
    const label = chMatch[1].toLowerCase() === 'ch' ? 'Chapter' : chMatch[1][0].toUpperCase() + chMatch[1].slice(1).toLowerCase();
    const num = chMatch[2];
    const rest = (chMatch[3] || '').trim();
    const titledRest = rest
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');
    return titledRest ? `${label} ${num}: ${titledRest}` : `${label} ${num}`;
  }
  return base
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length <= 2 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/^[a-z]/, (c) => c.toUpperCase());
}

/**
 * Detects whether an uploaded PDF reads like a story, guide/workbook, craft/activity sheet,
 * or devotional/journal so formatting adapts automatically to the content and book type.
 */
export function detectPdfContentKind(blocks: ImportedTextBlock[]): PdfContentKind {
  if (blocks.length === 0) return 'story';
  const bulletCount = blocks.filter((b) => b.kind === 'bullet').length;
  const subCount = blocks.filter((b) => b.kind === 'subheading').length;
  const combinedText = blocks.map((b) => b.text).join(' ').toLowerCase();
  const bulletRatio = bulletCount / Math.max(1, blocks.length);

  const activityHits =
    (combinedText.match(/\b(cut out|scissors|glue|color this|trace|fold|paste|materials|supplies|draw your|craft|mask|maze|worksheet)\b/g) ?? []).length;
  const devotionalHits =
    (combinedText.match(/\b(prayer|scripture|verse|devotional|reflection|journal|gratitude|psalm|proverbs|matthew|john|romans|corinthians|amen)\b/g) ?? []).length;
  const guideHits =
    (combinedText.match(/\b(step \d+|key takeaway|checklist|action item|exercise|worksheet|summary|how to|guide|framework|template|strategy|lesson)\b/g) ?? []).length;
  const fillLineHits = (combinedText.match(/_{3,}/g) ?? []).length;

  if (activityHits >= 2) return 'activity_craft';
  if (devotionalHits >= 3 || (devotionalHits >= 2 && fillLineHits >= 1)) return 'devotional_journal';
  if (bulletRatio >= 0.25 || guideHits >= 3 || (subCount >= 3 && bulletCount >= 3) || fillLineHits >= 2) {
    return 'guide_workbook';
  }
  return 'story';
}

export function getPdfContentKindLabel(kind: PdfContentKind): string {
  switch (kind) {
    case 'activity_craft':
      return 'Activity / Craft';
    case 'devotional_journal':
      return 'Devotional / Journal';
    case 'guide_workbook':
      return 'Guide / Workbook';
    case 'story':
    default:
      return 'Story / Narrative';
  }
}

/**
 * Enforces Single-Chapter (default) vs Multi-Chapter import rules:
 * - single_chapter: guarantees AT MOST 1 chapter opener per uploaded PDF.
 *   Any extra bold headings inside the PDF become on-page bold subheadings (no blank breaks or extra TOC rows).
 * - multi_chapter: keeps only strict chapter headings (never random bold text).
 */
export function applyChapterModeToBlocks(
  blocks: ImportedTextBlock[],
  chapterMode: PdfChapterMode,
  options?: { chapterTitleOverride?: string }
): { blocks: ImportedTextBlock[]; chapterHeadings: string[]; demotedToSubheading: number } {
  const cleanOverride = options?.chapterTitleOverride?.trim();
  const out: ImportedTextBlock[] = [];
  const chapterHeadings: string[] = [];
  let demotedToSubheading = 0;

  if (chapterMode === 'single_chapter') {
    let emittedChapterHeading = false;

    // If user explicitly provided a chapter title, place it once at the start
    if (cleanOverride) {
      out.push({
        kind: 'heading',
        text: cleanOverride,
        isBold: true,
        sourcePage: blocks[0]?.sourcePage ?? 1,
      });
      chapterHeadings.push(cleanOverride);
      emittedChapterHeading = true;
    }

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.kind === 'heading') {
        // First heading in the PDF becomes the single chapter opener if no override was typed
        if (!emittedChapterHeading && i <= 2) {
          out.push(b);
          chapterHeadings.push(b.text);
          emittedChapterHeading = true;
        } else if (
          cleanOverride &&
          i === 0 &&
          normalizeForComparison(b.text) === normalizeForComparison(cleanOverride)
        ) {
          // Avoid repeating the same title right under the override heading
          continue;
        } else {
          // Demote all additional bold headings inside this single PDF to on-page bold subheadings,
          // keeping their exact bold/italic/color/fontSize styling intact!
          out.push({
            ...b,
            kind: 'subheading',
            isBold: b.isBold || true,
          });
          demotedToSubheading++;
        }
      } else {
        out.push(b);
      }
    }

    return { blocks: out, chapterHeadings, demotedToSubheading };
  }

  // multi_chapter: keep strict detected headings intact
  for (const b of blocks) {
    if (b.kind === 'heading') {
      chapterHeadings.push(b.text);
    }
    out.push(b);
  }
  return { blocks: out, chapterHeadings, demotedToSubheading };
}

/**
 * Normalizes prose for reliable duplicate comparison regardless of punctuation,
 * smart quotes, extra spaces, or line-wrap hyphens.
 */
export function normalizeForComparison(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "'")
    .replace(/[\u201C\u201D"]/g, '"')
    .replace(/-\s+/g, '')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildWordShingles(normText: string, k = 3): Set<string> {
  const words = normText.split(' ').filter((w) => w.length > 0);
  const shingles = new Set<string>();
  if (words.length === 0) return shingles;
  if (words.length < k) {
    shingles.add(words.join(' '));
    return shingles;
  }
  for (let i = 0; i <= words.length - k; i++) {
    shingles.add(words.slice(i, i + k).join(' '));
  }
  return shingles;
}

/**
 * Computes how strongly an imported page matches existing book text (0..1).
 * Uses both 3-word shingle containment and normalized sentence overlap so
 * re-wrapped pages from PDF exports match manually typed pages cleanly.
 */
function computeOverlapScore(
  candNorm: string,
  candShingles: Set<string>,
  existingCombinedShingles: Set<string>,
  existingPagesMeta: Array<{ norm: string; shingles: Set<string>; titleNorm: string }>,
  candTitleNorm: string
): number {
  if (!candNorm && !candTitleNorm) return 0;

  // Empty-body chapter opener matches by exact chapter title
  if (!candNorm && candTitleNorm) {
    return existingPagesMeta.some((e) => e.titleNorm && e.titleNorm === candTitleNorm) ? 0.95 : 0;
  }

  let best = 0;

  // Direct containment check against full combined manuscript shingles
  if (candShingles.size > 0) {
    let hits = 0;
    for (const sh of candShingles) {
      if (existingCombinedShingles.has(sh)) hits++;
    }
    const containment = hits / candShingles.size;
    best = Math.max(best, containment);
  }

  // Exact or near-exact single-page match
  for (const e of existingPagesMeta) {
    if (!e.norm) continue;
    if (e.norm === candNorm) return 1.0;
    if (candNorm.length >= 40 && (e.norm.includes(candNorm) || candNorm.includes(e.norm))) {
      best = Math.max(best, 0.92);
    }
  }

  return best;
}

/**
 * Splits a paragraph into complete sentences without breaking common abbreviations,
 * decimals, ellipses, or closing quotes.
 */
export function splitIntoSentences(rawText: string): string[] {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) return [];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;

    let end = i;
    while (
      end + 1 < text.length &&
      (text[end + 1] === '.' || text[end + 1] === '!' || text[end + 1] === '?')
    ) {
      end++;
    }
    const punct = text.slice(i, end + 1);

    if (
      punct === '.' &&
      i > 0 &&
      i + 1 < text.length &&
      /\d/.test(text[i - 1]) &&
      /\d/.test(text[i + 1])
    ) {
      i = end;
      continue;
    }

    let after = end + 1;
    while (after < text.length && /["'”’)\]]/.test(text[after])) {
      after++;
    }

    if (after < text.length && !/\s/.test(text[after])) {
      i = end;
      continue;
    }

    const hadClosingQuote = after > end + 1;
    if (hadClosingQuote && after < text.length) {
      let nextIdx = after;
      while (nextIdx < text.length && /\s/.test(text[nextIdx])) nextIdx++;
      if (nextIdx < text.length && /[a-z]/.test(text[nextIdx])) {
        i = end;
        continue;
      }
    }

    if (punct === '.') {
      const before = text.slice(start, i);
      const wordMatch = before.match(/([A-Za-z]+)$/);
      const word = wordMatch ? wordMatch[1] : '';
      const lower = word.toLowerCase();
      if (word && (ABBREVIATIONS.has(lower) || (word.length === 1 && /[A-Z]/.test(word)))) {
        i = end;
        continue;
      }
    }

    const sentence = text.slice(start, after).trim();
    if (sentence) sentences.push(sentence);

    while (after < text.length && /\s/.test(text[after])) after++;
    start = after;
    i = after - 1;
  }

  const tail = text.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

const BOLD_FONT_REGEX =
  /bold|black|heavy|demi|semi[-_ ]?b|extra[-_ ]?b|ultra[-_ ]?b|[-_,+ ]b\b|\bbd\b/i;

const ITALIC_FONT_REGEX = /italic|oblique|slanted|[-_,+ ]it\b|\bita\b/i;

export function detectFontIsBold(
  fontId: string,
  resolvedFont?: { name?: string; bold?: boolean; black?: boolean } | null
): boolean {
  if (resolvedFont?.bold || resolvedFont?.black) return true;
  const combined = `${fontId || ''} ${resolvedFont?.name || ''}`.trim();
  if (!combined) return false;
  return BOLD_FONT_REGEX.test(combined);
}

export function detectFontIsItalic(
  fontId: string,
  resolvedFont?: { name?: string; italic?: boolean } | null
): boolean {
  if (resolvedFont?.italic) return true;
  const combined = `${fontId || ''} ${resolvedFont?.name || ''}`.trim();
  if (!combined) return false;
  return ITALIC_FONT_REGEX.test(combined);
}

function rgbBytesToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Normalizes PDF operator color values (hex string, RGB floats/bytes, Gray, or CMYK)
 * into lowercase `#rrggbb`.
 */
function normalizePdfHexColor(
  kind: 'rgb' | 'gray' | 'cmyk',
  args: unknown[]
): string | undefined {
  if (kind === 'rgb') {
    if (typeof args[0] === 'string') {
      const s = args[0].trim().toLowerCase();
      if (/^#[0-9a-f]{6}$/.test(s)) return s;
      if (/^#[0-9a-f]{3}$/.test(s)) {
        return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
      }
      const m = s.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/);
      if (m) return rgbBytesToHex(Number(m[1]), Number(m[2]), Number(m[3]));
      return undefined;
    }
    if (args.length >= 3) {
      const vals = [Number(args[0]), Number(args[1]), Number(args[2])];
      if (vals.every(Number.isFinite)) {
        const isUnit = vals.every((v) => v >= 0 && v <= 1);
        return rgbBytesToHex(
          isUnit ? vals[0] * 255 : vals[0],
          isUnit ? vals[1] * 255 : vals[1],
          isUnit ? vals[2] * 255 : vals[2]
        );
      }
    }
    return undefined;
  }
  if (kind === 'gray' && args.length >= 1) {
    const raw = Number(args[0]);
    if (!Number.isFinite(raw)) return undefined;
    const byte = raw <= 1 ? raw * 255 : raw;
    return rgbBytesToHex(byte, byte, byte);
  }
  if (kind === 'cmyk' && args.length >= 4) {
    const [c, m, y, k] = args.slice(0, 4).map(Number);
    if (![c, m, y, k].every(Number.isFinite)) return undefined;
    const r = 255 * (1 - c) * (1 - k);
    const g = 255 * (1 - m) * (1 - k);
    const b = 255 * (1 - y) * (1 - k);
    return rgbBytesToHex(r, g, b);
  }
  return undefined;
}

/**
 * Returns true when a color is pure black / very dark neutral charcoal that should
 * simply inherit the book's own clean reading ink instead of hardcoding `#000000`.
 * Intentional colors (like navy `#1d2f4f`, blue, burgundy, green, teal, warm brown)
 * return false so they are preserved faithfully!
 */
export function isNeutralInkColor(hex?: string): boolean {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return true;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  // Low saturation + very dark => neutral body ink (let book theme color apply)
  if (max <= 38 && chroma <= 16) return true;
  // Pure/near-white text would be invisible on print paper — ignore
  if (min >= 242 && chroma <= 12) return true;
  return false;
}

/**
 * Walks a PDF page's operator list to capture the exact active fill color
 * (RGB, Gray, CMYK, respecting save/restore graphics state) for every text show operation.
 */
function extractTextColorsFromOps(
  ops: { fnArray: number[]; argsArray: unknown[][] },
  OPS: Record<string, number>
): Array<{ textKey: string; color: string }> {
  const results: Array<{ textKey: string; color: string }> = [];
  const stateStack: string[] = [];
  let curColor = '#000000';

  const fnSave = OPS.save;
  const fnRestore = OPS.restore;
  const fnRgb = OPS.setFillRGBColor;
  const fnGray = OPS.setFillGray;
  const fnCmyk = OPS.setFillCMYKColor;
  const fnShow = OPS.showText;
  const fnShowSpaced = OPS.showSpacedText;
  const fnNextShow = OPS.nextLineShowText;
  const fnNextSpacingShow = OPS.nextLineSetSpacingShowText;

  const extractGlyphString = (glyphArr: unknown): string => {
    if (!Array.isArray(glyphArr)) return '';
    let out = '';
    for (const g of glyphArr) {
      if (g && typeof g === 'object' && 'unicode' in g && typeof (g as { unicode?: unknown }).unicode === 'string') {
        out += (g as { unicode: string }).unicode;
      }
    }
    return out;
  };

  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i];
    const args = ops.argsArray[i] ?? [];
    if (fn === fnSave) {
      stateStack.push(curColor);
    } else if (fn === fnRestore) {
      if (stateStack.length > 0) curColor = stateStack.pop()!;
    } else if (fn === fnRgb) {
      const hex = normalizePdfHexColor('rgb', args);
      if (hex) curColor = hex;
    } else if (fn === fnGray) {
      const hex = normalizePdfHexColor('gray', args);
      if (hex) curColor = hex;
    } else if (fn === fnCmyk) {
      const hex = normalizePdfHexColor('cmyk', args);
      if (hex) curColor = hex;
    } else if (
      fn === fnShow ||
      fn === fnShowSpaced ||
      fn === fnNextShow ||
      fn === fnNextSpacingShow
    ) {
      const rawGlyphs = fn === fnNextSpacingShow ? args[2] : args[0];
      const txt = extractGlyphString(rawGlyphs).replace(/\s+/g, ' ').trim();
      if (txt) {
        results.push({ textKey: txt, color: curColor });
      }
    }
  }
  return results;
}

interface PdfLineRun {
  text: string;
  x: number;
  width: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  /** Preserved non-neutral text color hex (undefined for standard black body ink). */
  color?: string;
}

interface PdfVisualLine {
  y: number;
  x: number;
  text: string;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  /** Dominant non-neutral text color for the line (e.g. "#1d2f4f"). */
  textColor?: string;
  /** True when the line starts with bold run(s) followed by regular non-bold body prose. */
  hasLeadingBoldRun: boolean;
  /** Exact character length of the bold prefix inside `text` when `hasLeadingBoldRun` is true. */
  leadingBoldLen: number;
  /** All inline bold character spans inside `text` (when mixed bold + regular). */
  inlineBoldRanges: ImportedBoldRange[];
  /** Full inline style spans (bold, italic, and non-neutral text color) inside `text`. */
  inlineStyleRanges: TextStyleRange[];
  sourcePage: number;
  pageHeight: number;
}

function estimateLinesForText(
  text: string,
  contentWidthIn: number,
  fontSizePt: number,
  measureFn?: (s: string) => number
): number {
  const clean = text.trim();
  if (!clean) return 0;

  if (measureFn) {
    const words = clean.split(/\s+/);
    let lines = 1;
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || measureFn(candidate) <= contentWidthIn) {
        current = candidate;
      } else {
        lines++;
        current = word;
      }
    }
    return lines;
  }

  const charsPerIn = 72 / (fontSizePt * 0.52);
  const maxChars = Math.max(12, Math.floor(contentWidthIn * charsPerIn));
  const words = clean.split(/\s+/);
  let lines = 1;
  let lineLen = 0;
  for (const w of words) {
    const add = lineLen === 0 ? w.length : w.length + 1;
    if (lineLen === 0 || lineLen + add <= maxChars) {
      lineLen += add;
    } else {
      lines++;
      lineLen = w.length;
    }
  }
  return lines;
}

function makeCanvasMeasurer(
  fontCss: string,
  fontSizePt: number
): ((s: string) => number) | undefined {
  if (typeof document === 'undefined') return undefined;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.font = `400 ${fontSizePt}px ${fontCss}`;
    return (s: string) => ctx.measureText(s).width / 72;
  } catch {
    return undefined;
  }
}

export interface PaginateOptions {
  safeWidthIn: number;
  safeHeightIn: number;
  fontSizePt?: number;
  lineHeight?: number;
  fontCss?: string;
  fillRatio?: number;
  bottomReserveIn?: number;
  /** Source PDF dominant body font size (scales non-chapter headings proportionally). */
  sourceBodyFontSize?: number;
}

export interface PaginatedDraftPage {
  title: string;
  bodyText: string;
  styleRanges: TextStyleRange[];
  isChapterStart: boolean;
}

/**
 * Flows imported blocks into balanced KDP pages:
 * - Only starts a fresh chapter page for TRUE chapter headings (not bold sentence starts!).
 * - Keeps inline subheadings & bullets right inside the page flow cleanly.
 * - Preserves bold lead-in character ranges via `bodyStyleRanges`.
 * - Stops cleanly at complete sentences with generous breathing room.
 */
export function paginateTextBlocks(
  blocks: ImportedTextBlock[],
  options: PaginateOptions
): PaginatedDraftPage[] {
  const fontSizePt = options.fontSizePt ?? 11;
  const lineHeight = options.lineHeight ?? 1.48;
  const fillRatio = Math.min(0.9, Math.max(0.5, options.fillRatio ?? 0.78));
  const bottomReserveIn = options.bottomReserveIn ?? PAGE_NUMBER_RESERVE_IN;
  const sourceBodyFontSize = options.sourceBodyFontSize ?? 0;
  const innerPadXIn = 0.14;
  const contentWidthIn = Math.max(1.5, options.safeWidthIn - innerPadXIn * 2);
  const rawUsableHeightIn = Math.max(1.2, options.safeHeightIn - bottomReserveIn - 0.16);
  const pageBudgetIn = rawUsableHeightIn * fillRatio;

  const lineHeightIn = (fontSizePt * lineHeight) / 72;
  const paraGapIn = lineHeightIn * 0.54;
  const headingReserveIn = 0.62;
  const subheadingReserveIn = lineHeightIn * 1.45;

  const measureFn = options.fontCss
    ? makeCanvasMeasurer(options.fontCss, fontSizePt)
    : undefined;

  const computeSubheadingSizePt = (srcSize?: number): number | undefined => {
    if (!srcSize || !sourceBodyFontSize || sourceBodyFontSize <= 0) return undefined;
    const ratio = srcSize / sourceBodyFontSize;
    // Large demoted section title (e.g. 20pt vs 10pt body) -> crisp section heading size
    if (ratio >= 1.55) {
      return Math.round(Math.min(18, fontSizePt * 1.32) * 2) / 2;
    }
    // Medium subheading (e.g. 12.5pt vs 10pt body) -> gently elevated above body size
    if (ratio >= 1.15) {
      return Math.round(Math.min(15.5, fontSizePt * 1.1) * 2) / 2;
    }
    return undefined;
  };

  const pages: PaginatedDraftPage[] = [];
  let curTitle = '';
  let curIsChapter = false;
  let curEntries: Array<{
    text: string;
    boldLen?: number;
    inlineBoldRanges?: ImportedBoldRange[];
    inlineStyleRanges?: TextStyleRange[];
    subheadingStyle?: InlineTextStyle;
    isSubheading?: boolean;
    isBullet?: boolean;
  }> = [];
  let curHeightIn = 0;

  const flushPage = () => {
    if (curEntries.length === 0 && !curTitle) return;
    let bodyText = '';
    const styleRanges: TextStyleRange[] = [];

    curEntries.forEach((entry, i) => {
      if (i > 0) {
        const prev = curEntries[i - 1];
        // Tight single newline between consecutive bullet lines, blank line between paragraphs/headings
        bodyText += prev.isBullet && entry.isBullet ? '\n' : '\n\n';
      }
      const startOffset = bodyText.length;
      bodyText += entry.text;
      if (entry.isSubheading && entry.text.length > 0) {
        const baseSubStyle: InlineTextStyle = {
          isBold: true,
          ...(entry.subheadingStyle ?? {}),
        };
        styleRanges.push({
          start: startOffset,
          end: startOffset + entry.text.length,
          style: baseSubStyle,
        });
        // Apply any finer inline overrides (like an italic word inside a colored bold heading)
        if (entry.inlineStyleRanges && entry.inlineStyleRanges.length > 0) {
          for (const r of entry.inlineStyleRanges) {
            const rs = startOffset + Math.max(0, r.start);
            const re = startOffset + Math.min(entry.text.length, r.end);
            if (re > rs) {
              styleRanges.push({
                start: rs,
                end: re,
                style: { ...baseSubStyle, ...r.style },
              });
            }
          }
        }
      } else if (entry.inlineStyleRanges && entry.inlineStyleRanges.length > 0) {
        for (const r of entry.inlineStyleRanges) {
          const rs = startOffset + Math.max(0, r.start);
          const re = startOffset + Math.min(entry.text.length, r.end);
          if (re > rs && !isStyleEmpty(r.style)) {
            styleRanges.push({ start: rs, end: re, style: { ...r.style } });
          }
        }
      } else if (entry.inlineBoldRanges && entry.inlineBoldRanges.length > 0) {
        for (const r of entry.inlineBoldRanges) {
          const rs = startOffset + Math.max(0, r.start);
          const re = startOffset + Math.min(entry.text.length, r.end);
          if (re > rs) {
            styleRanges.push({ start: rs, end: re, style: { isBold: true } });
          }
        }
      } else if (entry.boldLen && entry.boldLen > 0) {
        styleRanges.push({
          start: startOffset,
          end: startOffset + Math.min(entry.boldLen, entry.text.length),
          style: { isBold: true },
        });
      }
    });

    const trimmed = bodyText.trim();
    if (!trimmed && !curTitle) return;
    pages.push({
      title: curTitle,
      bodyText: trimmed,
      styleRanges: normalizeStyleRanges(styleRanges, trimmed.length),
      isChapterStart: curIsChapter,
    });
    curTitle = '';
    curIsChapter = false;
    curEntries = [];
    curHeightIn = 0;
  };

  for (const block of blocks) {
    const clean = block.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    // TRUE CHAPTER OPENER ONLY -> start fresh page with chapter title
    if (block.kind === 'heading' && block.isBold) {
      flushPage();
      curTitle = clean;
      curIsChapter = true;
      curHeightIn = headingReserveIn;
      continue;
    }

    // SUBHEADING (including demoted non-chapter headings!) -> stay on SAME page & keep style/color/size!
    if (block.kind === 'subheading') {
      const scaledSizePt = computeSubheadingSizePt(block.fontSize);
      const subHIn = scaledSizePt
        ? Math.max(subheadingReserveIn, ((scaledSizePt * 1.32) / 72) * 1.35)
        : subheadingReserveIn;
      const needed = subHIn + lineHeightIn * 2.2;
      if (curEntries.length > 0 && curHeightIn + needed > pageBudgetIn) {
        flushPage();
      }
      const subStyle: InlineTextStyle = {
        isBold: block.isBold !== false,
        ...(block.isItalic ? { isItalic: true } : {}),
        ...(block.textColor ? { color: block.textColor } : {}),
        ...(scaledSizePt ? { sizePt: scaledSizePt } : {}),
      };
      curEntries.push({
        text: clean,
        isSubheading: true,
        subheadingStyle: subStyle,
        inlineStyleRanges: block.inlineStyleRanges,
      });
      curHeightIn += subHIn + (curEntries.length > 1 ? paraGapIn : 0);
      continue;
    }

    // BULLET / CHECKLIST / NUMBERED STEP LINE -> keep clean on its own line with inline bold/italic/color preserved
    if (block.kind === 'bullet') {
      const isNumberedOrCheck = /^(\d+[.)]\s+|Step\s+\d+\s*[:.)\-]|☐|☑|✓|\[[ xX]\])/.test(clean);
      const bulletText = isNumberedOrCheck
        ? clean
        : clean.startsWith('•')
        ? clean
        : `• ${clean.replace(/^[-–▪◦*]\s*/, '')}`;
      const prefixShift = bulletText.length - clean.length;
      const shiftedBoldRanges = block.inlineBoldRanges
        ?.map((r) => ({ start: Math.max(0, r.start + prefixShift), end: Math.max(0, r.end + prefixShift) }))
        .filter((r) => r.end > r.start);
      const shiftedStyleRanges = block.inlineStyleRanges
        ?.map((r) => ({
          start: Math.max(0, r.start + prefixShift),
          end: Math.max(0, r.end + prefixShift),
          style: { ...r.style },
        }))
        .filter((r) => r.end > r.start);
      const lines = estimateLinesForText(bulletText, contentWidthIn - 0.14, fontSizePt, measureFn);
      const prevWasBullet = curEntries[curEntries.length - 1]?.isBullet;
      const addedHeight = lines * lineHeightIn + (!prevWasBullet && curEntries.length > 0 ? paraGapIn : lineHeightIn * 0.15);
      if (curEntries.length > 0 && curHeightIn + addedHeight > pageBudgetIn) {
        flushPage();
      }
      curEntries.push({
        text: bulletText,
        isBullet: true,
        boldLen: block.boldLeadInLen ? block.boldLeadInLen + prefixShift : undefined,
        inlineBoldRanges: shiftedBoldRanges,
        inlineStyleRanges: shiftedStyleRanges,
      });
      curHeightIn += addedHeight;
      continue;
    }

    // REGULAR PARAGRAPH (may carry inline bold lead-in or multiple inline bold spans!)
    const sentences = splitIntoSentences(clean);
    if (sentences.length === 0) continue;

    // Map sentence offsets inside `clean` so inline bold spans survive page splits accurately
    const sentenceOffsets: Array<{ start: number; end: number; text: string }> = [];
    let searchCursor = 0;
    for (const sentence of sentences) {
      const found = clean.indexOf(sentence, searchCursor);
      const st = found >= 0 ? found : searchCursor;
      const en = st + sentence.length;
      sentenceOffsets.push({ start: st, end: en, text: sentence });
      searchCursor = en;
    }

    const sourceStyleRanges: TextStyleRange[] =
      block.inlineStyleRanges && block.inlineStyleRanges.length > 0
        ? block.inlineStyleRanges
        : block.inlineBoldRanges && block.inlineBoldRanges.length > 0
        ? block.inlineBoldRanges.map((r) => ({ start: r.start, end: r.end, style: { isBold: true } }))
        : block.boldLeadInLen && block.boldLeadInLen > 0
        ? [{ start: 0, end: Math.min(clean.length, block.boldLeadInLen), style: { isBold: true } }]
        : [];

    let activePara = '';
    let activeStyleRanges: TextStyleRange[] = [];

    const commitActivePara = () => {
      if (activePara) {
        curEntries.push({
          text: activePara,
          inlineStyleRanges: activeStyleRanges.length > 0 ? activeStyleRanges : undefined,
        });
        activePara = '';
        activeStyleRanges = [];
      }
    };

    for (let sIdx = 0; sIdx < sentenceOffsets.length; sIdx++) {
      const sInfo = sentenceOffsets[sIdx];
      const sentence = sInfo.text;
      const candidatePara = activePara ? `${activePara} ${sentence}` : sentence;
      const prevLines = activePara
        ? estimateLinesForText(activePara, contentWidthIn, fontSizePt, measureFn)
        : 0;
      const nextLines = estimateLinesForText(candidatePara, contentWidthIn, fontSizePt, measureFn);
      const addedGap = activePara === '' && curEntries.length > 0 ? paraGapIn : 0;
      const addedHeight = (nextLines - prevLines) * lineHeightIn + addedGap;

      const hasContentOnPage = curEntries.length > 0 || activePara.length > 0;
      if (hasContentOnPage && curHeightIn + addedHeight > pageBudgetIn) {
        commitActivePara();
        flushPage();
        activePara = sentence;
        const freshLines = estimateLinesForText(activePara, contentWidthIn, fontSizePt, measureFn);
        curHeightIn = freshLines * lineHeightIn;
      } else {
        activePara = candidatePara;
        curHeightIn += addedHeight;
      }

      const sentenceInsertOffset = activePara.length - sentence.length;
      for (const sr of sourceStyleRanges) {
        const os = Math.max(sr.start, sInfo.start);
        const oe = Math.min(sr.end, sInfo.end);
        if (oe > os) {
          activeStyleRanges.push({
            start: sentenceInsertOffset + (os - sInfo.start),
            end: sentenceInsertOffset + (oe - sInfo.start),
            style: { ...sr.style },
          });
        }
      }
    }

    commitActivePara();
  }

  flushPage();
  return pages;
}

/**
 * Extracts real words, true chapters, subheadings, inline bold lead-ins, and bullets
 * from an uploaded PDF completely client-side while stripping template/notes pages
 * and repeated running headers automatically.
 */
export async function parsePdfFile(
  file: File,
  options?: { stripTemplates?: boolean }
): Promise<PdfImportParseResult> {
  const stripTemplates = options?.stripTemplates !== false;
  const pdfjsLib = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await file.arrayBuffer();
  // fontExtraProperties: true is REQUIRED in pdfjs-dist v6 so real embedded font names
  // (e.g. "AAAAAA+LiberationSans-Bold") are exposed on page.commonObjs!
  const loadingTask = pdfjsLib.getDocument({ data: buffer, fontExtraProperties: true });
  const pdfDoc = await loadingTask.promise;

  const rawLinesByPage: PdfVisualLine[][] = [];
  const allFontSamples: Array<{ size: number; weight: number }> = [];

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const pageHeight = page.view?.[3] ?? 792;
    // CRITICAL: fetch OperatorList BEFORE resolving commonObjs fonts & extracting fill colors!
    let textColorQueue: Array<{ textKey: string; color: string }> = [];
    try {
      const ops = await page.getOperatorList();
      textColorQueue = extractTextColorsFromOps(ops, pdfjsLib.OPS as unknown as Record<string, number>);
    } catch {
      textColorQueue = [];
    }
    const content = await page.getTextContent();
    const positionedRuns: Array<PdfLineRun & { y: number }> = [];
    let colorCursor = 0;

    const matchColorForRun = (rawStr: string): string | undefined => {
      const key = rawStr.replace(/\s+/g, ' ').trim();
      if (!key || textColorQueue.length === 0) return undefined;
      // Search ahead modestly from cursor so duplicate words still pick up their exact local color
      const maxSearch = Math.min(textColorQueue.length, colorCursor + 12);
      for (let idx = colorCursor; idx < maxSearch; idx++) {
        const entry = textColorQueue[idx];
        if (entry.textKey === key || entry.textKey.includes(key) || key.includes(entry.textKey)) {
          colorCursor = idx + (entry.textKey === key ? 1 : 0);
          return isNeutralInkColor(entry.color) ? undefined : entry.color;
        }
      }
      // Fallback: full linear search for exact match
      const exactIdx = textColorQueue.findIndex((e) => e.textKey === key);
      if (exactIdx >= 0) {
        return isNeutralInkColor(textColorQueue[exactIdx].color)
          ? undefined
          : textColorQueue[exactIdx].color;
      }
      return undefined;
    };

    for (const rawItem of content.items) {
      if (!('str' in rawItem)) continue;
      const str = rawItem.str;
      if (!str || !str.trim()) continue;

      const transform = rawItem.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;
      const fontSize = Math.max(
        6,
        Math.hypot(transform?.[0] ?? 0, transform?.[1] ?? 0) ||
          Math.abs(rawItem.height || 11)
      );

      let resolvedFont: { name?: string; bold?: boolean; black?: boolean; italic?: boolean } | null = null;
      try {
        if (rawItem.fontName && page.commonObjs.has(rawItem.fontName)) {
          resolvedFont = page.commonObjs.get(rawItem.fontName) as {
            name?: string;
            bold?: boolean;
            black?: boolean;
            italic?: boolean;
          };
        }
      } catch {
        resolvedFont = null;
      }

      const isBold = detectFontIsBold(rawItem.fontName || '', resolvedFont);
      const isItalic = detectFontIsItalic(rawItem.fontName || '', resolvedFont);
      const color = matchColorForRun(str);
      positionedRuns.push({
        text: str,
        x,
        y,
        width: rawItem.width || 0,
        fontSize,
        isBold,
        isItalic,
        color,
      });

      allFontSamples.push({ size: Math.round(fontSize * 2) / 2, weight: str.trim().length });
    }

    const lineBuckets: Array<{ y: number; avgSize: number; runs: PdfLineRun[] }> = [];
    positionedRuns.sort((a, b) => {
      if (Math.abs(b.y - a.y) > 3) return b.y - a.y;
      return a.x - b.x;
    });

    for (const r of positionedRuns) {
      const tol = Math.max(2.5, r.fontSize * 0.45);
      const bucket = lineBuckets.find((b) => Math.abs(b.y - r.y) <= tol);
      if (bucket) {
        bucket.runs.push(r);
      } else {
        lineBuckets.push({ y: r.y, avgSize: r.fontSize, runs: [r] });
      }
    }

    const visualLines: PdfVisualLine[] = [];
    for (const bucket of lineBuckets) {
      bucket.runs.sort((a, b) => a.x - b.x);
      let rawText = '';
      const rawBoldRanges: ImportedBoldRange[] = [];
      const rawStyleRanges: TextStyleRange[] = [];
      const colorWeights = new Map<string, number>();
      let boldChars = 0;
      let italicChars = 0;
      let totalChars = 0;
      let weightedSize = 0;
      let sawNonBoldAfterBold = false;
      let leadingBoldCharsRaw = 0;
      let firstRunIsBold = false;

      for (let i = 0; i < bucket.runs.length; i++) {
        const cur = bucket.runs[i];
        const prev = bucket.runs[i - 1];
        if (i === 0) firstRunIsBold = cur.isBold;
        if (prev) {
          const gap = cur.x - (prev.x + prev.width);
          if (
            gap > Math.max(1.2, cur.fontSize * 0.18) &&
            !rawText.endsWith(' ') &&
            !cur.text.startsWith(' ')
          ) {
            rawText += ' ';
          }
        }
        const runStart = rawText.length;
        if (firstRunIsBold && !sawNonBoldAfterBold) {
          if (cur.isBold) {
            leadingBoldCharsRaw = rawText.length + cur.text.length;
          } else if (cur.text.trim().length > 0) {
            sawNonBoldAfterBold = true;
          }
        }
        rawText += cur.text;
        const runEnd = rawText.length;
        const len = cur.text.trim().length;
        if (cur.isBold && len > 0) {
          const prevRange = rawBoldRanges[rawBoldRanges.length - 1];
          if (prevRange && runStart <= prevRange.end + 1) {
            prevRange.end = runEnd;
          } else {
            rawBoldRanges.push({ start: runStart, end: runEnd });
          }
        }
        if (len > 0) {
          const st: InlineTextStyle = {};
          if (cur.isBold) st.isBold = true;
          if (cur.isItalic) st.isItalic = true;
          if (cur.color) st.color = cur.color;
          if (!isStyleEmpty(st)) {
            const prevStyle = rawStyleRanges[rawStyleRanges.length - 1];
            if (prevStyle && runStart <= prevStyle.end + 1 && stylesEqual(prevStyle.style, st)) {
              prevStyle.end = runEnd;
            } else {
              rawStyleRanges.push({ start: runStart, end: runEnd, style: st });
            }
          }
          if (cur.color) {
            colorWeights.set(cur.color, (colorWeights.get(cur.color) ?? 0) + len);
          }
        }
        totalChars += len;
        if (cur.isBold) boldChars += len;
        if (cur.isItalic) italicChars += len;
        weightedSize += cur.fontSize * Math.max(1, len);
      }

      // Normalize whitespace while keeping exact inline style offsets
      const leadingTrim = rawText.length - rawText.trimStart().length;
      const cleaned = rawText.replace(/\s+/g, ' ').trim();
      if (!cleaned) continue;

      const mapRawOffsetToClean = (rawIdx: number): number => {
        const clamped = Math.max(0, Math.min(rawText.length, rawIdx));
        let cleanIdx = 0;
        let inSpace = false;
        for (let k = leadingTrim; k < clamped; k++) {
          const isWs = /\s/.test(rawText[k]);
          if (isWs) {
            if (!inSpace && cleanIdx > 0) {
              cleanIdx++;
              inSpace = true;
            }
          } else {
            cleanIdx++;
            inSpace = false;
          }
        }
        return Math.min(cleaned.length, cleanIdx);
      };

      const inlineBoldRanges: ImportedBoldRange[] = rawBoldRanges
        .map((r) => ({ start: mapRawOffsetToClean(r.start), end: mapRawOffsetToClean(r.end) }))
        .filter((r) => r.end > r.start);

      const inlineStyleRanges: TextStyleRange[] = normalizeStyleRanges(
        rawStyleRanges
          .map((r) => ({
            start: mapRawOffsetToClean(r.start),
            end: mapRawOffsetToClean(r.end),
            style: r.style,
          }))
          .filter((r) => r.end > r.start),
        cleaned.length
      );

      let lineColor: string | undefined;
      let bestColorWeight = 0;
      for (const [hex, wt] of colorWeights.entries()) {
        if (wt > bestColorWeight && wt >= totalChars * 0.55) {
          bestColorWeight = wt;
          lineColor = hex;
        }
      }

      // Drop lone running page-number-only lines at top/bottom margins
      const isLonePageNumber = /^\d{1,4}$/.test(cleaned) || /^page\s+\d{1,4}$/i.test(cleaned);
      if (isLonePageNumber && (bucket.y < 64 || bucket.y > pageHeight - 52)) {
        continue;
      }

      const boldRatio = totalChars > 0 ? boldChars / totalChars : 0;
      const italicRatio = totalChars > 0 ? italicChars / totalChars : 0;
      const hasLeadingBoldRun =
        firstRunIsBold &&
        sawNonBoldAfterBold &&
        leadingBoldCharsRaw > 0 &&
        boldRatio < 0.78;
      const cleanLeadingLen = hasLeadingBoldRun
        ? mapRawOffsetToClean(leadingBoldCharsRaw)
        : 0;

      visualLines.push({
        y: bucket.y,
        x: bucket.runs[0].x,
        text: cleaned,
        fontSize: totalChars > 0 ? weightedSize / totalChars : bucket.avgSize,
        isBold: boldRatio >= 0.82,
        isItalic: italicRatio >= 0.82,
        textColor: lineColor,
        hasLeadingBoldRun,
        leadingBoldLen: hasLeadingBoldRun ? Math.min(cleaned.length, cleanLeadingLen) : 0,
        inlineBoldRanges: boldRatio >= 0.82 ? [{ start: 0, end: cleaned.length }] : inlineBoldRanges,
        inlineStyleRanges,
        sourcePage: p,
        pageHeight,
      });
    }

    rawLinesByPage.push(visualLines);
  }

  // Detect repeated running headers/footers appearing across 3+ PDF pages near top/bottom edges
  const repeatedEdgeCounts = new Map<string, Set<number>>();
  for (let idx = 0; idx < rawLinesByPage.length; idx++) {
    const lines = rawLinesByPage[idx];
    for (const line of lines) {
      const isEdge = line.y > line.pageHeight - 68 || line.y < 68;
      if (!isEdge) continue;
      const key = normalizeForComparison(line.text).replace(/\d+/g, '').trim();
      if (key.length < 3 || key.length > 90) continue;
      let set = repeatedEdgeCounts.get(key);
      if (!set) {
        set = new Set();
        repeatedEdgeCounts.set(key, set);
      }
      set.add(idx);
    }
  }
  const repeatedEdgeKeys = new Set<string>();
  for (const [key, pageSet] of repeatedEdgeCounts.entries()) {
    if (pageSet.size >= 3) repeatedEdgeKeys.add(key);
  }

  // Compute dominant body font size weighted by character count
  const sizeWeights = new Map<number, number>();
  for (const s of allFontSamples) {
    sizeWeights.set(s.size, (sizeWeights.get(s.size) ?? 0) + s.weight);
  }
  let bodyFontSize = 11;
  let bestWeight = -1;
  for (const [sz, wt] of sizeWeights.entries()) {
    if (wt > bestWeight) {
      bestWeight = wt;
      bodyFontSize = sz;
    }
  }

  const blocks: ImportedTextBlock[] = [];
  const boldHeadings: string[] = [];
  const subheadings: string[] = [];
  let templatePagesRemoved = 0;
  let runningHeadersRemoved = 0;
  let inlineBoldLeadInsKept = 0;
  let coloredSpansKept = 0;
  let italicSpansKept = 0;

  for (const rawLines of rawLinesByPage) {
    // Step 1: Remove repeated running headers/footers
    const edgeFiltered = rawLines.filter((line) => {
      const isEdge = line.y > line.pageHeight - 68 || line.y < 68;
      if (isEdge) {
        const key = normalizeForComparison(line.text).replace(/\d+/g, '').trim();
        if (repeatedEdgeKeys.has(key)) {
          runningHeadersRemoved++;
          return false;
        }
      }
      return true;
    });

    // Step 2: Strip template scaffolding / notes lines
    const lines = stripTemplates
      ? edgeFiltered.filter((l) => !isTemplateNoiseLine(l.text))
      : edgeFiltered;

    if (lines.length === 0) {
      if (stripTemplates && rawLines.length >= 0) templatePagesRemoved++;
      continue;
    }

    // If an entire page had mostly template noise (e.g., NOTES / DATE / TOPIC + blank lines)
    if (stripTemplates) {
      const totalCharsOnPage = lines.reduce((sum, l) => sum + l.text.length, 0);
      const isMostlyTocDump =
        lines.length <= 12 &&
        edgeFiltered.some((l) => /^(table\s+of\s+contents|contents)$/i.test(l.text.trim())) &&
        lines.every((l) => l.text.length <= 80 && /\d+$/.test(l.text.trim()));
      if (totalCharsOnPage === 0 || isMostlyTocDump) {
        templatePagesRemoved++;
        continue;
      }
    }

    let paraBuffer = '';
    let paraBoldLeadInLen = 0;
    let paraInlineBoldRanges: ImportedBoldRange[] = [];
    let paraInlineStyleRanges: TextStyleRange[] = [];
    let prevLine: PdfVisualLine | null = null;

    const appendLineToPara = (line: PdfVisualLine) => {
      let joinOffset = paraBuffer.length;
      if (paraBuffer.endsWith('-') && /^[a-z]/.test(line.text)) {
        paraBuffer = `${paraBuffer.slice(0, -1)}${line.text}`;
        joinOffset = paraBuffer.length - line.text.length;
      } else if (paraBuffer) {
        paraBuffer = `${paraBuffer} ${line.text}`;
        joinOffset = paraBuffer.length - line.text.length;
      } else {
        paraBuffer = line.text;
        joinOffset = 0;
      }
      if (line.inlineBoldRanges.length > 0 && !line.isBold) {
        for (const r of line.inlineBoldRanges) {
          paraInlineBoldRanges.push({
            start: joinOffset + r.start,
            end: joinOffset + r.end,
          });
        }
      } else if (line.isBold && line.text.length > 0) {
        paraInlineBoldRanges.push({
          start: joinOffset,
          end: joinOffset + line.text.length,
        });
      }
      if (line.inlineStyleRanges.length > 0) {
        for (const sr of line.inlineStyleRanges) {
          paraInlineStyleRanges.push({
            start: joinOffset + sr.start,
            end: joinOffset + sr.end,
            style: { ...sr.style },
          });
        }
      }
    };

    const flushPara = () => {
      const cleaned = paraBuffer.replace(/\s+/g, ' ').trim();
      if (cleaned) {
        const normStyles = normalizeStyleRanges(paraInlineStyleRanges, cleaned.length);
        for (const sr of normStyles) {
          if (sr.style.color) coloredSpansKept++;
          if (sr.style.isItalic) italicSpansKept++;
        }
        blocks.push({
          kind: 'paragraph',
          text: cleaned,
          isBold: false,
          fontSize: bodyFontSize,
          boldLeadInLen: paraBoldLeadInLen > 0 ? paraBoldLeadInLen : undefined,
          inlineBoldRanges: paraInlineBoldRanges.length > 0 ? paraInlineBoldRanges : undefined,
          inlineStyleRanges: normStyles.length > 0 ? normStyles : undefined,
          sourcePage: prevLine?.sourcePage,
        });
      }
      paraBuffer = '';
      paraBoldLeadInLen = 0;
      paraInlineBoldRanges = [];
      paraInlineStyleRanges = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nextLine = lines[i + 1] ?? null;

      // Bullet / checklist / numbered step detection (supports guides, workbooks, crafts & devotionals!)
      const isBullet = /^[•▪◦\-–*]\s+/.test(line.text) && line.text.length > 2;
      const isChecklist = /^(☐|☑|✓|\[[ xX]\])\s+/.test(line.text) && line.text.length > 2;
      const isNumberedItem =
        /^\d{1,2}[.)]\s+[A-Za-z]/.test(line.text) && line.text.length <= 180;
      const isStepLine = /^step\s+\d{1,2}\s*[:.)\-–—]\s+/i.test(line.text);
      if (isBullet || isChecklist || isNumberedItem || isStepLine) {
        flushPara();
        const bulletText =
          isChecklist || isNumberedItem || isStepLine
            ? line.text.trim()
            : `• ${line.text.replace(/^[•▪◦\-–*]\s+/, '').trim()}`;
        const prefixShift = bulletText.length - line.text.trim().length;
        const shiftedRanges = line.inlineBoldRanges
          .map((r) => ({ start: Math.max(0, r.start + prefixShift), end: Math.max(0, r.end + prefixShift) }))
          .filter((r) => r.end > r.start);
        const shiftedStyles = normalizeStyleRanges(
          line.inlineStyleRanges
            .map((r) => ({
              start: Math.max(0, r.start + prefixShift),
              end: Math.max(0, r.end + prefixShift),
              style: { ...r.style },
            }))
            .filter((r) => r.end > r.start),
          bulletText.length
        );
        for (const sr of shiftedStyles) {
          if (sr.style.color) coloredSpansKept++;
          if (sr.style.isItalic) italicSpansKept++;
        }
        blocks.push({
          kind: 'bullet',
          text: bulletText,
          isBold: line.isBold,
          isItalic: line.isItalic || undefined,
          textColor: line.textColor,
          fontSize: line.fontSize,
          inlineBoldRanges: shiftedRanges.length > 0 ? shiftedRanges : undefined,
          inlineStyleRanges: shiftedStyles.length > 0 ? shiftedStyles : undefined,
          sourcePage: line.sourcePage,
        });
        prevLine = line;
        continue;
      }

      // Case 1: Inline bold phrase at the start of a sentence (mixed bold + regular on same line)
      // NEVER treat as a chapter! Keep inside paragraph & preserve ALL inline bold/italic/color spans!
      if (line.hasLeadingBoldRun) {
        if (!paraBuffer || (prevLine && prevLine.y - line.y > Math.max(10, bodyFontSize * 1.35) * 1.3)) {
          flushPara();
          paraBoldLeadInLen = line.leadingBoldLen;
          inlineBoldLeadInsKept++;
        }
        appendLineToPara(line);
        prevLine = line;
        continue;
      }

      // Evaluate standalone bold lines STRICTLY:
      // NEVER turn arbitrary bold text, small section headers, or "Chapter X Review/Worksheet" into new chapters!
      const isChapterEyebrowOnly = /^(chapter|part)\s+([0-9]+|[ivxlcdm]+)\s*$/i.test(
        line.text.trim()
      );
      const matchesChapterRecapSection =
        /^(chapter|part)\s+([0-9]+|[ivxlcdm]+)\s+(review|summary|worksheet|recap|quiz|exercises?|checklist|wrap[\s-]?up)\b/i.test(
          line.text.trim()
        );
      const matchesStrongChapter =
        STRONG_CHAPTER_REGEX.test(line.text.trim()) && !matchesChapterRecapSection;
      const matchesNonChapterLabel = NON_CHAPTER_LABEL_REGEX.test(line.text.trim());
      const endsWithSentencePunct = /[.!?,;:]$/.test(line.text.trim());
      const wordCount = line.text.split(/\s+/).length;
      const isVeryFirstBlockOnPage1 =
        line.sourcePage === 1 && blocks.length === 0 && !paraBuffer;

      // TRUE CHAPTER: ONLY explicit Chapter/Part/Prologue/etc. headings OR the single
      // display-sized title at the very top of page 1!
      const isTrueChapterHeading =
        !matchesNonChapterLabel &&
        !matchesChapterRecapSection &&
        (line.isBold || line.fontSize >= bodyFontSize * 1.35) &&
        line.text.length <= 86 &&
        wordCount <= 14 &&
        !endsWithSentencePunct &&
        (isChapterEyebrowOnly ||
          matchesStrongChapter ||
          (isVeryFirstBlockOnPage1 && line.fontSize >= bodyFontSize * 1.24));

      // INLINE SUBHEADING: standalone short bold line or larger section title (stays ON the same page & keeps style!)
      const hasVerticalBreakBefore =
        !prevLine || prevLine.y - line.y > Math.max(10, bodyFontSize * 1.35) * 1.18;
      const isStandaloneSubheading =
        !isTrueChapterHeading &&
        (line.isBold || line.fontSize >= bodyFontSize * 1.2) &&
        line.text.length <= 84 &&
        wordCount <= 12 &&
        !endsWithSentencePunct &&
        (hasVerticalBreakBefore ||
          line.fontSize >= bodyFontSize * 1.06 ||
          matchesNonChapterLabel ||
          matchesChapterRecapSection);

      if (isTrueChapterHeading) {
        flushPara();
        const prevBlock = blocks[blocks.length - 1];
        const prevWasEyebrow =
          prevBlock &&
          prevBlock.kind === 'heading' &&
          /^(chapter|part)\s+([0-9]+|[ivxlcdm]+)\s*$/i.test(prevBlock.text.trim());
        if (
          prevBlock &&
          prevBlock.kind === 'heading' &&
          prevLine &&
          Math.abs(prevLine.y - line.y) <= line.fontSize * 2.2 &&
          (prevWasEyebrow || Math.abs(prevLine.fontSize - line.fontSize) <= 2.2)
        ) {
          prevBlock.text = prevWasEyebrow
            ? `${prevBlock.text}: ${line.text}`.replace(/\s+/g, ' ').trim()
            : `${prevBlock.text} ${line.text}`.replace(/\s+/g, ' ').trim();
          boldHeadings[boldHeadings.length - 1] = prevBlock.text;
        } else {
          blocks.push({
            kind: 'heading',
            text: line.text,
            isBold: true,
            isItalic: line.isItalic || undefined,
            textColor: line.textColor,
            fontSize: line.fontSize,
            sourcePage: line.sourcePage,
          });
          boldHeadings.push(line.text);
        }
        prevLine = line;
        continue;
      }

      if (isStandaloneSubheading) {
        flushPara();
        if (line.textColor) coloredSpansKept++;
        if (line.isItalic) italicSpansKept++;
        // Merge a wrapped 2-line subheading on tight vertical step
        const prevBlock = blocks[blocks.length - 1];
        if (
          prevBlock &&
          prevBlock.kind === 'subheading' &&
          prevLine?.isBold &&
          Math.abs(prevLine.y - line.y) <= line.fontSize * 1.65 &&
          prevBlock.text.length + line.text.length <= 88
        ) {
          prevBlock.text = `${prevBlock.text} ${line.text}`.replace(/\s+/g, ' ').trim();
          if (!prevBlock.textColor && line.textColor) prevBlock.textColor = line.textColor;
          subheadings[subheadings.length - 1] = prevBlock.text;
        } else {
          blocks.push({
            kind: 'subheading',
            text: line.text,
            isBold: true,
            isItalic: line.isItalic || undefined,
            textColor: line.textColor,
            fontSize: line.fontSize,
            inlineStyleRanges:
              line.inlineStyleRanges.length > 0 ? line.inlineStyleRanges : undefined,
            sourcePage: line.sourcePage,
          });
          subheadings.push(line.text);
        }
        prevLine = line;
        continue;
      }

      // Bold line that reads like a sentence starter or label (ends with period/colon/exclamation)
      if (line.isBold && endsWithSentencePunct && wordCount <= 14) {
        if (!paraBuffer) {
          paraBoldLeadInLen = line.text.length;
          inlineBoldLeadInsKept++;
        }
        appendLineToPara(line);
        if (nextLine && line.y - nextLine.y > Math.max(10, bodyFontSize * 1.35) * 1.5) {
          flushPara();
        }
        prevLine = line;
        continue;
      }

      // Detect normal paragraph gap
      if (prevLine && !prevLine.isBold) {
        const verticalGap = prevLine.y - line.y;
        const expectedStep = Math.max(10, bodyFontSize * 1.35);
        if (verticalGap > expectedStep * 1.48) {
          flushPara();
        }
      }

      appendLineToPara(line);
      prevLine = line;
    }

    flushPara();
  }

  const totalWords = blocks.reduce(
    (sum, b) => sum + (b.text.trim() ? b.text.trim().split(/\s+/).length : 0),
    0
  );
  const detectedContentKind = detectPdfContentKind(blocks);
  const suggestedChapterTitle =
    boldHeadings[0] || inferChapterTitleFromFileName(file.name);

  return {
    fileName: file.name,
    sourcePageCount: pdfDoc.numPages,
    totalWords,
    boldHeadings,
    subheadings,
    blocks,
    sourceBodyFontSize: bodyFontSize,
    templatePagesRemoved,
    runningHeadersRemoved,
    inlineBoldLeadInsKept,
    coloredSpansKept,
    italicSpansKept,
    detectedContentKind,
    suggestedChapterTitle,
  };
}

/**
 * Compares candidate imported pages against the user's current book pages
 * to detect duplicate content and find the exact spot to resume importing.
 */
export function analyzeDuplicatePages(
  candidatePages: BookPageItem[],
  existingPages: BookPageItem[]
): DuplicateAnalysisResult {
  const realExisting = existingPages.filter(
    (p) => p.kind !== 'title' && p.kind !== 'index' && p.kind !== 'backing'
  );

  if (realExisting.length === 0) {
    return {
      uniquePages: candidatePages,
      duplicateCount: 0,
      duplicatePreviews: [],
      resumeAfterPageId: null,
      resumeAfterPageIndex: -1,
    };
  }

  const existingMeta = realExisting.map((p, idx) => {
    const body = normalizeForComparison(p.bodyText || '');
    const title = normalizeForComparison(p.title || '');
    return {
      id: p.id,
      idx,
      norm: body,
      titleNorm: title,
      shingles: buildWordShingles(body, 3),
    };
  });

  const combinedShingles = new Set<string>();
  for (const e of existingMeta) {
    for (const sh of e.shingles) combinedShingles.add(sh);
  }

  const uniquePages: BookPageItem[] = [];
  const duplicatePreviews: string[] = [];
  let duplicateCount = 0;
  let lastMatchedExistingIdx = -1;
  let lastMatchedExistingId: string | null = null;

  for (let i = 0; i < candidatePages.length; i++) {
    const page = candidatePages[i];

    // Keep blank paired illustration pages attached to their preceding text page's decision
    if (page.kind === 'artwork' && !page.imageUrl && !(page.bodyText || '').trim()) {
      const prevWasUnique = uniquePages.length > 0 && uniquePages[uniquePages.length - 1] === candidatePages[i - 1];
      if (prevWasUnique) uniquePages.push(page);
      continue;
    }

    const candNorm = normalizeForComparison(page.bodyText || '');
    const candTitleNorm = normalizeForComparison(page.title || '');
    const candShingles = buildWordShingles(candNorm, 3);

    const overlap = computeOverlapScore(
      candNorm,
      candShingles,
      combinedShingles,
      existingMeta,
      candTitleNorm
    );

    // >= 55% shingle containment OR exact title-only match => treat as already written!
    const isDuplicate = overlap >= 0.55;
    if (isDuplicate) {
      duplicateCount++;
      const label = (page.title || page.bodyText || '').trim().slice(0, 48);
      if (label && duplicatePreviews.length < 4) duplicatePreviews.push(label);

      // Track the furthest matching page in the existing manuscript so "Resume" lands right after it
      for (const e of existingMeta) {
        if (
          (candNorm && e.norm && (e.norm === candNorm || e.norm.includes(candNorm.slice(0, 36)))) ||
          (candTitleNorm && e.titleNorm === candTitleNorm)
        ) {
          if (e.idx > lastMatchedExistingIdx) {
            lastMatchedExistingIdx = e.idx;
            lastMatchedExistingId = e.id;
          }
        }
      }
      if (!lastMatchedExistingId && realExisting.length > 0) {
        lastMatchedExistingId = realExisting[realExisting.length - 1].id;
        lastMatchedExistingIdx = realExisting.length - 1;
      }
    } else {
      uniquePages.push(page);
    }
  }

  return {
    uniquePages,
    duplicateCount,
    duplicatePreviews,
    resumeAfterPageId: lastMatchedExistingId,
    resumeAfterPageIndex: lastMatchedExistingIdx,
  };
}

/**
 * Converts paginated PDF blocks into ready-to-edit BookPageItem pages, automatically
 * tailored to BOTH the book's locked format (`regular`, `kids_story`, `kids_cutout`)
 * AND the uploaded PDF's structure (story, guide/workbook, activity/craft, devotional/journal).
 */
export function buildBookPagesFromPdf(
  blocks: ImportedTextBlock[],
  config: BookConfig,
  metrics: KdpMetrics,
  layoutMode: PdfImportLayoutMode = 'standard',
  options?: {
    chapterMode?: PdfChapterMode;
    chapterTitleOverride?: string;
    contentKind?: PdfContentKind;
    sourceBodyFontSize?: number;
  }
): BookPageItem[] {
  const chapterMode = options?.chapterMode ?? 'single_chapter';
  const prepared = applyChapterModeToBlocks(blocks, chapterMode, {
    chapterTitleOverride: options?.chapterTitleOverride,
  });
  const contentKind = options?.contentKind ?? detectPdfContentKind(prepared.blocks);

  const isCutout = config.formatType === 'kids_cutout';
  const isKidsStory = config.formatType === 'kids_story';

  const defaultFont =
    config.defaultFontFamily ?? (config.formatType === 'regular' ? 'serif' : 'sans');
  const fontSizePt = isKidsStory
    ? 12.5
    : isCutout
    ? contentKind === 'activity_craft'
      ? 11.5
      : 12
    : contentKind === 'guide_workbook'
    ? 10.75
    : 11;
  const lineHeight = isKidsStory
    ? 1.56
    : isCutout
    ? 1.5
    : contentKind === 'devotional_journal'
    ? 1.54
    : 1.48;

  // Respect the cutout scissor frame on kids_cutout books so text never crosses the cut line!
  const targetWidthIn = isCutout ? metrics.tearOutFrameWidth : metrics.safeWidth;
  const targetHeightIn = isCutout ? metrics.tearOutFrameHeight : metrics.safeHeight;

  const baseFill = isKidsStory
    ? 0.66
    : isCutout
    ? 0.72
    : contentKind === 'guide_workbook'
    ? 0.76
    : 0.78;
  const fillRatio = layoutMode === 'words_and_illustration' ? Math.min(baseFill, 0.62) : baseFill;

  const paginated = paginateTextBlocks(prepared.blocks, {
    safeWidthIn: targetWidthIn,
    safeHeightIn: targetHeightIn,
    fontSizePt,
    lineHeight,
    fontCss: getCssFontFamily(defaultFont),
    fillRatio,
    bottomReserveIn: config.showPageNumbers ? PAGE_NUMBER_RESERVE_IN : 0.08,
    sourceBodyFontSize: options?.sourceBodyFontSize,
  });

  const resolvedActivityType =
    isCutout && contentKind !== 'story'
      ? 'activity'
      : 'story';
  const resolvedCategoryLabel = (isChapterStart: boolean) => {
    if (isChapterStart) {
      return isKidsStory
        ? 'Story Start'
        : isCutout
        ? 'Activity Start'
        : contentKind === 'devotional_journal'
        ? 'Reflection Start'
        : 'Chapter Start';
    }
    if (isCutout) return contentKind === 'activity_craft' ? 'Activity Page' : 'Cutout Sheet Text';
    if (contentKind === 'guide_workbook') return 'Guide Page';
    if (contentKind === 'devotional_journal') return 'Journal Page';
    return 'Text Page';
  };

  const out: BookPageItem[] = [];
  for (const page of paginated) {
    const textPage = makeDefaultPage({
      kind: 'story_text',
      role: 'interior',
      activityType: resolvedActivityType,
      title: page.title,
      bodyText: page.bodyText,
      bodyStyleRanges: page.styleRanges.length > 0 ? page.styleRanges : undefined,
      isChapterStart: page.isChapterStart,
      category: resolvedCategoryLabel(page.isChapterStart),
      isTearOut: isCutout,
      showHeaderText: Boolean(page.title),
      typography: {
        fontFamily: defaultFont,
        bodySizePt: fontSizePt,
        titleSizePt: isKidsStory ? 19 : isCutout ? 17 : 16,
        lineHeight,
        textAlign: 'left',
        textColor: '#0f172a',
        isBold: false,
        isItalic: false,
      },
    });
    out.push(textPage);

    if (layoutMode === 'words_and_illustration') {
      const hint = page.title
        ? `Illustration for: ${page.title}`
        : `Illustration for: ${page.bodyText.slice(0, 42).trim()}${page.bodyText.length > 42 ? '…' : ''}`;
      out.push(
        makeDefaultPage({
          kind: 'artwork',
          role: 'interior',
          activityType: isCutout ? 'coloring' : 'story',
          title: '',
          caption: hint,
          category: isCutout ? 'Color & Cutout Page' : 'Illustration Page',
          isTearOut: isCutout,
          showHeaderText: false,
          scaleMode: config.hasBleed ? 'cover_bleed' : 'contain',
        })
      );
    }
  }

  return out;
}
