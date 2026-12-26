export type BindingType = 'paperback' | 'hardcover';

export type PaperType =
  | 'white_bw'
  | 'cream_bw'
  | 'groundwood_bw'
  | 'standard_color'
  | 'premium_color';

export type BookFormatType = 'kids_cutout' | 'kids_story' | 'regular';

export type CoverFinish = 'matte' | 'glossy';

export type ReadingDirection = 'ltr' | 'rtl';

export type CutLineMode = 'single_edge' | 'frame' | 'none';
export type CutLineSide = 'flip_edge' | 'spine_edge';
export type CutLineStyle = 'perforated' | 'dashed' | 'dotted';
export type CutLineWeight = 'fine' | 'standard' | 'bold';
export type BackDesignId =
  | 'blank'
  | 'frame_note'
  | 'stars'
  | 'polka'
  | 'hearts'
  | 'grid'
  | 'rays'
  | 'custom_image';

export type FontFamilyId =
  | 'serif'
  | 'merriweather'
  | 'lora'
  | 'playfair'
  | 'libre_baskerville'
  | 'crimson'
  | 'cormorant'
  | 'sans'
  | 'inter'
  | 'dm_sans'
  | 'montserrat'
  | 'oswald'
  | 'nunito'
  | 'lato'
  | 'fredoka'
  | 'baloo'
  | 'abril'
  | 'cinzel'
  | 'caveat'
  | 'dancing'
  | 'pacifico'
  | 'mono';

export type TextAlignMode = 'left' | 'center' | 'right';

export type IndexStyle = 'contents' | 'index' | 'glossary';

export interface PageTypography {
  fontFamily: FontFamilyId;
  titleSizePt?: number;
  bodySizePt?: number;
  textAlign?: TextAlignMode;
  textColor?: string;
  isBold?: boolean;
  isItalic?: boolean;
  lineHeight?: number;
  letterSpacingEm?: number;
}

export type TrimCategoryGroup =
  | 'regular_stories'
  | 'kids_illustrated'
  | 'workbooks_large'
  | 'custom';

export interface TrimPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  paperbackSupported: boolean;
  hardcoverSupported: boolean;
  tier: 'Regular' | 'Large' | 'Custom';
  categoryGroup: TrimCategoryGroup;
  note: string;
  bestFor: string;
  maxPagesWhite: number;
  maxPagesCream: number;
  maxPagesStdColor: number; // 0 = not available for this trim
  maxPagesPremiumColor: number;
}

export interface CoverElementLayout {
  x: number; // % center inside panel (0..100)
  y: number; // % center inside panel (0..100)
  scale: number; // 0.4..2.4
}

export interface CoverImageLayer extends CoverElementLayout {
  url?: string;
  fit: 'cover' | 'contain';
}

export type CoverTextBackdropStyle = 'editorial' | 'glass' | 'scrim' | 'obsidian' | 'none';

export type CoverSpineStyle =
  | 'solid'
  | 'gradient'
  | 'silk'
  | 'foil_banded'
  | 'tri_blend'
  | 'cover_match';

export interface CoverSpineState {
  style?: CoverSpineStyle;
  bgColor?: string;
  bgColorEnd?: string;
  /** Back-cover side edge (left side of spine wrap) */
  leftColor?: string;
  /** Center spine panel color (middle of spine wrap) */
  middleColor?: string;
  /** Front-cover side edge (right side of spine wrap) */
  rightColor?: string;
  /** Show top & bottom metallic foil hairline bands on any spine style */
  showFoilBands?: boolean;
  /** Add subtle 3D bookcloth crease sheen across spine edges */
  sheenEnabled?: boolean;
  accentColor?: string;
  textColor?: string;
  customTitle?: string;
  showAuthor?: boolean;
  showText?: boolean;
  fontFamily?: FontFamilyId;
  textScale?: number; // 0.5..2.0
}

export interface OverlayImageItem {
  id: string;
  url: string;
  alt?: string;
  x: number; // % center inside panel/page (0..100)
  y: number; // % center inside panel/page (0..100)
  widthPct: number; // % width relative to panel/page width (8..85)
  rotation: number; // degrees (-45..45)
  opacity: number; // 0.15..1
  radiusPct: number; // 0..50 (50 = circle/oval frame)
  borderStyle?: 'none' | 'white' | 'gold' | 'ink';
  shadow?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface CoverDesignerState {
  frontImage?: CoverImageLayer;
  frontTitle?: CoverElementLayout;
  frontSubtitle?: CoverElementLayout;
  frontAuthor?: CoverElementLayout;
  backImage?: CoverImageLayer;
  backHeading?: CoverElementLayout;
  backText?: CoverElementLayout;
  textBackdrop?: CoverTextBackdropStyle;
  spine?: CoverSpineState;
  frontExtraImages?: OverlayImageItem[];
  backExtraImages?: OverlayImageItem[];
}

export interface BookConfig {
  title: string;
  subtitle: string;
  author: string;
  formatType: BookFormatType;
  binding: BindingType;
  trimId: string;
  customTrimWidth: number;
  customTrimHeight: number;
  paperType: PaperType;
  coverFinish: CoverFinish;
  readingDirection: ReadingDirection;
  hasBleed: boolean;
  targetPageCount: number;
  autoPageCountFromContent: boolean;
  // Used ONLY when formatType === 'kids_cutout'
  tearOutClearance: number;
  showCutLine: boolean;
  showTearOutCaption: boolean;
  showPageNumbers: boolean;
  showCutoutDimensionsOnProof: boolean;
  singleSidedTearOut: boolean;
  // User margins (auto-clamped to >= KDP official minimum!)
  customOutsideMargin: number;
  customTopMargin: number;
  customBottomMargin: number;
  backingStyle: 'blank' | 'subtle_note';
  cutLineMode: CutLineMode;
  cutLineSide: CutLineSide;
  cutLineStyle: CutLineStyle;
  cutLineWeight: CutLineWeight;
  showScissorIcon: boolean;
  showCornerMarks: boolean;
  showHeaderLabels: boolean;
  // Dual-layer cutout: outer book cut line + inner picture hang-frame cutout with measured dimensions
  showHangFrame?: boolean;
  hangFrameMargin?: number; // inches between outer sheet edge/cut line and inner hang frame (default 0.22")
  coverImageUrl?: string;
  coverDesigner?: CoverDesignerState;
  cutLineMigratedToGutter?: boolean;
  // Back-cover "About This Book" block (ONLY shown on preview & PDF when enabled and text is provided)
  showAboutThisBook?: boolean;
  aboutBookHeading?: string;
  aboutBookText?: string;
  // Lock cover wrap size to targetPageCount/exact metrics to prevent unintended shifts on submission
  lockCoverSize?: boolean;
  // Book-wide default design printed on the BACK side of cutout/coloring sheets
  defaultBackDesign?: BackDesignId;
  // Book-wide default typography for interior pages and cover wrap
  defaultFontFamily?: FontFamilyId;
  coverFontFamily?: FontFamilyId;
  // Default front-matter Index / Table of Contents / Glossary style (placed right after Page 1)
  indexStyle?: IndexStyle;
}

export interface KdpMetrics {
  trimWidth: number;
  trimHeight: number;
  trimTier: 'Regular' | 'Large' | 'Custom';
  bleedAmount: number;
  pdfWidth: number;
  pdfHeight: number;
  minInsideGutter: number;
  effectiveInsideMargin: number;
  minOuterMargin: number;
  outsideMargin: number;
  topMargin: number;
  bottomMargin: number;
  safeWidth: number;
  safeHeight: number;
  // Active printable box (equals cutout frame on kids_cutout, equals KDP safe box otherwise)
  tearOutFrameWidth: number;
  tearOutFrameHeight: number;
  tearOutGutterEdge: number;
  pageCount: number;
  evenSpinePageCount: number;
  minPages: number;
  maxPages: number;
  spineTextEligible: boolean;
  caliperPerPage: number;
  spineWidth: number;
  coverWrapWidth: number;
  coverWrapHeight: number;
  coverBleedOrWrap: number;
  hingeWidth: number;
  boardOverhang: number;
  isTrimValidForBinding: boolean;
  isPaperValidForBinding: boolean;
  isPaperValidForTrim: boolean;
  isCustomTrimValid: boolean;
  recommendedFallbackTrimId: string | null;
}

export interface ComplianceCheck {
  id: string;
  title: string;
  status: 'pass' | 'warning' | 'error';
  detail: string;
  fixLabel?: string;
  fixAction?:
    | 'switch_trim'
    | 'switch_paper'
    | 'raise_pages'
    | 'clamp_pages'
    | 'clamp_custom_trim'
    | 'snap_margins'
    | 'disable_bleed';
}

export const BOOK_FORMAT_PRESETS: Record<
  BookFormatType,
  {
    label: string;
    shortLabel: string;
    summary: string;
    defaults: Partial<BookConfig>;
  }
> = {
  kids_cutout: {
    label: 'Kids Cutout Book',
    shortLabel: 'Cutout',
    summary: 'One cutout per physical sheet — placed only on the front (flip) side with a blank reverse back so cutting never ruins the next page.',
    defaults: {
      formatType: 'kids_cutout',
      binding: 'paperback',
      trimId: '8.5x11',
      paperType: 'white_bw',
      hasBleed: false,
      tearOutClearance: 0.25,
      showCutLine: true,
      cutLineMode: 'single_edge',
      cutLineSide: 'spine_edge',
      cutLineStyle: 'perforated',
      cutLineWeight: 'standard',
      showScissorIcon: true,
      showCornerMarks: true,
      showHeaderLabels: false,
      showHangFrame: true,
      hangFrameMargin: 0.22,
      showTearOutCaption: true,
      showPageNumbers: true,
      singleSidedTearOut: true,
      defaultBackDesign: 'frame_note',
      defaultFontFamily: 'sans',
      customOutsideMargin: 0.5,
      customTopMargin: 0.5,
      customBottomMargin: 0.5,
    },
  },
  kids_story: {
    label: 'Kids Story Book',
    shortLabel: 'Story',
    summary: 'Full-bleed illustrated picture book layout (no cut lines) with safe text area and page numbers.',
    defaults: {
      formatType: 'kids_story',
      binding: 'paperback',
      trimId: '8.5x8.5',
      paperType: 'premium_color',
      hasBleed: true,
      tearOutClearance: 0,
      showCutLine: false,
      showHangFrame: false,
      hangFrameMargin: 0,
      showTearOutCaption: false,
      showPageNumbers: true,
      singleSidedTearOut: false,
      defaultBackDesign: 'blank',
      defaultFontFamily: 'sans',
      indexStyle: 'contents',
      customOutsideMargin: 0.5,
      customTopMargin: 0.5,
      customBottomMargin: 0.5,
    },
  },
  regular: {
    label: 'Regular Story & Trade Book (All Ages)',
    shortLabel: 'Regular',
    summary: 'Classic KDP trade book layout (6×9 in default, no bleed, no cut lines) for regular stories, novels, nonfiction, memoirs, and anyone of any age.',
    defaults: {
      formatType: 'regular',
      binding: 'paperback',
      trimId: '6x9',
      paperType: 'cream_bw',
      hasBleed: false,
      tearOutClearance: 0,
      showCutLine: false,
      showHangFrame: false,
      hangFrameMargin: 0,
      showTearOutCaption: false,
      showPageNumbers: true,
      singleSidedTearOut: false,
      defaultBackDesign: 'blank',
      defaultFontFamily: 'serif',
      indexStyle: 'contents',
      customOutsideMargin: 0.5,
      customTopMargin: 0.625,
      customBottomMargin: 0.625,
    },
  },
};

/**
 * Complete official Amazon KDP Paperback (16 standard + custom) & Hardcover (5 fixed)
 * trim catalog with real per-trim ink/paper page-count caps (help topic G202145060).
 */
export const TRIM_PRESETS: TrimPreset[] = [
  // Regular Stories & Trade Books — All Ages (<= 6.12" W and <= 9" H)
  {
    id: '6x9',
    label: '6 × 9 in',
    width: 6,
    height: 9,
    paperbackSupported: true,
    hardcoverSupported: true,
    tier: 'Regular',
    categoryGroup: 'regular_stories',
    note: '★ Best for regular stories & books',
    bestFor: 'Top KDP standard for regular stories, novels, nonfiction, memoirs & all-ages books (Paperback & Hardcover).',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '5.5x8.5',
    label: '5.5 × 8.5 in',
    width: 5.5,
    height: 8.5,
    paperbackSupported: true,
    hardcoverSupported: true,
    tier: 'Regular',
    categoryGroup: 'regular_stories',
    note: 'Novels, memoirs & nonfiction',
    bestFor: 'Popular classic trade size for fiction, memoirs, devotionals & poetry (Paperback & Hardcover).',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '5x8',
    label: '5 × 8 in',
    width: 5,
    height: 8,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Regular',
    categoryGroup: 'regular_stories',
    note: 'Compact fiction & short stories',
    bestFor: 'Cozy pocket-friendly paperback size for fiction, novellas, romance & short story collections.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '5.25x8',
    label: '5.25 × 8 in',
    width: 5.25,
    height: 8,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Regular',
    categoryGroup: 'regular_stories',
    note: 'Digest fiction paperback',
    bestFor: 'Classic digest novel trim for general fiction and everyday reading.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '5.06x7.81',
    label: '5.06 × 7.81 in',
    width: 5.06,
    height: 7.81,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Regular',
    categoryGroup: 'regular_stories',
    note: 'UK B-format paperback',
    bestFor: 'Standard UK trade paperback size for novels and regular nonfiction.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },

  // Kids Picture, Coloring & Cutout Books
  {
    id: '8.5x11',
    label: '8.5 × 11 in',
    width: 8.5,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'kids_illustrated',
    note: 'US Letter · Cutout & coloring',
    bestFor: 'Best for kids cutout books, coloring books, activity sheets & printable workbooks.',
    maxPagesWhite: 590,
    maxPagesCream: 590,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 590,
  },
  {
    id: '8.5x8.5',
    label: '8.5 × 8.5 in',
    width: 8.5,
    height: 8.5,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'kids_illustrated',
    note: 'Square kids picture book',
    bestFor: 'Most popular square trim for full-bleed illustrated children’s picture books.',
    maxPagesWhite: 590,
    maxPagesCream: 590,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 590,
  },
  {
    id: '8.25x8.25',
    label: '8.25 × 8.25 in',
    width: 8.25,
    height: 8.25,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'kids_illustrated',
    note: 'Square illustrated book',
    bestFor: 'Balanced square size for storybooks, gift books & art books.',
    maxPagesWhite: 800,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 800,
  },
  {
    id: '8.25x6',
    label: '8.25 × 6 in',
    width: 8.25,
    height: 6,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'kids_illustrated',
    note: 'Landscape picture book',
    bestFor: 'Wide horizontal layout for scenic kids stories and illustrated spreads.',
    maxPagesWhite: 800,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 800,
  },

  // Large Format, Workbooks, Comics & Hardcover Editions (> 6.12" W or > 9" H)
  {
    id: '6.14x9.21',
    label: '6.14 × 9.21 in',
    width: 6.14,
    height: 9.21,
    paperbackSupported: true,
    hardcoverSupported: true,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Royal format (nonfiction & trade)',
    bestFor: 'Slightly taller hardcover & paperback size for longer nonfiction and biographies.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '6.69x9.61',
    label: '6.69 × 9.61 in',
    width: 6.69,
    height: 9.61,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Pinch / graphic novel',
    bestFor: 'Popular size for graphic novels, manga, and illustrated chapter books.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '7x10',
    label: '7 × 10 in',
    width: 7,
    height: 10,
    paperbackSupported: true,
    hardcoverSupported: true,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Workbook, manual & hardcover',
    bestFor: 'Clean spacious trim for textbooks, manuals, guided journals & hardcover picture books.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '7.44x9.69',
    label: '7.44 × 9.69 in',
    width: 7.44,
    height: 9.69,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Crown quarto',
    bestFor: 'Wide paperback size for study guides, technical manuals & workbooks.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '7.5x9.25',
    label: '7.5 × 9.25 in',
    width: 7.5,
    height: 9.25,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Journal & workbook',
    bestFor: 'Great everyday size for planners, recipe books, and activity workbooks.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '8x10',
    label: '8 × 10 in',
    width: 8,
    height: 10,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Cookbook, photo & art',
    bestFor: 'Spacious showcase trim for cookbooks, photography books, and art collections.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
  {
    id: '8.25x11',
    label: '8.25 × 11 in',
    width: 8.25,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: true,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'Largest hardcover trim',
    bestFor: 'Closest official KDP Hardcover equivalent to 8.5×11 US Letter.',
    maxPagesWhite: 590,
    maxPagesCream: 590,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 590,
  },
  {
    id: '8.27x11.69',
    label: '8.27 × 11.69 in (A4)',
    width: 8.27,
    height: 11.69,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Large',
    categoryGroup: 'workbooks_large',
    note: 'A4 international',
    bestFor: 'Standard international A4 workbook size (Standard Color not available on A4).',
    maxPagesWhite: 590,
    maxPagesCream: 590,
    maxPagesStdColor: 0, // Standard Color is NOT offered on A4
    maxPagesPremiumColor: 590,
  },
  {
    id: 'custom',
    label: 'Custom Size (Paperback)',
    width: 8.5,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: false,
    tier: 'Custom',
    categoryGroup: 'custom',
    note: '4–8.5" W × 6–11.69" H',
    bestFor: 'Custom paperback dimensions strictly within 4.00–8.50" wide × 6.00–11.69" tall.',
    maxPagesWhite: 828,
    maxPagesCream: 776,
    maxPagesStdColor: 600,
    maxPagesPremiumColor: 828,
  },
];

export const TRIM_GROUP_LABELS: Record<TrimCategoryGroup, string> = {
  regular_stories: 'Regular Stories & Trade Books (All Ages)',
  kids_illustrated: 'Kids Picture, Coloring & Cutout Books',
  workbooks_large: 'Workbooks, Comics & Large Format',
  custom: 'Custom Size (Paperback Only)',
};

/**
 * Official Amazon KDP Ink & Paper multipliers (exact inches per page for spine calculation).
 */
export const PAPER_SPECS: Record<
  PaperType,
  {
    label: string;
    caliper: number;
    minPaperbackPages: number;
    hardcoverSupported: boolean;
    note: string;
  }
> = {
  white_bw: {
    label: 'Black & White — White Paper',
    caliper: 0.002252,
    minPaperbackPages: 24,
    hardcoverSupported: true,
    note: '50–61 lb (74–90 GSM) bright white paper. Best for line art & cutouts.',
  },
  cream_bw: {
    label: 'Black & White — Cream Paper',
    caliper: 0.0025,
    minPaperbackPages: 24,
    hardcoverSupported: true,
    note: '50–61 lb (74–90 GSM) warm cream paper. Standard for novels & trade books.',
  },
  groundwood_bw: {
    label: 'Black & White — Groundwood Paper',
    caliper: 0.00235,
    minPaperbackPages: 24,
    hardcoverSupported: false,
    note: '45 lb (60 GSM) lighter-weight paperback option (select marketplaces).',
  },
  standard_color: {
    label: 'Standard Color — White Paper',
    caliper: 0.002252,
    minPaperbackPages: 72,
    hardcoverSupported: false,
    note: '50–61 lb white paper. Paperback only; 72–600 pages (not available on A4).',
  },
  premium_color: {
    label: 'Premium Color — White Paper',
    caliper: 0.002347,
    minPaperbackPages: 24,
    hardcoverSupported: true,
    note: '60–71 lb (88–105 GSM) heavier white stock. Best for kids picture books.',
  },
};

export const GUTTER_TABLE = [
  { label: '24 – 150 pages', min: 24, max: 150, gutter: 0.375 },
  { label: '151 – 300 pages', min: 151, max: 300, gutter: 0.5 },
  { label: '301 – 500 pages', min: 301, max: 500, gutter: 0.625 },
  { label: '501 – 700 pages', min: 501, max: 700, gutter: 0.75 },
  { label: '701 – 828 pages', min: 701, max: 828, gutter: 0.875 },
];

export const DEFAULT_BOOK_CONFIG: BookConfig = {
  title: 'Untitled Cutout Book',
  subtitle: '',
  author: '',
  formatType: 'kids_cutout',
  binding: 'paperback',
  trimId: '8.5x11',
  customTrimWidth: 8.5,
  customTrimHeight: 11,
  paperType: 'white_bw',
  coverFinish: 'matte',
  readingDirection: 'ltr',
  hasBleed: false,
  targetPageCount: 24,
  autoPageCountFromContent: false,
  tearOutClearance: 0.25,
  showCutLine: true,
  showTearOutCaption: true,
  showPageNumbers: true,
  showCutoutDimensionsOnProof: true,
  singleSidedTearOut: true,
  customOutsideMargin: 0.5,
  customTopMargin: 0.5,
  customBottomMargin: 0.5,
  backingStyle: 'blank',
  cutLineMode: 'single_edge',
  cutLineSide: 'spine_edge',
  cutLineStyle: 'perforated',
  cutLineWeight: 'standard',
  showScissorIcon: true,
  showCornerMarks: true,
  showHeaderLabels: false,
  showHangFrame: true,
  hangFrameMargin: 0.22,
  cutLineMigratedToGutter: true,
  showAboutThisBook: false,
  aboutBookHeading: 'About This Book',
  aboutBookText: '',
  lockCoverSize: true,
  defaultBackDesign: 'frame_note',
  defaultFontFamily: 'sans',
  coverFontFamily: 'serif',
};

export function getAvailableTrims(binding: BindingType): TrimPreset[] {
  return TRIM_PRESETS.filter((t) =>
    binding === 'hardcover' ? t.hardcoverSupported : t.paperbackSupported
  );
}

export function getAvailablePapers(binding: BindingType, trimId: string): PaperType[] {
  const trim = getTrimPreset(trimId);
  return (Object.keys(PAPER_SPECS) as PaperType[]).filter((key) => {
    if (binding === 'hardcover' && !PAPER_SPECS[key].hardcoverSupported) return false;
    if (binding === 'paperback' && key === 'standard_color' && trim.maxPagesStdColor === 0) return false;
    return true;
  });
}

export function getTrimDimensions(config: BookConfig): {
  width: number;
  height: number;
  preset: TrimPreset;
} {
  const preset = TRIM_PRESETS.find((t) => t.id === config.trimId) ?? TRIM_PRESETS[0];
  if (config.trimId === 'custom' && config.binding === 'paperback') {
    return {
      width: round4(Number(config.customTrimWidth) || 6),
      height: round4(Number(config.customTrimHeight) || 9),
      preset,
    };
  }
  return { width: preset.width, height: preset.height, preset };
}

export function getTrimPreset(trimId: string): TrimPreset {
  return TRIM_PRESETS.find((t) => t.id === trimId) ?? TRIM_PRESETS[0];
}

export function getMinimumInsideGutter(pageCount: number): number {
  if (pageCount <= 150) return 0.375;
  if (pageCount <= 300) return 0.5;
  if (pageCount <= 500) return 0.625;
  if (pageCount <= 700) return 0.75;
  return 0.875;
}

export function getMinPages(binding: BindingType, paperType: PaperType): number {
  if (binding === 'hardcover') return 75;
  return PAPER_SPECS[paperType].minPaperbackPages;
}

export function getMaxPages(
  binding: BindingType,
  paperType: PaperType,
  trimId: string,
  customW = 6,
  customH = 9
): number {
  if (binding === 'hardcover') return 550;
  const trim = getTrimPreset(trimId);

  if (trimId === 'custom') {
    const isVeryLarge = customW > 8.25 || customH > 10;
    if (paperType === 'standard_color') return 600;
    if (isVeryLarge) return 590;
    return paperType === 'cream_bw' ? 776 : 828;
  }

  switch (paperType) {
    case 'cream_bw':
      return trim.maxPagesCream;
    case 'groundwood_bw':
      return Math.min(trim.maxPagesWhite, 776);
    case 'standard_color':
      return trim.maxPagesStdColor || 600;
    case 'premium_color':
      return trim.maxPagesPremiumColor;
    case 'white_bw':
    default:
      return trim.maxPagesWhite;
  }
}

export function getFallbackTrimForBinding(trimId: string, binding: BindingType): string {
  const validTrims = getAvailableTrims(binding);
  if (validTrims.some((t) => t.id === trimId)) return trimId;
  if (binding === 'hardcover') {
    if (
      trimId === '8.5x11' ||
      trimId === '8x10' ||
      trimId === '8.27x11.69' ||
      trimId === 'custom'
    ) {
      return '8.25x11';
    }
    if (
      trimId === '8.5x8.5' ||
      trimId === '8.25x8.25' ||
      trimId === '7.5x9.25' ||
      trimId === '7.44x9.69'
    ) {
      return '7x10';
    }
    if (trimId === '5x8' || trimId === '5.06x7.81' || trimId === '5.25x8') {
      return '5.5x8.5';
    }
    return '6x9';
  }
  return validTrims[0]?.id ?? '6x9';
}

/**
 * Single source of truth for merging any BookConfig change (binding, trim, paper, bleed, margins).
 * Guarantees trim validity, paper compatibility, page-count clamping, and safe margin floors
 * so no view can silently overwrite or desync dimensions.
 */
export function resolveCompatibleBookConfig(
  current: BookConfig,
  patch: Partial<BookConfig>
): BookConfig {
  const merged: BookConfig = { ...current, ...patch };
  const binding = merged.binding;
  const trimId = getFallbackTrimForBinding(merged.trimId, binding);
  const validPapers = getAvailablePapers(binding, trimId);
  const paperType = validPapers.includes(merged.paperType)
    ? merged.paperType
    : validPapers.includes('premium_color')
    ? 'premium_color'
    : validPapers[0];

  const customTrimWidth = round4(Math.min(8.5, Math.max(4, Number(merged.customTrimWidth) || 6)));
  const customTrimHeight = round4(Math.min(11.69, Math.max(6, Number(merged.customTrimHeight) || 9)));

  const minPages = getMinPages(binding, paperType);
  const maxPages = getMaxPages(binding, paperType, trimId, customTrimWidth, customTrimHeight);
  const targetPageCount = Math.min(maxPages, Math.max(minPages, Math.round(merged.targetPageCount || minPages)));

  const minOuter = merged.hasBleed ? 0.5625 : 0.5;
  return {
    ...merged,
    binding,
    trimId,
    paperType,
    cutLineSide: 'spine_edge',
    customTrimWidth,
    customTrimHeight,
    targetPageCount,
    customOutsideMargin: round4(Math.max(minOuter, Number(merged.customOutsideMargin) || minOuter)),
    customTopMargin: round4(Math.max(minOuter, Number(merged.customTopMargin) || minOuter)),
    customBottomMargin: round4(Math.max(minOuter, Number(merged.customBottomMargin) || minOuter)),
  };
}

/**
 * Single source of truth for the exact even page count that BOTH the Complete Manuscript PDF
 * and the Cover Wrap spine calculation use.
 */
export function getExpectedManuscriptPageCount(
  config: BookConfig,
  renderedPageCount: number
): number {
  const minPages = getMinPages(config.binding, config.paperType);
  const effectiveMin = Math.max(minPages, config.lockCoverSize !== false ? config.targetPageCount : minPages);
  const targetEvenMin = effectiveMin % 2 === 0 ? effectiveMin : effectiveMin + 1;
  const minWithBarcode = Math.max(1, renderedPageCount);
  const evenWithBarcode = minWithBarcode % 2 === 0 ? minWithBarcode : minWithBarcode + 1;
  return Math.max(targetEvenMin, evenWithBarcode);
}

export function computeKdpMetrics(config: BookConfig, renderedPageCount: number): KdpMetrics {
  const { width: trimWidth, height: trimHeight, preset } = getTrimDimensions(config);
  const paper = PAPER_SPECS[config.paperType];
  const minPages = getMinPages(config.binding, config.paperType);
  const maxPages = getMaxPages(
    config.binding,
    config.paperType,
    config.trimId,
    config.customTrimWidth,
    config.customTrimHeight
  );

  const pageCount = config.autoPageCountFromContent
    ? Math.max(renderedPageCount, 1)
    : Math.max(config.targetPageCount, renderedPageCount);

  // KDP rounds odd interior page counts up to the next even number for spine calculations
  const evenSpinePageCount = pageCount % 2 === 1 ? pageCount + 1 : pageCount;

  const isCustomTrimValid =
    config.trimId !== 'custom' ||
    (config.binding === 'paperback' &&
      trimWidth >= 4 &&
      trimWidth <= 8.5 &&
      trimHeight >= 6 &&
      trimHeight <= 11.69);

  const isTrimValidForBinding =
    config.binding === 'paperback'
      ? preset.paperbackSupported && isCustomTrimValid
      : preset.hardcoverSupported && config.trimId !== 'custom';

  const isPaperValidForBinding =
    config.binding === 'paperback' ? true : paper.hardcoverSupported;

  const isPaperValidForTrim =
    config.binding === 'hardcover' ||
    config.paperType !== 'standard_color' ||
    preset.maxPagesStdColor > 0;

  let recommendedFallbackTrimId: string | null = null;
  if (!isTrimValidForBinding && config.binding === 'hardcover') {
    recommendedFallbackTrimId = getFallbackTrimForBinding(preset.id, 'hardcover');
  }

  // Amazon KDP official Bleed adds 0.125" to top, bottom, and outside edge (never inside gutter)
  const bleedAmount = config.hasBleed ? 0.125 : 0;
  const pdfWidth = round4(trimWidth + bleedAmount);
  const pdfHeight = round4(trimHeight + bleedAmount * 2);

  // Official KDP G201834260 minimums: 0.25" outer/top/bottom (no bleed) or 0.375" from trim = 0.500" from PDF edge (bleed);
  // inside gutter scales strictly by page count (0.375"–0.875").
  // FolioPress enforces a bulletproof 0.500" (no bleed) / 0.5625" (bleed) safe floor so KDP Print Previewer
  // never flags artwork, back designs, scissors, or page numbers near the margin line.
  const minInsideGutter = getMinimumInsideGutter(Math.max(pageCount, minPages));
  const minOuterMargin = config.hasBleed ? 0.5625 : 0.5;

  // Enforce safe minimum values automatically
  const outsideMargin = round4(Math.max(config.customOutsideMargin, minOuterMargin));
  const topMargin = round4(Math.max(config.customTopMargin, minOuterMargin));
  const bottomMargin = round4(Math.max(config.customBottomMargin, minOuterMargin));

  const effectiveInsideMargin = round4(Math.max(minInsideGutter, 0.5));
  const extraCut =
    config.formatType === 'kids_cutout' ? Math.max(0.15, config.tearOutClearance) : 0;
  const tearOutGutterEdge = round4(Math.max(effectiveInsideMargin, minInsideGutter + extraCut));

  const safeWidth = round4(Math.max(1, pdfWidth - effectiveInsideMargin - outsideMargin));
  const safeHeight = round4(Math.max(1, pdfHeight - topMargin - bottomMargin));

  const tearOutFrameWidth = round4(Math.max(1, pdfWidth - tearOutGutterEdge - outsideMargin));
  const tearOutFrameHeight = round4(Math.max(1, pdfHeight - topMargin - bottomMargin));

  // Exact official KDP spine width formulas
  const caliperPerPage = paper.caliper;
  const baseSpine = evenSpinePageCount * caliperPerPage;
  const spineWidth = round4(
    config.binding === 'hardcover' ? baseSpine + 0.189 : baseSpine
  );

  // KDP Case Laminate Hardcover wrap (0.591"), hinge (0.394"), overhang (0.125")
  const coverBleedOrWrap = config.binding === 'hardcover' ? 0.591 : 0.125;
  const hingeWidth = config.binding === 'hardcover' ? 0.394 : 0;
  const boardOverhang = config.binding === 'hardcover' ? 0.125 : 0;

  const coverWrapWidth = round4(
    config.binding === 'hardcover'
      ? coverBleedOrWrap * 2 + (trimWidth + boardOverhang) * 2 + hingeWidth * 2 + spineWidth
      : coverBleedOrWrap * 2 + trimWidth * 2 + spineWidth
  );
  const coverWrapHeight = round4(
    config.binding === 'hardcover'
      ? coverBleedOrWrap * 2 + trimHeight + boardOverhang * 2
      : coverBleedOrWrap * 2 + trimHeight
  );

  const trimTier =
    config.trimId === 'custom'
      ? 'Custom'
      : trimWidth <= 6.12 && trimHeight <= 9
      ? 'Regular'
      : 'Large';

  return {
    trimWidth,
    trimHeight,
    trimTier,
    bleedAmount,
    pdfWidth,
    pdfHeight,
    minInsideGutter,
    effectiveInsideMargin,
    minOuterMargin,
    outsideMargin,
    topMargin,
    bottomMargin,
    safeWidth,
    safeHeight,
    tearOutFrameWidth,
    tearOutFrameHeight,
    tearOutGutterEdge,
    pageCount,
    evenSpinePageCount,
    minPages,
    maxPages,
    spineTextEligible: evenSpinePageCount >= 79 || (config.binding === 'hardcover' && spineWidth >= 0.3),
    caliperPerPage,
    spineWidth,
    coverWrapWidth,
    coverWrapHeight,
    coverBleedOrWrap,
    hingeWidth,
    boardOverhang,
    isTrimValidForBinding,
    isPaperValidForBinding,
    isPaperValidForTrim,
    isCustomTrimValid,
    recommendedFallbackTrimId,
  };
}

export function runComplianceChecks(
  config: BookConfig,
  metrics: KdpMetrics,
  renderedPageCount: number
): ComplianceCheck[] {
  const checks: ComplianceCheck[] = [];

  if (!metrics.isCustomTrimValid) {
    checks.push({
      id: 'custom-trim',
      title: `Custom trim ${metrics.trimWidth}" × ${metrics.trimHeight}" is outside KDP limits`,
      status: 'error',
      detail: 'KDP custom paperback sizes must be 4.00–8.50 in wide and 6.00–11.69 in tall.',
      fixLabel: 'Clamp to valid size',
      fixAction: 'clamp_custom_trim',
    });
  } else if (!metrics.isTrimValidForBinding) {
    const fallback = getTrimPreset(metrics.recommendedFallbackTrimId ?? '8.25x11');
    checks.push({
      id: 'trim-compat',
      title: `${metrics.trimWidth} × ${metrics.trimHeight} in is not offered for KDP Hardcover`,
      status: 'error',
      detail: `KDP Hardcover supports 5.5×8.5, 6×9, 6.14×9.21, 7×10, and 8.25×11 in only. Switch to ${fallback.label}.`,
      fixLabel: `Switch to ${fallback.label}`,
      fixAction: 'switch_trim',
    });
  } else {
    checks.push({
      id: 'trim-compat',
      title: `Trim size ${metrics.trimWidth} × ${metrics.trimHeight} in (${metrics.trimTier}) is KDP-valid`,
      status: 'pass',
      detail: `Accepted for Amazon KDP ${config.binding === 'hardcover' ? 'Hardcover Case Laminate' : 'Paperback'} printing.`,
    });
  }

  if (!metrics.isPaperValidForBinding) {
    checks.push({
      id: 'paper-compat',
      title: `${PAPER_SPECS[config.paperType].label} is not offered on KDP Hardcover`,
      status: 'error',
      detail: 'Amazon KDP Hardcover only supports Black & White (white or cream) and Premium Color.',
      fixLabel: 'Switch to Premium Color',
      fixAction: 'switch_paper',
    });
  } else if (!metrics.isPaperValidForTrim) {
    checks.push({
      id: 'paper-trim-compat',
      title: 'Standard Color is not available on A4 (8.27 × 11.69 in)',
      status: 'error',
      detail: 'Switch to Premium Color or Black & White paper for A4 books.',
      fixLabel: 'Switch to Premium Color',
      fixAction: 'switch_paper',
    });
  }

  if (metrics.pageCount < metrics.minPages) {
    checks.push({
      id: 'page-count',
      title: `Below minimum page count (${metrics.pageCount} / ${metrics.minPages})`,
      status: 'error',
      detail: `KDP requires at least ${metrics.minPages} pages for ${config.binding} with ${PAPER_SPECS[config.paperType].label}. Rendered pages: ${renderedPageCount}.`,
      fixLabel: `Set to ${metrics.minPages} pages`,
      fixAction: 'raise_pages',
    });
  } else if (metrics.pageCount > metrics.maxPages) {
    checks.push({
      id: 'page-count',
      title: `Above maximum page count (${metrics.pageCount} / ${metrics.maxPages})`,
      status: 'error',
      detail: `KDP caps ${metrics.trimWidth}×${metrics.trimHeight} in ${PAPER_SPECS[config.paperType].label} at ${metrics.maxPages} pages.`,
      fixLabel: `Set to ${metrics.maxPages} pages`,
      fixAction: 'clamp_pages',
    });
  } else {
    checks.push({
      id: 'page-count',
      title: `Page count valid (${metrics.pageCount} pages · range ${metrics.minPages}–${metrics.maxPages})`,
      status: 'pass',
      detail:
        metrics.evenSpinePageCount >= 79
          ? 'Eligible for printed spine text (79+ pages).'
          : config.binding === 'hardcover' && metrics.spineWidth >= 0.3
          ? `Hardcover thick spine (${metrics.spineWidth.toFixed(3)}") supports previewed spine text. KDP officially recommends 79+ pages for guaranteed acceptance.`
          : 'Spine text is blocked by KDP under 79 pages (keep the spine blank or add pages).',
    });
  }

  if (config.formatType === 'kids_cutout' && config.tearOutClearance < 0.125) {
    checks.push({
      id: 'tear-out-clearance',
      title: 'Tight cutout clearance near the spine',
      status: 'warning',
      detail: `Only +${config.tearOutClearance.toFixed(2)}" beyond KDP's inside gutter. Adding +0.25" keeps scissors away from the glue.`,
      fixLabel: 'Set +0.25" clearance',
      fixAction: 'snap_margins',
    });
  } else if (config.formatType === 'kids_cutout') {
    checks.push({
      id: 'tear-out-clearance',
      title: `Cutout safe area: ${metrics.tearOutFrameWidth.toFixed(3)} × ${metrics.tearOutFrameHeight.toFixed(3)} in`,
      status: 'pass',
      detail: `Includes KDP's ${metrics.minInsideGutter.toFixed(3)}" inside gutter plus +${config.tearOutClearance.toFixed(3)}" extra clearance.`,
    });
  } else {
    checks.push({
      id: 'safe-live-area',
      title: `Live printable area: ${metrics.safeWidth.toFixed(3)} × ${metrics.safeHeight.toFixed(3)} in`,
      status: 'pass',
      detail: `Mirrored inside gutter (${metrics.minInsideGutter.toFixed(3)}") and outer/top/bottom margins (${metrics.outsideMargin.toFixed(3)}") match KDP requirements.`,
    });
  }

  checks.push({
    id: 'bleed-math',
    title: config.hasBleed
      ? `Bleed ON — PDF exports at ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in`
      : `No Bleed — PDF exports at ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in`,
    status: 'pass',
    detail: config.hasBleed
      ? 'Adds +0.125" on top, bottom, and outside edge (never inside spine). Safe floor keeps all text ≥ 0.5625" from PDF edge.'
      : 'Matches trim size exactly. Safe floor keeps all text ≥ 0.500" from PDF edge.',
  });

  checks.push({
    id: 'cover-sync',
    title: `Cover & Manuscript locked at ${metrics.evenSpinePageCount} pp · Spine ${metrics.spineWidth.toFixed(3)}"`,
    status: 'pass',
    detail: `Cover Wrap PDF (${metrics.coverWrapWidth.toFixed(3)} × ${metrics.coverWrapHeight.toFixed(3)}") and Interior PDF (${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)}") share one live calculation. Leave "My cover has a barcode" unchecked on KDP.`,
  });

  return checks;
}

export interface CoverImageBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CoverGeometry {
  wrapW: number;
  wrapH: number;
  bleedWrap: number;
  hinge: number;
  overhang: number;
  spineW: number;
  panelW: number;
  contentY: number;
  contentH: number;
  backX: number;
  leftHingeX: number;
  spineX: number;
  rightHingeX: number;
  frontX: number;
  safePadX: number;
  safePadY: number;
  barcodeW: number;
  barcodeH: number;
  barcodeX: number;
  barcodeY: number;
}

/**
 * Single source of truth for BOTH CoverAndSpecsView.tsx and exportKdpCoverWrapPdf.
 * Guarantees 1:1 trim, bleed, hinge, spine, barcode, and live-safe border math.
 */
export function computeCoverGeometry(
  config: BookConfig,
  metrics: KdpMetrics
): CoverGeometry {
  const wrapW = metrics.coverWrapWidth;
  const wrapH = metrics.coverWrapHeight;
  const bleedWrap = metrics.coverBleedOrWrap;
  const hinge = metrics.hingeWidth;
  const overhang = metrics.boardOverhang;
  const spineW = metrics.spineWidth;
  const panelW = metrics.trimWidth + overhang;
  const contentY = bleedWrap;
  const contentH = wrapH - bleedWrap * 2;
  const backX = bleedWrap;
  const leftHingeX = backX + panelW;
  const spineX = leftHingeX + hinge;
  const rightHingeX = spineX + spineW;
  const frontX = rightHingeX + hinge;

  // Amazon KDP warns if ANY cover text is < 0.375" from the trim edge.
  // Enforce a generous 0.500" safe margin inside paperback trim (0.625" from PDF outer bleed edge)
  // and 0.625" inside hardcover wrap fold (0.125" board overhang + 0.500" safe zone).
  const safePadX = config.binding === 'hardcover' ? 0.625 : 0.5;
  const safePadY = config.binding === 'hardcover' ? 0.625 : 0.5;

  // Exact official Amazon KDP 2.0" × 1.2" ISBN barcode keep-out zone:
  // Always 0.25" from the spine (paperback) / left hinge (hardcover) and 0.25" above the bottom trim edge.
  const barcodeW = 2.0;
  const barcodeH = 1.2;
  const barcodeX =
    config.readingDirection === 'ltr'
      ? backX + panelW - 0.25 - barcodeW
      : backX + 0.25;
  const barcodeY = contentY + contentH - overhang - 0.25 - barcodeH;

  return {
    wrapW,
    wrapH,
    bleedWrap,
    hinge,
    overhang,
    spineW,
    panelW,
    contentY,
    contentH,
    backX,
    leftHingeX,
    spineX,
    rightHingeX,
    frontX,
    safePadX,
    safePadY,
    barcodeW,
    barcodeH,
    barcodeX,
    barcodeY,
  };
}

/**
 * Computes exact target box (in inches on the cover wrap canvas) for a Front or Back cover image:
 * - 'cover' (Fill Bleed): fills the full bleed-inclusive panel out to the red wrap edge
 * - 'contain' (Fit Inside Borders): fits strictly INSIDE KDP's top/bottom/outer safe borders
 *   so zero artwork, borders, or text ever get pushed outside the top/bottom trim line!
 */
export function computeCoverImageBox(
  side: 'front' | 'back',
  fit: 'cover' | 'contain',
  geom: CoverGeometry
): CoverImageBox {
  if (fit === 'cover') {
    if (side === 'back') {
      return { x: 0, y: 0, w: geom.bleedWrap + geom.panelW, h: geom.wrapH };
    }
    return { x: geom.frontX, y: 0, w: geom.panelW + geom.bleedWrap, h: geom.wrapH };
  }
  // 'contain' — strictly inside KDP's safe borders (clears top, bottom, spine, and outer edges!)
  const panelLeft = side === 'back' ? geom.backX : geom.frontX;
  return {
    x: panelLeft + geom.safePadX,
    y: geom.contentY + geom.safePadY,
    w: Math.max(0.5, geom.panelW - geom.safePadX * 2),
    h: Math.max(0.5, geom.contentH - geom.safePadY * 2),
  };
}

/**
 * Automatically remaps & clamps every cover designer element when switching
 * Paperback ↔ Hardcover, changing trim sizes, or altering bleed/margins so
 * nothing ever overflows the safe zone, hinge crease, or KDP barcode box.
 */
export function reflowCoverDesignerForConfigChange(
  prevConfig: BookConfig,
  nextConfig: BookConfig,
  renderedPageCount: number
): CoverDesignerState | undefined {
  const prevDesign = prevConfig.coverDesigner;
  if (!prevDesign) return undefined;

  const prevMetrics = computeKdpMetrics(prevConfig, renderedPageCount);
  const nextMetrics = computeKdpMetrics(nextConfig, renderedPageCount);
  const prevG = computeCoverGeometry(prevConfig, prevMetrics);
  const nextG = computeCoverGeometry(nextConfig, nextMetrics);

  const clampPct = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const round2 = (v: number) => Math.round(v * 100) / 100;

  // Only scale fixed-point text layers when the physical cover panel width meaningfully changes (e.g. trim switch).
  // Front title already scales directly off panelW in both preview & PDF export, so never double-scale it.
  const panelWidthChanged = Math.abs(nextG.panelW - prevG.panelW) > 0.05;
  const scaleRatio = panelWidthChanged
    ? clampPct(nextG.panelW / Math.max(1, prevG.panelW), 0.72, 1.38)
    : 1;

  const keepLayer = (
    layer: CoverElementLayout | undefined,
    fallback: CoverElementLayout,
    opts?: { autoScale?: boolean; extraBottomReserveIn?: number }
  ): CoverElementLayout => {
    const src = { ...fallback, ...layer };
    const safeMinX = clampPct((nextG.safePadX / Math.max(1, nextG.panelW)) * 100, 4, 24);
    const safeMaxX = 100 - safeMinX;
    const safeMinY = clampPct((nextG.safePadY / Math.max(1, nextG.contentH)) * 100, 4, 22);
    const bottomReserve = Math.max(nextG.safePadY, opts?.extraBottomReserveIn ?? 0);
    const safeMaxY = clampPct(
      ((nextG.contentH - bottomReserve) / Math.max(1, nextG.contentH)) * 100,
      36,
      96
    );

    const nextX = round2(clampPct(src.x, safeMinX, safeMaxX));
    const nextY = round2(clampPct(src.y, safeMinY, safeMaxY));
    const nextScale = opts?.autoScale && panelWidthChanged
      ? round2(clampPct((src.scale || 1) * scaleRatio, 0.45, 2.2))
      : round2(src.scale || 1);

    return {
      x: nextX,
      y: nextY,
      scale: nextScale,
    };
  };

  const backBarcodeReserve = nextG.barcodeH + nextG.overhang + 0.3;
  const keepImage = (img: CoverImageLayer | undefined): CoverImageLayer | undefined => {
    if (!img) return undefined;
    if (img.fit === 'cover') {
      // Keep full-bleed backdrops smoothly locked edge-to-edge on the new panel dimensions
      return {
        ...img,
        x: round2(clampPct(img.x ?? 50, 35, 65)),
        y: round2(clampPct(img.y ?? 50, 35, 65)),
        scale: round2(Math.max(1, img.scale || 1)),
      };
    }
    return {
      ...img,
      x: round2(clampPct(img.x ?? 50, 10, 90)),
      y: round2(clampPct(img.y ?? 50, 10, 90)),
    };
  };

  return {
    ...prevDesign,
    ...(prevDesign.frontImage ? { frontImage: keepImage(prevDesign.frontImage) } : {}),
    ...(prevDesign.backImage ? { backImage: keepImage(prevDesign.backImage) } : {}),
    ...(prevDesign.frontTitle
      ? { frontTitle: keepLayer(prevDesign.frontTitle, { x: 50, y: 15, scale: 1 }, { autoScale: false }) }
      : {}),
    ...(prevDesign.frontSubtitle
      ? { frontSubtitle: keepLayer(prevDesign.frontSubtitle, { x: 50, y: 24, scale: 1 }, { autoScale: true }) }
      : {}),
    ...(prevDesign.frontAuthor
      ? { frontAuthor: keepLayer(prevDesign.frontAuthor, { x: 50, y: 90, scale: 1 }, { autoScale: true }) }
      : {}),
    ...(prevDesign.backHeading
      ? {
          backHeading: keepLayer(
            prevDesign.backHeading,
            { x: 50, y: 26, scale: 1 },
            { autoScale: true, extraBottomReserveIn: backBarcodeReserve }
          ),
        }
      : {}),
    ...(prevDesign.backText
      ? {
          backText: keepLayer(
            prevDesign.backText,
            { x: 50, y: 46, scale: 1 },
            { autoScale: true, extraBottomReserveIn: backBarcodeReserve + 0.15 }
          ),
        }
      : {}),
    ...(prevDesign.spine ? { spine: { ...prevDesign.spine } } : {}),
  };
}

export function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}
