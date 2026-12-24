export type BindingType = 'paperback' | 'hardcover';

export type PaperType = 'white_bw' | 'cream_bw' | 'standard_color' | 'premium_color';

export type BookFormatType = 'kids_cutout' | 'kids_story' | 'regular';

export type CoverFinish = 'matte' | 'glossy';

export type ReadingDirection = 'ltr' | 'rtl';

export interface TrimPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  paperbackSupported: boolean;
  hardcoverSupported: boolean;
  category: string;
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
  // Extra safety space added beyond KDP's inside gutter so cutting/tearing never hits glue
  tearOutClearance: number;
  // Printable dashed cut-out box
  showCutLine: boolean;
  // Show short title/caption inside top/bottom of page
  showTearOutCaption: boolean;
  // Show printable page number (popular for regular books & kids story books)
  showPageNumbers: boolean;
  // Print cutout dimensions on proof guides
  showCutoutDimensionsOnProof: boolean;
  // Off by default so every page holds content; users can turn on for marker bleed protection
  singleSidedTearOut: boolean;
  // User margins (auto-clamped to >= KDP minimum!)
  customOutsideMargin: number;
  customTopMargin: number;
  customBottomMargin: number;
  backingStyle: 'blank' | 'subtle_note';
  cutLineStyle: 'dashed' | 'dotted';
}

export interface KdpMetrics {
  trimWidth: number;
  trimHeight: number;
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
  // Exact physical dimensions of the cutout / live printable area
  tearOutFrameWidth: number;
  tearOutFrameHeight: number;
  tearOutGutterEdge: number;
  pageCount: number;
  minPages: number;
  maxPages: number;
  caliperPerPage: number;
  spineWidth: number;
  coverWrapWidth: number;
  coverWrapHeight: number;
  coverBleedOrWrap: number;
  hingeWidth: number;
  boardOverhang: number;
  isTrimValidForBinding: boolean;
  isPaperValidForBinding: boolean;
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
    summary: 'Every sheet is designed to be colored, cut, or ripped out cleanly with exact cutout dimensions and safe gutter clearance.',
    defaults: {
      formatType: 'kids_cutout',
      binding: 'paperback',
      trimId: '8.5x11',
      paperType: 'white_bw',
      hasBleed: false,
      tearOutClearance: 0.25,
      showCutLine: true,
      showTearOutCaption: true,
      showPageNumbers: false,
      singleSidedTearOut: false,
      customOutsideMargin: 0.375,
      customTopMargin: 0.375,
      customBottomMargin: 0.375,
    },
  },
  kids_story: {
    label: 'Kids Story Book',
    shortLabel: 'Story',
    summary: 'Illustrated picture book layout with full-bleed artwork support, story captions, and soft safe zones around text.',
    defaults: {
      formatType: 'kids_story',
      binding: 'paperback',
      trimId: '8.5x8.5',
      paperType: 'premium_color',
      hasBleed: true,
      tearOutClearance: 0,
      showCutLine: false,
      showTearOutCaption: false,
      showPageNumbers: true,
      singleSidedTearOut: false,
      customOutsideMargin: 0.5,
      customTopMargin: 0.5,
      customBottomMargin: 0.5,
    },
  },
  regular: {
    label: 'Regular Style Book',
    shortLabel: 'Regular',
    summary: 'Classic trade paperback or hardcover layout with mirrored book margins, clean running page numbers, and optional images.',
    defaults: {
      formatType: 'regular',
      binding: 'paperback',
      trimId: '6x9',
      paperType: 'cream_bw',
      hasBleed: false,
      tearOutClearance: 0,
      showCutLine: false,
      showTearOutCaption: false,
      showPageNumbers: true,
      singleSidedTearOut: false,
      customOutsideMargin: 0.5,
      customTopMargin: 0.625,
      customBottomMargin: 0.625,
    },
  },
};

export const TRIM_PRESETS: TrimPreset[] = [
  {
    id: '8.5x11',
    label: '8.5 × 11 in',
    width: 8.5,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Kids Coloring & Cutout',
  },
  {
    id: '8.25x11',
    label: '8.25 × 11 in',
    width: 8.25,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: true,
    category: 'Largest Hardcover-Ready',
  },
  {
    id: '8.5x8.5',
    label: '8.5 × 8.5 in',
    width: 8.5,
    height: 8.5,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Square Picture Book',
  },
  {
    id: '8.25x8.25',
    label: '8.25 × 8.25 in',
    width: 8.25,
    height: 8.25,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Square Kids Book',
  },
  {
    id: '8.25x6',
    label: '8.25 × 6 in',
    width: 8.25,
    height: 6,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Landscape Story Book',
  },
  {
    id: '8x10',
    label: '8 × 10 in',
    width: 8,
    height: 10,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Large Activity Book',
  },
  {
    id: '7.5x9.25',
    label: '7.5 × 9.25 in',
    width: 7.5,
    height: 9.25,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Workbook & Journal',
  },
  {
    id: '7.44x9.69',
    label: '7.44 × 9.69 in',
    width: 7.44,
    height: 9.69,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Crown Quarto',
  },
  {
    id: '7x10',
    label: '7 × 10 in',
    width: 7,
    height: 10,
    paperbackSupported: true,
    hardcoverSupported: true,
    category: 'Hardcover Workbook',
  },
  {
    id: '6.69x9.61',
    label: '6.69 × 9.61 in',
    width: 6.69,
    height: 9.61,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Pinch / Comic',
  },
  {
    id: '6.14x9.21',
    label: '6.14 × 9.21 in',
    width: 6.14,
    height: 9.21,
    paperbackSupported: true,
    hardcoverSupported: true,
    category: 'Royal Hardcover',
  },
  {
    id: '6x9',
    label: '6 × 9 in',
    width: 6,
    height: 9,
    paperbackSupported: true,
    hardcoverSupported: true,
    category: 'Standard Trade Book',
  },
  {
    id: '5.5x8.5',
    label: '5.5 × 8.5 in',
    width: 5.5,
    height: 8.5,
    paperbackSupported: true,
    hardcoverSupported: true,
    category: 'Digest Book',
  },
  {
    id: '5.25x8',
    label: '5.25 × 8 in',
    width: 5.25,
    height: 8,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Compact Trade',
  },
  {
    id: '5.06x7.81',
    label: '5.06 × 7.81 in',
    width: 5.06,
    height: 7.81,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'UK B-Format',
  },
  {
    id: '5x8',
    label: '5 × 8 in',
    width: 5,
    height: 8,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: 'Small Paperback',
  },
  {
    id: 'custom',
    label: 'Custom Size',
    width: 8.5,
    height: 11,
    paperbackSupported: true,
    hardcoverSupported: false,
    category: '4–8.5" × 6–11.69"',
  },
];

export const PAPER_SPECS: Record<
  PaperType,
  {
    label: string;
    caliper: number;
    maxPaperbackPages: number;
    maxHardcoverPages: number;
    hardcoverSupported: boolean;
    note: string;
  }
> = {
  white_bw: {
    label: 'Black & White — White Paper',
    caliper: 0.002252,
    maxPaperbackPages: 828,
    maxHardcoverPages: 550,
    hardcoverSupported: true,
    note: 'Crisp bright pages — best for black-line coloring & cutouts.',
  },
  cream_bw: {
    label: 'Black & White — Cream Paper',
    caliper: 0.0025,
    maxPaperbackPages: 776,
    maxHardcoverPages: 550,
    hardcoverSupported: true,
    note: 'Warm thicker paper — ideal for regular novels & reading books.',
  },
  standard_color: {
    label: 'Standard Color — White Paper',
    caliper: 0.002252,
    maxPaperbackPages: 600,
    maxHardcoverPages: 0,
    hardcoverSupported: false,
    note: 'Budget color ink (Paperback only; not offered for KDP Hardcover).',
  },
  premium_color: {
    label: 'Premium Color — White Paper',
    caliper: 0.002347,
    maxPaperbackPages: 828,
    maxHardcoverPages: 550,
    hardcoverSupported: true,
    note: 'Richer color & heavier stock — best for kids story books & markers.',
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
  showPageNumbers: false,
  showCutoutDimensionsOnProof: true,
  singleSidedTearOut: false,
  customOutsideMargin: 0.375,
  customTopMargin: 0.375,
  customBottomMargin: 0.375,
  backingStyle: 'blank',
  cutLineStyle: 'dashed',
};

export function getTrimDimensions(config: BookConfig): { width: number; height: number; preset: TrimPreset } {
  const preset = TRIM_PRESETS.find((t) => t.id === config.trimId) ?? TRIM_PRESETS[0];
  if (config.trimId === 'custom') {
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

export function getMinPages(binding: BindingType): number {
  return binding === 'hardcover' ? 75 : 24;
}

export function getMaxPages(binding: BindingType, paperType: PaperType): number {
  const spec = PAPER_SPECS[paperType];
  if (binding === 'hardcover') {
    return spec.hardcoverSupported ? spec.maxHardcoverPages : 550;
  }
  return spec.maxPaperbackPages;
}

export function computeKdpMetrics(config: BookConfig, renderedPageCount: number): KdpMetrics {
  const { width: trimWidth, height: trimHeight, preset } = getTrimDimensions(config);
  const paper = PAPER_SPECS[config.paperType];
  const minPages = getMinPages(config.binding);
  const maxPages = getMaxPages(config.binding, config.paperType);

  const pageCount = config.autoPageCountFromContent
    ? Math.max(renderedPageCount, 1)
    : Math.max(config.targetPageCount, renderedPageCount);

  const isCustomTrimValid =
    config.trimId !== 'custom' ||
    (trimWidth >= 4 && trimWidth <= 8.5 && trimHeight >= 6 && trimHeight <= 11.69);

  const isTrimValidForBinding =
    config.binding === 'paperback'
      ? preset.paperbackSupported && isCustomTrimValid
      : preset.hardcoverSupported && config.trimId !== 'custom';

  const isPaperValidForBinding =
    config.binding === 'paperback' ? true : paper.hardcoverSupported;

  let recommendedFallbackTrimId: string | null = null;
  if (!isTrimValidForBinding && config.binding === 'hardcover') {
    if (preset.id === '8.5x11' || preset.id === '8x10' || preset.id === 'custom') {
      recommendedFallbackTrimId = '8.25x11';
    } else if (preset.id === '8.5x8.5' || preset.id === '8.25x8.25' || preset.id === '7.5x9.25' || preset.id === '7.44x9.69') {
      recommendedFallbackTrimId = '7x10';
    } else if (preset.id === '5x8' || preset.id === '5.06x7.81' || preset.id === '5.25x8') {
      recommendedFallbackTrimId = '5.5x8.5';
    } else {
      recommendedFallbackTrimId = '6x9';
    }
  }

  // Amazon KDP Bleed adds 0.125" to top, bottom, and outside edge (never inside gutter)
  const bleedAmount = config.hasBleed ? 0.125 : 0;
  const pdfWidth = round4(trimWidth + bleedAmount);
  const pdfHeight = round4(trimHeight + bleedAmount * 2);

  // Inside gutter scales strictly with page count
  const minInsideGutter = getMinimumInsideGutter(Math.max(pageCount, minPages));
  const minOuterMargin = config.hasBleed ? 0.375 : 0.25;

  // Enforce safe minimum values automatically
  const outsideMargin = round4(Math.max(config.customOutsideMargin, minOuterMargin));
  const topMargin = round4(Math.max(config.customTopMargin, minOuterMargin));
  const bottomMargin = round4(Math.max(config.customBottomMargin, minOuterMargin));

  const effectiveInsideMargin = round4(minInsideGutter);
  const extraCut = config.formatType === 'kids_cutout' ? config.tearOutClearance : 0;
  const tearOutGutterEdge = round4(minInsideGutter + extraCut);

  const safeWidth = round4(Math.max(1, pdfWidth - effectiveInsideMargin - outsideMargin));
  const safeHeight = round4(Math.max(1, pdfHeight - topMargin - bottomMargin));

  const tearOutFrameWidth = round4(Math.max(1, pdfWidth - tearOutGutterEdge - outsideMargin));
  const tearOutFrameHeight = round4(Math.max(1, pdfHeight - topMargin - bottomMargin));

  // Spine & full cover wrap formulas (official KDP paperback & case-laminate specs)
  const caliperPerPage = paper.caliper;
  const baseSpine = pageCount * caliperPerPage;
  const spineWidth = round4(
    config.binding === 'hardcover' ? baseSpine + 0.189 : baseSpine
  );

  // Hardcover wrap: 0.591" all around, board overhang 0.125", hinge 0.394"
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

  return {
    trimWidth,
    trimHeight,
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
    minPages,
    maxPages,
    caliperPerPage,
    spineWidth,
    coverWrapWidth,
    coverWrapHeight,
    coverBleedOrWrap,
    hingeWidth,
    boardOverhang,
    isTrimValidForBinding,
    isPaperValidForBinding,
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
      detail: `KDP Hardcover supports 5.5×8.5, 6×9, 6.14×9.21, 7×10, and 8.25×11 in only. Switch to ${fallback.label} to stay eligible.`,
      fixLabel: `Switch to ${fallback.label}`,
      fixAction: 'switch_trim',
    });
  } else {
    checks.push({
      id: 'trim-compat',
      title: `Trim size ${metrics.trimWidth} × ${metrics.trimHeight} in is KDP-valid`,
      status: 'pass',
      detail: `Accepted for Amazon KDP ${config.binding === 'hardcover' ? 'Hardcover Case Laminate' : 'Paperback'} printing.`,
    });
  }

  if (!metrics.isPaperValidForBinding) {
    checks.push({
      id: 'paper-compat',
      title: 'Standard Color ink is not supported on KDP Hardcover',
      status: 'error',
      detail: 'Amazon KDP Hardcover requires Black & White (white or cream) or Premium Color ink.',
      fixLabel: 'Switch to Premium Color',
      fixAction: 'switch_paper',
    });
  }

  if (metrics.pageCount < metrics.minPages) {
    checks.push({
      id: 'page-count',
      title: `Below ${config.binding} minimum page count (${metrics.pageCount} / ${metrics.minPages})`,
      status: 'error',
      detail: `KDP requires at least ${metrics.minPages} pages for ${config.binding}. You currently have ${renderedPageCount} active pages.`,
      fixLabel: `Set target to ${metrics.minPages} pages`,
      fixAction: 'raise_pages',
    });
  } else if (metrics.pageCount > metrics.maxPages) {
    checks.push({
      id: 'page-count',
      title: `Above ${config.binding} maximum (${metrics.pageCount} / ${metrics.maxPages})`,
      status: 'error',
      detail: `Reduce page count or switch paper type to stay under KDP's ${metrics.maxPages}-page ceiling.`,
    });
  } else {
    checks.push({
      id: 'page-count',
      title: `Page count valid (${metrics.pageCount} pages)`,
      status: 'pass',
      detail: `Within KDP's ${metrics.minPages}–${metrics.maxPages} page limit for ${PAPER_SPECS[config.paperType].label}.`,
    });
  }

  if (config.formatType === 'kids_cutout' && config.tearOutClearance < 0.125) {
    checks.push({
      id: 'tear-out-clearance',
      title: 'Very tight cutout space near the spine',
      status: 'warning',
      detail: `Only +${config.tearOutClearance.toFixed(2)}" beyond the binding gutter. Adding +0.25" prevents kids from ripping into the spine glue.`,
      fixLabel: 'Set +0.25" clearance',
      fixAction: 'snap_margins',
    });
  } else if (config.formatType === 'kids_cutout') {
    checks.push({
      id: 'tear-out-clearance',
      title: `Cutout area: ${metrics.tearOutFrameWidth.toFixed(3)} × ${metrics.tearOutFrameHeight.toFixed(3)} in`,
      status: 'pass',
      detail: `Includes ${metrics.minInsideGutter.toFixed(3)}" binding gutter plus +${config.tearOutClearance.toFixed(3)}" extra cutout room from the spine.`,
    });
  }

  checks.push({
    id: 'bleed-math',
    title: config.hasBleed
      ? `Bleed ON — PDF exports at ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in`
      : `No Bleed — PDF exports at ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in`,
    status: 'pass',
    detail: config.hasBleed
      ? 'Adds +0.125" on top, bottom, and outside edge (never on the inside spine). Outer/top/bottom safe margin minimum is 0.375".'
      : 'Matches trim size exactly. Minimum safe outer/top/bottom margin is 0.25".',
  });

  return checks;
}

export function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}
