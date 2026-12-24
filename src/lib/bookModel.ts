import {
  BOOK_FORMAT_PRESETS,
  DEFAULT_BOOK_CONFIG,
  getAvailablePapers,
  getAvailableTrims,
  getMaxPages,
  getMinPages,
  type BookConfig,
  type BookFormatType,
} from './kdpSpecs';
import firstCutoutGodUrl from '../assets/images/first_cutout_god_1798136434715.jpg';
import coverCreationColorUrl from '../assets/images/cover_creation_color_1798137711201.jpg';

export const DEFAULT_COLOR_COVER_URL = coverCreationColorUrl;

export type PageKind = 'title' | 'artwork' | 'story_text' | 'svg_activity' | 'backing' | 'practice';

export type ActivityTemplateId =
  | 'scissor_waves'
  | 'connect_dots'
  | 'grid_draw'
  | 'bookmarks'
  | 'certificate'
  | 'tracing_abc';

export type ImageFitMode = 'contain' | 'cover_frame' | 'blend_trim' | 'cover_bleed';

export interface BookPageItem {
  id: string;
  kind: PageKind;
  title: string;
  caption: string;
  bodyText?: string;
  category: string;
  imageUrl?: string;
  imageNaturalWidth?: number;
  imageNaturalHeight?: number;
  svgTemplateId?: ActivityTemplateId;
  // Individual page cutout toggle
  isTearOut: boolean;
  // Fit mode: fit inside cutout, fill cutout frame, or edge-to-edge bleed
  scaleMode: ImageFitMode;
  // Manual image positioning & sizing inside the page
  imageScale: number; // 0.5 to 2.0 (default 1)
  imageOffsetX: number; // -50 to 50 (% of frame width)
  imageOffsetY: number; // -50 to 50 (% of frame height)
  imageRotation: number; // 0, 90, 180, 270
  showHeaderText: boolean;
  // When true, never draw a cutout perforation line on this page (used for front/opening pages)
  isFrontPage?: boolean;
  // Optional printed text on the reverse (BACK) side when single-sided cutout mode is active
  backHeading?: string;
  backText?: string;
}

export const FIRST_CUTOUT_BACK_HEADING = 'Dedication';
export const FIRST_CUTOUT_BACK_TEXT = `To Jesus,

My name is Isaiah Aiken, and I created this book as my very first book to honor God and to give children more coloring and art.

My hope is that these pages bring joy to your home and help families grow closer to God together.

— Isaiah Aiken`;

export interface RenderedSpreadPage {
  item: BookPageItem;
  pageNumber: number;
  side: 'recto' | 'verso';
  isAutoInsertedBacking?: boolean;
}

export interface BookDraft {
  id: string;
  updatedAt: number;
  createdAt: number;
  config: BookConfig;
  pages: BookPageItem[];
}

export const LIBRARY_STORAGE_KEY = 'foliopress_device_library_v2';

export function makeDefaultPage(overrides: Partial<BookPageItem> = {}): BookPageItem {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'artwork',
    title: 'Cutout Page',
    caption: '',
    bodyText: '',
    category: 'Blank Cutout Sheet',
    isTearOut: true,
    scaleMode: 'contain',
    imageScale: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    imageRotation: 0,
    showHeaderText: true,
    ...overrides,
  };
}

export function createStarterPagesForFormat(formatType: BookFormatType): BookPageItem[] {
  if (formatType === 'kids_cutout') {
    return [
      makeDefaultPage({
        id: `page-cutout-1-${Date.now()}`,
        kind: 'artwork',
        title: 'Creation — Dove & Garden',
        caption: '',
        category: 'Front Opening Page',
        imageUrl: firstCutoutGodUrl,
        isTearOut: false,
        isFrontPage: true,
        scaleMode: 'blend_trim',
        showHeaderText: false,
        backHeading: FIRST_CUTOUT_BACK_HEADING,
        backText: FIRST_CUTOUT_BACK_TEXT,
      }),
    ];
  }

  if (formatType === 'kids_story') {
    return [
      makeDefaultPage({
        id: `page-title-${Date.now()}`,
        kind: 'title',
        title: 'Title Page',
        caption: '',
        category: 'Front Matter',
        isTearOut: false,
        scaleMode: 'contain',
        showHeaderText: false,
      }),
      makeDefaultPage({
        id: `page-story-1-${Date.now() + 1}`,
        kind: 'artwork',
        title: 'Story Scene 1',
        caption: 'Write your story sentence below the illustration.',
        category: 'Story Illustration',
        isTearOut: false,
        scaleMode: 'cover_bleed',
        showHeaderText: false,
      }),
    ];
  }

  return [
    makeDefaultPage({
      id: `page-title-${Date.now()}`,
      kind: 'title',
      title: 'Title Page',
      caption: '',
      category: 'Front Matter',
      isTearOut: false,
      scaleMode: 'contain',
      showHeaderText: false,
    }),
    makeDefaultPage({
      id: `page-ch-1-${Date.now() + 1}`,
      kind: 'story_text',
      title: 'Chapter 1',
      caption: '',
      bodyText: 'Start typing your chapter text here. Every margin, inside gutter, and page number automatically obeys your Amazon KDP Paperback or Hardcover settings.',
      category: 'Text Page',
      isTearOut: false,
      scaleMode: 'contain',
      showHeaderText: true,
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

  const validTrims = getAvailableTrims(binding);
  const desiredTrimId = preset.trimId ?? DEFAULT_BOOK_CONFIG.trimId;
  const nextTrimId = validTrims.some((t) => t.id === desiredTrimId)
    ? desiredTrimId
    : desiredTrimId === '8.5x11'
    ? '8.25x11'
    : desiredTrimId === '8.5x8.5'
    ? '7x10'
    : validTrims[0]?.id ?? '6x9';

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

export function loadDeviceLibrary(): BookDraft[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw === null) {
      return [
        createNewDraft({
          title: 'My Kids Cutout Book',
          author: 'Isaiah Aiken',
          formatType: 'kids_cutout',
          binding: 'paperback',
          includeStarterPage: true,
        }),
      ];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return (parsed as BookDraft[]).map((d) => {
      const mergedConfig: BookConfig = {
        ...DEFAULT_BOOK_CONFIG,
        ...d.config,
      };
      const isUntouchedEmptyCutoutStarter =
        mergedConfig.formatType === 'kids_cutout' &&
        Array.isArray(d.pages) &&
        d.pages.length === 1 &&
        d.pages[0].kind === 'artwork' &&
        !d.pages[0].imageUrl;
      const isStarterFirstCutoutNeedsUpgrade =
        mergedConfig.formatType === 'kids_cutout' &&
        Array.isArray(d.pages) &&
        d.pages.length >= 1 &&
        d.pages[0].kind === 'artwork' &&
        d.pages[0].title === 'Creation — Dove & Garden' &&
        (!d.pages[0].backText || d.pages[0].isFrontPage !== true || d.pages[0].isTearOut === true);

      let pages = d.pages;
      if (isUntouchedEmptyCutoutStarter) {
        pages = [
          {
            ...d.pages[0],
            title: 'Creation — Dove & Garden',
            caption: '',
            category: 'Front Opening Page',
            imageUrl: firstCutoutGodUrl,
            isTearOut: false,
            isFrontPage: true,
            scaleMode: 'blend_trim' as const,
            showHeaderText: false,
            backHeading: FIRST_CUTOUT_BACK_HEADING,
            backText: FIRST_CUTOUT_BACK_TEXT,
          },
        ];
        if (!mergedConfig.author) mergedConfig.author = 'Isaiah Aiken';
      } else if (isStarterFirstCutoutNeedsUpgrade) {
        pages = d.pages.map((p, i) =>
          i === 0
            ? {
                ...p,
                category: 'Front Opening Page',
                isTearOut: false,
                isFrontPage: true,
                scaleMode: 'blend_trim' as const,
                backHeading: p.backHeading || FIRST_CUTOUT_BACK_HEADING,
                backText: p.backText || FIRST_CUTOUT_BACK_TEXT,
              }
            : p
        );
        if (!mergedConfig.author) mergedConfig.author = 'Isaiah Aiken';
      }
      return {
        ...d,
        config: mergedConfig,
        pages,
      };
    });
  } catch {
    return [];
  }
}

export function saveDeviceLibrary(drafts: BookDraft[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(drafts));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Browser storage is full (large imported images). Download a JSON backup to save safely.',
    };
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
  }
}

export function buildRenderedSequence(
  pages: BookPageItem[],
  singleSidedTearOut: boolean,
  readingDirection: 'ltr' | 'rtl' = 'ltr'
): RenderedSpreadPage[] {
  const result: RenderedSpreadPage[] = [];

  for (const item of pages) {
    const hasBackText = Boolean(item.backText && item.backText.trim());
    const needsReverseLeaf = (singleSidedTearOut && item.isTearOut) || hasBackText;

    if (needsReverseLeaf) {
      if ((result.length + 1) % 2 === 0) {
        result.push({
          item: makeDefaultPage({
            id: `auto-pad-before-${item.id}`,
            kind: 'backing',
            title: 'Blank Reverse Page',
            caption: 'Auto-inserted so the front page sits on a right-hand recto leaf.',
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

      result.push({
        item: makeDefaultPage({
          id: `auto-backing-${item.id}`,
          kind: 'backing',
          title: hasBackText ? (item.backHeading?.trim() || 'Dedication') : 'Marker Bleed Protection Page',
          caption: hasBackText
            ? ''
            : 'Intentionally blank so crayons and markers never bleed onto the next drawing.',
          bodyText: hasBackText ? item.backText!.trim() : '',
          category: hasBackText ? 'Back Side Message' : 'Auto Backing',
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
 * Builds a complete, Amazon KDP submission-ready manuscript sequence that:
 * 1) Preserves every user page in exact order (Page 1 Front with NO cut line, Page 2 Dedication, etc.)
 * 2) Pads up to KDP's required minimum even page count with clean printable drawing/activity pages
 *    paired with blank reverse marker-bleed backs (or clean lined/blank pages for story/regular books)
 * 3) Keeps the final leaf completely blank to leave room for Amazon KDP's printed barcode.
 */
export function buildCompleteManuscriptSequence(
  pages: BookPageItem[],
  config: BookConfig,
  minPages: number
): RenderedSpreadPage[] {
  const base = buildRenderedSequence(pages, config.singleSidedTearOut, config.readingDirection);
  const targetEvenMin = minPages % 2 === 0 ? minPages : minPages + 1;
  const targetTotal = Math.max(
    targetEvenMin,
    base.length % 2 === 0 ? base.length : base.length + 1
  );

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
          title: 'Final Leaf (Reserved for KDP Barcode)',
          category: 'Auto Backing',
          isTearOut: false,
          showHeaderText: false,
        }),
        pageNumber: nextNum,
        side: makeSide(nextNum),
        isAutoInsertedBacking: true,
      });
    } else if (isCutout && isFront) {
      out.push({
        item: makeDefaultPage({
          id: `ms-practice-${nextNum}`,
          kind: 'practice',
          title: `Draw & Color Page ${practiceIdx++}`,
          caption: 'Draw your own creation below, color it in, and cut along the side line.',
          category: 'Drawing & Coloring Sheet',
          isTearOut: true,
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
