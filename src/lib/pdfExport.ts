import { jsPDF } from 'jspdf';
import {
  computeCoverGeometry,
  computeCoverImageBox,
  type BookConfig,
  type CoverSpineStyle,
  type CoverTextBackdropStyle,
  type CutLineStyle,
  type CutLineWeight,
  type FontFamilyId,
  type KdpMetrics,
  type OverlayImageItem,
} from './kdpSpecs';
import {
  buildActivitySvgMarkup,
  buildBackDesignSvgMarkup,
  computeAllIndexRows,
  computePageBoxIn,
  computeTitleArtBoxIn,
  formatAuthorByline,
  getCssFontFamily,
  getDefaultIndexHeading,
  getFontLoadName,
  getRunningChapterHeaderText,
  isDuplicateChapterHeading,
  isReservedBarcodeLeaf,
  resolveActiveChapterForPage,
  resolvePageTypography,
  resolveTitlePageArtUrl,
  type RenderedSpreadPage,
} from './bookModel';
import {
  computeSpineFontSizesPt,
  formatTocPageLabel,
  getCoverBackdropMeta,
  getSpineDisplayParts,
  isHorizontalSpineStyle,
  parseChapterEyebrow,
  resolveCoverBackdrop,
  resolveSpineConfig,
  sampleCoverPaletteForSpine,
  wrapBalancedLines,
} from './coverStyle';
import {
  buildStyledSegments,
  isUntouchedStoryPlaceholder,
  normalizeProseLineBreaks,
  parseEditorialBlocks,
  sliceStyleRanges,
  type InlineTextStyle,
} from './inlineText';

async function waitForFonts(fontIds?: Array<FontFamilyId | undefined>): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    const names = new Set<string>();
    for (const id of fontIds ?? []) {
      if (id) names.add(getFontLoadName(id));
    }
    if (names.size > 0 && typeof document.fonts.load === 'function') {
      const loaders: Array<Promise<unknown>> = [];
      for (const name of names) {
        loaders.push(document.fonts.load(`400 16px "${name}"`).catch(() => undefined));
        loaders.push(document.fonts.load(`700 16px "${name}"`).catch(() => undefined));
        loaders.push(document.fonts.load(`italic 400 16px "${name}"`).catch(() => undefined));
      }
      await Promise.race([
        Promise.all(loaders),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    }
    if (document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore font loading timeout/error in restricted environments
  }
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function makeScaledCanvas(boxWIn: number, boxHIn: number, dpi = 300): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  scale: number; // actual px per inch
  widthPx: number;
  heightPx: number;
} {
  const maxPx = 3600;
  let widthPx = Math.max(80, Math.round(boxWIn * dpi));
  let heightPx = Math.max(80, Math.round(boxHIn * dpi));
  let effScale = dpi;
  if (widthPx > maxPx || heightPx > maxPx) {
    const k = maxPx / Math.max(widthPx, heightPx);
    widthPx = Math.max(80, Math.round(widthPx * k));
    heightPx = Math.max(80, Math.round(heightPx * k));
    effScale = Math.min(widthPx / boxWIn, heightPx / boxHIn);
  }
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);
  return { canvas, ctx, scale: effScale, widthPx, heightPx };
}

export interface PdfExportOptions {
  includeGuides: boolean;
  filenameSuffix?: string;
  onProgress?: (current: number, total: number) => void;
}

const WEIGHT_IN: Record<CutLineWeight, number> = {
  fine: 0.008,
  standard: 0.015,
  bold: 0.025,
};

function getDashPattern(style: CutLineStyle, weight: CutLineWeight): number[] {
  const mult = weight === 'bold' ? 1.2 : weight === 'fine' ? 0.85 : 1;
  if (style === 'dotted') return [0.018 * mult, 0.048 * mult];
  if (style === 'dashed') return [0.09 * mult, 0.055 * mult];
  // Precision alternating long-short tear perforation
  return [0.115 * mult, 0.045 * mult, 0.02 * mult, 0.045 * mult];
}

/**
 * Draws a crisp, resolution-independent vector scissor glyph centered strictly ON (cx, cy)
 * with slim white-outlined blades aligned along the continuous cut line so zero uncut gap remains.
 */
/**
 * Renders secondary/companion overlay images (logos, badges, stickers, accent photos)
 * at 300 DPI with exact corner rounding, border frame, soft shadow, opacity, and rotation
 * matching PageSheet and CoverAndSpecsView 1:1.
 */
async function drawOverlayImagesToPdf(
  pdf: jsPDF,
  items: OverlayImageItem[] | undefined,
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  dpi = 300
): Promise<void> {
  if (!items || items.length === 0) return;

  for (const ov of items) {
    if (!ov?.url) continue;
    let img: HTMLImageElement | null = null;
    try {
      img = await loadImageElement(ov.url);
    } catch {
      img = null;
    }
    if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) continue;

    const aspect = img.naturalHeight / img.naturalWidth;
    const baseWIn = (Math.max(4, Math.min(95, ov.widthPct || 28)) / 100) * areaW;
    const baseHIn = baseWIn * aspect;
    const cxIn = areaX + (ov.x / 100) * areaW;
    const cyIn = areaY + (ov.y / 100) * areaH;

    const borderPx =
      ov.borderStyle === 'white'
        ? Math.max(3, Math.round(areaW * dpi * 0.008))
        : ov.borderStyle === 'gold'
        ? Math.max(2, Math.round(areaW * dpi * 0.006))
        : ov.borderStyle === 'ink'
        ? Math.max(2, Math.round(areaW * dpi * 0.005))
        : 0;

    const shadowBlurPx = ov.shadow ? Math.max(8, Math.round(areaW * dpi * 0.028)) : 0;
    const shadowOffYPx = ov.shadow ? Math.max(3, Math.round(areaW * dpi * 0.01)) : 0;
    const padPx = Math.max(6, shadowBlurPx + shadowOffYPx + borderPx + 4);

    const wPx = Math.max(12, Math.round(baseWIn * dpi));
    const hPx = Math.max(12, Math.round(baseHIn * dpi));
    const rad = ((ov.rotation || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    const rawCanvasW = Math.ceil((wPx + padPx * 2) * cos + (hPx + padPx * 2) * sin);
    const rawCanvasH = Math.ceil((wPx + padPx * 2) * sin + (hPx + padPx * 2) * cos);
    const fitScale = Math.min(1, 2600 / Math.max(1, rawCanvasW, rawCanvasH));

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(16, Math.round(rawCanvasW * fitScale));
    canvas.height = Math.max(16, Math.round(rawCanvasH * fitScale));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(fitScale, fitScale);
    ctx.rotate(rad);
    ctx.globalAlpha = Math.max(0.1, Math.min(1, ov.opacity ?? 1));

    const rx = -wPx / 2;
    const ry = -hPx / 2;
    const radiusPx = Math.min(wPx, hPx) * (Math.max(0, Math.min(50, ov.radiusPct ?? 0)) / 100);

    const traceRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    };

    if (ov.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
      ctx.shadowBlur = shadowBlurPx;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = shadowOffYPx;
      ctx.fillStyle = '#ffffff';
      traceRoundedRect(rx, ry, wPx, hPx, radiusPx);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    traceRoundedRect(rx, ry, wPx, hPx, radiusPx);
    ctx.clip();
    ctx.drawImage(img, rx, ry, wPx, hPx);
    ctx.restore();

    if (borderPx > 0) {
      ctx.strokeStyle =
        ov.borderStyle === 'gold'
          ? '#d4af37'
          : ov.borderStyle === 'ink'
          ? '#0f172a'
          : '#ffffff';
      ctx.lineWidth = borderPx;
      traceRoundedRect(rx, ry, wPx, hPx, radiusPx);
      ctx.stroke();
    }
    ctx.restore();

    const drawWIn = rawCanvasW / dpi;
    const drawHIn = rawCanvasH / dpi;
    const dataUrl = canvas.toDataURL('image/png');
    pdf.addImage(
      dataUrl,
      'PNG',
      cxIn - drawWIn / 2,
      cyIn - drawHIn / 2,
      drawWIn,
      drawHIn,
      undefined,
      'FAST'
    );
  }
}

function drawVectorScissors(
  pdf: jsPDF,
  cx: number,
  cy: number,
  sizeIn: number,
  pointingDown = true
): void {
  const s = sizeIn;
  const dir = pointingDown ? 1 : -1;

  pdf.setLineDashPattern([], 0);
  const loopY = cy - dir * s * 0.28;
  const loopRx = s * 0.135;
  const loopRy = s * 0.16;
  const pivotY = cy + dir * s * 0.05;
  const tipY = cy + dir * s * 0.44;

  // Slim white outer stroke keeps blades legible without blanking out a gap along the cut line
  pdf.setDrawColor(255, 255, 255);
  pdf.setLineWidth(Math.max(0.018, s * 0.15));
  pdf.ellipse(cx - s * 0.175, loopY, loopRx, loopRy, 'S');
  pdf.ellipse(cx + s * 0.175, loopY, loopRx, loopRy, 'S');
  pdf.line(cx - s * 0.105, loopY + dir * s * 0.14, cx + s * 0.05, tipY);
  pdf.line(cx + s * 0.105, loopY + dir * s * 0.14, cx - s * 0.05, tipY);

  // Crisp dark vector blades & handles centered directly on cx
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(Math.max(0.008, s * 0.072));
  pdf.ellipse(cx - s * 0.175, loopY, loopRx, loopRy, 'S');
  pdf.ellipse(cx + s * 0.175, loopY, loopRx, loopRy, 'S');
  pdf.line(cx - s * 0.105, loopY + dir * s * 0.14, cx + s * 0.05, tipY);
  pdf.line(cx + s * 0.105, loopY + dir * s * 0.14, cx - s * 0.05, tipY);

  // Pivot pin dead-center ON the cut line
  pdf.setFillColor(255, 255, 255);
  pdf.circle(cx, pivotY, s * 0.04, 'F');
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(Math.max(0.006, s * 0.05));
  pdf.circle(cx, pivotY, s * 0.04, 'S');
}

function drawCornerTicks(
  pdf: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  len = 0.15
): void {
  pdf.setDrawColor(100, 116, 139);
  pdf.setLineWidth(0.008);
  pdf.setLineDashPattern([], 0);
  // Top-left
  pdf.line(x, y, x + len, y);
  pdf.line(x, y, x, y + len);
  // Top-right
  pdf.line(x + w - len, y, x + w, y);
  pdf.line(x + w, y, x + w, y + len);
  // Bottom-left
  pdf.line(x, y + h, x + len, y + h);
  pdf.line(x, y + h - len, x, y + h);
  // Bottom-right
  pdf.line(x + w - len, y + h, x + w, y + h);
  pdf.line(x + w, y + h - len, x + w, y + h);
}

/**
 * Composites an image directly into an offscreen canvas matching the EXACT target box
 * aspect ratio (boxW : boxH) with scaleMode, zoom, offset, and rotation baked in.
 * Guarantees 100% strict margin containment and 1:1 WYSIWYG parity across every PDF viewer
 * (Chrome, macOS Preview, Acrobat, Amazon KDP Print Previewer).
 */
async function renderImageIntoBoxDataUrl(
  url: string,
  opts: {
    boxW: number;
    boxH: number;
    scaleMode: 'contain' | 'cover_frame' | 'blend_trim' | 'cover_bleed';
    imageScale: number;
    imageOffsetX: number;
    imageOffsetY: number;
    imageRotation: number;
    dpi?: number;
  }
): Promise<string> {
  const dpi = opts.dpi ?? 300;
  const maxPx = 3600;
  let canvasW = Math.max(120, Math.round(opts.boxW * dpi));
  let canvasH = Math.max(120, Math.round(opts.boxH * dpi));
  if (canvasW > maxPx || canvasH > maxPx) {
    const k = maxPx / Math.max(canvasW, canvasH);
    canvasW = Math.round(canvasW * k);
    canvasH = Math.round(canvasH * k);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      const srcW = img.naturalWidth || 1200;
      const srcH = img.naturalHeight || 1600;
      const rot = ((opts.imageRotation % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const effW = swap ? srcH : srcW;
      const effH = swap ? srcW : srcH;

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }

      // Pure white paper background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Fit rotated image dimensions inside target box aspect ratio
      const imgRatio = effW / effH;
      const boxRatio = canvasW / canvasH;
      let baseW = canvasW;
      let baseH = canvasH;

      if (opts.scaleMode === 'contain') {
        if (imgRatio > boxRatio) {
          baseW = canvasW;
          baseH = canvasW / imgRatio;
        } else {
          baseH = canvasH;
          baseW = canvasH * imgRatio;
        }
      } else {
        // cover_frame / blend_trim / cover_bleed fill the target box cleanly
        if (imgRatio > boxRatio) {
          baseH = canvasH;
          baseW = canvasH * imgRatio;
        } else {
          baseW = canvasW;
          baseH = canvasW / imgRatio;
        }
      }

      const scaleFactor = opts.imageScale || 1;
      const drawW = baseW * scaleFactor;
      const drawH = baseH * scaleFactor;
      const offX = ((opts.imageOffsetX || 0) / 100) * canvasW;
      const offY = ((opts.imageOffsetY || 0) / 100) * canvasH;

      // Before rotation, draw size corresponds to unrotated src proportions
      const preRotW = swap ? drawH : drawW;
      const preRotH = swap ? drawW : drawH;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, canvasW, canvasH);
      ctx.clip();
      ctx.translate(canvasW / 2 + offX, canvasH / 2 + offY);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(img, -preRotW / 2, -preRotH / 2, preRotW, preRotH);
      ctx.restore();

      resolve(canvas.toDataURL('image/jpeg', 0.93));
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

async function rasterizeSvgToDataUrl(svgMarkup: string, targetW = 1200, targetH = 1600): Promise<string> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(blobUrl);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      URL.revokeObjectURL(blobUrl);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      reject(new Error('SVG rasterization failed'));
    };
    img.src = blobUrl;
  });
}

function breakLongWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  maxWidthPx: number
): string[] {
  if (ctx.measureText(word).width <= maxWidthPx) return [word];
  const parts: string[] = [];
  let chunk = '';
  for (const ch of word) {
    const candidate = chunk + ch;
    if (chunk && ctx.measureText(candidate).width > maxWidthPx) {
      parts.push(chunk);
      chunk = ch;
    } else {
      chunk = candidate;
    }
  }
  if (chunk) parts.push(chunk);
  return parts;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidthPx: number
): string[] {
  const paragraphs = text.split(/\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const rawWords = trimmed.split(/\s+/);
    const words = rawWords.flatMap((w) => breakLongWord(ctx, w, maxWidthPx));
    let current = words[0] ?? '';
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidthPx) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Renders crisp 300 DPI PNG text for Cover Wrap, Title Page 1, & micro-labels so Amazon KDP
 * receives ZERO "Fonts are not properly embedded" warnings and exact $10k WYSIWYG typography.
 */
function renderCoverTextBoxPng(opts: {
  text: string;
  fontCss: string;
  fontSizePt: number;
  fontWeight?: string;
  fontStyle?: string;
  lineHeightMult?: number;
  letterSpacingEm?: number;
  color: string;
  maxWidthIn: number;
  withPill: boolean;
  backdropStyle?: CoverTextBackdropStyle;
  isBodyText?: boolean;
  balanced?: boolean;
  dpi?: number;
}): { dataUrl: string; wIn: number; hIn: number } | null {
  const text = opts.text.trim();
  if (!text) return null;
  const dpi = opts.dpi ?? 300;
  const fontSizePx = (opts.fontSizePt / 72) * dpi;
  const lineHeightPx = fontSizePx * (opts.lineHeightMult ?? 1.3);
  const hasExplicitBackdrop = opts.backdropStyle !== undefined;
  const styleId: CoverTextBackdropStyle = hasExplicitBackdrop
    ? resolveCoverBackdrop(opts.backdropStyle)
    : 'glass';
  const usePlate = opts.withPill;

  const padXPx = !usePlate
    ? (4 / 72) * dpi
    : !hasExplicitBackdrop
    ? (10 / 72) * dpi
    : styleId === 'scrim'
    ? ((opts.isBodyText ? 28 : 26) / 72) * dpi
    : styleId === 'none'
    ? (8 / 72) * dpi
    : ((opts.isBodyText ? 22 : 18) / 72) * dpi;
  const padYPx = !usePlate
    ? (2 / 72) * dpi
    : !hasExplicitBackdrop
    ? (4.5 / 72) * dpi
    : styleId === 'scrim'
    ? ((opts.isBodyText ? 18 : 14) / 72) * dpi
    : styleId === 'none'
    ? (5 / 72) * dpi
    : ((opts.isBodyText ? 15 : 10) / 72) * dpi;

  const shadowPadPx =
    usePlate && hasExplicitBackdrop && (styleId === 'editorial' || styleId === 'glass' || styleId === 'obsidian')
      ? Math.round(0.065 * dpi)
      : usePlate && hasExplicitBackdrop && styleId === 'none'
      ? Math.round(0.03 * dpi)
      : 0;

  const maxTextWPx = Math.max(40, opts.maxWidthIn * dpi - padXPx * 2 - shadowPadPx * 2);

  const fontSpec = `${opts.fontStyle ?? 'normal'} ${opts.fontWeight ?? '400'} ${fontSizePx}px ${opts.fontCss}`;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return null;
  mctx.font = fontSpec;
  const hasLetterSpacing = Boolean(opts.letterSpacingEm) && 'letterSpacing' in mctx;
  if (hasLetterSpacing) {
    (mctx as unknown as { letterSpacing: string }).letterSpacing = `${opts.letterSpacingEm}em`;
  }

  const lines = opts.balanced
    ? wrapBalancedLines((s) => mctx.measureText(s).width, text, maxTextWPx)
    : wrapCanvasText(mctx, text, maxTextWPx);
  if (lines.length === 0) return null;
  const actualMaxW = Math.min(
    maxTextWPx,
    Math.max(20, ...lines.map((l) => mctx.measureText(l).width))
  );

  const plateW = Math.max(40, Math.ceil(actualMaxW + padXPx * 2));
  const plateH = Math.max(24, Math.ceil(lines.length * lineHeightPx + padYPx * 2));
  const canvasW = plateW + shadowPadPx * 2;
  const canvasH = plateH + shadowPadPx * 2;
  const px = shadowPadPx;
  const py = shadowPadPx;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const traceRoundedRect = (x: number, y: number, w: number, h: number, radius: number) => {
    const r = Math.min(w / 2, h / 2, radius);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  if (usePlate) {
    if (!hasExplicitBackdrop) {
      traceRoundedRect(px, py, plateW, plateH, Math.min(plateH / 2, 0.05 * dpi));
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else if (styleId === 'editorial') {
      // Soft studio lift
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.20)';
      ctx.shadowBlur = Math.max(8, 0.045 * dpi);
      ctx.shadowOffsetY = Math.max(2, 0.015 * dpi);
      const grad = ctx.createLinearGradient(px, py, px, py + plateH);
      grad.addColorStop(0, 'rgba(255, 253, 249, 0.96)');
      grad.addColorStop(1, 'rgba(250, 247, 240, 0.93)');
      traceRoundedRect(px, py, plateW, plateH, 0.03 * dpi);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Inner champagne-gold hairline border
      ctx.save();
      traceRoundedRect(px, py, plateW, plateH, 0.03 * dpi);
      ctx.strokeStyle = 'rgba(180, 155, 108, 0.65)';
      ctx.lineWidth = Math.max(1.5, 0.008 * dpi);
      ctx.stroke();

      // Outer subtle double-rule frame
      const outerOff = Math.max(4, 0.018 * dpi);
      traceRoundedRect(
        px - outerOff,
        py - outerOff,
        plateW + outerOff * 2,
        plateH + outerOff * 2,
        0.04 * dpi
      );
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = Math.max(1, 0.005 * dpi);
      ctx.stroke();
      ctx.restore();
    } else if (styleId === 'glass') {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = Math.max(8, 0.042 * dpi);
      ctx.shadowOffsetY = Math.max(2, 0.012 * dpi);
      const grad = ctx.createLinearGradient(px, py, px, py + plateH);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      grad.addColorStop(1, 'rgba(246, 249, 255, 0.78)');
      traceRoundedRect(px, py, plateW, plateH, 0.08 * dpi);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      ctx.save();
      traceRoundedRect(px, py, plateW, plateH, 0.08 * dpi);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = Math.max(1.5, 0.008 * dpi);
      ctx.stroke();
      ctx.restore();
    } else if (styleId === 'scrim') {
      // Feathered elliptical soft halo — zero hard edges!
      ctx.save();
      ctx.translate(canvasW / 2, canvasH / 2);
      ctx.scale(plateW * 0.54, plateH * 0.54);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
      rg.addColorStop(0.55, 'rgba(255, 255, 255, 0.58)');
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (styleId === 'obsidian') {
      ctx.save();
      ctx.shadowColor = 'rgba(2, 6, 23, 0.36)';
      ctx.shadowBlur = Math.max(8, 0.048 * dpi);
      ctx.shadowOffsetY = Math.max(2, 0.015 * dpi);
      const grad = ctx.createLinearGradient(px, py, px, py + plateH);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
      grad.addColorStop(1, 'rgba(24, 29, 52, 0.89)');
      traceRoundedRect(px, py, plateW, plateH, 0.04 * dpi);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      ctx.save();
      traceRoundedRect(px, py, plateW, plateH, 0.04 * dpi);
      ctx.strokeStyle = 'rgba(226, 200, 145, 0.55)';
      ctx.lineWidth = Math.max(1.5, 0.008 * dpi);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.save();
  ctx.font = fontSpec;
  if (hasLetterSpacing) {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${opts.letterSpacingEm}em`;
  }
  ctx.fillStyle = opts.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (usePlate && styleId === 'none') {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.92)';
    ctx.shadowBlur = Math.max(6, 0.025 * dpi);
  }
  let y = py + padYPx + lineHeightPx / 2;
  for (const line of lines) {
    ctx.fillText(line, canvasW / 2, y);
    y += lineHeightPx;
  }
  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    wIn: canvasW / dpi,
    hIn: canvasH / dpi,
  };
}

function renderLuxurySpineStripPng(opts: {
  stripWIn: number;
  stripHIn: number;
  spineOffsetXIn: number;
  spineWIn: number;
  contentYIn: number;
  contentHIn: number;
  style: CoverSpineStyle;
  bgColor: string;
  bgColorEnd: string;
  leftColor: string;
  middleColor: string;
  rightColor: string;
  showFoilBands: boolean;
  sheenEnabled: boolean;
  accentColor: string;
  dpi?: number;
}): { dataUrl: string; wIn: number; hIn: number } | null {
  const dpi = opts.dpi ?? 300;
  const wPx = Math.max(24, Math.round(opts.stripWIn * dpi));
  const hPx = Math.max(64, Math.round(opts.stripHIn * dpi));
  const canvas = document.createElement('canvas');
  canvas.width = wPx;
  canvas.height = hPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base fill: 3-zone horizontal blend (Back side -> Middle -> Front side) OR vertical top -> bottom
  if (isHorizontalSpineStyle(opts.style)) {
    const hg = ctx.createLinearGradient(0, 0, wPx, 0);
    hg.addColorStop(0, opts.leftColor || opts.bgColor);
    hg.addColorStop(0.5, opts.middleColor || opts.bgColor);
    hg.addColorStop(1, opts.rightColor || opts.bgColorEnd || opts.bgColor);
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, wPx, hPx);
  } else if (opts.style === 'solid') {
    ctx.fillStyle = opts.bgColor;
    ctx.fillRect(0, 0, wPx, hPx);
  } else {
    const vg = ctx.createLinearGradient(0, 0, 0, hPx);
    vg.addColorStop(0, opts.bgColor);
    vg.addColorStop(1, opts.bgColorEnd || opts.bgColor);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, wPx, hPx);
  }

  // Bookcloth crease sheen shading
  if (opts.sheenEnabled) {
    const hg = ctx.createLinearGradient(0, 0, wPx, 0);
    hg.addColorStop(0, 'rgba(2, 6, 23, 0.24)');
    hg.addColorStop(0.18, 'rgba(255, 255, 255, 0.09)');
    hg.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
    hg.addColorStop(0.82, 'rgba(255, 255, 255, 0.09)');
    hg.addColorStop(1, 'rgba(2, 6, 23, 0.24)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, wPx, hPx);
  }

  // Refined metallic foil hairline bands top & bottom on the actual spine panel
  if (opts.showFoilBands) {
    const spLeft = Math.round(opts.spineOffsetXIn * dpi);
    const spRight = Math.round((opts.spineOffsetXIn + opts.spineWIn) * dpi);
    const spWidth = Math.max(8, spRight - spLeft);
    const padX = Math.max(2, Math.round(spWidth * 0.14));
    const bandLineW = Math.max(2, Math.round(0.012 * dpi));
    const topBandY = Math.round((opts.contentYIn + 0.55) * dpi);
    const botBandY = Math.round((opts.contentYIn + opts.contentHIn - 0.55) * dpi);
    const gap = Math.max(4, Math.round(0.055 * dpi));

    ctx.save();
    ctx.fillStyle = opts.accentColor;
    // Upper double band
    ctx.globalAlpha = 0.88;
    ctx.fillRect(spLeft + padX, topBandY, spWidth - padX * 2, bandLineW);
    ctx.globalAlpha = 0.45;
    ctx.fillRect(spLeft + padX, topBandY + gap, spWidth - padX * 2, Math.max(1, Math.round(bandLineW * 0.6)));
    // Lower double band
    ctx.globalAlpha = 0.45;
    ctx.fillRect(spLeft + padX, botBandY - gap, spWidth - padX * 2, Math.max(1, Math.round(bandLineW * 0.6)));
    ctx.globalAlpha = 0.88;
    ctx.fillRect(spLeft + padX, botBandY, spWidth - padX * 2, bandLineW);
    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    wIn: opts.stripWIn,
    hIn: opts.stripHIn,
  };
}

/**
 * Renders transparent rotated 300 DPI spine typography with separate Title & Author
 * hierarchy using shared computeSpineFontSizesPt so textScale (50%–200%) visibly scales
 * in BOTH the live preview and exported PDF without canvas padding cancelling it out.
 */
function renderVerticalSpineTextPng(
  title: string,
  author: string,
  fontCss: string,
  textColor: string,
  accentColor: string,
  spineWIn: number,
  textScale = 1,
  maxLengthIn = 7.2,
  dpi = 300
): { dataUrl: string; wIn: number; hIn: number } | null {
  const cleanTitle = title.trim();
  const cleanAuthor = author.trim();
  if (!cleanTitle && !cleanAuthor) return null;

  const { titlePt, authorPt } = computeSpineFontSizesPt(spineWIn, textScale);
  const titlePx = (titlePt / 72) * dpi;
  const authorPx = (authorPt / 72) * dpi;
  const gapPx = cleanAuthor ? Math.round(Math.max(0.18, titlePt * 0.022) * dpi) : 0;
  const sepPx = cleanAuthor ? Math.round(Math.max(0.12, titlePt * 0.014) * dpi) : 0;
  const padAlong = Math.round(0.16 * dpi);

  const measure = document.createElement('canvas');
  const mctx = measure.getContext('2d');
  if (!mctx) return null;
  const titleFont = `700 ${titlePx}px ${fontCss}`;
  const authorFont = `500 ${authorPx}px ${fontCss}`;

  mctx.font = titleFont;
  const titleMetrics = cleanTitle ? mctx.measureText(cleanTitle) : null;
  const titleW = titleMetrics ? Math.ceil(titleMetrics.width) : 0;
  const titleGlyphH = titleMetrics
    ? Math.ceil(
        (titleMetrics.actualBoundingBoxAscent || titlePx * 0.74) +
          (titleMetrics.actualBoundingBoxDescent || titlePx * 0.22)
      )
    : Math.ceil(titlePx * 0.96);

  mctx.font = authorFont;
  const authorW = cleanAuthor ? Math.ceil(mctx.measureText(cleanAuthor.toUpperCase()).width * 1.09) : 0;

  const contentLen = titleW + (cleanAuthor ? gapPx + sepPx + authorW : 0);
  const maxLenPx = Math.round(maxLengthIn * dpi);
  const maxSpineThicknessPx = Math.max(24, Math.round(spineWIn * 0.86 * dpi));

  // If the text is longer than the spine allows, gently shrink only enough to fit lengthwise
  const fitAlongScale = contentLen > maxLenPx - padAlong * 2 && contentLen > 0
    ? (maxLenPx - padAlong * 2) / contentLen
    : 1;

  // Tight canvas thickness matching actual glyph height so PDF placement NEVER cancels out textScale!
  const desiredThickness = Math.max(
    28,
    Math.ceil(titleGlyphH * fitAlongScale * 1.24 + 8)
  );
  const thickness = Math.min(maxSpineThicknessPx, desiredThickness);
  const length = Math.min(maxLenPx, Math.max(Math.ceil(contentLen * fitAlongScale) + padAlong * 2, Math.round(1.4 * dpi)));

  const canvas = document.createElement('canvas');
  canvas.width = thickness;
  canvas.height = length;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(thickness / 2, length / 2);
  ctx.rotate(Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.scale(fitAlongScale, fitAlongScale);

  const startX = -contentLen / 2;
  if (cleanTitle) {
    ctx.font = titleFont;
    ctx.fillStyle = textColor;
    ctx.fillText(cleanTitle, startX + titleW / 2, 0);
  }

  if (cleanAuthor) {
    const diamondX = startX + titleW + gapPx / 2 + sepPx / 2;
    ctx.save();
    ctx.fillStyle = accentColor || textColor;
    ctx.globalAlpha = 0.85;
    const d = Math.max(2.5, titlePx * 0.16);
    ctx.beginPath();
    ctx.moveTo(diamondX, -d);
    ctx.lineTo(diamondX + d, 0);
    ctx.lineTo(diamondX, d);
    ctx.lineTo(diamondX - d, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.font = authorFont;
    ctx.fillStyle = textColor;
    ctx.globalAlpha = 0.92;
    ctx.fillText(cleanAuthor.toUpperCase(), startX + titleW + gapPx + sepPx + authorW / 2, 0);
  }
  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    wIn: thickness / dpi,
    hIn: length / dpi,
  };
}

function renderVerticalLabelPng(
  label: string,
  rotateCW: boolean,
  dpi = 300
): { dataUrl: string; wIn: number; hIn: number } | null {
  const fontSizePx = (6 / 72) * dpi;
  const measure = document.createElement('canvas');
  const mctx = measure.getContext('2d');
  if (!mctx) return null;
  mctx.font = `700 ${fontSizePx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const textW = Math.ceil(mctx.measureText(label).width);
  const padAlong = Math.round(0.08 * dpi);
  const thickness = Math.round(0.11 * dpi);
  const length = textW + padAlong * 2;

  const canvas = document.createElement('canvas');
  canvas.width = thickness;
  canvas.height = length;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, thickness, length);
  ctx.save();
  ctx.translate(thickness / 2, length / 2);
  ctx.rotate(rotateCW ? Math.PI / 2 : -Math.PI / 2);
  ctx.font = `700 ${fontSizePx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0);
  ctx.restore();

  return {
    dataUrl: canvas.toDataURL('image/png'),
    wIn: thickness / dpi,
    hIn: length / dpi,
  };
}

export async function exportKdpPdf(
  config: BookConfig,
  metrics: KdpMetrics,
  sequence: RenderedSpreadPage[],
  options: PdfExportOptions
): Promise<void> {
  const { includeGuides, onProgress } = options;

  if (sequence.length === 0) {
    throw new Error('Add at least one page before exporting a PDF.');
  }

  // Ensure all used Google Fonts are loaded before baking text to 300 DPI images
  const usedInteriorFonts: Array<FontFamilyId | undefined> = [
    config.defaultFontFamily,
    config.coverFontFamily,
    'serif',
    'sans',
    'mono',
    ...sequence.map((p) => p.item.typography?.fontFamily),
  ];
  await waitForFonts(usedInteriorFonts);

  const pdf = new jsPDF({
    orientation: metrics.pdfWidth > metrics.pdfHeight ? 'landscape' : 'portrait',
    unit: 'in',
    format: [metrics.pdfWidth, metrics.pdfHeight],
    compress: true,
  });

  pdf.setProperties({
    title: config.title || 'KDP Book Interior',
    author: config.author || 'FolioPress Author',
    subject: `Amazon KDP ${config.binding} (${metrics.trimWidth}x${metrics.trimHeight} in${config.hasBleed ? ' + Bleed' : ''})`,
    creator: 'FolioPress KDP Studio',
  });

  const total = sequence.length;
  const cutLineMode = config.cutLineMode ?? 'single_edge';
  const cutLineStyle = config.cutLineStyle ?? 'perforated';
  const cutLineWeight = config.cutLineWeight ?? 'standard';
  const showScissorIcon = config.showScissorIcon ?? true;
  const showCornerMarks = config.showCornerMarks ?? false;

  for (let i = 0; i < total; i++) {
    if (i > 0) {
      pdf.addPage(
        [metrics.pdfWidth, metrics.pdfHeight],
        metrics.pdfWidth > metrics.pdfHeight ? 'landscape' : 'portrait'
      );
    }

    const page = sequence[i];
    const bleed = metrics.bleedAmount;
    const layout = computePageBoxIn(page, config, metrics, { allowHeaders: true });
    const {
      isRecto,
      showCutoutFrame,
      leftMargin,
      rightMargin,
      minLeft: kdpMinLeft,
      minRight: kdpMinRight,
      minTop: kdpMinTop,
      minBottom: kdpMinBottom,
      frameX,
      frameY,
      frameW,
      frameH,
      cutLineX,
      cutLineTop,
      cutLineBottom,
      scissorSize,
      scissorY,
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
    } = layout;

    // PDF pages are natively pure white — do NOT emit a full-page filled rect (0..pdfWidth, 0..pdfHeight)
    // because KDP's preflight flags full-page vector rectangles as "object is outside the margins".

    const typo = resolvePageTypography(page.item, config);
    const cssFont = getCssFontFamily(typo.fontFamily);
    const ptToPx = (pt: number, pxPerIn: number) => (pt / 72) * pxPerIn;
    const bodyWeight = typo.isBold ? '700' : '400';
    const bodyItalic = typo.isItalic ? 'italic' : 'normal';

    if (page.item.kind === 'title') {
      const safeW = metrics.pdfWidth - leftMargin - rightMargin;
      const safeH = metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin;
      const { canvas, ctx, scale, widthPx, heightPx } = makeScaledCanvas(safeW, safeH, 300);

      const cx = widthPx / 2;
      const authorLine = formatAuthorByline(config.author);
      const isCutoutTitle = config.formatType === 'kids_cutout';
      const titleArtUrl = resolveTitlePageArtUrl(page.item, config);
      let loadedTitleImg: HTMLImageElement | null = null;
      if (titleArtUrl) {
        try {
          loadedTitleImg = await loadImageElement(titleArtUrl);
        } catch {
          loadedTitleImg = null;
        }
      }

      if (loadedTitleImg) {
        // Non-bleed framed cover artwork filling KDP's legal minimum safe box 1:1 with preview
        const titleBox = computeTitleArtBoxIn(isRecto, config, metrics);
        const design = config.coverDesigner ?? {};
        const backdropId = resolveCoverBackdrop(design.textBackdrop);
        const backdropMeta = getCoverBackdropMeta(backdropId);
        const coverCssFont = getCssFontFamily(config.coverFontFamily ?? typo.fontFamily);
        const artXIn = titleBox.artX;
        const artYIn = titleBox.artY;
        const frameDrawWIn = titleBox.artW;
        const frameDrawHIn = titleBox.artH;

        const artCanvas = makeScaledCanvas(frameDrawWIn, frameDrawHIn, 300);
        const actx = artCanvas.ctx;
        const awPx = artCanvas.widthPx;
        const ahPx = artCanvas.heightPx;

        // Draw artwork object-cover filling 100% of the safe non-bleed frame (zero outer shadow crossing margins)
        actx.fillStyle = '#FFFFFF';
        actx.fillRect(0, 0, awPx, ahPx);
        const imgRatio = (loadedTitleImg.naturalWidth || 4) / (loadedTitleImg.naturalHeight || 5);
        const boxRatio = awPx / ahPx;
        let drawW = awPx;
        let drawH = ahPx;
        if (imgRatio > boxRatio) {
          drawH = ahPx;
          drawW = ahPx * imgRatio;
        } else {
          drawW = awPx;
          drawH = awPx / imgRatio;
        }
        actx.drawImage(loadedTitleImg, (awPx - drawW) / 2, (ahPx - drawH) / 2, drawW, drawH);

        // Crisp hairline border strictly inside the KDP-safe box
        actx.strokeStyle = '#cbd5e1';
        actx.lineWidth = Math.max(1.5, 0.01 * artCanvas.scale);
        actx.strokeRect(
          actx.lineWidth / 2,
          actx.lineWidth / 2,
          awPx - actx.lineWidth,
          ahPx - actx.lineWidth
        );

        pdf.addImage(
          artCanvas.canvas.toDataURL('image/jpeg', 0.94),
          'JPEG',
          artXIn,
          artYIn,
          frameDrawWIn,
          frameDrawHIn,
          undefined,
          'FAST'
        );

        const clampPct = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
        const overlayBounds = {
          minX: artXIn + 0.2,
          maxX: artXIn + frameDrawWIn - 0.2,
          minY: artYIn + 0.22,
          maxY: artYIn + frameDrawHIn - 0.22,
        };
        const placeOverlay = (
          rendered: { dataUrl: string; wIn: number; hIn: number } | null,
          rawCx: number,
          rawCy: number
        ) => {
          if (!rendered) return;
          const availW = Math.max(0.2, overlayBounds.maxX - overlayBounds.minX);
          const availH = Math.max(0.2, overlayBounds.maxY - overlayBounds.minY);
          const k = Math.min(1, availW / rendered.wIn, availH / rendered.hIn);
          const dw = rendered.wIn * k;
          const dh = rendered.hIn * k;
          const minCx = overlayBounds.minX + dw / 2;
          const maxCx = overlayBounds.maxX - dw / 2;
          const minCy = overlayBounds.minY + dh / 2;
          const maxCy = overlayBounds.maxY - dh / 2;
          const pxCx = minCx <= maxCx ? Math.min(maxCx, Math.max(minCx, rawCx)) : (overlayBounds.minX + overlayBounds.maxX) / 2;
          const pxCy = minCy <= maxCy ? Math.min(maxCy, Math.max(minCy, rawCy)) : (overlayBounds.minY + overlayBounds.maxY) / 2;
          pdf.addImage(rendered.dataUrl, 'PNG', pxCx - dw / 2, pxCy - dh / 2, dw, dh, undefined, 'FAST');
        };

        const titlePos = design.frontTitle ?? { x: 50, y: 17, scale: 1 };
        const titlePt = Math.min(28, Math.max(13, frameDrawWIn * 3.15)) * (titlePos.scale || 1);
        placeOverlay(
          renderCoverTextBoxPng({
            text: (config.title || 'My Book').trim(),
            fontCss: coverCssFont,
            fontSizePt: titlePt,
            fontWeight: '700',
            fontStyle: typo.isItalic ? 'italic' : 'normal',
            lineHeightMult: 1.2,
            color: backdropMeta.textColor,
            maxWidthIn: Math.max(1.2, frameDrawWIn * 0.86),
            withPill: true,
            backdropStyle: backdropId,
            balanced: true,
          }),
          artXIn + (clampPct(titlePos.x, 14, 86) / 100) * frameDrawWIn,
          artYIn + (clampPct(titlePos.y, 12, 86) / 100) * frameDrawHIn
        );

        if (config.subtitle?.trim()) {
          const subPos = design.frontSubtitle ?? { x: 50, y: 29, scale: 1 };
          const subPt = Math.max(8, Math.min(12.5, 11.2 * (subPos.scale || 1)));
          placeOverlay(
            renderCoverTextBoxPng({
              text: config.subtitle.trim(),
              fontCss: coverCssFont,
              fontSizePt: subPt,
              fontWeight: '400',
              fontStyle: 'italic',
              lineHeightMult: 1.32,
              color: backdropMeta.subtitleColor,
              maxWidthIn: Math.max(1.1, frameDrawWIn * 0.82),
              withPill: true,
              backdropStyle: backdropId,
              balanced: true,
            }),
            artXIn + (clampPct(subPos.x, 14, 86) / 100) * frameDrawWIn,
            artYIn + (clampPct(subPos.y, 14, 86) / 100) * frameDrawHIn
          );
        }

        if (authorLine) {
          const authPos = design.frontAuthor ?? { x: 50, y: 88, scale: 1 };
          const authPt = Math.max(8.5, Math.min(13.5, 12.2 * (authPos.scale || 1)));
          placeOverlay(
            renderCoverTextBoxPng({
              text: authorLine,
              fontCss: coverCssFont,
              fontSizePt: authPt,
              fontWeight: '500',
              letterSpacingEm: 0.04,
              lineHeightMult: 1.25,
              color: backdropMeta.textColor,
              maxWidthIn: Math.max(1.1, frameDrawWIn * 0.8),
              withPill: true,
              backdropStyle: backdropId,
            }),
            artXIn + (clampPct(authPos.x, 16, 84) / 100) * frameDrawWIn,
            artYIn + (clampPct(authPos.y, 12, 91) / 100) * frameDrawHIn
          );
        }

        if (isCutoutTitle && titleBox.belongsBox) {
          const { x: bx, y: by, w: boxWIn, h: boxHIn } = titleBox.belongsBox;
          pdf.setDrawColor(148, 163, 184);
          pdf.setLineWidth(0.012);
          pdf.setLineDashPattern([0.07, 0.05], 0);
          pdf.rect(bx, by, boxWIn, boxHIn, 'S');
          pdf.setLineDashPattern([], 0);
          const belongPng = renderCoverTextBoxPng({
            text: 'THIS BOOK BELONGS TO',
            fontCss: getCssFontFamily('sans'),
            fontSizePt: 8.5,
            fontWeight: '600',
            letterSpacingEm: 0.12,
            color: '#475569',
            maxWidthIn: boxWIn - 0.2,
            withPill: false,
          });
          if (belongPng) {
            pdf.addImage(belongPng.dataUrl, 'PNG', bx + (boxWIn - belongPng.wIn) / 2, by + 0.14, belongPng.wIn, belongPng.hIn, undefined, 'FAST');
          }
          pdf.setDrawColor(30, 41, 59);
          pdf.setLineWidth(0.01);
          pdf.line(bx + 0.24, by + boxHIn * 0.72, bx + boxWIn - 0.24, by + boxHIn * 0.72);
        }
      } else {
        // Classic Big-5 Editorial Title Page (no cover image attached)
        if (config.formatType !== 'regular') {
          const inset = 0.14 * scale;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(1.5, 0.014 * scale);
          ctx.strokeRect(inset, inset, widthPx - inset * 2, heightPx - inset * 2);
        }

        const padX = Math.max(0.36 * scale, widthPx * 0.09);
        const maxTextW = Math.max(scale * 0.8, widthPx - padX * 2);
        const belongsBoxH = isCutoutTitle ? Math.min(0.95 * scale, heightPx * 0.16) : 0;

        // Top short dark accent bar
        const accentW = 0.56 * scale;
        let cursorY = heightPx * 0.21;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(cx - accentW / 2, cursorY, accentW, Math.max(2, 0.018 * scale));
        cursorY += 0.28 * scale;

        // Balanced Title
        const titlePt = Math.min(typo.titleSizePt, safeH < 6.5 ? 24 : 30);
        const titlePx = ptToPx(titlePt, scale);
        const titleLineH = titlePx * 1.18;
        ctx.font = `${typo.isItalic ? 'italic' : 'normal'} 700 ${titlePx}px ${cssFont}`;
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const titleLines = wrapBalancedLines(
          (s) => ctx.measureText(s).width,
          (config.title || 'My Book').trim(),
          maxTextW
        );
        for (const tl of titleLines) {
          ctx.fillText(tl, cx, cursorY);
          cursorY += titleLineH;
        }

        // Delicate diamond ornament divider
        cursorY += 0.24 * scale;
        const ruleHalf = Math.min(1.1 * scale, maxTextW * 0.28);
        const dSize = Math.max(5, 0.045 * scale);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = Math.max(1, 0.008 * scale);
        ctx.beginPath();
        ctx.moveTo(cx - ruleHalf, cursorY);
        ctx.lineTo(cx - dSize * 1.8, cursorY);
        ctx.moveTo(cx + dSize * 1.8, cursorY);
        ctx.lineTo(cx + ruleHalf, cursorY);
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cursorY);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(-dSize / 2, -dSize / 2, dSize, dSize);
        ctx.restore();
        cursorY += 0.26 * scale;

        // Balanced italic Subtitle
        if (config.subtitle?.trim()) {
          const subPt = Math.max(10, Math.min(typo.bodySizePt + 1.5, safeH < 6.5 ? 12 : 14.5));
          const subPx = ptToPx(subPt, scale);
          const subLineH = subPx * 1.38;
          ctx.font = `italic 400 ${subPx}px ${cssFont}`;
          ctx.fillStyle = '#475569';
          const subLines = wrapBalancedLines(
            (s) => ctx.measureText(s).width,
            config.subtitle.trim(),
            maxTextW * 0.88
          );
          for (const sl of subLines) {
            ctx.fillText(sl, cx, cursorY);
            cursorY += subLineH;
          }
        }

        if (isCutoutTitle) {
          const bW = Math.min(4.4 * scale, Math.max(1.6 * scale, widthPx * 0.82));
          const bX = cx - bW / 2;
          const bY = heightPx - 0.56 * scale - belongsBoxH - 0.14 * scale;
          ctx.save();
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(1.2, 0.012 * scale);
          ctx.setLineDash([0.08 * scale, 0.06 * scale]);
          ctx.strokeRect(bX, bY, bW, belongsBoxH);
          ctx.restore();

          ctx.font = `600 ${ptToPx(9, scale)}px ${getCssFontFamily('sans')}`;
          ctx.fillStyle = '#475569';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('THIS BOOK BELONGS TO', cx, bY + belongsBoxH * 0.34);

          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = Math.max(1.2, 0.011 * scale);
          ctx.beginPath();
          ctx.moveTo(bX + 0.24 * scale, bY + belongsBoxH * 0.74);
          ctx.lineTo(bX + bW - 0.24 * scale, bY + belongsBoxH * 0.74);
          ctx.stroke();
        }

        if (authorLine) {
          ctx.save();
          ctx.font = `500 ${ptToPx(11, scale)}px ${cssFont}`;
          if ('letterSpacing' in ctx) {
            (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.12em';
          }
          ctx.fillStyle = '#334155';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(authorLine.toUpperCase(), cx, heightPx - 0.42 * scale);
          ctx.restore();
        }

        pdf.addImage(
          canvas.toDataURL('image/jpeg', 0.94),
          'JPEG',
          leftMargin,
          metrics.topMargin,
          safeW,
          safeH,
          undefined,
          'FAST'
        );
      }
    } else if (page.item.kind === 'index') {
      // Baked 300 DPI Index / Table of Contents / Glossary page with exact live PDF page numbers
      const safeW = metrics.pdfWidth - leftMargin - rightMargin;
      const safeH = metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin;
      const { canvas, ctx, scale, widthPx, heightPx } = makeScaledCanvas(safeW, safeH, 300);
      const entries = computeAllIndexRows(page.item, sequence);
      const heading = (page.item.title || getDefaultIndexHeading(page.item.indexStyle)).trim();
      const isGlossary = page.item.indexStyle === 'glossary';

      const padX = 0.26 * scale;
      const contentW = Math.max(0.8 * scale, widthPx - padX * 2);
      const maxBottomPx = heightPx - 0.2 * scale;
      let cursorY = 0.34 * scale;

      const headAlign: 'left' | 'center' | 'right' =
        typo.textAlign === 'right' ? 'right' : typo.textAlign === 'center' ? 'center' : 'left';
      const headX =
        headAlign === 'center' ? widthPx / 2 : headAlign === 'right' ? padX + contentW : padX;

      ctx.textBaseline = 'top';
      ctx.textAlign = headAlign;

      // Refined tracked eyebrow
      ctx.save();
      const ebPx = ptToPx(7.4, scale);
      ctx.font = `600 ${ebPx}px ${getCssFontFamily('sans')}`;
      if ('letterSpacing' in ctx) {
        (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.22em';
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(isGlossary ? 'REFERENCE' : 'TABLE OF CONTENTS', headX, cursorY);
      ctx.restore();
      cursorY += ebPx * 1.65;

      const titlePx = ptToPx(Math.min(typo.titleSizePt, 24), scale);
      ctx.font = `${typo.isItalic ? 'italic' : 'normal'} 700 ${titlePx}px ${cssFont}`;
      ctx.fillStyle = '#0f172a';
      const headLines = wrapCanvasText(ctx, heading, contentW);
      for (const hl of headLines) {
        ctx.fillText(hl, headX, cursorY);
        cursorY += titlePx * 1.18;
      }

      // Short dark accent bar + subtle hairline rule
      cursorY += 0.08 * scale;
      const barW = 0.44 * scale;
      const barX =
        headAlign === 'center'
          ? widthPx / 2 - barW / 2
          : headAlign === 'right'
          ? padX + contentW - barW
          : padX;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(barX, cursorY, barW, Math.max(2, 0.018 * scale));

      const subtitle = (page.item.caption?.trim() || (isGlossary ? 'Key chapters, stories, and terms' : '')).trim();
      if (subtitle) {
        cursorY += 0.1 * scale;
        const sPx = ptToPx(Math.max(8.5, typo.bodySizePt - 1.5), scale);
        ctx.font = `italic 400 ${sPx}px ${cssFont}`;
        ctx.fillStyle = '#64748b';
        for (const sl of wrapCanvasText(ctx, subtitle, contentW)) {
          ctx.fillText(sl, headX, cursorY);
          cursorY += sPx * 1.3;
        }
      }

      cursorY += 0.12 * scale;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1, 0.009 * scale);
      ctx.beginPath();
      ctx.moveTo(padX, cursorY);
      ctx.lineTo(padX + contentW, cursorY);
      ctx.stroke();
      cursorY += 0.26 * scale;

      const rowFontPx = ptToPx(Math.max(9, Math.min(12.5, typo.bodySizePt)), scale);
      const numFontPx = rowFontPx * 0.9;
      const noteFontPx = ptToPx(Math.max(7.5, typo.bodySizePt - 2), scale);
      const rowGap = 0.14 * scale;

      for (const entry of entries) {
        if (cursorY + rowFontPx > maxBottomPx) break;
        const cleanPageLabel = formatTocPageLabel(entry.rangeLabel);

        ctx.font = `600 ${numFontPx}px ${getCssFontFamily('sans')}`;
        const rangeW = ctx.measureText(cleanPageLabel).width;
        const maxTitleW = Math.max(0.5 * scale, contentW - rangeW - 0.3 * scale);

        ctx.font = `${bodyItalic} ${typo.isBold ? '700' : '500'} ${rowFontPx}px ${cssFont}`;
        let displayTitle = entry.title;
        while (displayTitle.length > 3 && ctx.measureText(displayTitle).width > maxTitleW) {
          displayTitle = `${displayTitle.slice(0, -2)}…`;
        }
        const titleW = ctx.measureText(displayTitle).width;

        ctx.fillStyle = '#1c2331';
        ctx.textAlign = 'left';
        ctx.fillText(displayTitle, padX, cursorY);

        ctx.font = `600 ${numFontPx}px ${getCssFontFamily('sans')}`;
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.fillText(cleanPageLabel, padX + contentW, cursorY + (rowFontPx - numFontPx) * 0.35);

        // Delicate dotted leader between title and page number
        const leaderStart = padX + titleW + 0.12 * scale;
        const leaderEnd = padX + contentW - rangeW - 0.12 * scale;
        if (leaderEnd > leaderStart + 0.1 * scale) {
          ctx.save();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1, 0.009 * scale);
          ctx.setLineDash([0.02 * scale, 0.048 * scale]);
          ctx.beginPath();
          const ly = cursorY + rowFontPx * 0.85;
          ctx.moveTo(leaderStart, ly);
          ctx.lineTo(leaderEnd, ly);
          ctx.stroke();
          ctx.restore();
        }

        cursorY += rowFontPx * 1.28;

        if (isGlossary && entry.note && cursorY + noteFontPx <= maxBottomPx) {
          ctx.font = `400 ${noteFontPx}px ${cssFont}`;
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'left';
          const nLines = wrapCanvasText(ctx, entry.note, contentW - 0.16 * scale).slice(0, 2);
          for (const nl of nLines) {
            if (cursorY + noteFontPx > maxBottomPx) break;
            ctx.fillText(nl, padX + 0.1 * scale, cursorY);
            cursorY += noteFontPx * 1.25;
          }
        }
        cursorY += rowGap;
      }

      pdf.addImage(
        canvas.toDataURL('image/jpeg', 0.94),
        'JPEG',
        leftMargin,
        metrics.topMargin,
        safeW,
        safeH,
        undefined,
        'FAST'
      );
    } else if (page.item.kind === 'story_text') {
      // Entire story page baked cleanly at 300 DPI with unwrapped book-grade prose, subheadings & hanging bullets
      const storyAreaH = Math.max(0.5, frameH - Math.max(0.06, pageNumberReserve));
      const { canvas, ctx, scale, widthPx, heightPx } = makeScaledCanvas(frameW, storyAreaH, 300);

      const padX = (typo.isItalic ? 0.16 : 0.14) * scale;
      const contentX = padX;
      const contentW = Math.max(0.6 * scale, widthPx - padX * 2);
      const maxBottomPx = heightPx - 0.1 * scale;
      let cursorY = 0.12 * scale;

      const alignX =
        typo.textAlign === 'center'
          ? contentX + contentW / 2
          : typo.textAlign === 'right'
          ? contentX + contentW
          : contentX;

      ctx.textBaseline = 'top';
      ctx.textAlign = typo.textAlign;

      const headingRaw = (page.item.title || '').trim();
      const rawBody = page.item.bodyText || '';
      const isStarterPlaceholder = isUntouchedStoryPlaceholder(rawBody);
      const normBody = isStarterPlaceholder ? '' : normalizeProseLineBreaks(rawBody);
      const hasStoryImg = Boolean(page.item.storyImageUrl);
      const hasOverlays = Boolean(page.item.extraImages && page.item.extraImages.length > 0);
      const isEmptyStoryPage = !headingRaw && !normBody.trim() && !hasStoryImg && !hasOverlays;

      const activeChapter = resolveActiveChapterForPage(page, sequence);
      const runningChapterHeader = isEmptyStoryPage
        ? null
        : getRunningChapterHeaderText(page, config, sequence, true);
      const hideDuplicateHeading = isDuplicateChapterHeading(page, activeChapter);

      if (runningChapterHeader) {
        const rhPx = ptToPx(7, scale);
        ctx.save();
        ctx.font = `500 ${rhPx}px ${getCssFontFamily('sans')}`;
        if ('letterSpacing' in ctx) {
          (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.16em';
        }
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'center';
        const rhUpper = runningChapterHeader.toUpperCase();
        const rhFitted =
          ctx.measureText(rhUpper).width > contentW
            ? `${rhUpper.slice(0, Math.max(8, Math.floor((rhUpper.length * contentW) / ctx.measureText(rhUpper).width) - 1))}…`
            : rhUpper;
        ctx.fillText(rhFitted, contentX + contentW / 2, cursorY);
        cursorY += rhPx * 1.55;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(1, 0.008 * scale);
        ctx.beginPath();
        ctx.moveTo(contentX, cursorY);
        ctx.lineTo(contentX + contentW, cursorY);
        ctx.stroke();
        cursorY += 0.16 * scale;
        ctx.restore();
      }

      if (headingRaw && !hideDuplicateHeading) {
        const parsedHeading = parseChapterEyebrow(headingRaw);
        const isChapterOpener = Boolean(parsedHeading.eyebrow) && !runningChapterHeader;

        if (isChapterOpener && parsedHeading.eyebrow) {
          cursorY += 0.16 * scale;
          ctx.save();
          const ebPx = ptToPx(8, scale);
          ctx.font = `600 ${ebPx}px ${getCssFontFamily('sans')}`;
          if ('letterSpacing' in ctx) {
            (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.22em';
          }
          ctx.fillStyle = '#94a3b8';
          ctx.textAlign = typo.textAlign;
          ctx.fillText(parsedHeading.eyebrow, alignX, cursorY);
          ctx.restore();
          cursorY += ebPx * 1.55;
        }

        const tPx = ptToPx(isChapterOpener ? Math.max(typo.titleSizePt, 19) : typo.titleSizePt, scale);
        const tLineH = tPx * 1.18;
        ctx.font = `${typo.isItalic ? 'italic' : 'normal'} 700 ${tPx}px ${cssFont}`;
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = typo.textAlign;
        const tLines = wrapBalancedLines(
          (s) => ctx.measureText(s).width,
          isChapterOpener ? parsedHeading.mainTitle : headingRaw,
          contentW
        );
        for (const tl of tLines) {
          if (cursorY + tLineH > maxBottomPx) break;
          ctx.fillText(tl, alignX, cursorY);
          cursorY += tLineH;
        }
        cursorY += 0.08 * scale;

        // Short dark accent bar + delicate hairline rule
        const accentW = (isChapterOpener ? 0.5 : 0.36) * scale;
        const accentX =
          typo.textAlign === 'center'
            ? contentX + (contentW - accentW) / 2
            : typo.textAlign === 'right'
            ? contentX + contentW - accentW
            : contentX;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(1, 0.009 * scale);
        ctx.beginPath();
        ctx.moveTo(contentX, cursorY);
        ctx.lineTo(contentX + contentW, cursorY);
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(accentX, cursorY - 0.007 * scale, accentW, Math.max(2, 0.016 * scale));
        cursorY += (isChapterOpener ? 0.24 : 0.18) * scale;
      }

      const isShortWithImage = hasStoryImg && normBody.trim().length > 0 && normBody.trim().length < 180;
      const maxImgRatio = isShortWithImage ? 0.66 : 0.48;

      const drawStoryImage = async (availPxH: number) => {
        if (!page.item.storyImageUrl) return;
        const widthPct = Math.min(100, Math.max(40, page.item.storyImageWidthPct ?? 85));
        const imgMaxW = contentW * (widthPct / 100);
        const capPxH = page.item.storyImageCaption?.trim() ? 0.24 * scale : 0;
        const imgMaxH = Math.min(
          availPxH - capPxH - 0.12 * scale,
          maxBottomPx - cursorY - capPxH - 0.12 * scale,
          heightPx * maxImgRatio
        );
        if (imgMaxH < 0.35 * scale) return;
        try {
          const img = await loadImageElement(page.item.storyImageUrl);
          const ratio = (img.naturalWidth || 4) / (img.naturalHeight || 3);
          let drawW = imgMaxW;
          let drawH = drawW / ratio;
          if (drawH > imgMaxH) {
            drawH = imgMaxH;
            drawW = drawH * ratio;
          }
          const ix = contentX + (contentW - drawW) / 2;
          ctx.drawImage(img, ix, cursorY, drawW, drawH);
          cursorY += drawH + 0.08 * scale;
          if (page.item.storyImageCaption?.trim() && cursorY + 0.18 * scale <= maxBottomPx) {
            const cPx = ptToPx(Math.max(8, typo.bodySizePt - 2), scale);
            ctx.save();
            ctx.font = `italic 400 ${cPx}px ${cssFont}`;
            ctx.fillStyle = '#64748b';
            ctx.textAlign = 'center';
            const cLines = wrapCanvasText(ctx, page.item.storyImageCaption.trim(), contentW);
            for (const cl of cLines.slice(0, 2)) {
              if (cursorY + cPx * 1.25 > maxBottomPx) break;
              ctx.fillText(cl, contentX + contentW / 2, cursorY);
              cursorY += cPx * 1.25;
            }
            ctx.restore();
          }
          cursorY += 0.14 * scale;
        } catch {
          // ignore broken image
        }
      };

      // Comfortable deep editorial ink & airy book/eBook line height
      const readingInk =
        typo.textColor.toLowerCase() === '#0f172a' || typo.textColor.toLowerCase() === '#000000'
          ? '#1c2331'
          : typo.textColor;
      const effectiveLineHeight = Math.max(typo.lineHeight, 1.48);
      const bodyPx = ptToPx(typo.bodySizePt, scale);
      const bodyRanges = page.item.bodyStyleRanges;
      const baseSpacingEm = typo.letterSpacingEm ?? 0;

      interface StyledRun {
        text: string;
        fontPx: number;
        fontStr: string;
        color: string;
        spacingPx: number;
        width: number;
      }

      const measureRunWidth = (
        text: string,
        fontStr: string,
        spacingPx: number
      ): number => {
        ctx.font = fontStr;
        if (!spacingPx || text.length <= 1) return ctx.measureText(text).width;
        let w = 0;
        for (let i = 0; i < text.length; i++) {
          w += ctx.measureText(text[i]).width + (i < text.length - 1 ? spacingPx : 0);
        }
        return w;
      };

      const drawRunAt = (run: StyledRun, x: number, baselineY: number) => {
        ctx.font = run.fontStr;
        ctx.fillStyle = run.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        if (!run.spacingPx || run.text.length <= 1) {
          ctx.fillText(run.text, x, baselineY);
          return;
        }
        let cx = x;
        for (let i = 0; i < run.text.length; i++) {
          const ch = run.text[i];
          ctx.fillText(ch, cx, baselineY);
          cx += ctx.measureText(ch).width + run.spacingPx;
        }
      };

      const resolveRunStyle = (
        st: InlineTextStyle,
        overrides?: { bold?: boolean; color?: string; fontPx?: number }
      ) => {
        const weight = (st.isBold ?? overrides?.bold ?? typo.isBold) ? '700' : '400';
        const italic = (st.isItalic ?? typo.isItalic) ? 'italic' : 'normal';
        const fontPx = st.sizePt !== undefined ? ptToPx(st.sizePt, scale) : overrides?.fontPx ?? bodyPx;
        const color = st.color ?? overrides?.color ?? readingInk;
        const spacingEm = st.letterSpacingEm ?? baseSpacingEm;
        const fontStr = `${italic} ${weight} ${fontPx}px ${cssFont}`;
        return { fontPx, fontStr, color, spacingPx: spacingEm * fontPx };
      };

      interface StyledLine {
        runs: StyledRun[];
        width: number;
        maxFontPx: number;
        indentPx: number;
        lineHeightMult: number;
        bulletMarker?: string;
        gapAfterPx: number;
        isBlank: boolean;
        isSubheading: boolean;
      }

      const layoutEditorialLines = (sliceText: string, startOffset: number): StyledLine[] => {
        if (!sliceText.trim()) return [];
        const blocks = parseEditorialBlocks(sliceText);
        const outLines: StyledLine[] = [];
        const bulletIndentPx = Math.max(bodyPx * 1.15, 0.16 * scale);

        for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
          const blk = blocks[bIdx];
          if (blk.kind === 'blank') {
            outLines.push({
              runs: [],
              width: 0,
              maxFontPx: bodyPx,
              indentPx: 0,
              lineHeightMult: effectiveLineHeight,
              gapAfterPx: bodyPx * 0.45,
              isBlank: true,
              isSubheading: false,
            });
            continue;
          }

          const isSub = blk.kind === 'subheading';
          const isBullet = blk.kind === 'bullet';
          const absStart = startOffset + blk.textStart;
          const absEnd = startOffset + blk.end;
          const segText = normBody.slice(absStart, absEnd);
          const localRanges = bodyRanges ? sliceStyleRanges(bodyRanges, absStart, absEnd) : [];
          const segs = buildStyledSegments(segText, localRanges);
          const availW = Math.max(0.5 * scale, isBullet ? contentW - bulletIndentPx : contentW);

          const styleOverrides = isSub
            ? { bold: true, color: '#0f172a', fontPx: bodyPx * 1.05 }
            : undefined;

          const tokens: StyledRun[] = [];
          for (const seg of segs) {
            const resolved = resolveRunStyle(seg.style, styleOverrides);
            const parts = seg.text.match(/(\s+|\S+)/g) ?? [];
            for (const tok of parts) {
              tokens.push({
                text: tok,
                fontPx: resolved.fontPx,
                fontStr: resolved.fontStr,
                color: resolved.color,
                spacingPx: resolved.spacingPx,
                width: measureRunWidth(tok, resolved.fontStr, resolved.spacingPx),
              });
            }
          }

          let curRuns: StyledRun[] = [];
          let curWidth = 0;
          let curMaxPx = isSub ? bodyPx * 1.05 : bodyPx;
          let firstLineOfBlock = true;

          const pushLine = (isLast: boolean) => {
            while (curRuns.length > 0 && /^\s+$/.test(curRuns[curRuns.length - 1].text)) {
              curWidth -= curRuns.pop()!.width;
            }
            if (curRuns.length > 0) {
              outLines.push({
                runs: curRuns,
                width: Math.max(0, curWidth),
                maxFontPx: curMaxPx,
                indentPx: isBullet ? bulletIndentPx : 0,
                lineHeightMult: isSub ? 1.3 : isBullet ? Math.min(effectiveLineHeight, 1.5) : effectiveLineHeight,
                bulletMarker: isBullet && firstLineOfBlock ? blk.bulletMarker : undefined,
                gapAfterPx: isLast
                  ? isSub
                    ? bodyPx * 0.25
                    : isBullet
                    ? bodyPx * 0.34
                    : bodyPx * 0.42
                  : 0,
                isBlank: false,
                isSubheading: isSub,
              });
              firstLineOfBlock = false;
            }
            curRuns = [];
            curWidth = 0;
            curMaxPx = isSub ? bodyPx * 1.05 : bodyPx;
          };

          for (const tok of tokens) {
            const isWs = /^\s+$/.test(tok.text);
            if (isWs && curRuns.length === 0) continue;
            if (curRuns.length > 0 && !isWs && curWidth + tok.width > availW) {
              pushLine(false);
            }
            if (isWs && curWidth + tok.width > availW) {
              pushLine(false);
              continue;
            }
            curRuns.push(tok);
            curWidth += tok.width;
            if (!isWs && tok.fontPx > curMaxPx) curMaxPx = tok.fontPx;
          }
          if (curRuns.length > 0) pushLine(true);
        }

        return outLines;
      };

      const drawStyledTextBlock = (text: string, startOffset = 0) => {
        const lines = layoutEditorialLines(text, startOffset);
        if (lines.length === 0) return;
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx];
          if (line.isBlank) {
            // Add airy spacing before a subheading or between paragraphs
            cursorY += line.gapAfterPx;
            continue;
          }
          if (line.isSubheading && idx > 0 && !lines[idx - 1].isBlank && !lines[idx - 1].isSubheading) {
            cursorY += bodyPx * 0.35;
          }
          const lineH = line.maxFontPx * line.lineHeightMult;
          if (cursorY + line.maxFontPx * 1.12 > maxBottomPx) return;
          const availW = contentW - line.indentPx;
          const startX =
            typo.textAlign === 'center' && !line.indentPx
              ? contentX + (availW - line.width) / 2
              : typo.textAlign === 'right' && !line.indentPx
              ? contentX + contentW - line.width
              : contentX + line.indentPx;
          const baselineY = cursorY + line.maxFontPx * 0.86;

          if (line.bulletMarker) {
            ctx.font = `700 ${bodyPx}px ${cssFont}`;
            ctx.fillStyle = '#475569';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(line.bulletMarker, contentX + 0.04 * scale, baselineY);
          }

          let cx = startX;
          for (const run of line.runs) {
            drawRunAt(run, cx, baselineY);
            cx += run.width;
          }
          cursorY += lineH + line.gapAfterPx;
        }
        ctx.textBaseline = 'top';
        ctx.textAlign = typo.textAlign;
      };

      const imgPos = page.item.storyImagePosition ?? 'top';
      const measureTextHeight = (text: string, startOffset = 0) => {
        const lines = layoutEditorialLines(text, startOffset);
        return lines.reduce(
          (sum, l) => sum + (l.isBlank ? l.gapAfterPx : l.maxFontPx * l.lineHeightMult + l.gapAfterPx),
          0
        );
      };

      if (hasStoryImg && isShortWithImage) {
        const textH = measureTextHeight(normBody, 0);
        const capPxH = page.item.storyImageCaption?.trim() ? 0.24 * scale : 0;
        const gapH = 0.16 * scale;
        const availForImg = Math.max(0.6 * scale, maxBottomPx - cursorY - textH - capPxH - gapH);
        let imgH = 0;
        try {
          const img = await loadImageElement(page.item.storyImageUrl!);
          const ratio = (img.naturalWidth || 4) / (img.naturalHeight || 3);
          const widthPct = Math.min(100, Math.max(40, page.item.storyImageWidthPct ?? 85));
          const maxW = contentW * (widthPct / 100);
          const maxH = Math.min(availForImg, heightPx * maxImgRatio);
          imgH = Math.min(maxH, maxW / ratio);
        } catch {
          imgH = 0;
        }
        const totalBlockH = imgH + capPxH + textH + gapH;
        const extraY = Math.max(0, (maxBottomPx - cursorY - totalBlockH) / 2);
        cursorY += extraY;

        if (imgPos === 'top' || imgPos === 'middle') {
          await drawStoryImage(availForImg + capPxH + 0.12 * scale);
          cursorY += 0.04 * scale;
          drawStyledTextBlock(normBody, 0);
        } else {
          drawStyledTextBlock(normBody, 0);
          cursorY += gapH;
          await drawStoryImage(availForImg + capPxH + 0.12 * scale);
        }
      } else if (hasStoryImg && imgPos === 'top') {
        await drawStoryImage(Math.max(0, maxBottomPx - cursorY - 0.8 * scale));
        drawStyledTextBlock(normBody, 0);
      } else if (hasStoryImg && imgPos === 'middle') {
        const paras = normBody.split(/\n{2,}/);
        const splitIdx = Math.max(1, Math.ceil(paras.length / 2));
        const topPart = paras.slice(0, splitIdx).join('\n\n');
        const bottomPart = paras.slice(splitIdx).join('\n\n');
        const foundBottom = bottomPart ? normBody.indexOf(bottomPart, topPart.length) : normBody.length;
        const bottomOffset = foundBottom >= 0 ? foundBottom : normBody.length - bottomPart.length;
        drawStyledTextBlock(topPart, 0);
        cursorY += 0.1 * scale;
        await drawStoryImage(Math.max(0, maxBottomPx - cursorY - 0.6 * scale));
        drawStyledTextBlock(bottomPart, bottomOffset);
      } else if (hasStoryImg && imgPos === 'bottom') {
        drawStyledTextBlock(normBody, 0);
        cursorY += 0.1 * scale;
        await drawStoryImage(Math.max(0, maxBottomPx - cursorY));
      } else {
        drawStyledTextBlock(normBody, 0);
      }

      pdf.addImage(
        canvas.toDataURL('image/jpeg', 0.93),
        'JPEG',
        frameX,
        frameY,
        frameW,
        storyAreaH,
        undefined,
        'FAST'
      );
    } else if (page.item.kind === 'backing') {
      const isReserved = isReservedBarcodeLeaf(page);
      const isSpacer = page.item.id.startsWith('auto-pad-before-');
      const safeW = metrics.pdfWidth - leftMargin - rightMargin;
      const safeH = metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin;
      const backDesign = page.item.backDesign ?? 'blank';
      const hasBackImage = !isReserved && !isSpacer && Boolean(page.item.backImageUrl);
      const backSvg =
        !isReserved && !isSpacer && !hasBackImage && backDesign !== 'blank' && backDesign !== 'custom_image'
          ? buildBackDesignSvgMarkup(backDesign)
          : '';
      const hasPattern = Boolean(backSvg);

      const backInset = 0.06;
      const bX = leftMargin + backInset;
      const bY = metrics.topMargin + backInset;
      const bW = Math.max(0.5, safeW - backInset * 2);
      const bH = Math.max(0.5, safeH - backInset * 2);

      if (hasBackImage && page.item.backImageUrl) {
        try {
          const backDataUrl = await renderImageIntoBoxDataUrl(page.item.backImageUrl, {
            boxW: bW,
            boxH: bH,
            scaleMode: 'contain',
            imageScale: 1,
            imageOffsetX: 0,
            imageOffsetY: 0,
            imageRotation: 0,
            dpi: 300,
          });
          pdf.addImage(backDataUrl, 'JPEG', bX, bY, bW, bH, undefined, 'FAST');
        } catch {
          // leave white if custom back image fails to load
        }
      } else if (hasPattern) {
        try {
          const pngData = await rasterizeSvgToDataUrl(backSvg, 1800, 2400);
          const imgRatio = 600 / 800;
          const boxRatio = bW / bH;
          let drawW = bW;
          let drawH = bH;
          if (imgRatio > boxRatio) {
            drawW = bW;
            drawH = bW / imgRatio;
          } else {
            drawH = bH;
            drawW = bH * imgRatio;
          }
          pdf.addImage(pngData, 'PNG', bX + (bW - drawW) / 2, bY + (bH - drawH) / 2, drawW, drawH, undefined, 'FAST');
        } catch {
          // fallback cleanly
        }
      }

      const backBody = isReserved ? '' : page.item.bodyText?.trim();
      if (backBody) {
        // Bake keepsake heading + dividers + message into a crisp opaque 300 DPI white card (zero live fonts, zero GState)
        const cardMaxWIn = Math.min(safeW - 0.36, 5.4);
        const heading = page.item.title?.trim() ?? '';
        const serifCss = getCssFontFamily('serif');
        const dpi = 300;
        const cardWPx = Math.round(cardMaxWIn * dpi);
        const padXPx = Math.round(0.36 * dpi);
        const padYPx = Math.round(0.28 * dpi);
        const textMaxW = Math.max(80, cardWPx - padXPx * 2);

        const mCanvas = document.createElement('canvas');
        const mctx = mCanvas.getContext('2d');
        if (mctx) {
          const headPx = ptToPx(15.5, dpi);
          const headLineH = headPx * 1.32;
          const bodyPx = ptToPx(13, dpi);
          const bodyLineH = bodyPx * 1.44;
          const ruleH = 0.28 * dpi;

          mctx.font = `700 ${headPx}px ${serifCss}`;
          const headingLines = heading ? wrapCanvasText(mctx, heading.toUpperCase(), textMaxW) : [];

          mctx.font = `400 ${bodyPx}px ${serifCss}`;
          const bodyLines = wrapCanvasText(mctx, backBody, textMaxW);

          const totalH =
            padYPx * 2 +
            ruleH * 2 +
            (headingLines.length > 0 ? headingLines.length * headLineH + 0.16 * dpi : 0) +
            bodyLines.reduce((acc, l) => acc + (l === '' ? bodyLineH * 0.65 : bodyLineH), 0);
          const maxCardH = Math.round((safeH - 0.36) * dpi);
          const finalCardHPx = Math.min(maxCardH, Math.ceil(totalH));

          const cardCanvas = document.createElement('canvas');
          cardCanvas.width = cardWPx;
          cardCanvas.height = finalCardHPx;
          const cctx = cardCanvas.getContext('2d');
          if (cctx) {
            cctx.fillStyle = '#FFFFFF';
            cctx.fillRect(0, 0, cardWPx, finalCardHPx);
            if (hasPattern || hasBackImage) {
              cctx.strokeStyle = '#cbd5e1';
              cctx.lineWidth = 3;
              cctx.strokeRect(1.5, 1.5, cardWPx - 3, finalCardHPx - 3);
            }
            const cx = cardWPx / 2;
            let cy = padYPx;

            // Top hairline divider
            cctx.strokeStyle = '#94a3b8';
            cctx.lineWidth = 2.5;
            cctx.beginPath();
            cctx.moveTo(cx - 0.55 * dpi, cy + ruleH * 0.35);
            cctx.lineTo(cx + 0.55 * dpi, cy + ruleH * 0.35);
            cctx.stroke();
            cy += ruleH;

            cctx.textAlign = 'center';
            cctx.textBaseline = 'top';
            if (headingLines.length > 0) {
              cctx.font = `700 ${headPx}px ${serifCss}`;
              cctx.fillStyle = '#0f172a';
              for (const hl of headingLines) {
                if (cy + headLineH > finalCardHPx - padYPx) break;
                cctx.fillText(hl, cx, cy);
                cy += headLineH;
              }
              cy += 0.16 * dpi;
            }

            cctx.fillStyle = '#1e293b';
            for (const bl of bodyLines) {
              if (bl === '') {
                cy += bodyLineH * 0.65;
                continue;
              }
              if (cy + bodyLineH > finalCardHPx - padYPx) break;
              const isSig = bl.trim().startsWith('—');
              cctx.font = `${isSig ? 'italic' : 'normal'} 400 ${bodyPx}px ${serifCss}`;
              cctx.fillText(bl, cx, cy);
              cy += bodyLineH;
            }

            if (cy + ruleH * 0.6 <= finalCardHPx - padYPx * 0.5) {
              cy += ruleH * 0.45;
              cctx.strokeStyle = '#94a3b8';
              cctx.lineWidth = 2.5;
              cctx.beginPath();
              cctx.moveTo(cx - 0.55 * dpi, cy);
              cctx.lineTo(cx + 0.55 * dpi, cy);
              cctx.stroke();
            }

            const cardWIn = cardWPx / dpi;
            const cardHIn = finalCardHPx / dpi;
            const placeX = leftMargin + (safeW - cardWIn) / 2;
            const placeY = metrics.topMargin + (safeH - cardHIn) / 2;
            pdf.addImage(
              cardCanvas.toDataURL('image/jpeg', 0.94),
              'JPEG',
              placeX,
              placeY,
              cardWIn,
              cardHIn,
              undefined,
              'FAST'
            );
          }
        }
      }
    } else {
      // 1. Place artwork or practice sheet composited strictly to its exact margin box (1:1 with preview)
      if (page.item.kind === 'practice') {
        const { canvas, ctx, scale, widthPx, heightPx } = makeScaledCanvas(boxW, boxH, 300);
        if (config.formatType !== 'kids_cutout') {
          // Elevated Smythson/Moleskine stationery Notes page (baked 300 DPI)
          const padX = Math.max(0.18, boxW * 0.06) * scale;
          const headerY = 0.16 * scale;
          const titleLabel = (page.item.title || 'Notes').toUpperCase();
          const titlePx = ptToPx(8.5, scale);

          ctx.save();
          ctx.font = `600 ${titlePx}px ${cssFont}`;
          if ('letterSpacing' in ctx) {
            (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.26em';
          }
          const tw = ctx.measureText(titleLabel).width;
          ctx.fillStyle = '#64748b';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(titleLabel, widthPx / 2, headerY + titlePx / 2);
          ctx.restore();

          // Flanking hairlines around NOTES heading
          const gap = 0.14 * scale;
          const ruleY = headerY + titlePx / 2;
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1, 0.007 * scale);
          ctx.beginPath();
          ctx.moveTo(padX, ruleY);
          ctx.lineTo(Math.max(padX, widthPx / 2 - tw / 2 - gap), ruleY);
          ctx.moveTo(Math.min(widthPx - padX, widthPx / 2 + tw / 2 + gap), ruleY);
          ctx.lineTo(widthPx - padX, ruleY);
          ctx.stroke();

          // Subtle Date / Topic hairline strip
          const metaY = 0.44 * scale;
          const metaPx = ptToPx(6.5, scale);
          const colGap = 0.24 * scale;
          const usableW = widthPx - padX * 2 - colGap;
          const dateW = usableW * 0.38;
          ctx.save();
          ctx.font = `500 ${metaPx}px ${getCssFontFamily('sans')}`;
          if ('letterSpacing' in ctx) {
            (ctx as unknown as { letterSpacing: string }).letterSpacing = '0.16em';
          }
          ctx.fillStyle = '#94a3b8';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText('DATE', padX, metaY);
          const dateLabelW = ctx.measureText('DATE').width + 0.06 * scale;
          ctx.fillText('TOPIC', padX + dateW + colGap, metaY);
          const topicLabelW = ctx.measureText('TOPIC').width + 0.06 * scale;
          ctx.restore();

          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1, 0.006 * scale);
          ctx.beginPath();
          ctx.moveTo(padX + dateLabelW, metaY - 1);
          ctx.lineTo(padX + dateW, metaY - 1);
          ctx.moveTo(padX + dateW + colGap + topicLabelW, metaY - 1);
          ctx.lineTo(widthPx - padX, metaY - 1);
          ctx.stroke();

          // Balanced warm-slate writing lines framed top & bottom
          const firstLineY = 0.72 * scale;
          const lastLineY = heightPx - 0.16 * scale;
          const rowCount = Math.max(6, Math.floor((lastLineY - firstLineY) / (0.34 * scale)));
          const step = rowCount > 1 ? (lastLineY - firstLineY) / (rowCount - 1) : 0.34 * scale;
          for (let r = 0; r < rowCount; r++) {
            const ry = firstLineY + r * step;
            ctx.strokeStyle = r === 0 || r === rowCount - 1 ? '#cbd5e1' : '#e2e8f0';
            ctx.lineWidth = r === 0 || r === rowCount - 1 ? Math.max(1.2, 0.008 * scale) : Math.max(1, 0.006 * scale);
            ctx.beginPath();
            ctx.moveTo(padX, ry);
            ctx.lineTo(widthPx - padX, ry);
            ctx.stroke();
          }
        } else {
          // Cutout/Coloring blank creative sheet (baked 300 DPI)
          ctx.save();
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = Math.max(1.5, 0.01 * scale);
          ctx.setLineDash([0.08 * scale, 0.06 * scale]);
          ctx.strokeRect(4, 4, widthPx - 8, heightPx - 8);
          ctx.restore();

          ctx.font = `italic 400 ${ptToPx(11, scale)}px ${getCssFontFamily('serif')}`;
          ctx.fillStyle = '#94a3b8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(
            page.item.activityType === 'coloring'
              ? 'Draw & color your own design here'
              : 'Draw, color & cut along the side line',
            widthPx / 2,
            heightPx - 0.24 * scale
          );
        }
        pdf.addImage(
          canvas.toDataURL('image/jpeg', 0.93),
          'JPEG',
          boxX,
          boxY,
          boxW,
          boxH,
          undefined,
          'FAST'
        );
      } else if (page.item.kind === 'artwork' && page.item.imageUrl) {
        try {
          const effectiveScaleMode =
            page.item.scaleMode === 'cover_bleed' && !config.hasBleed
              ? 'contain'
              : page.item.scaleMode;
          const compositedDataUrl = await renderImageIntoBoxDataUrl(page.item.imageUrl, {
            boxW,
            boxH,
            scaleMode: effectiveScaleMode,
            imageScale: page.item.imageScale || 1,
            imageOffsetX: page.item.imageOffsetX || 0,
            imageOffsetY: page.item.imageOffsetY || 0,
            imageRotation: page.item.imageRotation || 0,
            dpi: 300,
          });
          pdf.addImage(compositedDataUrl, 'JPEG', boxX, boxY, boxW, boxH, undefined, 'FAST');
        } catch {
          const errPng = renderCoverTextBoxPng({
            text: `Image failed: ${page.item.title}`,
            fontCss: cssFont,
            fontSizePt: 10,
            color: '#b91c1c',
            maxWidthIn: Math.max(0.8, boxW - 0.2),
            withPill: true,
          });
          if (errPng) {
            pdf.addImage(
              errPng.dataUrl,
              'PNG',
              boxX + (boxW - errPng.wIn) / 2,
              boxY + (boxH - errPng.hIn) / 2,
              errPng.wIn,
              errPng.hIn,
              undefined,
              'FAST'
            );
          }
        }
      } else if (page.item.kind === 'svg_activity' && page.item.svgTemplateId) {
        const svgMarkup = buildActivitySvgMarkup(page.item.svgTemplateId);
        const pngData = await rasterizeSvgToDataUrl(svgMarkup, 1800, 2400);
        if (isFullBleed) {
          const composited = await renderImageIntoBoxDataUrl(pngData, {
            boxW,
            boxH,
            scaleMode: 'cover_bleed',
            imageScale: 1,
            imageOffsetX: 0,
            imageOffsetY: 0,
            imageRotation: 0,
            dpi: 300,
          });
          pdf.addImage(composited, 'JPEG', boxX, boxY, boxW, boxH, undefined, 'FAST');
        } else {
          const imgRatio = 600 / 800;
          const boxRatio = boxW / boxH;
          let drawW = boxW;
          let drawH = boxH;
          if (imgRatio > boxRatio) {
            drawW = boxW;
            drawH = boxW / imgRatio;
          } else {
            drawH = boxH;
            drawW = boxH * imgRatio;
          }
          pdf.addImage(pngData, 'PNG', boxX + (boxW - drawW) / 2, boxY + (boxH - drawH) / 2, drawW, drawH, undefined, 'FAST');
        }
      }

      // 2. Corner registration ticks ONLY in Proof PDF (Amazon KDP rejects crop/registration marks in final uploads)
      if (includeGuides && showCutoutFrame && showCornerMarks && !isFullBleed) {
        drawCornerTicks(pdf, boxX, boxY, boxW, boxH, 0.14);
      }

      // 3. Advanced dual-layer vector cut-line system (continuous book-cut line + inner picture hang-frame)
      const hasPrintableContent =
        page.item.kind !== 'artwork' || Boolean(page.item.imageUrl);
      if (showCutoutFrame && hasPrintableContent && config.showCutLine && cutLineMode !== 'none') {
        const strokeW = WEIGHT_IN[cutLineWeight];
        const dash = getDashPattern(cutLineStyle, cutLineWeight);

        if (cutLineMode === 'single_edge') {
          const lineX = cutLineX;
          const lineTop = cutLineTop;
          const lineBottom = cutLineBottom;

          // Continuous edge-to-edge vertical perforation line so scissors NEVER leave an uncut piece
          pdf.setDrawColor(30, 41, 59);
          pdf.setLineWidth(strokeW);
          pdf.setLineDashPattern(dash, 0);
          pdf.line(lineX, lineTop, lineX, lineBottom);
          pdf.setLineDashPattern([], 0);

          // Crisp termination ticks at exact start and end of the continuous line
          const barLeft = Math.max(kdpMinLeft + 0.02, lineX - 0.045);
          const barRight = Math.min(metrics.pdfWidth - kdpMinRight - 0.02, lineX + 0.045);
          pdf.setDrawColor(100, 116, 139);
          pdf.setLineWidth(0.008);
          pdf.line(barLeft, lineTop, barRight, lineTop);
          pdf.line(barLeft, lineBottom, barRight, lineBottom);

          if (showScissorIcon) {
            drawVectorScissors(pdf, lineX, scissorY, scissorSize, true);
          }

          // Crisp 300 DPI PNG vertical CUT OUT BOOK micro-label (zero unembedded PDF fonts, strictly clamped!)
          const labelPng = renderVerticalLabelPng('CUT OUT BOOK', layout.cutOnRightEdge, 300);
          if (labelPng) {
            const rawLabelX = lineX - labelPng.wIn / 2;
            const labelX = Math.max(
              kdpMinLeft + 0.02,
              Math.min(metrics.pdfWidth - kdpMinRight - labelPng.wIn - 0.02, rawLabelX)
            );
            const rawLabelY = lineTop + (lineBottom - lineTop) / 2 - labelPng.hIn / 2;
            const labelY = Math.max(
              kdpMinTop + 0.02,
              Math.min(metrics.pdfHeight - kdpMinBottom - labelPng.hIn - 0.02, rawLabelY)
            );
            pdf.addImage(labelPng.dataUrl, 'PNG', labelX, labelY, labelPng.wIn, labelPng.hIn, undefined, 'FAST');
          }
        } else if (cutLineMode === 'frame') {
          const safeFrameX = Math.max(kdpMinLeft + 0.02, frameX);
          const safeFrameY = Math.max(kdpMinTop + 0.02, frameY);
          const safeFrameW = Math.min(metrics.pdfWidth - kdpMinRight - 0.02 - safeFrameX, frameW);
          const safeFrameH = Math.min(metrics.pdfHeight - kdpMinBottom - 0.02 - safeFrameY, frameH);
          pdf.setDrawColor(30, 41, 59);
          pdf.setLineWidth(strokeW);
          pdf.setLineDashPattern(dash, 0);
          pdf.rect(safeFrameX, safeFrameY, safeFrameW, safeFrameH);
          pdf.setLineDashPattern([], 0);

          if (showScissorIcon) {
            drawVectorScissors(pdf, cutLineX, scissorY, scissorSize, true);
          }
        }

        // Dual-layer INNER PICTURE HANG-FRAME cutout with measured inch readout (strictly inside KDP safe margins!)
        if (hasHangFrame) {
          const safeHangX = Math.max(kdpMinLeft + 0.04, hangFrameX);
          const safeHangY = Math.max(kdpMinTop + 0.04, hangFrameY);
          const safeHangW = Math.min(metrics.pdfWidth - kdpMinRight - 0.04 - safeHangX, hangFrameW);
          const safeHangH = Math.min(metrics.pdfHeight - kdpMinBottom - 0.04 - safeHangY, hangFrameH);

          pdf.setDrawColor(29, 78, 216);
          pdf.setLineWidth(Math.max(0.008, strokeW * 0.85));
          pdf.setLineDashPattern([0.08, 0.05], 0);
          pdf.roundedRect(safeHangX, safeHangY, safeHangW, safeHangH, 0.04, 0.04, 'S');
          pdf.setLineDashPattern([], 0);

          // Tiny hang-pin center guide circle at top border
          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(29, 78, 216);
          pdf.setLineWidth(0.008);
          pdf.circle(safeHangX + safeHangW / 2, safeHangY, 0.032, 'FD');

          // Crisp baked 300 DPI measured dimension micro-label along bottom frame edge
          const hangPng = renderCoverTextBoxPng({
            text: hangLabelText,
            fontCss: getCssFontFamily('mono'),
            fontSizePt: 6.2,
            fontWeight: '700',
            letterSpacingEm: 0.08,
            color: '#1e40af',
            maxWidthIn: Math.max(0.8, safeHangW - 0.2),
            withPill: true,
          });
          if (hangPng) {
            const labelX = safeHangX + (safeHangW - hangPng.wIn) / 2;
            const maxAllowedBottom =
              frameY + frameH - (pageNumberReserve > 0 ? pageNumberReserve + 0.04 : 0.04);
            const labelY = Math.min(
              metrics.pdfHeight - kdpMinBottom - hangPng.hIn - 0.01,
              maxAllowedBottom - hangPng.hIn,
              safeHangY + safeHangH - hangPng.hIn / 2
            );
            pdf.addImage(hangPng.dataUrl, 'PNG', labelX, labelY, hangPng.wIn, hangPng.hIn, undefined, 'FAST');
          }
        }
      }

      // 4. Optional clean editorial header & caption (100% baked 300 DPI PNG — zero unembedded PDF fonts!)
      if (renderHeader) {
        const hdrPng = renderCoverTextBoxPng({
          text: page.item.title.trim(),
          fontCss: cssFont,
          fontSizePt: Math.min(13.5, Math.max(8, typo.titleSizePt)),
          fontWeight: '700',
          fontStyle: typo.isItalic ? 'italic' : 'normal',
          color: typo.textColor,
          maxWidthIn: Math.max(0.6, boxW - 0.1),
          withPill: false,
        });
        if (hdrPng) {
          const hx =
            typo.textAlign === 'left'
              ? boxX + 0.04
              : typo.textAlign === 'right'
              ? boxX + boxW - hdrPng.wIn - 0.04
              : boxX + (boxW - hdrPng.wIn) / 2;
          pdf.addImage(hdrPng.dataUrl, 'PNG', hx, frameY + 0.05, Math.min(boxW - 0.08, hdrPng.wIn), hdrPng.hIn, undefined, 'FAST');
        }
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.008);
        pdf.setLineDashPattern([], 0);
        pdf.line(boxX + 0.04, frameY + 0.31, boxX + boxW - 0.04, frameY + 0.31);
      }

      if (renderCutoutCaption) {
        const capBaseY = frameY + frameH - (pageNumberReserve > 0 ? pageNumberReserve : 0.04);
        const dividerY = capBaseY - 0.3;
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.008);
        pdf.setLineDashPattern([], 0);
        pdf.line(boxX + 0.04, dividerY, boxX + boxW - 0.04, dividerY);
        const capPng = renderCoverTextBoxPng({
          text: page.item.caption.trim(),
          fontCss: cssFont,
          fontSizePt: Math.min(12.5, Math.max(7.5, typo.bodySizePt)),
          fontWeight: typo.isBold ? '700' : '500',
          fontStyle: typo.isItalic ? 'italic' : 'normal',
          color: typo.textColor,
          maxWidthIn: Math.max(0.6, boxW - 0.2),
          withPill: false,
        });
        if (capPng) {
          const cw = Math.min(boxW - 0.16, capPng.wIn);
          const cy = Math.max(dividerY + 0.03, capBaseY - Math.max(0.24, capPng.hIn + 0.02));
          pdf.addImage(
            capPng.dataUrl,
            'PNG',
            boxX + (boxW - cw) / 2,
            cy,
            cw,
            capPng.hIn,
            undefined,
            'FAST'
          );
        }
      } else if (hasStoryCaption) {
        const scPng = renderCoverTextBoxPng({
          text: page.item.caption.trim(),
          fontCss: cssFont,
          fontSizePt: Math.min(14.5, Math.max(8.5, typo.bodySizePt)),
          fontWeight: typo.isBold ? '700' : '500',
          fontStyle: typo.isItalic ? 'italic' : 'normal',
          color: typo.textColor,
          maxWidthIn: Math.max(1.2, frameW - 0.5),
          withPill: true,
        });
        if (scPng) {
          const sw = Math.min(frameW - 0.16, scPng.wIn);
          const sh = Math.min(frameH - 0.16, scPng.hIn);
          const sx = Math.max(frameX + 0.04, frameX + (frameW - sw) / 2);
          const sy = Math.max(
            frameY + 0.04,
            frameY + frameH - (pageNumberReserve > 0 ? pageNumberReserve : 0.08) - sh - 0.04
          );
          pdf.addImage(scPng.dataUrl, 'PNG', sx, sy, sw, sh, undefined, 'FAST');
        }
      }
    }

    // Small running chapter header baked cleanly at 300 DPI on non-story continuation pages inside a chapter
    if (page.item.kind !== 'story_text') {
      const runningHeader = getRunningChapterHeaderText(page, config, sequence, true);
      if (runningHeader) {
        const rhPng = renderCoverTextBoxPng({
          text: runningHeader.toUpperCase(),
          fontCss: getCssFontFamily('sans'),
          fontSizePt: 7.2,
          fontWeight: '500',
          color: isFullBleed ? '#475569' : '#64748b',
          maxWidthIn: Math.max(1.2, (metrics.pdfWidth - leftMargin - rightMargin) * 0.9),
          withPill: true,
        });
        if (rhPng) {
          const rhw = Math.min(metrics.pdfWidth - leftMargin - rightMargin, rhPng.wIn);
          const rhh = rhPng.hIn;
          const rhx = leftMargin + (metrics.pdfWidth - leftMargin - rightMargin - rhw) / 2;
          const rhy = Math.max(kdpMinTop + 0.02, metrics.topMargin + 0.02);
          pdf.addImage(rhPng.dataUrl, 'PNG', rhx, rhy, rhw, rhh, undefined, 'FAST');
        }
      }
    }

    // Secondary / companion extra overlay images (1:1 parity with PageSheet preview)
    if (page.item.extraImages && page.item.extraImages.length > 0 && !page.isAutoInsertedBacking) {
      await drawOverlayImagesToPdf(
        pdf,
        page.item.extraImages,
        0,
        0,
        metrics.pdfWidth,
        metrics.pdfHeight,
        300
      );
    }

    // Printed page number baked cleanly at 300 DPI inside safe margins (zero live PDF fonts, synced 1:1 with PageSheet)
    if (
      config.showPageNumbers &&
      page.item.kind !== 'title' &&
      page.item.kind !== 'index' &&
      page.item.kind !== 'backing'
    ) {
      const pnPng = renderCoverTextBoxPng({
        text: String(page.pageNumber),
        fontCss: getCssFontFamily('sans'),
        fontSizePt: 9,
        fontWeight: '500',
        color: isFullBleed ? '#334155' : '#64748b',
        maxWidthIn: 0.9,
        withPill: isFullBleed,
      });
      if (pnPng) {
        const pnw = pnPng.wIn;
        const pnh = pnPng.hIn;
        const pnx = leftMargin + (metrics.pdfWidth - leftMargin - rightMargin - pnw) / 2;
        const pny = Math.min(metrics.pdfHeight - kdpMinBottom - pnh - 0.01, pageNumberY - pnh * 0.72);
        pdf.addImage(pnPng.dataUrl, 'PNG', pnx, pny, pnw, pnh, undefined, 'FAST');
      }
    }

    if (includeGuides) {
      // Proof-only outline gutter guide (zero PDF transparency!)
      const gutterX = isRecto ? 0 : metrics.pdfWidth - metrics.effectiveInsideMargin;
      pdf.setDrawColor(29, 78, 216);
      pdf.setLineWidth(0.012);
      pdf.setLineDashPattern([0.06, 0.04], 0);
      pdf.rect(gutterX, 0, metrics.effectiveInsideMargin, metrics.pdfHeight, 'S');
      pdf.setLineDashPattern([], 0);

      if (bleed > 0) {
        const trimX = isRecto ? 0 : bleed;
        pdf.setDrawColor(220, 38, 38);
        pdf.setLineWidth(0.012);
        pdf.setLineDashPattern([0.08, 0.04], 0);
        pdf.rect(trimX, bleed, metrics.trimWidth, metrics.trimHeight);
      }

      pdf.setDrawColor(2, 132, 199);
      pdf.setLineWidth(0.01);
      pdf.setLineDashPattern([0.05, 0.04], 0);
      pdf.rect(
        leftMargin,
        metrics.topMargin,
        metrics.pdfWidth - leftMargin - rightMargin,
        metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin
      );
      pdf.setLineDashPattern([], 0);

      const proofLabel = `PROOF p.${page.pageNumber} (${page.side.toUpperCase()}) | ${config.binding.toUpperCase()} | ${showCutoutFrame ? `CUT:${cutLineMode.toUpperCase()}${hasHangFrame ? '+HANG' : ''}` : 'SAFE'} ${frameW.toFixed(3)}x${frameH.toFixed(3)}in | GUTTER ${metrics.effectiveInsideMargin.toFixed(3)}in`;
      const proofPng = renderCoverTextBoxPng({
        text: proofLabel,
        fontCss: getCssFontFamily('mono'),
        fontSizePt: 6.2,
        fontWeight: '600',
        color: '#0284c7',
        maxWidthIn: Math.max(1.5, metrics.pdfWidth - 0.5),
        withPill: true,
      });
      if (proofPng) {
        pdf.addImage(
          proofPng.dataUrl,
          'PNG',
          (metrics.pdfWidth - proofPng.wIn) / 2,
          metrics.pdfHeight - proofPng.hIn - 0.04,
          proofPng.wIn,
          proofPng.hIn,
          undefined,
          'FAST'
        );
      }
    }

    onProgress?.(i + 1, total);
  }

  const safeSlug = (config.title || 'kdp-book')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  const suffix = options.filenameSuffix ?? (includeGuides ? 'proof-guides' : 'kdp-interior');
  pdf.save(`${safeSlug || 'kdp-book'}-${config.binding}-${metrics.trimWidth}x${metrics.trimHeight}-${suffix}.pdf`);
}

/**
 * Generates the separate Amazon KDP wraparound Cover PDF (Back Cover + Spine + Front Cover)
 * blended smoothly inside safe margins with zero crop marks and reserved ISBN barcode space.
 */
export async function exportKdpCoverWrapPdf(
  config: BookConfig,
  metrics: KdpMetrics,
  options: {
    frontImageUrl?: string;
    backImageUrl?: string;
    backHeading?: string;
    backText?: string;
    pageCountOverride?: number;
  } = {}
): Promise<void> {
  await waitForFonts([
    config.coverFontFamily,
    config.coverDesigner?.spine?.fontFamily,
    config.defaultFontFamily,
    'serif',
    'sans',
  ]);
  const geom = computeCoverGeometry(config, metrics);
  const {
    wrapW,
    wrapH,
    spineW,
    panelW,
    contentY,
    contentH,
    backX,
    spineX,
    frontX,
    safePadX,
    safePadY,
    barcodeH,
  } = geom;

  const pdf = new jsPDF({
    orientation: wrapW > wrapH ? 'landscape' : 'portrait',
    unit: 'in',
    format: [wrapW, wrapH],
    compress: true,
  });

  pdf.setProperties({
    title: `${config.title || 'KDP Book'} — Cover Wrap`,
    author: config.author || 'FolioPress Author',
    subject: `Amazon KDP ${config.binding} Cover Wrap (${wrapW.toFixed(3)}x${wrapH.toFixed(3)} in)`,
    creator: 'FolioPress KDP Studio',
  });

  // Native white PDF page (no redundant full-page fill object)

  const design = config.coverDesigner ?? {};

  const drawPanelImage = async (
    side: 'front' | 'back',
    url: string | undefined,
    layer: { x: number; y: number; scale: number; fit: 'cover' | 'contain' }
  ) => {
    if (!url) return false;
    try {
      // Exact shared geometry with CoverAndSpecsView.tsx:
      // - 'cover' fills bleed-inclusive panel out to the red cut/wrap edge
      // - 'contain' fits strictly INSIDE KDP's top/bottom/outer safe borders
      const box = computeCoverImageBox(side, layer.fit ?? 'cover', geom);
      const offsetXPct = (layer.x ?? 50) - 50;
      const offsetYPct = (layer.y ?? 50) - 50;
      const dataUrl = await renderImageIntoBoxDataUrl(url, {
        boxW: box.w,
        boxH: box.h,
        scaleMode: layer.fit === 'contain' ? 'contain' : 'cover_bleed',
        imageScale: layer.scale || 1,
        imageOffsetX: offsetXPct,
        imageOffsetY: offsetYPct,
        imageRotation: 0,
        dpi: 300,
      });
      pdf.addImage(dataUrl, 'JPEG', box.x, box.y, box.w, box.h, undefined, 'FAST');
      return true;
    } catch {
      return false;
    }
  };

  const placeCoverTextPng = (
    rendered: { dataUrl: string; wIn: number; hIn: number } | null,
    rawCx: number,
    rawCy: number,
    bounds: { minX: number; maxX: number; minY: number; maxY: number }
  ) => {
    if (!rendered) return;
    const availW = Math.max(0.2, bounds.maxX - bounds.minX);
    const availH = Math.max(0.2, bounds.maxY - bounds.minY);
    const fitK = Math.min(1, availW / rendered.wIn, availH / rendered.hIn);
    const drawW = rendered.wIn * fitK;
    const drawH = rendered.hIn * fitK;
    const halfW = drawW / 2;
    const halfH = drawH / 2;
    const minCx = bounds.minX + halfW;
    const maxCx = bounds.maxX - halfW;
    const cx = minCx <= maxCx ? Math.min(maxCx, Math.max(minCx, rawCx)) : (bounds.minX + bounds.maxX) / 2;

    const minCy = bounds.minY + halfH;
    const maxCy = bounds.maxY - halfH;
    const cy = minCy <= maxCy ? Math.min(maxCy, Math.max(minCy, rawCy)) : (bounds.minY + bounds.maxY) / 2;

    pdf.addImage(rendered.dataUrl, 'PNG', cx - halfW, cy - halfH, drawW, drawH, undefined, 'FAST');
  };

  const backBounds = {
    minX: backX + safePadX,
    maxX: backX + panelW - safePadX,
    minY: contentY + safePadY,
    maxY: contentY + contentH - Math.max(safePadY, barcodeH + 0.45),
  };
  const frontBounds = {
    minX: frontX + safePadX,
    maxX: frontX + panelW - safePadX,
    minY: contentY + safePadY,
    maxY: contentY + contentH - safePadY,
  };

  // --- BACK COVER IMAGE ---
  const backImgLayer = design.backImage ?? { x: 50, y: 50, scale: 1, fit: 'cover' as const };
  const resolvedBackUrl =
    backImgLayer.url === '' ? undefined : backImgLayer.url ?? options.backImageUrl;
  const hasBackImg = await drawPanelImage('back', resolvedBackUrl, backImgLayer);

  if (design.backExtraImages && design.backExtraImages.length > 0) {
    await drawOverlayImagesToPdf(pdf, design.backExtraImages, backX, contentY, panelW, contentH, 300);
  }

  // Subtle blended frame on Back Cover ONLY if no background image
  if (!hasBackImg) {
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.012);
    pdf.roundedRect(
      backX + safePadX,
      contentY + safePadY,
      panelW - safePadX * 2,
      contentH - safePadY - Math.max(safePadY, barcodeH + 0.45),
      0.08,
      0.08,
      'S'
    );
  }

  // Per official Amazon KDP guidance for Amazon-Placed-Barcode:
  // Do NOT draw a barcode or empty white box on the back cover PDF (Amazon applies its own opaque
  // white-backed barcode automatically at the exact 2.0" × 1.2" lower-right zone when left unchecked).
  // Back-cover text above is strictly clamped to backBounds so it never overlaps the barcode zone.

  // Cover Wrap font family & $10k Text Plate style (rendered cleanly at 300 DPI PNG — zero unembedded font warnings!)
  const coverCssFont = getCssFontFamily(config.coverFontFamily ?? 'serif');
  const backdropStyleId = resolveCoverBackdrop(design.textBackdrop);
  const backdropMeta = getCoverBackdropMeta(backdropStyleId);
  const spineCfg = resolveSpineConfig(config);

  // Helper to convert hex (#rrggbb) -> RGB tuple for jsPDF solid spine fill
  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '').trim();
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b];
      }
    }
    return [255, 255, 255];
  };

  // Back Cover Heading & Body — ONLY rendered when explicitly provided
  const backBody = (options.backText || '').trim();
  const backHeadStr = backBody ? (options.backHeading || '').trim() : '';
  if (backHeadStr) {
    const pos = design.backHeading ?? { x: 50, y: 28, scale: 1 };
    const cx = backX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 13.5 * (pos.scale || 1);
    const headMaxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: backHeadStr.toUpperCase(),
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '700',
        lineHeightMult: 1.32,
        letterSpacingEm: 0.16,
        color: hasBackImg ? backdropMeta.textColor : '#0f172a',
        maxWidthIn: headMaxW,
        withPill: hasBackImg,
        backdropStyle: backdropStyleId,
      }),
      cx,
      cy,
      backBounds
    );
  }

  if (backBody) {
    const pos = design.backText ?? { x: 50, y: 48, scale: 1 };
    const cx = backX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 11.2 * (pos.scale || 1);
    const maxW = Math.min(panelW - safePadX * 2 - 0.15, 5.2);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: backBody,
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '400',
        lineHeightMult: 1.48,
        color: hasBackImg ? backdropMeta.subtitleColor : '#1e293b',
        maxWidthIn: maxW,
        withPill: hasBackImg,
        backdropStyle: backdropStyleId,
        isBodyText: true,
      }),
      cx,
      cy,
      backBounds
    );
  }

  // --- SPINE + HARDCOVER HINGES (full-bleed seamless cloth/gradient/silk/3-zone/auto-cover finish + crisp title/author) ---
  const frontImgLayerForPalette = design.frontImage ?? { x: 50, y: 50, scale: 1, fit: 'cover' as const };
  const resolvedFrontUrlForPalette =
    frontImgLayerForPalette.url === '' ? undefined : frontImgLayerForPalette.url ?? options.frontImageUrl;

  let activeSpine = spineCfg;
  if (spineCfg.style === 'cover_match' && (resolvedFrontUrlForPalette || resolvedBackUrl)) {
    const sampled = await sampleCoverPaletteForSpine(resolvedFrontUrlForPalette, resolvedBackUrl);
    if (sampled) {
      activeSpine = {
        ...spineCfg,
        leftColor: sampled.leftColor,
        middleColor: sampled.middleColor,
        rightColor: sampled.rightColor,
        bgColor: sampled.bgColor,
        bgColorEnd: sampled.bgColorEnd,
        accentColor: design.spine?.accentColor ? spineCfg.accentColor : sampled.accentColor,
        textColor: design.spine?.textColor ? spineCfg.textColor : sampled.textColor,
      };
    }
  }

  const seamStartX = Math.max(0, backX + panelW - 0.012);
  const seamEndX = Math.min(wrapW, frontX + 0.012);
  const stripWIn = Math.max(spineW, seamEndX - seamStartX);
  const isPlainWhiteSpine =
    activeSpine.style === 'solid' && activeSpine.bgColor.trim().toLowerCase() === '#ffffff';

  if (!isPlainWhiteSpine) {
    const spineStripPng = renderLuxurySpineStripPng({
      stripWIn,
      stripHIn: wrapH,
      spineOffsetXIn: spineX - seamStartX,
      spineWIn: spineW,
      contentYIn: contentY,
      contentHIn: contentH,
      style: activeSpine.style,
      bgColor: activeSpine.bgColor,
      bgColorEnd: activeSpine.bgColorEnd,
      leftColor: activeSpine.leftColor,
      middleColor: activeSpine.middleColor,
      rightColor: activeSpine.rightColor,
      showFoilBands: activeSpine.showFoilBands,
      sheenEnabled: activeSpine.sheenEnabled,
      accentColor: activeSpine.accentColor,
      dpi: 300,
    });
    if (spineStripPng) {
      pdf.addImage(
        spineStripPng.dataUrl,
        'PNG',
        seamStartX,
        0,
        stripWIn,
        wrapH,
        undefined,
        'FAST'
      );
    } else {
      const [spR, spG, spB] = hexToRgb(activeSpine.middleColor || activeSpine.bgColor);
      pdf.setFillColor(spR, spG, spB);
      pdf.rect(seamStartX, 0, stripWIn, wrapH, 'F');
    }
  }

  const effectivePages = options.pageCountOverride ?? metrics.evenSpinePageCount;
  const allowSpineText =
    activeSpine.showText !== false &&
    spineW >= 0.24 &&
    (effectivePages >= 79 || (config.binding === 'hardcover' && spineW >= 0.3));

  if (allowSpineText) {
    const parts = getSpineDisplayParts(config);
    const spineFontCss = getCssFontFamily(activeSpine.fontFamily);
    const maxSpineTextH = Math.max(1.2, contentH - (activeSpine.showFoilBands ? 1.55 : 1.05));
    const spinePng = renderVerticalSpineTextPng(
      parts.title,
      parts.author,
      spineFontCss,
      activeSpine.textColor,
      activeSpine.accentColor,
      spineW,
      activeSpine.textScale,
      maxSpineTextH,
      300
    );
    if (spinePng) {
      const scaleK = Math.min(1, maxSpineTextH / spinePng.hIn, (spineW * 0.9) / spinePng.wIn);
      const drawW = spinePng.wIn * scaleK;
      const drawH = spinePng.hIn * scaleK;
      pdf.addImage(
        spinePng.dataUrl,
        'PNG',
        spineX + (spineW - drawW) / 2,
        contentY + (contentH - drawH) / 2,
        drawW,
        drawH,
        undefined,
        'FAST'
      );
    }
  }

  // --- FRONT COVER IMAGE ---
  const frontImgLayer = design.frontImage ?? { x: 50, y: 50, scale: 1, fit: 'cover' as const };
  const resolvedFrontUrl =
    frontImgLayer.url === '' ? undefined : frontImgLayer.url ?? options.frontImageUrl;
  const hasFrontImg = await drawPanelImage('front', resolvedFrontUrl, frontImgLayer);

  if (design.frontExtraImages && design.frontExtraImages.length > 0) {
    await drawOverlayImagesToPdf(pdf, design.frontExtraImages, frontX, contentY, panelW, contentH, 300);
  }

  if (!hasFrontImg) {
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.012);
    pdf.roundedRect(
      frontX + safePadX,
      contentY + safePadY,
      panelW - safePadX * 2,
      contentH - safePadY * 2,
      0.08,
      0.08,
      'S'
    );
  }

  // Front Title (300 DPI PNG with $10k plate & balanced lines clamped strictly inside safe bounds)
  const frontTitle = config.title || 'My Book';
  {
    const pos = design.frontTitle ?? { x: 50, y: 15, scale: 1 };
    const cx = frontX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = Math.min(34, Math.max(16, panelW * 3.15)) * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: frontTitle,
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '700',
        lineHeightMult: 1.22,
        color: hasFrontImg ? backdropMeta.textColor : '#0f172a',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
        backdropStyle: backdropStyleId,
        balanced: true,
      }),
      cx,
      cy,
      frontBounds
    );
  }

  // Front Subtitle
  if (config.subtitle?.trim()) {
    const pos = design.frontSubtitle ?? { x: 50, y: 24, scale: 1 };
    const cx = frontX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 12.2 * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: config.subtitle.trim(),
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '400',
        fontStyle: 'italic',
        lineHeightMult: 1.32,
        color: hasFrontImg ? backdropMeta.subtitleColor : '#334155',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
        backdropStyle: backdropStyleId,
        balanced: true,
      }),
      cx,
      cy,
      frontBounds
    );
  }

  // Front Author (auto-prefixed "By <Author>", baked 300 DPI PNG)
  const coverAuthorByline = formatAuthorByline(config.author);
  if (coverAuthorByline) {
    const pos = design.frontAuthor ?? { x: 50, y: 90, scale: 1 };
    const cx = frontX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 13.5 * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: coverAuthorByline,
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '500',
        letterSpacingEm: 0.04,
        lineHeightMult: 1.28,
        color: hasFrontImg ? backdropMeta.textColor : '#0f172a',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
        backdropStyle: backdropStyleId,
      }),
      cx,
      cy,
      frontBounds
    );
  }

  const safeSlug = (config.title || 'kdp-book')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  pdf.save(`${safeSlug || 'kdp-book'}-${config.binding}-${metrics.trimWidth}x${metrics.trimHeight}-kdp-cover-wrap.pdf`);
}
