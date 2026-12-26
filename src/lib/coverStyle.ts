import type { CSSProperties } from 'react';
import type { BookConfig, CoverSpineState, CoverSpineStyle, CoverTextBackdropStyle, FontFamilyId } from './kdpSpecs';

export interface CoverBackdropOption {
  id: CoverTextBackdropStyle;
  label: string;
  shortLabel: string;
  description: string;
  textColor: string;
  subtitleColor: string;
}

export const COVER_BACKDROP_OPTIONS: CoverBackdropOption[] = [
  {
    id: 'editorial',
    label: 'Editorial Plaque',
    shortLabel: 'Editorial',
    description: 'Warm ivory dust-jacket plate with delicate double-rule hairline & soft studio lift.',
    textColor: '#0f172a',
    subtitleColor: '#334155',
  },
  {
    id: 'glass',
    label: 'Frosted Glass',
    shortLabel: 'Glass',
    description: 'Luminous translucent white veil with crisp border sheen letting artwork glow through.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
  {
    id: 'scrim',
    label: 'Soft Halo Scrim',
    shortLabel: 'Halo',
    description: 'Feathered invisible glow behind letters — zero box edges, pure bestseller look.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Luxe',
    shortLabel: 'Obsidian',
    description: 'Deep velvet charcoal plate with crisp ivory lettering for bright covers.',
    textColor: '#f8fafc',
    subtitleColor: '#e2e8f0',
  },
  {
    id: 'none',
    label: 'Direct Ink',
    shortLabel: 'None',
    description: 'Pure lettering floating straight over artwork with a delicate contrast shadow.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
];

export const DEFAULT_COVER_BACKDROP: CoverTextBackdropStyle = 'editorial';

export function resolveCoverBackdrop(style?: CoverTextBackdropStyle): CoverTextBackdropStyle {
  if (
    style === 'editorial' ||
    style === 'glass' ||
    style === 'scrim' ||
    style === 'obsidian' ||
    style === 'none'
  ) {
    return style;
  }
  return DEFAULT_COVER_BACKDROP;
}

export function getCoverBackdropMeta(style?: CoverTextBackdropStyle): CoverBackdropOption {
  const id = resolveCoverBackdrop(style);
  return COVER_BACKDROP_OPTIONS.find((o) => o.id === id) ?? COVER_BACKDROP_OPTIONS[0];
}

/**
 * Returns refined CSS properties for a cover text plate (shared 1:1 between Cover Wrap & Title Page 1).
 */
export function getCoverTextPlateCss(
  style: CoverTextBackdropStyle | undefined,
  hasImage: boolean,
  scaleFactor = 1,
  isBodyText = false
): CSSProperties {
  const id = resolveCoverBackdrop(style);
  const padX = Math.max(4, (isBodyText ? 18 : 16) * scaleFactor);
  const padY = Math.max(2, (isBodyText ? 12 : 8) * scaleFactor);

  if (!hasImage) {
    return {
      color: '#0f172a',
      padding: `${Math.max(1, 2 * scaleFactor)}px ${Math.max(2, 4 * scaleFactor)}px`,
      background: 'transparent',
    };
  }

  switch (id) {
    case 'editorial':
      return {
        color: '#0f172a',
        background: 'linear-gradient(180deg, rgba(255, 253, 249, 0.95) 0%, rgba(250, 247, 240, 0.92) 100%)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(180, 155, 108, 0.55)`,
        outline: `${Math.max(0.5, 0.75 * scaleFactor)}px solid rgba(15, 23, 42, 0.14)`,
        outlineOffset: `${Math.max(2, 3 * scaleFactor)}px`,
        borderRadius: `${Math.max(2, 4 * scaleFactor)}px`,
        boxShadow:
          '0 10px 28px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        padding: `${padY}px ${padX}px`,
      };
    case 'glass':
      return {
        color: '#0f172a',
        background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.84) 0%, rgba(248, 250, 255, 0.74) 100%)',
        backdropFilter: 'blur(10px) saturate(135%)',
        WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(255, 255, 255, 0.88)`,
        borderRadius: `${Math.max(4, 10 * scaleFactor)}px`,
        boxShadow:
          '0 12px 30px rgba(15, 23, 42, 0.16), 0 1px 3px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        padding: `${padY}px ${padX}px`,
      };
    case 'scrim':
      return {
        color: '#0f172a',
        background:
          'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.56) 52%, rgba(255, 255, 255, 0) 100%)',
        borderRadius: `${Math.max(8, 22 * scaleFactor)}px`,
        textShadow: '0 1px 2px rgba(255, 255, 255, 0.65)',
        padding: `${Math.max(6, padY * 1.15)}px ${Math.max(10, padX * 1.35)}px`,
      };
    case 'obsidian':
      return {
        color: '#f8fafc',
        background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.90) 0%, rgba(24, 29, 52, 0.88) 100%)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(226, 200, 145, 0.50)`,
        borderRadius: `${Math.max(2, 5 * scaleFactor)}px`,
        boxShadow: '0 12px 30px rgba(2, 6, 23, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
        padding: `${padY}px ${padX}px`,
      };
    case 'none':
    default:
      return {
        color: '#0f172a',
        background: 'transparent',
        textShadow: '0 1px 10px rgba(255, 255, 255, 0.92), 0 0 2px rgba(255, 255, 255, 0.95)',
        padding: `${Math.max(2, 4 * scaleFactor)}px ${Math.max(3, 6 * scaleFactor)}px`,
      };
  }
}


export interface SpineStyleOption {
  id: CoverSpineStyle;
  label: string;
  shortLabel: string;
  description: string;
}

export const SPINE_STYLE_OPTIONS: SpineStyleOption[] = [
  {
    id: 'solid',
    label: 'Solid Cloth',
    shortLabel: 'Solid',
    description: 'Clean flat bookcloth edge-to-edge across spine and hinges.',
  },
  {
    id: 'gradient',
    label: 'Smooth Blend',
    shortLabel: 'Blend',
    description: 'Seamless vertical gradient from top color to bottom color.',
  },
  {
    id: 'silk',
    label: 'Bookcloth Sheen',
    shortLabel: 'Silk',
    description: 'Vertical blend with subtle 3D crease shading along the spine edges.',
  },
  {
    id: 'foil_banded',
    label: 'Foil Bands',
    shortLabel: 'Foil',
    description: 'Rich cloth blend framed by refined top & bottom metallic foil hairline bands.',
  },
  {
    id: 'tri_blend',
    label: '3-Zone Blend',
    shortLabel: '3-Zone',
    description: 'Edit Back side, Middle, and Front side of the spine independently.',
  },
  {
    id: 'cover_match',
    label: 'Auto Cover Match',
    shortLabel: 'Auto Cover',
    description: 'Automatically blends your back cover edge, overall cover theme palette, and front cover edge whenever covers change.',
  },
];

export interface SpinePreset {
  id: string;
  label: string;
  style: CoverSpineStyle;
  bgColor: string;
  bgColorEnd: string;
  leftColor?: string;
  middleColor?: string;
  rightColor?: string;
  showFoilBands?: boolean;
  sheenEnabled?: boolean;
  accentColor: string;
  textColor: string;
}

export const SPINE_LUXURY_PRESETS: SpinePreset[] = [
  {
    id: 'aurora-cobalt',
    label: 'Sky → Cobalt',
    style: 'foil_banded',
    bgColor: '#22b8cf',
    bgColorEnd: '#1e3a8a',
    leftColor: '#0c4a6e',
    middleColor: '#1e3a8a',
    rightColor: '#22b8cf',
    showFoilBands: true,
    sheenEnabled: true,
    accentColor: '#f5e6c8',
    textColor: '#ffffff',
  },
  {
    id: 'midnight-gold',
    label: 'Midnight Gold',
    style: 'foil_banded',
    bgColor: '#0f172a',
    bgColorEnd: '#1e1b4b',
    leftColor: '#090d16',
    middleColor: '#1e1b4b',
    rightColor: '#0f172a',
    showFoilBands: true,
    sheenEnabled: true,
    accentColor: '#e2c891',
    textColor: '#f5e6c8',
  },
  {
    id: 'iris-rose',
    label: 'Iris → Rose',
    style: 'tri_blend',
    bgColor: '#3730a3',
    bgColorEnd: '#9d174d',
    leftColor: '#1e1b4b',
    middleColor: '#6d28d9',
    rightColor: '#be185d',
    showFoilBands: false,
    sheenEnabled: true,
    accentColor: '#fbcfe8',
    textColor: '#ffffff',
  },
  {
    id: 'forest-brass',
    label: 'Forest Brass',
    style: 'foil_banded',
    bgColor: '#064e3b',
    bgColorEnd: '#022c22',
    leftColor: '#022c22',
    middleColor: '#065f46',
    rightColor: '#022c22',
    showFoilBands: true,
    sheenEnabled: true,
    accentColor: '#e2c891',
    textColor: '#f5e6c8',
  },
  {
    id: 'burgundy-ivory',
    label: 'Burgundy',
    style: 'foil_banded',
    bgColor: '#7f1d1d',
    bgColorEnd: '#450a0a',
    leftColor: '#450a0a',
    middleColor: '#881337',
    rightColor: '#450a0a',
    showFoilBands: true,
    sheenEnabled: true,
    accentColor: '#f5e6c8',
    textColor: '#fffbeb',
  },
  {
    id: 'pearl-slate',
    label: 'Pearl Ink',
    style: 'tri_blend',
    bgColor: '#f8fafc',
    bgColorEnd: '#e2e8f0',
    leftColor: '#cbd5e1',
    middleColor: '#f8fafc',
    rightColor: '#cbd5e1',
    showFoilBands: false,
    sheenEnabled: true,
    accentColor: '#64748b',
    textColor: '#0f172a',
  },
];

export const SPINE_BG_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#ffffff', label: 'Pure White' },
  { hex: '#faf7f0', label: 'Warm Ivory' },
  { hex: '#22b8cf', label: 'Cerulean Sky' },
  { hex: '#1e3a8a', label: 'Royal Blue' },
  { hex: '#0f172a', label: 'Midnight Navy' },
  { hex: '#4c1d95', label: 'Royal Plum' },
  { hex: '#881337', label: 'Burgundy' },
  { hex: '#064e3b', label: 'Forest Cloth' },
  { hex: '#7c2d12', label: 'Leather Sepia' },
];

export const SPINE_TEXT_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#ffffff', label: 'Crisp White' },
  { hex: '#f5e6c8', label: 'Champagne Gold' },
  { hex: '#e2e8f0', label: 'Silver Mist' },
  { hex: '#0f172a', label: 'Ink Black' },
  { hex: '#7c2d12', label: 'Sepia' },
];

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return [r, g, b];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  if (s === 0) {
    const v = Math.round(l * 255);
    return rgbToHex(v, v, v);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return rgbToHex(
    hue2rgb(p, q, h + 1 / 3) * 255,
    hue2rgb(p, q, h) * 255,
    hue2rgb(p, q, h - 1 / 3) * 255
  );
}

function blendHexColors(hexA: string, hexB: string, t = 0.5): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a) return hexB;
  if (!b) return hexA;
  return rgbToHex(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  );
}

export function isDarkHex(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  return rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 145;
}

export function isHorizontalSpineStyle(style: CoverSpineStyle): boolean {
  return style === 'tri_blend' || style === 'cover_match';
}

export function resolveSpineConfig(config: BookConfig): Required<CoverSpineState> {
  const s = config.coverDesigner?.spine ?? {};
  const validStyles: CoverSpineStyle[] = [
    'solid',
    'gradient',
    'silk',
    'foil_banded',
    'tri_blend',
    'cover_match',
  ];
  const style: CoverSpineStyle =
    s.style && validStyles.includes(s.style)
      ? s.style
      : s.leftColor || s.middleColor || s.rightColor
      ? 'tri_blend'
      : s.bgColorEnd
      ? 'gradient'
      : 'solid';
  const bg = (s.bgColor || '#0f172a').trim();
  const bgEnd = (s.bgColorEnd || bg).trim();
  const middle = (s.middleColor || blendHexColors(bg, bgEnd, 0.5)).trim();
  const left = (s.leftColor || bg).trim();
  const right = (s.rightColor || bgEnd).trim();
  const sheenEnabled =
    s.sheenEnabled !== undefined
      ? s.sheenEnabled
      : style === 'silk' || style === 'foil_banded' || style === 'tri_blend' || style === 'cover_match';
  const showFoilBands =
    s.showFoilBands !== undefined ? s.showFoilBands : style === 'foil_banded';
  const refDark = isHorizontalSpineStyle(style)
    ? isDarkHex(middle)
    : isDarkHex(bg) || isDarkHex(bgEnd);
  const defaultInk = refDark ? '#f8fafc' : '#0f172a';
  const font: FontFamilyId = s.fontFamily ?? config.coverFontFamily ?? 'serif';
  return {
    style,
    bgColor: bg,
    bgColorEnd: bgEnd,
    leftColor: left,
    middleColor: middle,
    rightColor: right,
    showFoilBands,
    sheenEnabled,
    accentColor: (s.accentColor || '#e2c891').trim(),
    textColor: (s.textColor || defaultInk).trim(),
    customTitle: s.customTitle ?? '',
    showAuthor: s.showAuthor ?? true,
    showText: s.showText ?? true,
    fontFamily: font,
    textScale: Math.min(2, Math.max(0.5, s.textScale ?? 1)),
  };
}

/**
 * Single source of truth for spine Title & Author point sizes shared between
 * CoverAndSpecsView.tsx and pdfExport.ts so the Text Size slider scales visibly
 * and matches 1:1 between live preview and exported Cover Wrap PDF.
 */
export function computeSpineFontSizesPt(
  spineWIn: number,
  textScale: number
): { titlePt: number; authorPt: number; maxAllowedTitlePt: number } {
  const clampedScale = Math.min(2, Math.max(0.5, textScale || 1));
  // Baseline fits comfortably at ~42% of physical spine width (clamped sensibly for narrow/thick spines)
  const baseTitlePt = Math.min(20, Math.max(7.5, spineWIn * 72 * 0.42));
  // Physical hard ceiling so glyphs never bleed past the spine fold creases (74% of spine height/width)
  const maxAllowedTitlePt = Math.max(6.5, spineWIn * 72 * 0.72);
  const titlePt = Math.min(maxAllowedTitlePt, Math.max(4.5, baseTitlePt * clampedScale));
  const authorPt = titlePt * 0.72;
  return { titlePt, authorPt, maxAllowedTitlePt };
}

export function buildSpineBackgroundCss(spine: Required<CoverSpineState>): string {
  const sheenLayer =
    'linear-gradient(90deg, rgba(2,6,23,0.22) 0%, rgba(255,255,255,0.08) 18%, rgba(255,255,255,0.02) 50%, rgba(255,255,255,0.08) 82%, rgba(2,6,23,0.22) 100%)';

  if (isHorizontalSpineStyle(spine.style)) {
    const triLayer = `linear-gradient(90deg, ${spine.leftColor} 0%, ${spine.middleColor} 50%, ${spine.rightColor} 100%)`;
    return spine.sheenEnabled ? `${sheenLayer}, ${triLayer}` : triLayer;
  }

  const top = spine.bgColor;
  const bot = spine.style === 'solid' ? spine.bgColor : spine.bgColorEnd;
  const baseLayer =
    spine.style === 'solid' ? top : `linear-gradient(180deg, ${top} 0%, ${bot} 100%)`;
  if (spine.sheenEnabled) {
    return `${sheenLayer}, ${baseLayer}`;
  }
  return baseLayer;
}

export function getSpineDisplayParts(config: BookConfig): { title: string; author: string } {
  const sp = resolveSpineConfig(config);
  const title = (sp.customTitle.trim() || config.title || 'My Book').trim();
  const author = sp.showAuthor ? (config.author || '').trim() : '';
  return { title, author };
}

export function getSpineDisplayLabel(config: BookConfig): string {
  const { title, author } = getSpineDisplayParts(config);
  return author ? `${title}  —  ${author}` : title;
}

function loadImgForSampling(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function avgImageRect(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): [number, number, number] {
  const data = ctx.getImageData(
    Math.max(0, Math.round(sx)),
    Math.max(0, Math.round(sy)),
    Math.max(1, Math.round(sw)),
    Math.max(1, Math.round(sh))
  ).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 40) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count++;
  }
  if (count === 0) return [15, 23, 42];
  return [r / count, g / count, b / count];
}

/**
 * Extracts a harmonious overall color palette from an image (preferring vibrant theme colors
 * over dull white/black borders so the spine middle feels intentionally designed).
 */
function sampleDominantPaletteColor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): [number, number, number] {
  const data = ctx.getImageData(0, 0, w, h).data;
  let vr = 0;
  let vg = 0;
  let vb = 0;
  let vw = 0;
  let ar = 0;
  let ag = 0;
  let ab = 0;
  let ac = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 80) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    ar += r;
    ag += g;
    ab += b;
    ac++;

    const [, sat, lum] = rgbToHsl(r, g, b);
    // Weight pixels that carry genuine hue/theme color while keeping balanced lightness
    const lumWeight = lum > 0.1 && lum < 0.9 ? 1 : 0.25;
    const weight = (0.15 + sat * 2.2) * lumWeight;
    vr += r * weight;
    vg += g * weight;
    vb += b * weight;
    vw += weight;
  }

  if (vw > 0 && ac > 0) {
    // 75% vibrant palette theme + 25% overall image mood
    return [
      (vr / vw) * 0.75 + (ar / ac) * 0.25,
      (vg / vw) * 0.75 + (ag / ac) * 0.25,
      (vb / vw) * 0.75 + (ab / ac) * 0.25,
    ];
  }
  if (ac > 0) return [ar / ac, ag / ac, ab / ac];
  return [15, 23, 42];
}

export interface SampledCoverPalette {
  leftColor: string;
  middleColor: string;
  rightColor: string;
  bgColor: string;
  bgColorEnd: string;
  accentColor: string;
  textColor: string;
}

/**
 * Automatically builds a cohesive 3-zone spine color palette from BOTH the Front Cover
 * and Back Cover images:
 * - leftColor: kisses the Back Cover's right edge
 * - middleColor: harmonious blend of both covers' overall theme palettes
 * - rightColor: kisses the Front Cover's left edge
 * Also picks high-contrast spine text color & complementary foil accent automatically.
 */
export async function sampleCoverPaletteForSpine(
  frontUrl?: string,
  backUrl?: string
): Promise<SampledCoverPalette | null> {
  if (!frontUrl && !backUrl) return null;

  const [frontImg, backImg] = await Promise.all([
    frontUrl ? loadImgForSampling(frontUrl) : Promise.resolve(null),
    backUrl ? loadImgForSampling(backUrl) : Promise.resolve(null),
  ]);
  if (!frontImg && !backImg) return null;

  const sampleImg = (img: HTMLImageElement, seamSide: 'left' | 'right') => {
    const w = 64;
    const h = 96;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const stripW = 8;
    const sx = seamSide === 'left' ? 0 : w - stripW;
    const seam = avgImageRect(ctx, sx, 4, stripW, h - 8);
    const top = avgImageRect(ctx, sx, 2, stripW, 18);
    const bottom = avgImageRect(ctx, sx, h - 20, stripW, 18);
    const theme = sampleDominantPaletteColor(ctx, w, h);
    return { seam, top, bottom, theme };
  };

  try {
    const f = frontImg ? sampleImg(frontImg, 'left') : null;
    const b = backImg ? sampleImg(backImg, 'right') : null;
    if (!f && !b) return null;

    const leftRgb = b ? b.seam : f!.theme;
    const rightRgb = f ? f.seam : b!.theme;

    const overallThemeRgb: [number, number, number] =
      f && b
        ? [
            (f.theme[0] + b.theme[0]) * 0.5,
            (f.theme[1] + b.theme[1]) * 0.5,
            (f.theme[2] + b.theme[2]) * 0.5,
          ]
        : (f ?? b)!.theme;

    // Harmonize middle: 65% overall book theme palette + 35% bridge between left & right edges
    const bridgeRgb: [number, number, number] = [
      (leftRgb[0] + rightRgb[0]) * 0.5,
      (leftRgb[1] + rightRgb[1]) * 0.5,
      (leftRgb[2] + rightRgb[2]) * 0.5,
    ];
    const midRgb: [number, number, number] = [
      overallThemeRgb[0] * 0.65 + bridgeRgb[0] * 0.35,
      overallThemeRgb[1] * 0.65 + bridgeRgb[1] * 0.35,
      overallThemeRgb[2] * 0.65 + bridgeRgb[2] * 0.35,
    ];

    // Keep spine center refined & legible (avoid washed-out muddy midtone)
    const [mh, ms, ml] = rgbToHsl(midRgb[0], midRgb[1], midRgb[2]);
    const middleColor = hslToHex(mh, Math.min(0.75, ms * 1.12), Math.min(0.88, Math.max(0.14, ml)));
    const leftColor = rgbToHex(leftRgb[0], leftRgb[1], leftRgb[2]);
    const rightColor = rgbToHex(rightRgb[0], rightRgb[1], rightRgb[2]);

    const refTop = (f ?? b)!.top;
    const refBot = (b ?? f)!.bottom;
    const bgColor = rgbToHex(refTop[0], refTop[1], refTop[2]);
    const bgColorEnd = rgbToHex(refBot[0], refBot[1], refBot[2]);

    const darkCenter = isDarkHex(middleColor);
    const textColor = darkCenter ? '#f8fafc' : '#0f172a';
    const accentColor = darkCenter
      ? hslToHex(mh, Math.min(0.45, ms * 0.7), 0.84)
      : hslToHex(mh, Math.min(0.55, ms * 0.9), 0.28);

    return {
      leftColor,
      middleColor,
      rightColor,
      bgColor,
      bgColorEnd,
      accentColor,
      textColor,
    };
  } catch {
    return null;
  }
}

/**
 * Samples average top-edge & bottom-edge RGB colors from a cover image so the spine
 * gradient can blend seamlessly into the artwork with one click.
 */
export async function sampleCoverEdgeGradient(
  imageUrl: string,
  side: 'left' | 'right' = 'left'
): Promise<{ top: string; bottom: string; textColor: string } | null> {
  const img = await loadImgForSampling(imageUrl);
  if (!img) return null;
  try {
    const w = 64;
    const h = 96;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const stripW = 8;
    const sx = side === 'left' ? 1 : w - stripW - 1;
    const topRgb = avgImageRect(ctx, sx, 2, stripW, 16);
    const botRgb = avgImageRect(ctx, sx, h - 18, stripW, 16);
    const top = rgbToHex(topRgb[0], topRgb[1], topRgb[2]);
    const bottom = rgbToHex(botRgb[0], botRgb[1], botRgb[2]);
    const textColor = isDarkHex(top) || isDarkHex(bottom) ? '#f8fafc' : '#0f172a';
    return { top, bottom, textColor };
  } catch {
    return null;
  }
}

/**
 * Splits a heading like "Chapter 1: Entrepreneurship as a Discipline" into a refined
 * small-caps eyebrow ("CHAPTER 1") and main title ("Entrepreneurship as a Discipline").
 */
export function parseChapterEyebrow(title: string): { eyebrow: string | null; mainTitle: string } {
  const clean = title.trim();
  const m = clean.match(/^(chapter\s+\d+|part\s+\d+|section\s+\d+|lesson\s+\d+|book\s+\d+|appendix\s+[a-z0-9]+)\s*[:—–-]\s*(.+)$/i);
  if (m && m[2].trim().length >= 3) {
    return { eyebrow: m[1].trim().toUpperCase(), mainTitle: m[2].trim() };
  }
  return { eyebrow: null, mainTitle: clean };
}

/**
 * Balanced text wrapper so book titles & headings never leave a lonely orphan word
 * (like "How to Start a Business in\n2027" -> "How to Start a\nBusiness in 2027").
 */
export function wrapBalancedLines(
  measureFn: (s: string) => number,
  text: string,
  maxWidth: number
): string[] {
  const rawParagraphs = text.split('\n');
  const out: string[] = [];

  const greedy = (words: string[], limit: number): string[] => {
    const lines: string[] = [];
    let cur = words[0] ?? '';
    for (let i = 1; i < words.length; i++) {
      const cand = `${cur} ${words[i]}`;
      if (measureFn(cand) <= limit) {
        cur = cand;
      } else {
        lines.push(cur);
        cur = words[i];
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    const initial = greedy(words, maxWidth);
    if (initial.length <= 1 || words.length <= 2) {
      out.push(...initial);
      continue;
    }
    // Binary search for the tightest width that still fits in `initial.length` lines
    const targetCount = initial.length;
    let lo = Math.max(...words.map((w) => measureFn(w)));
    let hi = maxWidth;
    let best = initial;
    for (let step = 0; step < 12; step++) {
      const mid = (lo + hi) / 2;
      const attempt = greedy(words, mid);
      if (attempt.length <= targetCount) {
        best = attempt;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    // Also prevent single tiny orphan word on last line if a 2-line split looks cleaner
    if (best.length >= 2 && best[best.length - 1].split(/\s+/).length === 1) {
      const prevWords = best[best.length - 2].split(/\s+/);
      if (prevWords.length >= 3) {
        const moved = prevWords.pop()!;
        const candPrev = prevWords.join(' ');
        const candLast = `${moved} ${best[best.length - 1]}`;
        if (measureFn(candPrev) <= maxWidth && measureFn(candLast) <= maxWidth) {
          best[best.length - 2] = candPrev;
          best[best.length - 1] = candLast;
        }
      }
    }
    out.push(...best);
  }
  return out;
}

/**
 * Formats a Table of Contents page label cleanly without awkward spacing (e.g. "p. 3" or "3–12").
 */
export function formatTocPageLabel(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  return clean.replace(/^pg\s*/i, '');
}
