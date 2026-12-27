import {
  BOOK_FORMAT_PRESETS,
  DEFAULT_BOOK_CONFIG,
  getAvailablePapers,
  getExpectedManuscriptPageCount,
  getFallbackTrimForBinding,
  getMaxPages,
  getMinPages,
  type BackDesignId,
  type BookConfig,
  type BookFormatType,
  type FontFamilyId,
  type IndexStyle,
  type KdpMetrics,
  type OverlayImageItem,
  type PageTypography,
} from './kdpSpecs';

import { isUntouchedStoryPlaceholder, type TextStyleRange } from './inlineText';

export type PageKind = 'title' | 'index' | 'artwork' | 'story_text' | 'svg_activity' | 'backing' | 'practice';

export type ActivityTemplateId =
  | 'scissor_waves'
  | 'connect_dots'
  | 'grid_draw'
  | 'bookmarks'
  | 'certificate'
  | 'tracing_abc'
  | 'coloring_mandala'
  | 'cutout_crown'
  | 'coloring_shapes';

export type ImageFitMode = 'contain' | 'cover_frame' | 'blend_trim' | 'cover_bleed';

export type PageRole = 'front_cover' | 'back_cover' | 'interior';

export type ActivityType = 'cutout' | 'coloring' | 'cutout_and_color' | 'activity' | 'story' | 'title' | 'index';

export interface BookPageItem {
  id: string;
  kind: PageKind;
  // First 2 pages in the book are front_cover and back_cover; everything else is interior
  role?: PageRole;
  // Distinguishes Cutout, Coloring, and Cut & Color pages
  activityType?: ActivityType;
  title: string;
  caption: string;
  bodyText?: string;
  /** Optional inline character-range formatting (bold, italic, size, color, spacing) overlaid on bodyText. */
  bodyStyleRanges?: TextStyleRange[];
  category: string;
  imageUrl?: string;
  imageNaturalWidth?: number;
  imageNaturalHeight?: number;
  svgTemplateId?: ActivityTemplateId;
  // Individual page cutout toggle (only applies to FRONT-side interior pages)
  isTearOut: boolean;
  // Fit mode: fit inside safe/cutout frame, fill frame, or edge-to-edge bleed
  scaleMode: ImageFitMode;
  // Manual image positioning & sizing inside the page
  imageScale: number; // 0.5 to 2.0 (default 1)
  imageOffsetX: number; // -50 to 50 (% of frame width)
  imageOffsetY: number; // -50 to 50 (% of frame height)
  imageRotation: number; // 0, 90, 180, 270
  showHeaderText: boolean;
  // When true, never draw a cutout perforation line on this page (used for clean opening pages)
  isFrontPage?: boolean;
  // Optional printed text & decorative design on the reverse (BACK) side when single-sided mode is active
  backHeading?: string;
  backText?: string;
  backDesign?: BackDesignId;
  backImageUrl?: string;
  // Per-page font & text style overrides (synced 1:1 with preview & PDF export)
  typography?: PageTypography;
  // Inline story image support for story_text pages (regular & kids story books)
  storyImageUrl?: string;
  storyImageCaption?: string;
  storyImagePosition?: 'top' | 'middle' | 'bottom';
  storyImageWidthPct?: number; // 40..100
  storyImageNaturalWidth?: number;
  storyImageNaturalHeight?: number;
  // When true on a title page, hides the mirrored Front Cover artwork (unless cleared)
  hideTitleArt?: boolean;
  // Index / Contents / Glossary configuration & chapter marker
  indexStyle?: IndexStyle;
  isChapterStart?: boolean;
  glossaryNote?: string;
  includeChaptersInIndex?: boolean;
  customIndexEntries?: CustomIndexEntry[];
  // Multiple secondary / companion overlay images on any interior page
  extraImages?: OverlayImageItem[];
}

export interface CustomIndexEntry {
  id: string;
  title: string;
  startPage: number;
  endPage: number;
  note?: string;
}

export type FontFamilyCategory =
  | 'Classic Serifs'
  | 'Modern Sans'
  | 'Display & Kids'
  | 'Handwritten & Script'
  | 'Monospace';

export interface FontFamilyOption {
  id: FontFamilyId;
  label: string;
  shortLabel: string;
  category: FontFamilyCategory;
  pdfFont: 'times' | 'helvetica' | 'courier';
  cssStack: string;
  /** Primary Google Font family name used to preload font weights before 300 DPI PDF export. */
  loadName: string;
}

export const FONT_FAMILY_OPTIONS: FontFamilyOption[] = [
  // Classic Serifs
  {
    id: 'serif',
    label: 'Classic Book Serif (EB Garamond)',
    shortLabel: 'Garamond',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"EB Garamond", "Times New Roman", Georgia, serif',
    loadName: 'EB Garamond',
  },
  {
    id: 'merriweather',
    label: 'Merriweather (Warm Editorial)',
    shortLabel: 'Merriweather',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Merriweather", Georgia, serif',
    loadName: 'Merriweather',
  },
  {
    id: 'lora',
    label: 'Lora (Literary Novel)',
    shortLabel: 'Lora',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Lora", Georgia, serif',
    loadName: 'Lora',
  },
  {
    id: 'playfair',
    label: 'Playfair Display (Luxury Cover)',
    shortLabel: 'Playfair',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Playfair Display", Georgia, serif',
    loadName: 'Playfair Display',
  },
  {
    id: 'libre_baskerville',
    label: 'Libre Baskerville (Traditional Print)',
    shortLabel: 'Baskerville',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Libre Baskerville", Georgia, serif',
    loadName: 'Libre Baskerville',
  },
  {
    id: 'crimson',
    label: 'Crimson Pro (Fine Publishing)',
    shortLabel: 'Crimson',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Crimson Pro", Georgia, serif',
    loadName: 'Crimson Pro',
  },
  {
    id: 'cormorant',
    label: 'Cormorant Garamond (Elegant Classic)',
    shortLabel: 'Cormorant',
    category: 'Classic Serifs',
    pdfFont: 'times',
    cssStack: '"Cormorant Garamond", Georgia, serif',
    loadName: 'Cormorant Garamond',
  },
  // Modern Sans
  {
    id: 'sans',
    label: 'Clean Modern Sans (Plus Jakarta)',
    shortLabel: 'Jakarta',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Plus Jakarta Sans", Helvetica, Arial, sans-serif',
    loadName: 'Plus Jakarta Sans',
  },
  {
    id: 'inter',
    label: 'Inter (Sharp Neutral)',
    shortLabel: 'Inter',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Inter", Helvetica, Arial, sans-serif',
    loadName: 'Inter',
  },
  {
    id: 'dm_sans',
    label: 'DM Sans (Friendly Editorial)',
    shortLabel: 'DM Sans',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"DM Sans", Helvetica, Arial, sans-serif',
    loadName: 'DM Sans',
  },
  {
    id: 'montserrat',
    label: 'Montserrat (Bold Title & Spine)',
    shortLabel: 'Montserrat',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Montserrat", Helvetica, Arial, sans-serif',
    loadName: 'Montserrat',
  },
  {
    id: 'oswald',
    label: 'Oswald (Tall Impact Spine)',
    shortLabel: 'Oswald',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Oswald", Helvetica, Arial, sans-serif',
    loadName: 'Oswald',
  },
  {
    id: 'nunito',
    label: 'Nunito (Soft Rounded Kids)',
    shortLabel: 'Nunito',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Nunito", Helvetica, Arial, sans-serif',
    loadName: 'Nunito',
  },
  {
    id: 'lato',
    label: 'Lato (Warm Humanist)',
    shortLabel: 'Lato',
    category: 'Modern Sans',
    pdfFont: 'helvetica',
    cssStack: '"Lato", Helvetica, Arial, sans-serif',
    loadName: 'Lato',
  },
  // Display & Kids
  {
    id: 'fredoka',
    label: 'Fredoka (Playful Kids Story)',
    shortLabel: 'Fredoka',
    category: 'Display & Kids',
    pdfFont: 'helvetica',
    cssStack: '"Fredoka", "Nunito", sans-serif',
    loadName: 'Fredoka',
  },
  {
    id: 'baloo',
    label: 'Baloo 2 (Chunky Picture Book)',
    shortLabel: 'Baloo 2',
    category: 'Display & Kids',
    pdfFont: 'helvetica',
    cssStack: '"Baloo 2", "Nunito", sans-serif',
    loadName: 'Baloo 2',
  },
  {
    id: 'abril',
    label: 'Abril Fatface (Vintage Poster)',
    shortLabel: 'Abril',
    category: 'Display & Kids',
    pdfFont: 'times',
    cssStack: '"Abril Fatface", Georgia, serif',
    loadName: 'Abril Fatface',
  },
  {
    id: 'cinzel',
    label: 'Cinzel (Regal Engraved Caps)',
    shortLabel: 'Cinzel',
    category: 'Display & Kids',
    pdfFont: 'times',
    cssStack: '"Cinzel", Georgia, serif',
    loadName: 'Cinzel',
  },
  // Handwritten & Script
  {
    id: 'caveat',
    label: 'Caveat (Handwritten Journal)',
    shortLabel: 'Caveat',
    category: 'Handwritten & Script',
    pdfFont: 'times',
    cssStack: '"Caveat", cursive',
    loadName: 'Caveat',
  },
  {
    id: 'dancing',
    label: 'Dancing Script (Flowing Cursive)',
    shortLabel: 'Dancing',
    category: 'Handwritten & Script',
    pdfFont: 'times',
    cssStack: '"Dancing Script", cursive',
    loadName: 'Dancing Script',
  },
  {
    id: 'pacifico',
    label: 'Pacifico (Retro Brush Script)',
    shortLabel: 'Pacifico',
    category: 'Handwritten & Script',
    pdfFont: 'times',
    cssStack: '"Pacifico", cursive',
    loadName: 'Pacifico',
  },
  // Monospace
  {
    id: 'mono',
    label: 'Typewriter Mono (JetBrains)',
    shortLabel: 'Mono',
    category: 'Monospace',
    pdfFont: 'courier',
    cssStack: '"JetBrains Mono", "Courier New", monospace',
    loadName: 'JetBrains Mono',
  },
];

export const FONT_FAMILY_GROUPS: Array<{
  category: FontFamilyCategory;
  options: FontFamilyOption[];
}> = (
  [
    'Classic Serifs',
    'Modern Sans',
    'Display & Kids',
    'Handwritten & Script',
    'Monospace',
  ] as FontFamilyCategory[]
).map((category) => ({
  category,
  options: FONT_FAMILY_OPTIONS.filter((f) => f.category === category),
}));

export const TEXT_COLOR_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#0f172a', label: 'Ink Black' },
  { hex: '#334155', label: 'Slate Gray' },
  { hex: '#1e3a8a', label: 'Story Navy' },
  { hex: '#7c2d12', label: 'Warm Sepia' },
  { hex: '#065f46', label: 'Forest Green' },
  { hex: '#6b21a8', label: 'Plum' },
];

export function getPdfFontFamily(font?: FontFamilyId): 'times' | 'helvetica' | 'courier' {
  if (font === ('times' as unknown as FontFamilyId)) return 'times';
  return FONT_FAMILY_OPTIONS.find((f) => f.id === (font ?? 'sans'))?.pdfFont ?? 'helvetica';
}

export function getCssFontFamily(font?: FontFamilyId): string {
  return (
    FONT_FAMILY_OPTIONS.find((f) => f.id === (font ?? 'sans'))?.cssStack ??
    FONT_FAMILY_OPTIONS.find((f) => f.id === 'sans')!.cssStack
  );
}

export function getFontLoadName(font?: FontFamilyId): string {
  return (
    FONT_FAMILY_OPTIONS.find((f) => f.id === (font ?? 'sans'))?.loadName ??
    'Plus Jakarta Sans'
  );
}

export function hexToRgbTuple(hex?: string): [number, number, number] {
  const cleaned = (hex || '#0f172a').replace('#', '').trim();
  if (cleaned.length !== 6) return [15, 23, 42];
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [15, 23, 42];
  return [r, g, b];
}

/**
 * Formats an author string as "By <Author>" without duplicating a leading "By ".
 * Returns empty string when blank so callers can omit empty lines cleanly.
 */
export function formatAuthorByline(author?: string): string {
  const trimmed = (author ?? '').trim();
  if (!trimmed) return '';
  const stripped = trimmed.replace(/^by\s+/i, '');
  return stripped ? `By ${stripped}` : '';
}

/**
 * Resolves the artwork displayed on an interior Title Page (1:1 in preview & PDF export).
 * Prefers a per-page override (`page.imageUrl`), then mirrors the book's Front Cover image.
 */
export function resolveTitlePageArtUrl(
  page: Pick<BookPageItem, 'imageUrl' | 'hideTitleArt'>,
  config: Pick<BookConfig, 'coverImageUrl' | 'coverDesigner'>
): string | undefined {
  if (page.hideTitleArt) return undefined;
  if (page.imageUrl) return page.imageUrl;
  const frontOverride = config.coverDesigner?.frontImage?.url;
  if (frontOverride === '') return undefined;
  return frontOverride || config.coverImageUrl || undefined;
}

export interface ComputedIndexEntry {
  pageId: string;
  title: string;
  startPage: number;
  endPage: number;
  rangeLabel: string;
  note: string;
  isExplicit: boolean;
  isCustom?: boolean;
}

export function formatPageRangeLabel(startPage: number, endPage?: number): string {
  const s = Math.max(1, Math.round(startPage));
  const e = endPage !== undefined ? Math.max(s, Math.round(endPage)) : s;
  return e > s ? `pg ${s}–${e}` : `pg ${s}`;
}

export function getBookFormatGuidance(formatType: BookConfig['formatType']): string {
  if (formatType === 'regular') {
    return 'Regular book: printed page numbers + Contents on Page 2 + big bold chapter openers + small running headers on pages after each chapter.';
  }
  if (formatType === 'kids_story') {
    return 'Story book: printed page numbers + Contents/Index on Page 2 + big bold chapter openers + small running headers on continuation pages.';
  }
  return 'Cutout book: printed page numbers safely inside bottom margins. Chapter headers stay off unless you add chapters below.';
}

export const INDEX_STYLE_OPTIONS: Array<{
  id: IndexStyle;
  label: string;
  heading: string;
}> = [
  { id: 'contents', label: 'Table of Contents', heading: 'Contents' },
  { id: 'index', label: 'Index', heading: 'Index' },
  { id: 'glossary', label: 'Glossary', heading: 'Glossary' },
];

export function getDefaultIndexHeading(style?: IndexStyle): string {
  return INDEX_STYLE_OPTIONS.find((o) => o.id === (style ?? 'contents'))?.heading ?? 'Contents';
}

export function getEligibleChapterPages(sequence: RenderedSpreadPage[]): Array<{
  pageId: string;
  pageNumber: number;
  title: string;
  isChapterStart: boolean;
}> {
  const seen = new Set<string>();
  const out: Array<{ pageId: string; pageNumber: number; title: string; isChapterStart: boolean }> = [];
  for (const s of sequence) {
    if (s.isAutoInsertedBacking) continue;
    if (s.item.kind === 'title' || s.item.kind === 'index' || s.item.kind === 'backing') continue;
    if (seen.has(s.item.id)) continue;
    seen.add(s.item.id);
    out.push({
      pageId: s.item.id,
      pageNumber: s.pageNumber,
      title: (s.item.title || `Page ${s.pageNumber}`).trim(),
      isChapterStart: Boolean(s.item.isChapterStart),
    });
  }
  return out;
}

const CHAPTER_TITLE_REGEX = /^(chapter|ch\.?|part|section|story|act|prologue|epilogue|unit|lesson|introduction|intro|conclusion)\b/i;

/**
 * Computes live chapter/section start pages straight from the rendered PDF page sequence.
 * Example: Chapter 1 on p.3, Chapter 2 on p.10 -> "pg 3", "pg 10".
 */
export function computeIndexEntries(sequence: RenderedSpreadPage[]): ComputedIndexEntry[] {
  const contentPages = sequence.filter(
    (s) =>
      !s.isAutoInsertedBacking &&
      s.item.kind !== 'title' &&
      s.item.kind !== 'index' &&
      s.item.kind !== 'backing'
  );
  if (contentPages.length === 0) return [];

  const explicitStarts = contentPages.filter((s) => s.item.isChapterStart);
  const isExplicit = explicitStarts.length > 0;
  let starts = explicitStarts;

  if (!isExplicit) {
    const regexMatches = contentPages.filter((s) => CHAPTER_TITLE_REGEX.test((s.item.title || '').trim()));
    starts = regexMatches.length > 0 ? regexMatches : [contentPages[0]];
  }

  // Deduplicate by item.id preserving page order
  const dedupedStarts: RenderedSpreadPage[] = [];
  const seenIds = new Set<string>();
  for (const s of starts) {
    if (seenIds.has(s.item.id)) continue;
    seenIds.add(s.item.id);
    dedupedStarts.push(s);
  }

  return dedupedStarts.map((startEntry, idx) => {
    const startPage = startEntry.pageNumber;
    const nextStart = dedupedStarts[idx + 1];
    let endPage = startPage;
    for (const cp of contentPages) {
      if (cp.pageNumber < startPage) continue;
      if (nextStart && cp.pageNumber >= nextStart.pageNumber) break;
      endPage = Math.max(endPage, cp.pageNumber);
    }
    const rangeLabel = formatPageRangeLabel(startPage, endPage);
    return {
      pageId: startEntry.item.id,
      title: (startEntry.item.title || `Section ${idx + 1}`).trim(),
      startPage,
      endPage,
      rangeLabel,
      note: (startEntry.item.glossaryNote || startEntry.item.caption || '').trim(),
      isExplicit,
      isCustom: false,
    };
  });
}

/**
 * Unified row list for Contents / Index / Glossary pages (preview + PDF 1:1).
 * Combines live auto-calculated chapter start pages (unless turned off on that page)
 * with any custom Index / Glossary entries assigned to exact pages.
 */
export function computeAllIndexRows(
  indexPage: BookPageItem | null | undefined,
  sequence: RenderedSpreadPage[]
): ComputedIndexEntry[] {
  const includeChapters = indexPage?.includeChaptersInIndex !== false;
  const chapterRows = includeChapters ? computeIndexEntries(sequence) : [];

  const maxPageNum = Math.max(
    1,
    sequence.length > 0 ? sequence[sequence.length - 1].pageNumber : 1
  );

  const customRows: ComputedIndexEntry[] = (indexPage?.customIndexEntries ?? [])
    .filter((entry) => entry && typeof entry.title === 'string')
    .map((entry, idx) => {
      const startPage = Math.max(1, Math.min(maxPageNum, Math.round(entry.startPage || 1)));
      const endPage = Math.max(startPage, Math.min(maxPageNum, Math.round(entry.endPage || startPage)));
      return {
        pageId: entry.id || `custom-idx-${idx}`,
        title: entry.title.trim() || `Entry ${idx + 1}`,
        startPage,
        endPage,
        rangeLabel: formatPageRangeLabel(startPage, endPage),
        note: (entry.note || '').trim(),
        isExplicit: true,
        isCustom: true,
      };
    });

  return [...chapterRows, ...customRows].sort((a, b) => {
    if (a.startPage !== b.startPage) return a.startPage - b.startPage;
    if (Boolean(a.isCustom) !== Boolean(b.isCustom)) return a.isCustom ? 1 : -1;
    return a.endPage - b.endPage;
  });
}

export interface ActiveChapterContext {
  entry: ComputedIndexEntry;
  isStartPage: boolean;
}

/**
 * Resolves which chapter/section a rendered page belongs to using the same
 * live index calculation as the Contents/Index page.
 */
export function resolveActiveChapterForPage(
  page: RenderedSpreadPage,
  sequence: RenderedSpreadPage[]
): ActiveChapterContext | null {
  if (
    sequence.length === 0 ||
    page.isAutoInsertedBacking ||
    page.item.kind === 'title' ||
    page.item.kind === 'index' ||
    page.item.kind === 'backing'
  ) {
    return null;
  }
  const entries = computeIndexEntries(sequence);
  if (entries.length === 0) return null;
  const match = entries.find(
    (e) => page.pageNumber >= e.startPage && page.pageNumber <= e.endPage
  );
  if (!match) return null;
  return {
    entry: match,
    isStartPage: page.pageNumber === match.startPage || page.item.id === match.pageId,
  };
}

/**
 * Returns the subtle small running header title to display at the top of
 * continuation pages AFTER a chapter's opening page (never big & bold on every page).
 * On cutout/activity books, only shows when chapters are explicitly marked.
 */
export function getRunningChapterHeaderText(
  page: RenderedSpreadPage,
  config: BookConfig,
  sequence: RenderedSpreadPage[],
  allowHeaders = true
): string | null {
  if (!allowHeaders) return null;
  const ctx = resolveActiveChapterForPage(page, sequence);
  if (!ctx || ctx.isStartPage) return null;
  if (config.formatType === 'kids_cutout' && !ctx.entry.isExplicit) return null;
  const title = ctx.entry.title.trim();
  return title || null;
}

/**
 * True when a continuation page repeats its parent chapter title verbatim
 * without starting a new chapter — prevents giant bold duplicate headings
 * on every page after a chapter opener.
 */
export function isDuplicateChapterHeading(
  page: RenderedSpreadPage,
  ctx: ActiveChapterContext | null
): boolean {
  if (!ctx || ctx.isStartPage || page.item.isChapterStart) return false;
  const pageTitle = (page.item.title || '').trim().toLowerCase();
  const chapterTitle = ctx.entry.title.trim().toLowerCase();
  return Boolean(pageTitle && chapterTitle && pageTitle === chapterTitle);
}

/**
 * Inserts an Index / Contents / Glossary page cleanly right after Page 1 (Title Page).
 * If one already exists, keeps it and updates its style.
 */
export function insertOrUpdateIndexPage(
  pages: BookPageItem[],
  style: IndexStyle
): BookPageItem[] {
  const existingIdx = pages.findIndex((p) => p.kind === 'index');
  if (existingIdx >= 0) {
    const copy = [...pages];
    copy[existingIdx] = {
      ...copy[existingIdx],
      indexStyle: style,
      title: getDefaultIndexHeading(style),
    };
    return copy;
  }
  const indexPage = makeDefaultPage({
    id: `page-index-${Date.now()}`,
    kind: 'index',
    role: 'interior',
    activityType: 'index',
    indexStyle: style,
    title: getDefaultIndexHeading(style),
    caption: '',
    category: 'Front Matter',
    isTearOut: false,
    isFrontPage: true,
    scaleMode: 'contain',
    showHeaderText: false,
  });
  const titleIdx = pages.findIndex((p) => p.kind === 'title');
  const insertAt = titleIdx >= 0 ? titleIdx + 1 : 0;
  const copy = [...pages];
  copy.splice(insertAt, 0, indexPage);
  return copy;
}

export function resolvePageTypography(
  page: BookPageItem,
  config: BookConfig
): Required<PageTypography> {
  const fallbackFamily: FontFamilyId =
    config.defaultFontFamily ?? (config.formatType === 'regular' ? 'serif' : 'sans');
  const t = page.typography;
  return {
    fontFamily: t?.fontFamily ?? fallbackFamily,
    titleSizePt: t?.titleSizePt ?? (page.kind === 'title' ? 26 : page.kind === 'index' ? 22 : page.kind === 'story_text' ? 20 : 10),
    bodySizePt: t?.bodySizePt ?? (page.kind === 'story_text' ? 11.5 : page.kind === 'index' ? 11 : page.kind === 'backing' ? 13.5 : 9),
    textAlign: t?.textAlign ?? (page.kind === 'story_text' ? 'left' : page.kind === 'index' ? 'left' : 'center'),
    textColor: t?.textColor ?? '#0f172a',
    isBold: t?.isBold ?? false,
    isItalic: t?.isItalic ?? false,
    lineHeight: t?.lineHeight ?? 1.45,
    letterSpacingEm: t?.letterSpacingEm ?? 0,
  };
}

export const BACK_DESIGN_OPTIONS: Array<{
  id: BackDesignId;
  label: string;
  shortDesc: string;
}> = [
  { id: 'frame_note', label: 'Artist Keepsake Card', shortDesc: 'Decorative frame with Created By / Date lines' },
  { id: 'stars', label: 'Starry Keepsake Pattern', shortDesc: 'Gentle outline stars inside a clean border' },
  { id: 'polka', label: 'Soft Polka Dots', shortDesc: 'Minimal print-safe dot pattern' },
  { id: 'hearts', label: 'Outline Hearts Pattern', shortDesc: 'Sweet repeating hearts for gift cutouts' },
  { id: 'grid', label: 'Craft Sketch Grid', shortDesc: 'Subtle square grid for notes & doodles' },
  { id: 'rays', label: 'Sunburst Emblem Frame', shortDesc: 'Soft corner rays around a clean center badge' },
  { id: 'custom_image', label: 'Custom Back Image', shortDesc: 'Upload your own back-side artwork for this sheet' },
  { id: 'blank', label: 'Blank White (Bleed Guard)', shortDesc: 'Pure white reverse side for heavy markers' },
];

export function getBackDesignLabel(id: BackDesignId | undefined): string {
  return BACK_DESIGN_OPTIONS.find((o) => o.id === (id ?? 'blank'))?.label ?? 'Blank White';
}

export function buildBackDesignSvgMarkup(designId: BackDesignId): string {
  const stroke = '#cbd5e1';
  const accent = '#94a3b8';

  switch (designId) {
    case 'frame_note':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect x="24" y="24" width="552" height="752" rx="22" stroke="${accent}" stroke-width="2.5" stroke-dasharray="10 8"/>
        <rect x="40" y="40" width="520" height="720" rx="14" stroke="${stroke}" stroke-width="1.5"/>
        <circle cx="300" cy="116" r="24" stroke="${accent}" stroke-width="2"/>
        <path d="M300 98 L305 110 L318 111 L308 119 L311 132 L300 125 L289 132 L292 119 L282 111 L295 110 Z" stroke="${accent}" stroke-width="1.6" fill="none"/>
        <text x="300" y="182" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700" letter-spacing="2" fill="#475569">MY CUT-OUT CREATION</text>
        <line x1="150" y1="204" x2="450" y2="204" stroke="${stroke}" stroke-width="1.5"/>
        <text x="90" y="542" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" letter-spacing="1.2" fill="#64748b">CREATED BY</text>
        <line x1="90" y1="576" x2="510" y2="576" stroke="${accent}" stroke-width="1.5"/>
        <text x="90" y="628" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" letter-spacing="1.2" fill="#64748b">DATE</text>
        <line x1="90" y1="662" x2="280" y2="662" stroke="${accent}" stroke-width="1.5"/>
        <text x="320" y="628" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="600" letter-spacing="1.2" fill="#64748b">FAVORITE COLOR</text>
        <line x1="320" y1="662" x2="510" y2="662" stroke="${accent}" stroke-width="1.5"/>
        <text x="300" y="726" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11" letter-spacing="1.5" fill="#94a3b8">COLOR FRONT · CUT OUT &amp; DISPLAY</text>
      </svg>`;

    case 'stars': {
      const stars: string[] = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = 74 + c * 90 + (r % 2 === 1 ? 26 : 0);
          const cy = 84 + r * 88;
          if (cx > 540 || cy > 740) continue;
          const sz = (r + c) % 3 === 0 ? 15 : 10;
          const pts = Array.from({ length: 10 }, (_, k) => {
            const ang = (k * Math.PI) / 5 - Math.PI / 2;
            const rad = k % 2 === 0 ? sz : sz * 0.45;
            return `${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`;
          }).join(' ');
          stars.push(`<polygon points="${pts}" stroke="${accent}" stroke-width="1.6" fill="none"/>`);
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect x="24" y="24" width="552" height="752" rx="18" stroke="${accent}" stroke-width="2"/>
        ${stars.join('')}
      </svg>`;
    }

    case 'polka': {
      const dots: string[] = [];
      for (let r = 0; r < 11; r++) {
        for (let c = 0; c < 8; c++) {
          const cx = 64 + c * 68 + (r % 2 === 1 ? 20 : 0);
          const cy = 68 + r * 66;
          if (cx > 552 || cy > 750) continue;
          dots.push(`<circle cx="${cx}" cy="${cy}" r="7.5" stroke="${accent}" stroke-width="1.5" fill="none"/>`);
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect x="24" y="24" width="552" height="752" rx="18" stroke="${accent}" stroke-width="2"/>
        ${dots.join('')}
      </svg>`;
    }

    case 'hearts': {
      const hearts: string[] = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = 74 + c * 90 + (r % 2 === 1 ? 22 : 0);
          const cy = 88 + r * 86;
          if (cx > 540 || cy > 736) continue;
          hearts.push(`<path d="M${cx} ${cy + 12} C${cx - 16} ${cy} ${cx - 18} ${cy - 14} ${cx - 7} ${cy - 14} C${cx - 2} ${cy - 14} ${cx} ${cy - 9} ${cx} ${cy - 9} C${cx} ${cy - 9} ${cx + 2} ${cy - 14} ${cx + 7} ${cy - 14} C${cx + 18} ${cy - 14} ${cx + 16} ${cy} ${cx} ${cy + 12} Z" stroke="${accent}" stroke-width="1.6" fill="none"/>`);
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect x="24" y="24" width="552" height="752" rx="18" stroke="${accent}" stroke-width="2"/>
        ${hearts.join('')}
      </svg>`;
    }

    case 'grid': {
      const lines: string[] = [];
      for (let x = 60; x <= 540; x += 32) {
        lines.push(`<line x1="${x}" y1="60" x2="${x}" y2="740" stroke="${stroke}" stroke-width="1"/>`);
      }
      for (let y = 60; y <= 740; y += 32) {
        lines.push(`<line x1="60" y1="${y}" x2="540" y2="${y}" stroke="${stroke}" stroke-width="1"/>`);
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect x="28" y="28" width="544" height="744" rx="14" stroke="${accent}" stroke-width="2"/>
        ${lines.join('')}
        <text x="300" y="762" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" letter-spacing="1.5" fill="#94a3b8">DOODLE &amp; NOTE GRID</text>
      </svg>`;
    }

    case 'rays': {
      const rays: string[] = [];
      for (let i = 0; i < 24; i++) {
        const ang = (i * 2 * Math.PI) / 24;
        const x1 = 300 + Math.cos(ang) * 110;
        const y1 = 400 + Math.sin(ang) * 110;
        const x2 = 300 + Math.cos(ang) * 420;
        const y2 = 400 + Math.sin(ang) * 420;
        rays.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="1.5"/>`);
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <defs><clipPath id="rayClip"><rect x="28" y="28" width="544" height="744" rx="20"/></clipPath></defs>
        <g clip-path="url(#rayClip)">${rays.join('')}</g>
        <rect x="28" y="28" width="544" height="744" rx="20" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="300" cy="400" r="108" stroke="${accent}" stroke-width="2.2" fill="#ffffff"/>
        <circle cx="300" cy="400" r="94" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="6 5" fill="none"/>
      </svg>`;
    }

    default:
      return '';
  }
}

export interface PageBoxIn {
  isRecto: boolean;
  isFrontSide: boolean;
  isFrontOpeningPage: boolean;
  showCutoutFrame: boolean;
  isSingleEdge: boolean;
  cutOnRightEdge: boolean;
  leftMargin: number;
  rightMargin: number;
  minLeft: number;
  minRight: number;
  minTop: number;
  minBottom: number;
  tearLeft: number;
  tearRight: number;
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  cutLineX: number;
  cutLineTop: number;
  cutLineBottom: number;
  scissorSize: number;
  scissorY: number;
  perfStartY: number;
  hasHangFrame: boolean;
  hangFrameX: number;
  hangFrameY: number;
  hangFrameW: number;
  hangFrameH: number;
  hangLabelText: string;
  pageNumberReserve: number;
  pageNumberY: number;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  renderHeader: boolean;
  renderCutoutCaption: boolean;
  hasStoryCaption: boolean;
  isFullBleed: boolean;
  isBlendTrim: boolean;
}

export function isPageOnFrontSide(
  side: 'recto' | 'verso',
  readingDirection: 'ltr' | 'rtl' = 'ltr'
): boolean {
  return readingDirection === 'ltr' ? side === 'recto' : side === 'verso';
}

export function isReservedBarcodeLeaf(page: RenderedSpreadPage | undefined | null): boolean {
  if (!page) return false;
  return page.item.id.startsWith('ms-barcode-blank-');
}

export function shouldShowCutoutLine(
  page: RenderedSpreadPage,
  config: BookConfig
): boolean {
  if (config.formatType !== 'kids_cutout') return false;
  if (page.item.role === 'front_cover' || page.item.role === 'back_cover') return false;
  if (
    page.item.kind === 'backing' ||
    page.item.kind === 'title' ||
    page.item.kind === 'index' ||
    page.item.kind === 'story_text'
  ) {
    return false;
  }
  if (page.item.isFrontPage) return false;
  if (!page.item.isTearOut) return false;
  // CRITICAL: NEVER draw cutout line on BACK pages — strictly FRONT side only!
  // Covers live strictly in Book Specs now, so interior Page 1 & 2 (and coloring pages) CAN be cut in cutout books.
  return isPageOnFrontSide(page.side, config.readingDirection);
}

/**
 * Unified vertical reserve (in inches) kept clear above printed page numbers
 * across ALL book types (kids_cutout, kids_story, regular) in preview, PDF export, and PDF import.
 * Ensures a clean ~0.14"+ visual gap above the 9pt running page number.
 */
export const PAGE_NUMBER_RESERVE_IN = 0.34;

export interface TitleArtBoxIn {
  /** Safe legal bounds strictly inside KDP G201834260 minimums (zero bleed, +0.02" safety cushion). */
  areaX: number;
  areaY: number;
  areaW: number;
  areaH: number;
  /** Artwork frame rectangle (equals area except kids_cutout reserves space below for "This book belongs to"). */
  artX: number;
  artY: number;
  artW: number;
  artH: number;
  /** Optional "This book belongs to" box rectangle for kids_cutout books. */
  belongsBox: { x: number; y: number; w: number; h: number } | null;
}

/**
 * Shared 1:1 bounding box for Page 1's non-bleed framed cover artwork.
 * Expands up to KDP's official minimum safe margins (+0.02" preflight cushion)
 * so the cover looks bold and generous without bleeding a single pixel.
 */
export function computeTitleArtBoxIn(
  isRecto: boolean,
  config: BookConfig,
  metrics: KdpMetrics
): TitleArtBoxIn {
  const safetyCushion = 0.02;
  const kdpOuterFloor = (config.hasBleed ? 0.5 : 0.25) + safetyCushion;
  const kdpGutterFloor = metrics.minInsideGutter + safetyCushion;

  const left = isRecto ? kdpGutterFloor : kdpOuterFloor;
  const right = isRecto ? kdpOuterFloor : kdpGutterFloor;
  const top = kdpOuterFloor;
  const bottom = kdpOuterFloor;

  const areaX = left;
  const areaY = top;
  const areaW = Math.max(1, metrics.pdfWidth - left - right);
  const areaH = Math.max(1, metrics.pdfHeight - top - bottom);

  const isCutoutTitle = config.formatType === 'kids_cutout';
  if (!isCutoutTitle) {
    return {
      areaX,
      areaY,
      areaW,
      areaH,
      artX: areaX,
      artY: areaY,
      artW: areaW,
      artH: areaH,
      belongsBox: null,
    };
  }

  const gapIn = 0.14;
  const boxH = Math.min(0.84, areaH * 0.13);
  const boxW = Math.min(4.8, areaW * 0.92);
  const boxX = areaX + (areaW - boxW) / 2;
  const boxY = areaY + areaH - boxH;
  const artH = Math.max(1.2, areaH - boxH - gapIn);

  return {
    areaX,
    areaY,
    areaW,
    areaH,
    artX: areaX,
    artY: areaY,
    artW: areaW,
    artH,
    belongsBox: { x: boxX, y: boxY, w: boxW, h: boxH },
  };
}

/**
 * Single source of truth for BOTH PageSheet.tsx (browser preview) and pdfExport.ts (jsPDF export).
 * Guarantees 1:1 margin & bounding-box parity so images NEVER grow bigger than preview margins.
 */
export function computePageBoxIn(
  page: RenderedSpreadPage,
  config: BookConfig,
  metrics: KdpMetrics,
  opts: { allowHeaders?: boolean } = {}
): PageBoxIn {
  const allowHeaders = opts.allowHeaders ?? true;
  const isRecto = page.side === 'recto';
  const isFrontSide = isPageOnFrontSide(page.side, config.readingDirection);
  const isFrontOpeningPage =
    page.item.kind === 'title' ||
    page.item.kind === 'index' ||
    Boolean(page.item.isFrontPage) ||
    page.item.role === 'front_cover' ||
    page.item.role === 'back_cover';
  const showCutoutFrame = shouldShowCutoutLine(page, config);

  const cutLineMode = config.cutLineMode ?? 'single_edge';
  const showHeaderLabels = config.showHeaderLabels ?? false;

  const leftMargin = isRecto ? metrics.effectiveInsideMargin : metrics.outsideMargin;
  const rightMargin = isRecto ? metrics.outsideMargin : metrics.effectiveInsideMargin;
  const minLeft = isRecto ? metrics.effectiveInsideMargin : metrics.minOuterMargin;
  const minRight = isRecto ? metrics.minOuterMargin : metrics.effectiveInsideMargin;
  const minTop = metrics.minOuterMargin;
  const minBottom = metrics.minOuterMargin;

  const tearLeft = isRecto ? metrics.tearOutGutterEdge : metrics.outsideMargin;
  const tearRight = isRecto ? metrics.outsideMargin : metrics.tearOutGutterEdge;

  const frameX = showCutoutFrame ? tearLeft : leftMargin;
  const frameY = metrics.topMargin;
  const frameW = Math.max(
    0.5,
    metrics.pdfWidth - (showCutoutFrame ? tearLeft + tearRight : leftMargin + rightMargin)
  );
  const frameH = Math.max(0.5, metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin);

  const isSingleEdge = showCutoutFrame && config.showCutLine && cutLineMode === 'single_edge';
  const cutOnRightEdge = !isRecto;

  // Shared cut-line & scissor geometry clamped strictly inside KDP safe bounds (1:1 preview + PDF).
  // Perforation runs CONTINUOUSLY from cutLineTop all the way to cutLineBottom so scissors NEVER leave an uncut tab.
  const scissorSize = 0.16;
  const rawCutLineX = cutOnRightEdge ? frameX + frameW : frameX;
  const minSafeLineX = minLeft + scissorSize * 0.55 + 0.02;
  const maxSafeLineX = metrics.pdfWidth - minRight - scissorSize * 0.55 - 0.02;
  const cutLineX = Math.max(minSafeLineX, Math.min(maxSafeLineX, rawCutLineX));
  const cutLineTop = Math.max(minTop + 0.02, frameY);
  const cutLineBottom = Math.min(metrics.pdfHeight - minBottom - 0.02, frameY + frameH);
  // Sit scissor pivot cleanly ON the cut line near the top edge without crossing past cutLineX
  const scissorY = Math.min(cutLineBottom - scissorSize * 0.6, cutLineTop + scissorSize * 0.52);
  const perfStartY = cutLineTop;

  // Unified safe reserve strictly above printed page numbers across ALL book types
  // (kids_cutout, kids_story, regular) so words, captions, images, and practice lines never collide with numbers.
  const showsPageNumber =
    config.showPageNumbers &&
    page.item.kind !== 'title' &&
    page.item.kind !== 'index' &&
    page.item.kind !== 'backing';
  const pageNumberReserve = showsPageNumber ? PAGE_NUMBER_RESERVE_IN : 0;
  const pageNumberY = Math.min(
    metrics.pdfHeight - minBottom - 0.06,
    frameY + frameH - 0.06
  );

  const renderHeader =
    allowHeaders && showCutoutFrame && showHeaderLabels && Boolean(page.item.title?.trim());
  const renderCutoutCaption =
    allowHeaders && showCutoutFrame && showHeaderLabels && Boolean(page.item.caption?.trim());
  const hasStoryCaption =
    allowHeaders && config.formatType === 'kids_story' && Boolean(page.item.caption?.trim());

  const isFullBleed = page.item.scaleMode === 'cover_bleed' && config.hasBleed;
  // Blend-trim stays strictly inside safe margins (never expands beyond KDP required margins!)
  const isBlendTrim = page.item.scaleMode === 'blend_trim';

  // Dual-layer cutout: outer book cut line + inner picture hang-frame cutout with measured dimensions
  const hasHangFrame =
    showCutoutFrame &&
    config.showCutLine &&
    cutLineMode !== 'none' &&
    Boolean(config.showHangFrame ?? true) &&
    !isFullBleed &&
    page.item.kind !== 'practice';

  const headerReserve = showCutoutFrame ? (renderHeader ? 0.42 : 0.06) : 0;
  const cutoutCaptionReserve = showCutoutFrame && renderCutoutCaption ? 0.34 : 0;
  const storyCaptionReserve = !showCutoutFrame && hasStoryCaption ? 0.34 : 0;
  const footerReserve = showsPageNumber
    ? pageNumberReserve + cutoutCaptionReserve + storyCaptionReserve
    : Math.max(
        showCutoutFrame ? (renderCutoutCaption ? 0.38 : 0.06) : 0,
        storyCaptionReserve
      );

  const hangClearance = Math.min(0.45, Math.max(0.14, config.hangFrameMargin ?? 0.22));
  const hangGapLeft = isSingleEdge && !cutOnRightEdge ? hangClearance + 0.12 : hangClearance;
  const hangGapRight = isSingleEdge && cutOnRightEdge ? hangClearance + 0.12 : hangClearance;
  const hangGapTop = Math.max(hangClearance, headerReserve + 0.04);
  const hangGapBottom = Math.max(hangClearance, footerReserve + 0.14);

  const rawHangX = (isSingleEdge && !cutOnRightEdge ? cutLineX : frameX) + hangGapLeft;
  const rawHangRight = (isSingleEdge && cutOnRightEdge ? cutLineX : frameX + frameW) - hangGapRight;
  const hangFrameX = Math.max(frameX + 0.08, rawHangX);
  const hangFrameW = Math.max(0.75, rawHangRight - hangFrameX);
  const hangFrameY = frameY + hangGapTop;
  const hangFrameH = Math.max(0.75, frameY + frameH - hangGapBottom - hangFrameY);
  const hangLabelText = `HANG FRAME: ${hangFrameW.toFixed(2)}" × ${hangFrameH.toFixed(2)}"`;

  const edgePaddingLeft = showCutoutFrame
    ? hasHangFrame
      ? hangFrameX - frameX + 0.12
      : isSingleEdge && !cutOnRightEdge
      ? 0.26
      : 0.08
    : 0;
  const edgePaddingRight = showCutoutFrame
    ? hasHangFrame
      ? frameX + frameW - (hangFrameX + hangFrameW) + 0.12
      : isSingleEdge && cutOnRightEdge
      ? 0.26
      : 0.08
    : 0;
  const artTopOffset = showCutoutFrame
    ? hasHangFrame
      ? hangFrameY - frameY + 0.12
      : headerReserve
    : 0;
  const artBottomOffset = showCutoutFrame
    ? hasHangFrame
      ? frameY + frameH - (hangFrameY + hangFrameH) + 0.12
      : footerReserve
    : footerReserve;

  const boxX = isFullBleed ? 0 : frameX + edgePaddingLeft;
  const boxY = isFullBleed ? 0 : frameY + artTopOffset;
  const boxW = isFullBleed
    ? metrics.pdfWidth
    : Math.max(0.5, frameW - edgePaddingLeft - edgePaddingRight);
  const boxH = isFullBleed
    ? metrics.pdfHeight
    : Math.max(0.5, frameH - artTopOffset - artBottomOffset);

  return {
    isRecto,
    isFrontSide,
    isFrontOpeningPage,
    showCutoutFrame,
    isSingleEdge,
    cutOnRightEdge,
    leftMargin,
    rightMargin,
    minLeft,
    minRight,
    minTop,
    minBottom,
    tearLeft,
    tearRight,
    frameX,
    frameY,
    frameW,
    frameH,
    cutLineX,
    cutLineTop,
    cutLineBottom,
    scissorSize,
    scissorY,
    perfStartY,
    hasHangFrame,
    hangFrameX,
    hangFrameY,
    hangFrameW,
    hangFrameH,
    hangLabelText,
    pageNumberReserve,
    pageNumberY,
    boxX,
    boxY,
    boxW,
    boxH,
    renderHeader,
    renderCutoutCaption,
    hasStoryCaption,
    isFullBleed,
    isBlendTrim,
  };
}

export function resolveAboutThisBook(config: BookConfig): {
  heading: string;
  text: string;
} {
  if (!config.showAboutThisBook) {
    return { heading: '', text: '' };
  }
  const text = (config.aboutBookText ?? '').trim();
  if (!text) {
    return { heading: '', text: '' };
  }
  return {
    heading: (config.aboutBookHeading ?? 'About This Book').trim(),
    text,
  };
}

export function splitBookPages(pages: BookPageItem[]): {
  frontCover: BookPageItem | null;
  backCover: BookPageItem | null;
  interior: BookPageItem[];
} {
  let frontCover: BookPageItem | null = null;
  let backCover: BookPageItem | null = null;
  const interior: BookPageItem[] = [];

  for (const p of pages) {
    if (p.role === 'front_cover' && !frontCover) {
      frontCover = p;
    } else if (p.role === 'back_cover' && !backCover) {
      backCover = p;
    } else {
      interior.push(p);
    }
  }
  return { frontCover, backCover, interior };
}

export function migrateLegacyCoversToConfig(draft: BookDraft): BookDraft {
  const nextConfig: BookConfig = { ...DEFAULT_BOOK_CONFIG, ...draft.config };
  const prevDesigner = nextConfig.coverDesigner ?? {};
  const nextDesigner = { ...prevDesigner };
  const interior: BookPageItem[] = [];

  for (const p of Array.isArray(draft.pages) ? draft.pages : []) {
    if (p.role === 'front_cover') {
      if (p.imageUrl && !nextDesigner.frontImage?.url && !nextConfig.coverImageUrl) {
        nextConfig.coverImageUrl = p.imageUrl;
        nextDesigner.frontImage = {
          x: prevDesigner.frontImage?.x ?? 50,
          y: prevDesigner.frontImage?.y ?? 50,
          scale: prevDesigner.frontImage?.scale ?? 1,
          fit: prevDesigner.frontImage?.fit ?? 'cover',
          url: p.imageUrl,
        };
      }
      continue;
    }
    if (p.role === 'back_cover') {
      if (p.imageUrl && !nextDesigner.backImage?.url) {
        nextDesigner.backImage = {
          x: prevDesigner.backImage?.x ?? 50,
          y: prevDesigner.backImage?.y ?? 50,
          scale: prevDesigner.backImage?.scale ?? 1,
          fit: prevDesigner.backImage?.fit ?? 'cover',
          url: p.imageUrl,
        };
      }
      continue;
    }
    interior.push({
      ...p,
      role: 'interior',
      activityType:
        p.activityType ??
        (p.kind === 'story_text'
          ? 'story'
          : p.kind === 'title'
          ? 'title'
          : p.isTearOut
          ? 'cutout'
          : 'coloring'),
    });
  }

  nextConfig.coverDesigner = nextDesigner;
  return {
    ...draft,
    config: nextConfig,
    pages: interior,
  };
}

export function normalizePageRoles(pages: BookPageItem[]): BookPageItem[] {
  // Covers now live strictly inside Book Specs (config.coverDesigner).
  // Any non-cover page passed here is kept cleanly as an interior page.
  return pages
    .filter((p) => p.role !== 'front_cover' && p.role !== 'back_cover')
    .map((p) => ({
      ...p,
      role: 'interior' as const,
      activityType:
        p.activityType ??
        (p.kind === 'story_text'
          ? 'story'
          : p.kind === 'title'
          ? 'title'
          : p.isTearOut
          ? 'cutout'
          : 'coloring'),
    }));
}

export interface RenderedSpreadPage {
  item: BookPageItem;
  pageNumber: number;
  side: 'recto' | 'verso';
  isAutoInsertedBacking?: boolean;
}

export type JournalCategory = 'story' | 'note' | 'interview' | 'outline' | 'research' | 'quote';

export type JournalStatus = 'idea' | 'drafting' | 'verified' | 'final';

export type JournalFactStatus = 'none' | 'needs_check' | 'verified' | 'on_record' | 'background';

export interface JournalChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  category: JournalCategory;
  status: JournalStatus;
  tags: string[];
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
  source?: string;
  byline?: string;
  location?: string;
  factStatus?: JournalFactStatus;
  referenceUrl?: string;
  checklist?: JournalChecklistItem[];
}

export interface BookDraft {
  id: string;
  updatedAt: number;
  createdAt: number;
  config: BookConfig;
  pages: BookPageItem[];
  journalEntries?: JournalEntry[];
  journalScratchpad?: string;
  journalDailyGoal?: number;
}

export const LIBRARY_STORAGE_KEY = 'foliopress_device_library_v2';

export function makeDefaultPage(overrides: Partial<BookPageItem> = {}): BookPageItem {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'artwork',
    role: 'interior',
    activityType: 'cutout',
    title: 'Cutout Page',
    caption: '',
    bodyText: '',
    category: 'Cutout Sheet',
    isTearOut: true,
    scaleMode: 'contain',
    imageScale: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    imageRotation: 0,
    showHeaderText: false,
    ...overrides,
  };
}

const STARTER_STORY_TEXT =
  'Once upon a time, a bright new adventure began. Open the Story Editor to format fonts and add illustrations right alongside your words.';

const STARTER_REGULAR_TEXT =
  'Start typing your chapter text here. Open the Story Editor for full writing controls, custom fonts, text colors, and inline images that match your Amazon KDP PDF 1:1.';

/**
 * Returns true if a page is still an unmodified built-in starter/placeholder
 * (no uploaded artwork and no user-edited story text). Used when switching book formats
 * so starter pages swap instantaneously without ever discarding real user work.
 */
export function isStarterPlaceholderPage(page: BookPageItem): boolean {
  const hasArt = Boolean(page.imageUrl || page.storyImageUrl || page.backImageUrl);
  if (hasArt) return false;
  if (page.kind === 'title') {
    return page.id.startsWith('page-title-');
  }
  if (page.kind === 'index') {
    return page.id.startsWith('page-index-');
  }
  const trimmedBody = (page.bodyText ?? '').trim();
  if (page.kind === 'story_text') {
    return (
      !trimmedBody ||
      trimmedBody === STARTER_STORY_TEXT ||
      trimmedBody === STARTER_REGULAR_TEXT
    );
  }
  if (page.kind === 'artwork' || page.kind === 'practice') {
    return !trimmedBody;
  }
  if (page.kind === 'svg_activity') {
    return true;
  }
  return false;
}

export function createStarterPagesForFormat(formatType: BookFormatType): BookPageItem[] {
  const now = Date.now();
  // Front & Back Covers live strictly inside Book Specs (Cover Wrap Designer).
  // Starter pages are pure interior manuscript pages.
  if (formatType === 'kids_cutout') {
    return [
      makeDefaultPage({
        id: `page-title-${now}`,
        kind: 'title',
        role: 'interior',
        activityType: 'title',
        title: 'Title Page',
        caption: '',
        category: 'Front Matter',
        isTearOut: false,
        isFrontPage: true,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
      makeDefaultPage({
        id: `page-cutout-1-${now + 1}`,
        kind: 'artwork',
        role: 'interior',
        activityType: 'cutout',
        title: 'Cutout Page 1',
        caption: '',
        category: 'Cutout Sheet',
        isTearOut: true,
        isFrontPage: false,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
      makeDefaultPage({
        id: `page-coloring-2-${now + 2}`,
        kind: 'artwork',
        role: 'interior',
        activityType: 'coloring',
        title: 'Coloring Page 1',
        caption: '',
        category: 'Coloring Sheet',
        isTearOut: true,
        isFrontPage: false,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
    ];
  }

  if (formatType === 'kids_story') {
    return [
      makeDefaultPage({
        id: `page-title-${now}`,
        kind: 'title',
        role: 'interior',
        activityType: 'title',
        title: 'Title Page',
        caption: '',
        category: 'Front Matter',
        isTearOut: false,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
      makeDefaultPage({
        id: `page-index-${now + 1}`,
        kind: 'index',
        role: 'interior',
        activityType: 'index',
        indexStyle: 'contents',
        title: 'Contents',
        caption: '',
        category: 'Front Matter',
        isTearOut: false,
        isFrontPage: true,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
      makeDefaultPage({
        id: `page-story-1-${now + 2}`,
        kind: 'story_text',
        role: 'interior',
        activityType: 'story',
        title: 'Chapter 1',
        caption: '',
        bodyText: STARTER_STORY_TEXT,
        category: 'Story Page',
        isChapterStart: true,
        isTearOut: false,
        scaleMode: 'contain',
        showHeaderText: true,
        storyImagePosition: 'top',
        storyImageWidthPct: 85,
      }),
    ];
  }

  return [
    makeDefaultPage({
      id: `page-title-${now}`,
      kind: 'title',
      role: 'interior',
      activityType: 'title',
      title: 'Title Page',
      caption: '',
      category: 'Front Matter',
      isTearOut: false,
      scaleMode: 'contain',
      showHeaderText: false,
    }),
    makeDefaultPage({
      id: `page-index-${now + 1}`,
      kind: 'index',
      role: 'interior',
      activityType: 'index',
      indexStyle: 'contents',
      title: 'Contents',
      caption: '',
      category: 'Front Matter',
      isTearOut: false,
      isFrontPage: true,
      scaleMode: 'contain',
      showHeaderText: false,
    }),
    makeDefaultPage({
      id: `page-ch-1-${now + 2}`,
      kind: 'story_text',
      role: 'interior',
      activityType: 'story',
      title: 'Chapter 1',
      caption: '',
      bodyText: STARTER_REGULAR_TEXT,
      category: 'Text Page',
      isChapterStart: true,
      isTearOut: false,
      scaleMode: 'contain',
      showHeaderText: true,
      typography: {
        fontFamily: 'serif',
        titleSizePt: 22,
        bodySizePt: 11.5,
        textAlign: 'left',
        textColor: '#0f172a',
        lineHeight: 1.5,
      },
    }),
  ];
}

export function createNewDraft(options: {
  title: string;
  author?: string;
  formatType: BookFormatType;
  binding?: 'paperback' | 'hardcover';
  includeStarterPage?: boolean;
}): BookDraft {
  const preset = BOOK_FORMAT_PRESETS[options.formatType].defaults;
  const binding = options.binding ?? preset.binding ?? 'paperback';
  const now = Date.now();

  const desiredTrimId = preset.trimId ?? DEFAULT_BOOK_CONFIG.trimId;
  const nextTrimId = getFallbackTrimForBinding(desiredTrimId, binding);

  const validPapers = getAvailablePapers(binding, nextTrimId);
  const desiredPaper = preset.paperType ?? DEFAULT_BOOK_CONFIG.paperType;
  const nextPaper = validPapers.includes(desiredPaper)
    ? desiredPaper
    : validPapers.includes('premium_color')
    ? 'premium_color'
    : validPapers[0];

  const minP = getMinPages(binding, nextPaper);
  const maxP = getMaxPages(binding, nextPaper, nextTrimId);

  const baseConfig: BookConfig = {
    ...DEFAULT_BOOK_CONFIG,
    ...preset,
    title: options.title.trim() || `Untitled ${BOOK_FORMAT_PRESETS[options.formatType].label}`,
    author: (options.author ?? '').trim(),
    binding,
    trimId: nextTrimId,
    paperType: nextPaper,
    targetPageCount: Math.min(maxP, Math.max(minP, binding === 'hardcover' ? 75 : 24)),
  };

  const pages =
    options.includeStarterPage === false
      ? []
      : createStarterPagesForFormat(options.formatType);

  return {
    id: `draft-${now}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
    config: baseConfig,
    pages,
  };
}

export function normalizeDraft(d: BookDraft): BookDraft {
  const needsGutterMigration = !d.config?.cutLineMigratedToGutter;
  return migrateLegacyCoversToConfig({
    ...d,
    config: {
      ...DEFAULT_BOOK_CONFIG,
      ...d.config,
      ...(needsGutterMigration
        ? { cutLineSide: 'spine_edge' as const, cutLineMigratedToGutter: true }
        : {}),
    },
    pages: Array.isArray(d.pages) ? d.pages : [],
    journalEntries: Array.isArray(d.journalEntries) ? d.journalEntries : [],
    journalScratchpad: typeof d.journalScratchpad === 'string' ? d.journalScratchpad : '',
    journalDailyGoal:
      typeof d.journalDailyGoal === 'number' && d.journalDailyGoal > 0
        ? d.journalDailyGoal
        : 500,
  });
}

export function loadDeviceLibrary(): BookDraft[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return (parsed as BookDraft[]).map((d) => normalizeDraft(d));
  } catch {
    return [];
  }
}

export function clearLegacyLocalStorageLibrary(): void {
  try {
    localStorage.removeItem(LIBRARY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function saveDeviceLibrary(drafts: BookDraft[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(drafts));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function downloadDraftAsJson(draft: BookDraft): void {
  const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (draft.config.title || 'kdp-book')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  a.href = url;
  a.download = `${slug || 'kdp-book'}-draft.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function estimateImageDpi(
  page: BookPageItem,
  drawWidthIn: number,
  drawHeightIn: number
): number | null {
  if (!page.imageNaturalWidth || !page.imageNaturalHeight || drawWidthIn <= 0 || drawHeightIn <= 0) {
    return null;
  }
  const effectiveW = drawWidthIn * (page.imageScale || 1);
  const effectiveH = drawHeightIn * (page.imageScale || 1);
  const dpiX = page.imageNaturalWidth / effectiveW;
  const dpiY = page.imageNaturalHeight / effectiveH;
  return Math.round(Math.min(dpiX, dpiY));
}

export const SVG_ACTIVITY_LIBRARY: Array<{
  id: ActivityTemplateId;
  title: string;
  caption: string;
  category: string;
}> = [
  {
    id: 'scissor_waves',
    title: 'Scissor Practice Paths',
    caption: 'Snip gently along each dotted line from bottom to top.',
    category: 'Scissor Skills',
  },
  {
    id: 'connect_dots',
    title: 'Connect-the-Dots Star Ship',
    caption: 'Connect 1 to 14 in order, then color the sky.',
    category: 'Dot-to-Dot',
  },
  {
    id: 'grid_draw',
    title: 'Build-a-Bot Sketch Grid',
    caption: 'Draw your own robot using the square grid.',
    category: 'Sketch Grid',
  },
  {
    id: 'bookmarks',
    title: 'Three Cut-Out Bookmarks',
    caption: 'Color all three strips and cut along the dashed lines.',
    category: 'Paper Craft',
  },
  {
    id: 'certificate',
    title: 'Super Artist Certificate',
    caption: 'Cut out and hang up to celebrate finishing your book.',
    category: 'Award Sheet',
  },
  {
    id: 'tracing_abc',
    title: 'Big Bubble Letter Tracing',
    caption: 'Trace each dotted letter slowly, then color it in.',
    category: 'Early Writing',
  },
  {
    id: 'coloring_mandala',
    title: 'Starburst Mandala Coloring Page',
    caption: 'Color each petal and ring with bright markers or crayons.',
    category: 'Coloring Sheet',
  },
  {
    id: 'cutout_crown',
    title: 'Cut-Out Adventure Crown',
    caption: 'Color your royal crown, then cut carefully along the dashed line.',
    category: 'Cut & Color',
  },
  {
    id: 'coloring_shapes',
    title: 'Big Friendly Shapes Coloring',
    caption: 'Color every shape inside the lines and trace the patterns.',
    category: 'Coloring Sheet',
  },
];

export function buildActivitySvgMarkup(templateId: ActivityTemplateId): string {
  switch (templateId) {
    case 'scissor_waves':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="68" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Follow the Dotted Paths!</text>
        <text x="300" y="98" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#475569">Start at the bottom star and snip up to the top.</text>
        <g transform="translate(88, 140)">
          <circle cx="0" cy="40" r="24" stroke="#0f172a" stroke-width="3"/>
          <path d="M-8 46 Q0 30 8 46" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="-7" cy="36" r="2" fill="#0f172a"/><circle cx="7" cy="36" r="2" fill="#0f172a"/>
          <line x1="0" y1="68" x2="0" y2="545" stroke="#0f172a" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round"/>
          <polygon points="0,550 8,570 30,570 12,582 18,604 0,590 -18,604 -12,582 -30,570 -8,570" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        </g>
        <g transform="translate(228, 140)">
          <path d="M-24 44 C-24 22 0 22 4 32 C12 22 28 28 24 46 C26 56 -24 58 -24 44 Z" stroke="#0f172a" stroke-width="3"/>
          <path d="M0 68 C45 140 -45 220 0 300 C45 380 -45 460 0 545" stroke="#0f172a" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round"/>
          <polygon points="0,550 8,570 30,570 12,582 18,604 0,590 -18,604 -12,582 -30,570 -8,570" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        </g>
        <g transform="translate(372, 140)">
          <circle cx="0" cy="40" r="22" stroke="#0f172a" stroke-width="3"/>
          <polyline points="0,68 42,140 -42,220 42,300 -42,380 42,460 0,545" stroke="#0f172a" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="0,550 8,570 30,570 12,582 18,604 0,590 -18,604 -12,582 -30,570 -8,570" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        </g>
        <g transform="translate(512, 140)">
          <rect x="-20" y="20" width="40" height="38" rx="6" stroke="#0f172a" stroke-width="3"/>
          <polyline points="0,68 0,130 -32,130 -32,225 32,225 32,320 -32,320 -32,415 32,415 32,495 0,495 0,545" stroke="#0f172a" stroke-width="4" stroke-dasharray="14 12" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="0,550 8,570 30,570 12,582 18,604 0,590 -18,604 -12,582 -30,570 -8,570" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        </g>
      </svg>`;

    case 'connect_dots': {
      const pts = [
        [300, 140], [360, 250], [415, 385], [495, 515], [395, 515],
        [375, 625], [330, 560], [300, 645], [270, 560], [225, 625],
        [205, 515], [105, 515], [185, 385], [240, 250],
      ];
      const dotsMarkup = pts
        .map(([x, y], i) => {
          const lx = x < 280 ? x - 26 : x > 320 ? x + 16 : x;
          const ly = i === 0 ? y - 16 : y + 6;
          return `<circle cx="${x}" cy="${y}" r="8" fill="#0f172a"/><text x="${lx}" y="${ly}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="700" text-anchor="${x === 300 ? 'middle' : 'start'}" fill="#0f172a">${i + 1}</text>`;
        })
        .join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="68" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Connect the Dots: 1 to 14!</text>
        <text x="300" y="96" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#475569">Draw straight lines in number order, then close back to 1.</text>
        <circle cx="95" cy="185" r="24" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="505" cy="210" r="16" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="300" cy="360" r="42" stroke="#0f172a" stroke-width="3"/>
        <circle cx="300" cy="360" r="28" stroke="#0f172a" stroke-width="2.5" stroke-dasharray="6 6"/>
        <circle cx="300" cy="460" r="16" stroke="#0f172a" stroke-width="2.5"/>
        ${dotsMarkup}
      </svg>`;
    }

    case 'grid_draw': {
      const lines: string[] = [];
      for (let x = 60; x <= 540; x += 48) {
        lines.push(`<line x1="${x}" y1="160" x2="${x}" y2="736" stroke="#cbd5e1" stroke-width="2"/>`);
      }
      for (let y = 160; y <= 736; y += 48) {
        lines.push(`<line x1="60" y1="${y}" x2="540" y2="${y}" stroke="#cbd5e1" stroke-width="2"/>`);
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="68" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Build-a-Bot Sketch Grid</text>
        <text x="300" y="98" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#475569">Use the boxes to draw square eyes, arms, and buttons.</text>
        <rect x="60" y="160" width="480" height="576" stroke="#0f172a" stroke-width="3.5"/>
        ${lines.join('')}
        <rect x="252" y="256" width="96" height="96" rx="14" stroke="#0f172a" stroke-width="3" stroke-dasharray="10 8"/>
        <circle cx="280" cy="296" r="10" stroke="#0f172a" stroke-width="2.5"/>
        <circle cx="320" cy="296" r="10" stroke="#0f172a" stroke-width="2.5"/>
        <line x1="300" y1="256" x2="300" y2="218" stroke="#0f172a" stroke-width="3" stroke-dasharray="6 5"/>
        <circle cx="300" cy="208" r="10" stroke="#0f172a" stroke-width="3"/>
      </svg>`;
    }

    case 'bookmarks':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="62" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="24" font-weight="700" fill="#0f172a">Color &amp; Cut Out Three Bookmarks</text>
        <g transform="translate(52, 108)">
          <rect width="144" height="624" rx="18" stroke="#0f172a" stroke-width="3.5" stroke-dasharray="14 10"/>
          <circle cx="72" cy="46" r="14" stroke="#0f172a" stroke-width="3"/>
          <text x="72" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">KEEP</text>
          <text x="72" y="166" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">READING</text>
          <polygon points="72,220 88,258 128,262 96,288 106,328 72,306 38,328 48,288 16,262 56,258" stroke="#0f172a" stroke-width="3"/>
        </g>
        <g transform="translate(228, 108)">
          <rect width="144" height="624" rx="18" stroke="#0f172a" stroke-width="3.5" stroke-dasharray="14 10"/>
          <circle cx="72" cy="46" r="14" stroke="#0f172a" stroke-width="3"/>
          <text x="72" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">STORY</text>
          <text x="72" y="166" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">EXPLORER</text>
          <path d="M72 210 C98 244 104 294 104 350 L40 350 C40 294 46 244 72 210 Z" stroke="#0f172a" stroke-width="3"/>
          <circle cx="72" cy="284" r="16" stroke="#0f172a" stroke-width="3"/>
        </g>
        <g transform="translate(404, 108)">
          <rect width="144" height="624" rx="18" stroke="#0f172a" stroke-width="3.5" stroke-dasharray="14 10"/>
          <circle cx="72" cy="46" r="14" stroke="#0f172a" stroke-width="3"/>
          <text x="72" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">SAVED</text>
          <text x="72" y="166" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0f172a">MY SPOT</text>
          <path d="M72 230 C42 202 18 238 38 268 L72 306 L106 268 C126 238 102 202 72 230 Z" stroke="#0f172a" stroke-width="3"/>
        </g>
      </svg>`;

    case 'certificate':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <rect x="40" y="48" width="520" height="704" rx="22" stroke="#0f172a" stroke-width="5"/>
        <rect x="58" y="66" width="484" height="668" rx="14" stroke="#0f172a" stroke-width="2.5" stroke-dasharray="10 8"/>
        <polygon points="300,118 318,160 364,164 329,194 340,238 300,214 260,238 271,194 236,164 282,160" stroke="#0f172a" stroke-width="4"/>
        <text x="300" y="294" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="22" font-weight="700" fill="#334155">OFFICIAL AWARD</text>
        <text x="300" y="346" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="40" font-weight="700" fill="#0f172a">Super Artist</text>
        <text x="300" y="410" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="17" fill="#475569">This certifies that</text>
        <line x1="112" y1="490" x2="488" y2="490" stroke="#0f172a" stroke-width="3"/>
        <text x="300" y="518" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#64748b">write your name on the line</text>
        <line x1="116" y1="668" x2="264" y2="668" stroke="#0f172a" stroke-width="2.5"/>
        <text x="190" y="692" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#64748b">Date</text>
        <line x1="336" y1="668" x2="484" y2="668" stroke="#0f172a" stroke-width="2.5"/>
        <text x="410" y="692" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="13" fill="#64748b">Favorite Page</text>
      </svg>`;

    case 'tracing_abc': {
      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const rows = letters
        .map((ch, idx) => {
          const y = 136 + idx * 102;
          return `<g transform="translate(56, ${y})">
            <rect width="488" height="82" rx="10" stroke="#0f172a" stroke-width="2"/>
            <line x1="16" y1="41" x2="472" y2="41" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="8 8"/>
            <text x="58" y="62" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="60" font-weight="700" stroke="#0f172a" stroke-width="2.5" fill="none">${ch}</text>
            <text x="164" y="62" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="60" font-weight="700" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4" fill="none">${ch}</text>
            <text x="270" y="62" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="60" font-weight="700" stroke="#64748b" stroke-width="2" stroke-dasharray="5 4" fill="none">${ch}</text>
            <text x="376" y="62" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-size="60" font-weight="700" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="5 4" fill="none">${ch}</text>
          </g>`;
        })
        .join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="68" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Trace the Big Letters A – F</text>
        ${rows}
      </svg>`;
    }

    case 'coloring_mandala': {
      const petals: string[] = [];
      for (let i = 0; i < 12; i++) {
        const angle = i * 30;
        petals.push(
          `<ellipse cx="300" cy="255" rx="34" ry="88" stroke="#0f172a" stroke-width="4" transform="rotate(${angle} 300 410)"/>`
        );
      }
      const outer: string[] = [];
      for (let i = 0; i < 12; i++) {
        const angle = i * 30 + 15;
        outer.push(
          `<circle cx="300" cy="175" r="24" stroke="#0f172a" stroke-width="3.5" transform="rotate(${angle} 300 410)"/>`
        );
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <rect x="28" y="28" width="544" height="744" rx="22" stroke="#0f172a" stroke-width="4"/>
        <text x="300" y="84" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Starburst Mandala Coloring</text>
        <circle cx="300" cy="410" r="235" stroke="#0f172a" stroke-width="3" stroke-dasharray="10 8"/>
        ${outer.join('')}
        ${petals.join('')}
        <circle cx="300" cy="410" r="68" stroke="#0f172a" stroke-width="4" fill="#ffffff"/>
        <circle cx="300" cy="410" r="38" stroke="#0f172a" stroke-width="3.5"/>
        <polygon points="300,378 310,400 334,403 316,418 321,442 300,430 279,442 284,418 266,403 290,400" stroke="#0f172a" stroke-width="3"/>
        <text x="300" y="726" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="16" fill="#475569">Color every ring and petal in your favorite pattern!</text>
      </svg>`;
    }

    case 'cutout_crown':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <text x="300" y="72" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Color &amp; Cut Adventure Crown</text>
        <text x="300" y="102" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="14" fill="#475569">Decorate the jewels, cut the dashed outline, and tape the bands together.</text>
        <path d="M60 440 L60 220 L165 320 L300 175 L435 320 L540 220 L540 440 Z" stroke="#0f172a" stroke-width="4.5" stroke-dasharray="14 9" fill="#ffffff"/>
        <path d="M84 416 L84 268 L168 348 L300 212 L432 348 L516 268 L516 416 Z" stroke="#0f172a" stroke-width="3.5"/>
        <circle cx="300" cy="340" r="32" stroke="#0f172a" stroke-width="3.5"/>
        <polygon points="180,340 202,315 224,340 202,365" stroke="#0f172a" stroke-width="3"/>
        <polygon points="376,340 398,315 420,340 398,365" stroke="#0f172a" stroke-width="3"/>
        <circle cx="60" cy="220" r="14" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        <circle cx="300" cy="175" r="16" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        <circle cx="540" cy="220" r="14" stroke="#0f172a" stroke-width="3" fill="#ffffff"/>
        <rect x="60" y="510" width="480" height="105" rx="10" stroke="#0f172a" stroke-width="4" stroke-dasharray="14 9"/>
        <text x="300" y="568" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="600" fill="#475569">Extra Headband Strip (Cut &amp; Tape)</text>
      </svg>`;

    case 'coloring_shapes':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" fill="none">
        <rect width="600" height="800" fill="#ffffff"/>
        <rect x="30" y="30" width="540" height="740" rx="22" stroke="#0f172a" stroke-width="4"/>
        <text x="300" y="84" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#0f172a">Big Friendly Shapes Coloring</text>
        <circle cx="170" cy="240" r="82" stroke="#0f172a" stroke-width="4.5"/>
        <circle cx="145" cy="226" r="6" fill="#0f172a"/><circle cx="195" cy="226" r="6" fill="#0f172a"/>
        <path d="M142 258 Q170 286 198 258" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <rect x="348" y="160" width="160" height="160" rx="20" stroke="#0f172a" stroke-width="4.5"/>
        <circle cx="404" cy="226" r="6" fill="#0f172a"/><circle cx="452" cy="226" r="6" fill="#0f172a"/>
        <path d="M402 258 Q428 282 454 258" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <polygon points="170,382 268,546 72,546" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
        <circle cx="150" cy="482" r="6" fill="#0f172a"/><circle cx="190" cy="482" r="6" fill="#0f172a"/>
        <path d="M150 510 Q170 528 190 510" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
        <polygon points="428,376 456,438 524,446 472,492 486,560 428,524 370,560 384,492 332,446 400,438" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M300 618 C258 574 185 608 214 662 L300 726 L386 662 C415 608 342 574 300 618 Z" stroke="#0f172a" stroke-width="4.5" stroke-linejoin="round"/>
      </svg>`;
  }
}

export function buildRenderedSequence(
  pages: BookPageItem[],
  singleSidedTearOut: boolean,
  readingDirection: 'ltr' | 'rtl' = 'ltr',
  defaultBackDesign: BackDesignId = 'frame_note'
): RenderedSpreadPage[] {
  const { interior } = splitBookPages(pages);
  const result: RenderedSpreadPage[] = [];

  for (const item of interior) {
    const hasBackText = Boolean(item.backText && item.backText.trim());
    const resolvedBackDesign: BackDesignId = item.backDesign ?? defaultBackDesign ?? 'blank';
    const hasBackImage = Boolean(item.backImageUrl);
    // In single-sided mode, cutout, coloring, and cut-and-color pages all sit strictly on FRONT
    // sides with a paired BACK side (decorative pattern, custom image, notes, or blank white).
    const wantsSingleSided =
      singleSidedTearOut &&
      (item.isTearOut ||
        item.activityType === 'coloring' ||
        item.activityType === 'cutout' ||
        item.activityType === 'cutout_and_color');
    const needsReverseLeaf = wantsSingleSided || hasBackText || hasBackImage;

    if (needsReverseLeaf) {
      if ((result.length + 1) % 2 === 0) {
        result.push({
          item: makeDefaultPage({
            id: `auto-pad-before-${item.id}`,
            kind: 'backing',
            role: 'interior',
            backDesign: 'blank',
            title: 'Blank Spacer Page',
            caption: 'Auto-inserted so the next activity sits on a right-hand front leaf.',
            category: 'Auto Backing',
            isTearOut: false,
            showHeaderText: false,
          }),
          pageNumber: result.length + 1,
          side: readingDirection === 'ltr' ? 'verso' : 'recto',
          isAutoInsertedBacking: true,
        });
      }

      result.push({
        item,
        pageNumber: result.length + 1,
        side: readingDirection === 'ltr' ? 'recto' : 'verso',
      });

      const designLabel =
        hasBackImage || resolvedBackDesign === 'custom_image'
          ? 'Custom Back Image'
          : getBackDesignLabel(resolvedBackDesign);

      result.push({
        item: makeDefaultPage({
          id: `auto-backing-${item.id}`,
          kind: 'backing',
          role: 'interior',
          backDesign: hasBackImage ? 'custom_image' : resolvedBackDesign,
          backImageUrl: item.backImageUrl,
          title: hasBackText
            ? item.backHeading?.trim() || ''
            : resolvedBackDesign === 'blank' && !hasBackImage
            ? 'Blank Reverse Page'
            : designLabel,
          caption:
            hasBackText || hasBackImage || resolvedBackDesign !== 'blank'
              ? `Printed on the reverse side of "${item.title}" (no cut line).`
              : 'Intentionally blank so crayons, markers, and scissors never affect the next page.',
          bodyText: hasBackText ? item.backText!.trim() : '',
          category: hasBackText
            ? 'Back Side Message'
            : resolvedBackDesign !== 'blank' || hasBackImage
            ? designLabel
            : 'Auto Backing',
          isTearOut: false,
          showHeaderText: false,
        }),
        pageNumber: result.length + 1,
        side: readingDirection === 'ltr' ? 'verso' : 'recto',
        isAutoInsertedBacking: true,
      });
    } else {
      const nextNum = result.length + 1;
      const isOdd = nextNum % 2 === 1;
      result.push({
        item,
        pageNumber: nextNum,
        side: readingDirection === 'ltr' ? (isOdd ? 'recto' : 'verso') : isOdd ? 'verso' : 'recto',
      });
    }
  }

  return result;
}

/**
 * Builds a complete, Amazon KDP submission-ready INTERIOR manuscript sequence that:
 * 1) Excludes Front Cover & Back Cover (those belong strictly in the separate Cover Wrap PDF)
 * 2) Preserves every interior user page starting cleanly at PDF p. 1
 * 3) Pads up to KDP's required minimum even page count (or targetPageCount) with alternating
 *    Cutout & Coloring sheets on FRONT sides paired with blank BACK reverse leaves
 * 4) ALWAYS keeps the final leaf completely blank and dedicated to Amazon KDP's manufacturing barcode,
 *    so adding new back/interior pages never pushes the barcode over user artwork.
 */
export function buildCompleteManuscriptSequence(
  pages: BookPageItem[],
  config: BookConfig,
  minPages: number
): RenderedSpreadPage[] {
  const base = buildRenderedSequence(
    pages,
    config.singleSidedTearOut,
    config.readingDirection,
    config.defaultBackDesign
  );
  // Always ensure at least 1 dedicated trailing blank barcode leaf (and even total count)
  const lastItem = base.length > 0 ? base[base.length - 1].item : null;
  const lastIsBlankBacking =
    Boolean(lastItem) &&
    lastItem!.kind === 'backing' &&
    !lastItem!.bodyText?.trim() &&
    !lastItem!.backImageUrl &&
    (!lastItem!.backDesign || lastItem!.backDesign === 'blank');
  const minWithBarcode = lastIsBlankBacking ? base.length : base.length + 1;
  const effectiveTarget = getExpectedManuscriptPageCount(config, minWithBarcode);
  const targetEvenMin = minPages % 2 === 0 ? minPages : minPages + 1;
  const targetTotal = Math.max(targetEvenMin, effectiveTarget);

  const out: RenderedSpreadPage[] = [...base];
  const isCutout = config.formatType === 'kids_cutout';

  const makeSide = (pageNum: number): 'recto' | 'verso' => {
    const isOdd = pageNum % 2 === 1;
    return config.readingDirection === 'ltr' ? (isOdd ? 'recto' : 'verso') : isOdd ? 'verso' : 'recto';
  };

  let practiceIdx = 1;
  while (out.length < targetTotal) {
    const nextNum = out.length + 1;
    const isFinalLeaf = nextNum === targetTotal;
    const isFront = nextNum % 2 === 1;

    if (isFinalLeaf) {
      out.push({
        item: makeDefaultPage({
          id: `ms-barcode-blank-${nextNum}`,
          kind: 'backing',
          role: 'interior',
          title: 'Final Leaf (Reserved for KDP Barcode)',
          category: 'Reserved Barcode Leaf',
          isTearOut: false,
          showHeaderText: false,
        }),
        pageNumber: nextNum,
        side: makeSide(nextNum),
        isAutoInsertedBacking: true,
      });
    } else if (isCutout && isFront) {
      const isColoringSlot = practiceIdx % 2 === 0;
      out.push({
        item: makeDefaultPage({
          id: `ms-practice-${nextNum}`,
          kind: 'practice',
          role: 'interior',
          activityType: isColoringSlot ? 'coloring' : 'cutout',
          title: isColoringSlot ? `Color & Doodle Page ${practiceIdx}` : `Cut & Create Page ${practiceIdx}`,
          caption: isColoringSlot
            ? 'Open space to draw and color your own design.'
            : 'Draw your own creation below, color it in, and cut along the side line.',
          category: isColoringSlot ? 'Coloring Sheet' : 'Cutout Sheet',
          isTearOut: !isColoringSlot,
          scaleMode: 'contain',
          showHeaderText: false,
        }),
        pageNumber: nextNum,
        side: makeSide(nextNum),
        isAutoInsertedBacking: true,
      });
      practiceIdx++;
    } else if (!isCutout) {
      // KDP rejects >4 mid / >10 trailing blank pages — pad non-cutout books with clean lined "Notes" pages
      // instead of stacking blank leaves before the single reserved barcode page at the end.
      out.push({
        item: makeDefaultPage({
          id: `ms-notes-${nextNum}`,
          kind: 'practice',
          role: 'interior',
          activityType: 'activity',
          title: 'Notes',
          caption: '',
          category: 'Notes Page',
          isTearOut: false,
          scaleMode: 'contain',
          showHeaderText: false,
        }),
        pageNumber: nextNum,
        side: makeSide(nextNum),
        isAutoInsertedBacking: true,
      });
    } else {
      out.push({
        item: makeDefaultPage({
          id: `ms-blank-${nextNum}`,
          kind: 'backing',
          role: 'interior',
          title: 'Blank Reverse Page',
          category: 'Auto Backing',
          isTearOut: false,
          showHeaderText: false,
        }),
        pageNumber: nextNum,
        side: makeSide(nextNum),
        isAutoInsertedBacking: true,
      });
    }
  }

  return out;
}

/**
 * Checks whether a rendered manuscript sequence contains consecutive truly blank pages
 * exceeding Amazon KDP guidelines (max 4 consecutive mid-book, max 10 consecutive trailing).
 */
export function countMaxConsecutiveBlankPages(sequence: RenderedSpreadPage[]): {
  maxMidConsecutive: number;
  trailingBlankCount: number;
} {
  const isTrulyBlank = (p: RenderedSpreadPage): boolean => {
    const item = p.item;
    if (item.kind === 'backing') {
      const hasText = Boolean(item.bodyText?.trim());
      const hasImg = Boolean(item.backImageUrl);
      const hasPattern = Boolean(item.backDesign && item.backDesign !== 'blank' && item.backDesign !== 'custom_image');
      return !hasText && !hasImg && !hasPattern;
    }
    if (item.kind === 'story_text') {
      const hasTitle = Boolean(item.title?.trim());
      const hasBody = !isUntouchedStoryPlaceholder(item.bodyText);
      const hasImg = Boolean(item.storyImageUrl || item.imageUrl || (item.extraImages && item.extraImages.length > 0));
      return !hasTitle && !hasBody && !hasImg;
    }
    return false;
  };

  let maxMidConsecutive = 0;
  let currentRun = 0;
  for (let i = 0; i < sequence.length; i++) {
    if (isTrulyBlank(sequence[i])) {
      currentRun++;
    } else {
      if (currentRun > maxMidConsecutive) maxMidConsecutive = currentRun;
      currentRun = 0;
    }
  }
  const trailingBlankCount = currentRun;
  return { maxMidConsecutive, trailingBlankCount };
}

export interface OptimalBookFitResult {
  sheetWidthPx: number;
  sheetHeightPx: number;
  spineGapPx: number;
  opticalScaleLabel: string;
}

/**
 * Computes a natural, comfortable "physical book on a desk" fit for ANY KDP trim
 * (portrait, square, landscape, or A4) in either Single or Spread view across all viewports.
 * Preserves exact PDF aspect ratio, keeps breathing-room margins proportional to screen size,
 * and integer-snaps dimensions for crisp hairline and typography rendering.
 */
export function computeOptimalBookFit(params: {
  containerW: number;
  containerH: number;
  pageWIn: number;
  pageHIn: number;
  viewMode: 'single' | 'spread';
  reservedW?: number;
  reservedH?: number;
  maxSheetWidthPx?: number;
}): OptimalBookFitResult {
  const {
    containerW,
    containerH,
    pageWIn,
    pageHIn,
    viewMode,
    reservedW = 0,
    reservedH = 0,
    maxSheetWidthPx,
  } = params;

  const safePageW = Math.max(1, pageWIn);
  const safePageH = Math.max(1, pageHIn);
  const aspect = safePageW / safePageH;
  const isCompact = containerW < 640;

  // Proportional "desk stage" breathing room (never cramped on phones, crisp & generously readable on desktop)
  const padX = Math.max(isCompact ? 8 : 16, Math.round(containerW * (isCompact ? 0.024 : 0.028)));
  const padY = Math.max(isCompact ? 8 : 10, Math.round(containerH * (isCompact ? 0.022 : 0.024)));

  const availW = Math.max(160, containerW - reservedW - padX * 2);
  const availH = Math.max(160, containerH - reservedH - padY * 2);

  // Subtle aspect-aware optical balance: fill desktop cleanly so every line of book text is crisp to read
  let opticalFactor = 0.98;
  if (aspect >= 0.9 && aspect <= 1.1) {
    opticalFactor = 0.95;
  } else if (aspect > 1.1) {
    opticalFactor = 0.96;
  } else if (aspect < 0.72) {
    opticalFactor = 0.99;
  }

  const spineGapPx = viewMode === 'spread' ? (isCompact ? 2 : 3) : 0;
  const maxPerSheetW =
    viewMode === 'spread' ? (availW - spineGapPx) / 2 : availW;

  const fitByW = maxPerSheetW * opticalFactor;
  const fitByH = availH * aspect * opticalFactor;
  let sheetWidthPx = Math.min(fitByW, fitByH);
  if (maxSheetWidthPx && maxSheetWidthPx > 0) {
    sheetWidthPx = Math.min(sheetWidthPx, maxSheetWidthPx);
  }
  sheetWidthPx = Math.max(112, Math.round(sheetWidthPx));
  const sheetHeightPx = Math.round(sheetWidthPx / aspect);

  // Real-world perceived scale vs. 96 DPI physical page size (for quiet informative readout)
  const physicalPxW = safePageW * 96;
  const pct = Math.round((sheetWidthPx / Math.max(1, physicalPxW)) * 100);

  return {
    sheetWidthPx,
    sheetHeightPx,
    spineGapPx,
    opticalScaleLabel: `${pct}%`,
  };
}

