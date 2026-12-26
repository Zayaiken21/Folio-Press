import type { BookConfig, KdpMetrics } from './kdpSpecs';
import {
  getCssFontFamily,
  makeDefaultPage,
  PAGE_NUMBER_RESERVE_IN,
  type BookPageItem,
} from './bookModel';

export interface ImportedTextBlock {
  kind: 'heading' | 'paragraph';
  text: string;
  isBold: boolean;
  fontSize?: number;
}

export interface PdfImportParseResult {
  fileName: string;
  sourcePageCount: number;
  totalWords: number;
  boldHeadings: string[];
  blocks: ImportedTextBlock[];
}

export type PdfImportLayoutMode = 'standard' | 'words_and_illustration';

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

    // Group ellipses or repeated punctuation (e.g. "...", "?!", "!!")
    let end = i;
    while (end + 1 < text.length && (text[end + 1] === '.' || text[end + 1] === '!' || text[end + 1] === '?')) {
      end++;
    }
    const punct = text.slice(i, end + 1);

    // Skip decimal numbers like 3.5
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

    // Consume trailing closing quotes / brackets
    let after = end + 1;
    while (after < text.length && /["'”’)\]]/.test(text[after])) {
      after++;
    }

    // Must be followed by whitespace or end-of-text to end a sentence
    if (after < text.length && !/\s/.test(text[after])) {
      i = end;
      continue;
    }

    // Keep dialogue tags together: e.g. '"Yes..." he whispered.' or '"Wait!" she cried.'
    const hadClosingQuote = after > end + 1;
    if (hadClosingQuote && after < text.length) {
      let nextIdx = after;
      while (nextIdx < text.length && /\s/.test(text[nextIdx])) nextIdx++;
      if (nextIdx < text.length && /[a-z]/.test(text[nextIdx])) {
        i = end;
        continue;
      }
    }

    // Skip common abbreviations like "Mr.", "Dr.", or single-letter initials "J."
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

export function detectFontIsBold(
  fontId: string,
  resolvedFont?: { name?: string; bold?: boolean } | null
): boolean {
  if (resolvedFont?.bold) return true;
  const combined = `${fontId || ''} ${resolvedFont?.name || ''}`.trim();
  if (!combined) return false;
  return BOLD_FONT_REGEX.test(combined);
}

interface PdfLineRun {
  text: string;
  x: number;
  width: number;
  fontSize: number;
  isBold: boolean;
}

interface PdfVisualLine {
  y: number;
  x: number;
  text: string;
  fontSize: number;
  isBold: boolean;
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

  // Deterministic fallback for non-DOM tests: conservative average glyph width (~0.52em)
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
    // Measure at 72 px/in so fontSizePt maps 1:1 to px and width px == width in pt (/72 for inches)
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
  /** Fraction of safe height to comfortably fill (leaves clean breathing room). Default 0.78. */
  fillRatio?: number;
  /** Extra space reserved for bottom printed page number (in inches). */
  bottomReserveIn?: number;
}

export interface PaginatedDraftPage {
  /** Exact bold heading from PDF, OR '' if continuation / non-bold text. */
  title: string;
  bodyText: string;
  /** True ONLY when the page opens with a bold heading/chapter from the PDF. */
  isChapterStart: boolean;
}

/**
 * Flows imported blocks into balanced KDP pages:
 * - Never fills a page wall-to-wall (uses fillRatio breathing room, default 0.78).
 * - Stops cleanly at the last complete sentence that fits on the page.
 * - Carries overflow seamlessly to the next page with title: '' (empty).
 * - Only fills title when the PDF actually had a bold heading.
 */
export function paginateTextBlocks(
  blocks: ImportedTextBlock[],
  options: PaginateOptions
): PaginatedDraftPage[] {
  const fontSizePt = options.fontSizePt ?? 11;
  const lineHeight = options.lineHeight ?? 1.48;
  const fillRatio = Math.min(0.9, Math.max(0.5, options.fillRatio ?? 0.78));
  const bottomReserveIn = options.bottomReserveIn ?? PAGE_NUMBER_RESERVE_IN;
  const innerPadXIn = 0.14;
  const contentWidthIn = Math.max(1.5, options.safeWidthIn - innerPadXIn * 2);
  const rawUsableHeightIn = Math.max(1.2, options.safeHeightIn - bottomReserveIn - 0.16);
  const pageBudgetIn = rawUsableHeightIn * fillRatio;

  const lineHeightIn = (fontSizePt * lineHeight) / 72;
  const paraGapIn = lineHeightIn * 0.58;
  const headingReserveIn = 0.52;

  const measureFn = options.fontCss
    ? makeCanvasMeasurer(options.fontCss, fontSizePt)
    : undefined;

  const pages: PaginatedDraftPage[] = [];
  let curTitle = '';
  let curIsChapter = false;
  let curParagraphs: string[] = [];
  let curHeightIn = 0;

  const flushPage = () => {
    const body = curParagraphs.join('\n\n').trim();
    if (!body && !curTitle) return;
    pages.push({
      title: curTitle,
      bodyText: body,
      isChapterStart: curIsChapter,
    });
    curTitle = '';
    curIsChapter = false;
    curParagraphs = [];
    curHeightIn = 0;
  };

  for (const block of blocks) {
    const clean = block.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    if (block.kind === 'heading' && block.isBold) {
      // Only treat real bold headings as page/chapter titles
      flushPage();
      curTitle = clean;
      curIsChapter = true;
      curHeightIn = headingReserveIn;
      continue;
    }

    const sentences = splitIntoSentences(clean);
    if (sentences.length === 0) continue;

    let activePara = '';
    const commitActivePara = () => {
      if (activePara) {
        curParagraphs.push(activePara);
        activePara = '';
      }
    };

    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentence = sentences[sIdx];
      const candidatePara = activePara ? `${activePara} ${sentence}` : sentence;
      const prevLines = activePara
        ? estimateLinesForText(activePara, contentWidthIn, fontSizePt, measureFn)
        : 0;
      const nextLines = estimateLinesForText(candidatePara, contentWidthIn, fontSizePt, measureFn);
      const addedGap = activePara === '' && curParagraphs.length > 0 ? paraGapIn : 0;
      const addedHeight = (nextLines - prevLines) * lineHeightIn + addedGap;

      const hasContentOnPage = curParagraphs.length > 0 || activePara.length > 0;
      if (hasContentOnPage && curHeightIn + addedHeight > pageBudgetIn) {
        // Stop cleanly at the last complete sentence that fits, carry remainder to next page with EMPTY title!
        commitActivePara();
        flushPage();

        // Start continuation page cleanly with no title (not bold in PDF)
        activePara = sentence;
        const freshLines = estimateLinesForText(activePara, contentWidthIn, fontSizePt, measureFn);
        curHeightIn = freshLines * lineHeightIn;
      } else {
        activePara = candidatePara;
        curHeightIn += addedHeight;
      }
    }

    commitActivePara();
  }

  flushPage();
  return pages;
}

/**
 * Extracts real words, paragraph breaks, and bold headings from an uploaded PDF file
 * completely client-side inside the browser (zero server uploads).
 */
export async function parsePdfFile(file: File): Promise<PdfImportParseResult> {
  const pdfjsLib = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdfDoc = await loadingTask.promise;

  const rawLinesByPage: PdfVisualLine[][] = [];
  const allFontSamples: Array<{ size: number; weight: number }> = [];

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const positionedRuns: Array<PdfLineRun & { y: number }> = [];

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

      let resolvedFont: { name?: string; bold?: boolean } | null = null;
      try {
        if (rawItem.fontName && page.commonObjs.has(rawItem.fontName)) {
          resolvedFont = page.commonObjs.get(rawItem.fontName) as {
            name?: string;
            bold?: boolean;
          };
        }
      } catch {
        resolvedFont = null;
      }

      const isBold = detectFontIsBold(rawItem.fontName || '', resolvedFont);
      positionedRuns.push({
        text: str,
        x,
        y,
        width: rawItem.width || 0,
        fontSize,
        isBold,
      });

      allFontSamples.push({ size: Math.round(fontSize * 2) / 2, weight: str.trim().length });
    }

    // Group runs into horizontal visual lines (top of PDF page has higher Y)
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
      let text = '';
      let boldChars = 0;
      let totalChars = 0;
      let weightedSize = 0;

      for (let i = 0; i < bucket.runs.length; i++) {
        const cur = bucket.runs[i];
        const prev = bucket.runs[i - 1];
        if (prev) {
          const gap = cur.x - (prev.x + prev.width);
          if (gap > Math.max(1.2, cur.fontSize * 0.18) && !text.endsWith(' ') && !cur.text.startsWith(' ')) {
            text += ' ';
          }
        }
        text += cur.text;
        const len = cur.text.trim().length;
        totalChars += len;
        if (cur.isBold) boldChars += len;
        weightedSize += cur.fontSize * Math.max(1, len);
      }

      const cleaned = text.replace(/\s+/g, ' ').trim();
      if (!cleaned) continue;

      // Drop lone running page-number-only lines at top/bottom corners of source PDF
      const isLonePageNumber = /^\d{1,4}$/.test(cleaned) || /^page\s+\d{1,4}$/i.test(cleaned);
      if (isLonePageNumber && (bucket.y < 60 || bucket.y > (page.view?.[3] ?? 792) - 48)) {
        continue;
      }

      visualLines.push({
        y: bucket.y,
        x: bucket.runs[0].x,
        text: cleaned,
        fontSize: totalChars > 0 ? weightedSize / totalChars : bucket.avgSize,
        isBold: totalChars > 0 && boldChars / totalChars >= 0.72,
      });
    }

    rawLinesByPage.push(visualLines);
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

  for (const lines of rawLinesByPage) {
    let paraBuffer = '';
    let prevLine: PdfVisualLine | null = null;

    const flushPara = () => {
      const cleaned = paraBuffer.replace(/\s+/g, ' ').trim();
      if (cleaned) {
        blocks.push({ kind: 'paragraph', text: cleaned, isBold: false, fontSize: bodyFontSize });
      }
      paraBuffer = '';
    };

    for (const line of lines) {
      const isClearlyLargerBold = line.isBold && line.fontSize >= bodyFontSize * 1.16;
      const looksLikeBoldHeading =
        line.isBold &&
        line.text.length <= 95 &&
        !/[,;]$/.test(line.text) &&
        (isClearlyLargerBold ||
          !paraBuffer ||
          line.text.split(/\s+/).length <= 12);

      if (looksLikeBoldHeading) {
        flushPara();
        // Combine wrapped consecutive bold heading lines into one clean chapter title
        const prevBlock = blocks[blocks.length - 1];
        if (
          prevBlock &&
          prevBlock.kind === 'heading' &&
          prevLine?.isBold &&
          Math.abs(prevLine.y - line.y) <= line.fontSize * 1.9 &&
          Math.abs(prevLine.fontSize - line.fontSize) <= 1.5
        ) {
          prevBlock.text = `${prevBlock.text} ${line.text}`.replace(/\s+/g, ' ').trim();
          boldHeadings[boldHeadings.length - 1] = prevBlock.text;
        } else {
          blocks.push({
            kind: 'heading',
            text: line.text,
            isBold: true,
            fontSize: line.fontSize,
          });
          boldHeadings.push(line.text);
        }
        prevLine = line;
        continue;
      }

      if (prevLine && !prevLine.isBold) {
        const verticalGap = prevLine.y - line.y;
        const expectedStep = Math.max(10, bodyFontSize * 1.35);
        if (verticalGap > expectedStep * 1.48) {
          flushPara();
        }
      }

      if (paraBuffer.endsWith('-') && /^[a-z]/.test(line.text)) {
        paraBuffer = `${paraBuffer.slice(0, -1)}${line.text}`;
      } else {
        paraBuffer = paraBuffer ? `${paraBuffer} ${line.text}` : line.text;
      }
      prevLine = line;
    }

    flushPara();
  }

  const totalWords = blocks.reduce(
    (sum, b) => sum + (b.text.trim() ? b.text.trim().split(/\s+/).length : 0),
    0
  );

  return {
    fileName: file.name,
    sourcePageCount: pdfDoc.numPages,
    totalWords,
    boldHeadings,
    blocks,
  };
}

/**
 * Converts paginated PDF blocks into ready-to-edit BookPageItem pages.
 * In `words_and_illustration` mode, places a matching blank illustration page
 * directly after each words page so spreads alternate words & picture.
 */
export function buildBookPagesFromPdf(
  blocks: ImportedTextBlock[],
  config: BookConfig,
  metrics: KdpMetrics,
  layoutMode: PdfImportLayoutMode = 'standard'
): BookPageItem[] {
  const defaultFont =
    config.defaultFontFamily ?? (config.formatType === 'regular' ? 'serif' : 'sans');
  const fontSizePt = config.formatType === 'kids_story' ? 12 : 11;
  const lineHeight = config.formatType === 'kids_story' ? 1.52 : 1.48;

  const paginated = paginateTextBlocks(blocks, {
    safeWidthIn: metrics.safeWidth,
    safeHeightIn: metrics.safeHeight,
    fontSizePt,
    lineHeight,
    fontCss: getCssFontFamily(defaultFont),
    fillRatio: layoutMode === 'words_and_illustration' ? 0.62 : 0.78,
    bottomReserveIn: config.showPageNumbers ? PAGE_NUMBER_RESERVE_IN : 0.08,
  });

  const out: BookPageItem[] = [];
  for (const page of paginated) {
    const textPage = makeDefaultPage({
      kind: 'story_text',
      role: 'interior',
      activityType: 'story',
      title: page.title, // '' when NOT bold in PDF!
      bodyText: page.bodyText,
      isChapterStart: page.isChapterStart,
      category: page.isChapterStart ? 'Chapter Start' : 'Text Page',
      isTearOut: false,
      showHeaderText: Boolean(page.title),
      typography: {
        fontFamily: defaultFont,
        bodySizePt: fontSizePt,
        titleSizePt: config.formatType === 'kids_story' ? 18 : 16,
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
          activityType: config.formatType === 'kids_cutout' ? 'coloring' : 'story',
          title: '',
          caption: hint,
          category: 'Illustration Page',
          isTearOut: config.formatType === 'kids_cutout',
          showHeaderText: false,
          scaleMode: config.hasBleed ? 'cover_bleed' : 'contain',
        })
      );
    }
  }

  return out;
}
