import { jsPDF } from 'jspdf';
import {
  computeCoverGeometry,
  computeCoverImageBox,
  type BookConfig,
  type CutLineStyle,
  type CutLineWeight,
  type KdpMetrics,
} from './kdpSpecs';
import {
  buildActivitySvgMarkup,
  buildBackDesignSvgMarkup,
  computePageBoxIn,
  getCssFontFamily,
  getPdfFontFamily,
  hexToRgbTuple,
  isReservedBarcodeLeaf,
  resolvePageTypography,
  type RenderedSpreadPage,
} from './bookModel';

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
 * Draws a crisp, resolution-independent vector scissor glyph centered at (cx, cy)
 * oriented vertically so the blades point straight along the cut line.
 */
function drawVectorScissors(
  pdf: jsPDF,
  cx: number,
  cy: number,
  sizeIn: number,
  pointingDown = true
): void {
  const s = sizeIn;
  const dir = pointingDown ? 1 : -1;

  // Clean white knockout halo so the icon stays razor-sharp against any edge
  pdf.setFillColor(255, 255, 255);
  pdf.circle(cx, cy, s * 0.62, 'F');

  pdf.setDrawColor(15, 23, 42);
  pdf.setFillColor(15, 23, 42);
  pdf.setLineWidth(Math.max(0.009, s * 0.075));
  pdf.setLineDashPattern([], 0);

  // Two angled finger-loop handles
  const loopY = cy - dir * s * 0.28;
  const loopRx = s * 0.145;
  const loopRy = s * 0.175;
  pdf.ellipse(cx - s * 0.19, loopY, loopRx, loopRy, 'S');
  pdf.ellipse(cx + s * 0.19, loopY, loopRx, loopRy, 'S');

  // Crossed scissor blades converging at pivot and extending down the cut line
  const pivotY = cy + dir * s * 0.02;
  const tipY = cy + dir * s * 0.44;
  pdf.line(cx - s * 0.12, loopY + dir * s * 0.15, cx + s * 0.085, tipY);
  pdf.line(cx + s * 0.12, loopY + dir * s * 0.15, cx - s * 0.085, tipY);

  // Inner subtle highlight pivot pin
  pdf.setFillColor(255, 255, 255);
  pdf.circle(cx, pivotY, s * 0.036, 'F');
  pdf.setDrawColor(15, 23, 42);
  pdf.circle(cx, pivotY, s * 0.036, 'S');
}

function drawCutChevron(
  pdf: jsPDF,
  cx: number,
  cy: number,
  halfW: number,
  height: number,
  pointingDown = true
): void {
  const dir = pointingDown ? 1 : -1;
  pdf.setFillColor(30, 41, 59);
  pdf.triangle(
    cx - halfW,
    cy - dir * (height / 2),
    cx + halfW,
    cy - dir * (height / 2),
    cx,
    cy + dir * (height / 2),
    'F'
  );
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
 * Renders crisp 300 DPI PNG text for Cover Wrap & micro-labels so Amazon KDP
 * receives ZERO "Fonts are not properly embedded" warnings and exact WYSIWYG typography.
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
  dpi?: number;
}): { dataUrl: string; wIn: number; hIn: number } | null {
  const text = opts.text.trim();
  if (!text) return null;
  const dpi = opts.dpi ?? 300;
  const fontSizePx = (opts.fontSizePt / 72) * dpi;
  const lineHeightPx = fontSizePx * (opts.lineHeightMult ?? 1.32);
  const padXPx = opts.withPill ? (14 / 72) * dpi : (4 / 72) * dpi;
  const padYPx = opts.withPill ? (7 / 72) * dpi : (2 / 72) * dpi;
  const maxTextWPx = Math.max(40, opts.maxWidthIn * dpi - padXPx * 2);

  const fontSpec = `${opts.fontStyle ?? 'normal'} ${opts.fontWeight ?? '400'} ${fontSizePx}px ${opts.fontCss}`;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return null;
  mctx.font = fontSpec;
  const hasLetterSpacing = Boolean(opts.letterSpacingEm) && 'letterSpacing' in mctx;
  if (hasLetterSpacing) {
    (mctx as unknown as { letterSpacing: string }).letterSpacing = `${opts.letterSpacingEm}em`;
  }

  const lines = wrapCanvasText(mctx, text, maxTextWPx);
  if (lines.length === 0) return null;
  const actualMaxW = Math.min(
    maxTextWPx,
    Math.max(20, ...lines.map((l) => mctx.measureText(l).width))
  );

  const canvasW = Math.max(40, Math.ceil(actualMaxW + padXPx * 2));
  const canvasH = Math.max(24, Math.ceil(lines.length * lineHeightPx + padYPx * 2));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (opts.withPill) {
    const r = Math.min(canvasH / 2, 0.08 * dpi);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(canvasW - r, 0);
    ctx.quadraticCurveTo(canvasW, 0, canvasW, r);
    ctx.lineTo(canvasW, canvasH - r);
    ctx.quadraticCurveTo(canvasW, canvasH, canvasW - r, canvasH);
    ctx.lineTo(r, canvasH);
    ctx.quadraticCurveTo(0, canvasH, 0, canvasH - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = fontSpec;
  if (hasLetterSpacing) {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${opts.letterSpacingEm}em`;
  }
  ctx.fillStyle = opts.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = padYPx + lineHeightPx / 2;
  for (const line of lines) {
    ctx.fillText(line, canvasW / 2, y);
    y += lineHeightPx;
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    wIn: canvasW / dpi,
    hIn: canvasH / dpi,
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
  const cutLineSide = config.cutLineSide ?? 'spine_edge';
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
      perfStartY,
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
    const pdfFont = getPdfFontFamily(typo.fontFamily);
    const rgbColor = hexToRgbTuple(typo.textColor);
    const bodyFontStyle =
      typo.isBold && typo.isItalic
        ? 'bolditalic'
        : typo.isBold
        ? 'bold'
        : typo.isItalic
        ? 'italic'
        : 'normal';

    if (page.item.kind === 'title') {
      const safeW = metrics.pdfWidth - leftMargin - rightMargin;
      const safeH = metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin;
      if (config.formatType !== 'regular') {
        pdf.setDrawColor(15, 23, 42);
        pdf.setLineWidth(0.015);
        pdf.rect(
          leftMargin + 0.15,
          metrics.topMargin + 0.2,
          Math.max(0.5, safeW - 0.3),
          Math.max(0.5, safeH - 0.4)
        );
      }

      const cx = leftMargin + safeW / 2;
      const innerPadTop = metrics.topMargin + Math.min(0.45, safeH * 0.08);
      const authorReserve = config.author?.trim() ? 0.55 : 0.28;
      const maxTitleBlockBottom = metrics.pdfHeight - metrics.bottomMargin - authorReserve;
      const belongsBoxH = config.formatType === 'kids_cutout' ? Math.min(1.15, safeH * 0.24) : 0;

      // Title
      pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
      const titleFontSize = Math.min(typo.titleSizePt, safeH < 6.5 ? 24 : typo.titleSizePt);
      pdf.setFont(pdfFont, typo.isItalic ? 'bolditalic' : 'bold');
      pdf.setFontSize(titleFontSize);
      const titleMaxW = Math.max(1.2, safeW - 0.8);
      const titleLines = (pdf.splitTextToSize((config.title || 'My Book').trim(), titleMaxW) as string[]).map((l) => l.trimEnd());
      const titleLineIn = (titleFontSize / 72) * 1.22;
      const titleBlockH = titleLines.length * titleLineIn;
      const titleY = Math.max(
        innerPadTop + (titleFontSize / 72) * 0.85,
        Math.min(
          maxTitleBlockBottom - belongsBoxH - titleBlockH - 0.4,
          metrics.topMargin + safeH * 0.26
        )
      );
      pdf.text(titleLines, cx, titleY, { align: 'center' });
      let nextY = titleY + Math.max(titleLineIn, titleBlockH - titleLineIn * 0.15) + 0.14;

      // Subtitle
      if (config.subtitle?.trim()) {
        const subFontSize = Math.max(10, Math.min(typo.bodySizePt + 1.5, safeH < 6.5 ? 12 : 16));
        pdf.setFont(pdfFont, typo.isItalic ? 'italic' : 'normal');
        pdf.setFontSize(subFontSize);
        pdf.setTextColor(71, 85, 105);
        const subLines = (pdf.splitTextToSize(config.subtitle.trim(), Math.max(1.2, safeW - 0.9)) as string[]).map((l) => l.trimEnd());
        const subLineIn = (subFontSize / 72) * 1.28;
        const maxSubY = Math.max(nextY, maxTitleBlockBottom - belongsBoxH - subLines.length * subLineIn - 0.16);
        const subY = Math.min(maxSubY, Math.max(nextY, metrics.topMargin + safeH * 0.44));
        pdf.text(subLines, cx, subY, { align: 'center' });
        nextY = subY + subLines.length * subLineIn + 0.18;
      }

      // "THIS BOOK BELONGS TO" box for Kids Cutout books — dynamically positioned so it never collides with subtitle or author
      if (config.formatType === 'kids_cutout') {
        const bW = Math.min(4.4, Math.max(1.6, safeW - 0.8));
        const bX = cx - bW / 2;
        const desiredBY = Math.min(maxTitleBlockBottom - belongsBoxH - 0.14, metrics.topMargin + safeH * 0.58);
        const bY = Math.max(nextY, desiredBY);
        if (bY + belongsBoxH <= metrics.pdfHeight - metrics.bottomMargin - 0.35) {
          pdf.setDrawColor(100, 116, 139);
          pdf.setLineWidth(0.014);
          pdf.setLineDashPattern([0.08, 0.06], 0);
          pdf.rect(bX, bY, bW, belongsBoxH);
          pdf.setLineDashPattern([], 0);
          pdf.setFontSize(Math.min(10, belongsBoxH * 10));
          pdf.setFont(pdfFont, 'bold');
          pdf.setTextColor(51, 65, 85);
          pdf.text('THIS BOOK BELONGS TO', cx, bY + belongsBoxH * 0.33, { align: 'center' });
          pdf.setDrawColor(15, 23, 42);
          pdf.line(bX + 0.35, bY + belongsBoxH * 0.74, bX + bW - 0.35, bY + belongsBoxH * 0.74);
        }
      }

      if (config.author?.trim()) {
        pdf.setFont(pdfFont, 'normal');
        pdf.setFontSize(11);
        pdf.setTextColor(71, 85, 105);
        pdf.text(config.author.trim(), cx, metrics.pdfHeight - metrics.bottomMargin - 0.34, {
          align: 'center',
          maxWidth: Math.max(1.2, safeW - 0.8),
        });
      }
    } else if (page.item.kind === 'story_text') {
      const padX = typo.isItalic ? 0.14 : 0.1;
      const contentX = frameX + padX;
      const contentW = Math.max(0.8, frameW - padX * 2);
      let cursorY = frameY + 0.12;
      const maxBottomY = frameY + frameH - Math.max(0.1, pageNumberReserve);

      const alignX =
        typo.textAlign === 'center'
          ? contentX + contentW / 2
          : typo.textAlign === 'right'
          ? contentX + contentW
          : contentX;

      if (page.item.title?.trim()) {
        const tSize = typo.titleSizePt;
        const tLineIn = (tSize / 72) * 1.2;
        pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
        pdf.setFont(pdfFont, typo.isItalic ? 'bolditalic' : 'bold');
        pdf.setFontSize(tSize);
        const titleLines = pdf.splitTextToSize(page.item.title.trim(), contentW) as string[];
        cursorY += tLineIn * 0.85;
        for (const tl of titleLines) {
          if (cursorY > maxBottomY) break;
          pdf.text(tl, alignX, cursorY, { align: typo.textAlign });
          cursorY += tLineIn;
        }
        cursorY += 0.04;
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.014);
        pdf.line(contentX, cursorY, contentX + contentW, cursorY);
        cursorY += 0.22;
      }

      const drawStoryImage = async (availH: number) => {
        if (!page.item.storyImageUrl) return 0;
        const widthPct = Math.min(100, Math.max(40, page.item.storyImageWidthPct ?? 85));
        const imgW = contentW * (widthPct / 100);
        const natRatio =
          page.item.storyImageNaturalWidth && page.item.storyImageNaturalHeight
            ? page.item.storyImageNaturalWidth / page.item.storyImageNaturalHeight
            : 4 / 3;
        const capH = page.item.storyImageCaption?.trim() ? 0.22 : 0;
        const maxImgH = Math.min(availH - capH - 0.14, frameH * 0.52);
        if (maxImgH < 0.35) return 0;
        const imgH = Math.min(maxImgH, imgW / natRatio);
        const finalW = Math.min(imgW, imgH * natRatio);
        const imgX = contentX + (contentW - finalW) / 2;

        try {
          const dataUrl = await renderImageIntoBoxDataUrl(page.item.storyImageUrl, {
            boxW: finalW,
            boxH: imgH,
            scaleMode: 'contain',
            imageScale: 1,
            imageOffsetX: 0,
            imageOffsetY: 0,
            imageRotation: 0,
            dpi: 300,
          });
          pdf.addImage(dataUrl, 'JPEG', imgX, cursorY, finalW, imgH, undefined, 'FAST');
          cursorY += imgH + 0.06;
          if (page.item.storyImageCaption?.trim() && cursorY + 0.18 <= maxBottomY) {
            pdf.setFont(pdfFont, 'italic');
            pdf.setFontSize(Math.max(8, typo.bodySizePt - 2));
            pdf.setTextColor(100, 116, 139);
            pdf.text(page.item.storyImageCaption.trim(), contentX + contentW / 2, cursorY + 0.1, {
              align: 'center',
              maxWidth: contentW,
            });
            cursorY += 0.22;
          }
          cursorY += 0.14;
        } catch {
          // ignore broken image
        }
        return imgH + capH;
      };

      const rawBody = page.item.bodyText || '';
      const bodySize = typo.bodySizePt;
      const bodyLineIn = (bodySize / 72) * typo.lineHeight;
      const bodyAscentIn = (bodySize / 72) * 0.78;
      const hasStoryImg = Boolean(page.item.storyImageUrl);
      const imgPos = page.item.storyImagePosition ?? 'top';

      const drawTextBlock = (text: string) => {
        if (!text.trim()) return;
        pdf.setFont(pdfFont, bodyFontStyle);
        pdf.setFontSize(bodySize);
        pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
        const paras = text.split('\n');
        for (let pi = 0; pi < paras.length; pi++) {
          const pText = paras[pi];
          if (!pText.trim()) {
            cursorY += bodyLineIn * 0.65;
            continue;
          }
          const wrapW = Math.max(0.6, contentW - (typo.isItalic ? 0.08 : 0));
          const lines = (pdf.splitTextToSize(pText.trimEnd(), wrapW) as string[]).map((l) => l.trimEnd());
          for (const line of lines) {
            const baselineY = cursorY + bodyAscentIn;
            if (baselineY > maxBottomY) return;
            pdf.text(line, alignX, baselineY, { align: typo.textAlign });
            cursorY += bodyLineIn;
          }
        }
      };

      if (hasStoryImg && imgPos === 'top') {
        await drawStoryImage(Math.max(1.2, maxBottomY - cursorY - 0.8));
        drawTextBlock(rawBody);
      } else if (hasStoryImg && imgPos === 'middle') {
        const paras = rawBody.split(/\n{2,}/);
        const splitIdx = Math.max(1, Math.ceil(paras.length / 2));
        const topText = paras.slice(0, splitIdx).join('\n\n');
        const bottomText = paras.slice(splitIdx).join('\n\n');
        drawTextBlock(topText);
        cursorY += 0.12;
        await drawStoryImage(Math.max(1.2, maxBottomY - cursorY - 0.6));
        drawTextBlock(bottomText);
      } else if (hasStoryImg && imgPos === 'bottom') {
        drawTextBlock(rawBody);
        cursorY += 0.12;
        await drawStoryImage(Math.max(1.2, maxBottomY - cursorY));
      } else {
        drawTextBlock(rawBody);
      }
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

      // Inset backing artwork slightly inside safe margins so KDP's floating-point checker
      // never flags even reverse pages as touching/exceeding margin boundaries.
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
          const drawX = bX + (bW - drawW) / 2;
          const drawY = bY + (bH - drawH) / 2;
          pdf.addImage(pngData, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST');
        } catch {
          // fallback cleanly
        }
      }

      const backBody = isReserved ? '' : page.item.bodyText?.trim();
      if (backBody) {
        const cx = leftMargin + safeW / 2;
        const maxTextW = Math.max(1.2, Math.min(4.9, safeW - 1.2));

        const heading = page.item.title?.trim();
        pdf.setFont('times', 'normal');
        pdf.setFontSize(13.5);
        const lineHeightIn = 0.27;
        const paragraphs = backBody.split(/\n{2,}/);
        const wrappedBlocks: string[][] = paragraphs.map((p, pi) => {
          const isSingleSig = pi === paragraphs.length - 1 && p.trim().startsWith('—') && !p.includes('\n');
          pdf.setFont('times', isSingleSig ? 'italic' : 'normal');
          const effMaxW = isSingleSig ? Math.max(0.8, maxTextW - 0.12) : maxTextW;
          return p
            .split('\n')
            .flatMap((line) => (pdf.splitTextToSize(line.trim(), effMaxW) as string[]).map((l) => l.trimEnd()));
        });

        // Pre-wrap heading safely so long headings NEVER overflow past safe margins
        let headingLines: string[] = [];
        const headingLineIn = 0.29;
        if (heading) {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(16);
          const spacedCandidate = heading.toUpperCase().split('').join(' ');
          if (pdf.getTextWidth(spacedCandidate) <= maxTextW) {
            headingLines = [spacedCandidate];
          } else {
            headingLines = (pdf.splitTextToSize(heading.toUpperCase(), maxTextW) as string[]).map((l) => l.trimEnd());
          }
        }

        const totalLines = wrappedBlocks.reduce((sum, block) => sum + block.length, 0);
        const paraGaps = Math.max(0, wrappedBlocks.length - 1);
        const gapHeightIn = 0.22;
        const headingBlockIn = headingLines.length > 0 ? headingLines.length * headingLineIn + 0.3 : 0;
        const ruleSpaceIn = 0.52;
        const blockH =
          ruleSpaceIn +
          headingBlockIn +
          totalLines * lineHeightIn +
          paraGaps * gapHeightIn +
          ruleSpaceIn;

        const rawStartY = (metrics.pdfHeight - blockH) / 2;
        const startY = Math.max(
          metrics.topMargin + 0.32,
          Math.min(metrics.pdfHeight - metrics.bottomMargin - 0.32 - Math.min(blockH, safeH - 0.64), rawStartY)
        );

        // Solid flattened white card behind text when layered over a decorative back pattern or image (zero PDF transparency!)
        if (hasPattern || hasBackImage) {
          const cardW = Math.min(safeW - 0.36, maxTextW + 0.8);
          const cardH = Math.min(safeH - 0.36, blockH + 0.36);
          const cardY = Math.max(
            metrics.topMargin + 0.18,
            Math.min(metrics.pdfHeight - metrics.bottomMargin - 0.18 - cardH, startY - 0.18)
          );
          pdf.setFillColor(255, 255, 255);
          pdf.roundedRect(cx - cardW / 2, cardY, cardW, cardH, 0.08, 0.08, 'F');
          pdf.setDrawColor(226, 232, 240);
          pdf.setLineWidth(0.01);
          pdf.roundedRect(cx - cardW / 2, cardY, cardW, cardH, 0.08, 0.08, 'S');
        }

        let cursorY = startY;
        const maxBackBottomY = metrics.pdfHeight - metrics.bottomMargin - 0.24;

        // Top delicate hairline divider
        pdf.setDrawColor(148, 163, 184);
        pdf.setLineWidth(0.01);
        pdf.setLineDashPattern([], 0);
        pdf.line(cx - 0.55, cursorY, cx + 0.55, cursorY);
        cursorY += 0.44;

        if (headingLines.length > 0) {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(16);
          pdf.setTextColor(15, 23, 42);
          for (const hl of headingLines) {
            if (cursorY > maxBackBottomY) break;
            pdf.text(hl, cx, cursorY, { align: 'center', maxWidth: maxTextW });
            cursorY += headingLineIn;
          }
          cursorY += 0.26;
        }

        pdf.setFont('times', 'normal');
        pdf.setFontSize(13.5);
        pdf.setTextColor(30, 41, 59);
        for (let b = 0; b < wrappedBlocks.length; b++) {
          const block = wrappedBlocks[b];
          const isSignature = b === wrappedBlocks.length - 1 && block.length === 1 && block[0].startsWith('—');
          pdf.setFont('times', isSignature ? 'italic' : 'normal');
          for (const line of block) {
            if (cursorY > maxBackBottomY) break;
            pdf.text(line, cx, cursorY, { align: 'center', maxWidth: maxTextW });
            cursorY += lineHeightIn;
          }
          if (b < wrappedBlocks.length - 1) {
            cursorY += gapHeightIn;
          }
        }

        if (cursorY + 0.22 <= metrics.pdfHeight - metrics.bottomMargin - 0.1) {
          cursorY += 0.22;
          pdf.setDrawColor(148, 163, 184);
          pdf.setLineWidth(0.01);
          pdf.line(cx - 0.55, cursorY, cx + 0.55, cursorY);
        }
      }
      // Otherwise intentionally clean blank reverse sheet for marker bleed protection or barcode leaf
    } else {
      // 1. Place artwork or practice sheet composited strictly to its exact margin box (1:1 with preview)
      if (page.item.kind === 'practice') {
        if (config.formatType !== 'kids_cutout') {
          // Clean subtle lined Notes sheet for regular & kids story books (avoids KDP excessive-blank-page rejection)
          const padX = Math.max(0.18, boxW * 0.06);
          const lineLeft = boxX + padX;
          const lineRight = boxX + boxW - padX;
          const titleY = boxY + 0.3;
          pdf.setFont(pdfFont, 'bold');
          pdf.setFontSize(11);
          pdf.setTextColor(100, 116, 139);
          pdf.text((page.item.title || 'Notes').toUpperCase(), boxX + boxW / 2, titleY, {
            align: 'center',
            maxWidth: Math.max(0.5, lineRight - lineLeft),
          });
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.009);
          pdf.setLineDashPattern([], 0);
          const firstLineY = titleY + 0.36;
          const lastLineY = boxY + boxH - 0.18;
          const rowCount = Math.max(6, Math.floor((lastLineY - firstLineY) / 0.34));
          const step = rowCount > 1 ? (lastLineY - firstLineY) / (rowCount - 1) : 0.34;
          for (let r = 0; r < rowCount; r++) {
            const ry = firstLineY + r * step;
            pdf.line(lineLeft, ry, lineRight, ry);
          }
        } else {
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.01);
          pdf.setLineDashPattern([0.08, 0.06], 0);
          pdf.roundedRect(boxX, boxY, boxW, boxH, 0.1, 0.1, 'S');
          pdf.setLineDashPattern([], 0);
          pdf.setFont('times', 'italic');
          pdf.setFontSize(11);
          pdf.setTextColor(148, 163, 184);
          pdf.text(
            page.item.activityType === 'coloring'
              ? 'Draw & color your own design here'
              : 'Draw, color & cut along the side line',
            boxX + boxW / 2,
            boxY + boxH - 0.32,
            { align: 'center' }
          );
        }
      } else if (page.item.kind === 'artwork' && page.item.imageUrl) {
        try {
          const compositedDataUrl = await renderImageIntoBoxDataUrl(page.item.imageUrl, {
            boxW,
            boxH,
            scaleMode: page.item.scaleMode,
            imageScale: page.item.imageScale || 1,
            imageOffsetX: page.item.imageOffsetX || 0,
            imageOffsetY: page.item.imageOffsetY || 0,
            imageRotation: page.item.imageRotation || 0,
            dpi: 300,
          });
          pdf.addImage(compositedDataUrl, 'JPEG', boxX, boxY, boxW, boxH, undefined, 'FAST');
        } catch {
          pdf.setTextColor(185, 28, 28);
          pdf.setFontSize(10);
          pdf.text(`Image failed: ${page.item.title}`, boxX + boxW / 2, boxY + boxH / 2, {
            align: 'center',
          });
        }
      } else if (page.item.kind === 'svg_activity' && page.item.svgTemplateId) {
        const svgMarkup = buildActivitySvgMarkup(page.item.svgTemplateId);
        const pngData = await rasterizeSvgToDataUrl(svgMarkup, 1800, 2400);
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
        const drawX = boxX + (boxW - drawW) / 2;
        const drawY = boxY + (boxH - drawH) / 2;
        pdf.addImage(pngData, 'PNG', drawX, drawY, drawW, drawH, undefined, 'FAST');
      }

      // 2. Corner registration ticks ONLY in Proof PDF (Amazon KDP rejects crop/registration marks in final uploads)
      if (includeGuides && showCutoutFrame && showCornerMarks && !isFullBleed) {
        drawCornerTicks(pdf, boxX, boxY, boxW, boxH, 0.14);
      }

      // 3. Advanced vector cut-line system (never print orphan cut lines on completely empty artwork slots)
      const hasPrintableContent =
        page.item.kind !== 'artwork' || Boolean(page.item.imageUrl);
      if (showCutoutFrame && hasPrintableContent && config.showCutLine && cutLineMode !== 'none') {
        const strokeW = WEIGHT_IN[cutLineWeight];
        const dash = getDashPattern(cutLineStyle, cutLineWeight);

        if (cutLineMode === 'single_edge') {
          const lineX = cutLineX;
          const lineTop = cutLineTop;
          const lineBottom = cutLineBottom;

          // Main vertical precision perforation path (shared 1:1 with PageSheet preview, strictly inside safe zone)
          pdf.setDrawColor(30, 41, 59);
          pdf.setLineWidth(strokeW);
          pdf.setLineDashPattern(dash, 0);
          pdf.line(lineX, perfStartY, lineX, lineBottom);
          pdf.setLineDashPattern([], 0);

          // Clamped horizontal stop-bar at bottom safe margin
          const barLeft = Math.max(kdpMinLeft + 0.03, lineX - 0.05);
          const barRight = Math.min(metrics.pdfWidth - kdpMinRight - 0.03, lineX + 0.05);
          pdf.setDrawColor(148, 163, 184);
          pdf.setLineWidth(0.008);
          pdf.line(barLeft, lineBottom, barRight, lineBottom);

          // Scissor icon at the very BEGINNING (top start) of the cut line, strictly inside KDP safe margins
          if (showScissorIcon) {
            drawVectorScissors(pdf, lineX, scissorY, scissorSize, true);
            drawCutChevron(pdf, lineX, Math.min(lineBottom - 0.09, lineBottom - 0.12), 0.036, 0.052, true);
          } else {
            pdf.line(barLeft, lineTop, barRight, lineTop);
          }

          // Crisp 300 DPI PNG vertical CUT HERE micro-label (zero unembedded PDF fonts, strictly clamped!)
          const labelPng = renderVerticalLabelPng('CUT HERE', layout.cutOnRightEdge, 300);
          if (labelPng) {
            const rawLabelX = lineX - labelPng.wIn / 2;
            const labelX = Math.max(
              kdpMinLeft + 0.02,
              Math.min(metrics.pdfWidth - kdpMinRight - labelPng.wIn - 0.02, rawLabelX)
            );
            const rawLabelY = perfStartY + (lineBottom - perfStartY) / 2 - labelPng.hIn / 2;
            const labelY = Math.max(
              kdpMinTop + 0.02,
              Math.min(metrics.pdfHeight - kdpMinBottom - labelPng.hIn - 0.02, rawLabelY)
            );
            pdf.addImage(
              labelPng.dataUrl,
              'PNG',
              labelX,
              labelY,
              labelPng.wIn,
              labelPng.hIn,
              undefined,
              'FAST'
            );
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
      }

      // 4. Optional clean editorial header & caption (respects per-page font editor & safe bounds!)
      if (renderHeader) {
        pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
        pdf.setFont(pdfFont, typo.isItalic ? 'bolditalic' : 'bold');
        pdf.setFontSize(Math.min(14, Math.max(8, typo.titleSizePt)));
        const hAlignX =
          typo.textAlign === 'center'
            ? boxX + boxW / 2
            : typo.textAlign === 'right'
            ? boxX + boxW - 0.04
            : boxX + 0.04;
        pdf.text(page.item.title.trim(), hAlignX, frameY + 0.22, {
          align: typo.textAlign,
          maxWidth: Math.max(0.5, boxW - 0.08),
        });
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.008);
        pdf.setLineDashPattern([], 0);
        pdf.line(boxX + 0.04, frameY + 0.31, boxX + boxW - 0.04, frameY + 0.31);
      }

      if (renderCutoutCaption) {
        pdf.setDrawColor(226, 232, 240);
        pdf.setLineWidth(0.008);
        pdf.setLineDashPattern([], 0);
        pdf.line(boxX + 0.04, frameY + frameH - 0.3, boxX + boxW - 0.04, frameY + frameH - 0.3);
        pdf.setFont(pdfFont, typo.isItalic ? 'italic' : 'normal');
        pdf.setFontSize(Math.min(13, Math.max(7.5, typo.bodySizePt)));
        pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
        pdf.text(page.item.caption.trim(), boxX + boxW / 2, frameY + frameH - 0.12, {
          align: 'center',
          maxWidth: Math.max(0.5, boxW - 0.2),
        });
      } else if (hasStoryCaption) {
        pdf.setFont(pdfFont, bodyFontStyle);
        pdf.setFontSize(Math.min(15, Math.max(8.5, typo.bodySizePt)));
        const captionMaxW = Math.max(1.2, frameW - 0.5);
        const lines = pdf.splitTextToSize(page.item.caption, captionMaxW) as string[];
        const lineHeightIn = Math.max(0.18, (Math.min(15, Math.max(8.5, typo.bodySizePt)) / 72) * 1.25);
        const padX = 0.18;
        const padY = 0.09;
        const maxLineW = Math.min(captionMaxW, Math.max(...lines.map((l: string) => pdf.getTextWidth(l))));
        const pillW = maxLineW + padX * 2;
        const pillH = Math.min(frameH - 0.12, lines.length * lineHeightIn + padY * 2);
        const pillX = Math.max(frameX + 0.04, frameX + (frameW - pillW) / 2);
        const pillY = Math.max(frameY + 0.04, frameY + frameH - pageNumberReserve - pillH - 0.12);
        // Solid flattened white pill (no PDF GState transparency!)
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(pillX, pillY, pillW, pillH, 0.06, 0.06, 'F');
        pdf.setTextColor(rgbColor[0], rgbColor[1], rgbColor[2]);
        pdf.text(lines, frameX + frameW / 2, pillY + padY + lineHeightIn * 0.72, {
          align: 'center',
        });
      }
    }

    if (config.showPageNumbers && page.item.kind !== 'title' && page.item.kind !== 'backing') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        String(page.pageNumber),
        leftMargin + (metrics.pdfWidth - leftMargin - rightMargin) / 2,
        pageNumberY,
        { align: 'center' }
      );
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

      pdf.setFont('courier', 'normal');
      pdf.setFontSize(6.5);
      pdf.setTextColor(2, 132, 199);
      pdf.text(
        `PROOF p.${page.pageNumber} (${page.side.toUpperCase()}) | ${config.binding.toUpperCase()} | ${showCutoutFrame ? `CUT:${cutLineMode.toUpperCase()}/${cutLineSide.toUpperCase()}` : 'SAFE'} ${frameW.toFixed(3)}x${frameH.toFixed(3)}in | GUTTER ${metrics.effectiveInsideMargin.toFixed(3)}in`,
        metrics.pdfWidth / 2,
        metrics.pdfHeight - 0.09,
        { align: 'center' }
      );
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

  // Cover Wrap font family rendered cleanly at 300 DPI PNG (matches browser 1:1, ZERO unembedded font warnings!)
  const coverCssFont = getCssFontFamily(config.coverFontFamily ?? 'serif');

  // Back Cover Heading & Body — ONLY rendered when explicitly provided
  const backBody = (options.backText || '').trim();
  const backHeadStr = backBody ? (options.backHeading || '').trim() : '';
  if (backHeadStr) {
    const pos = design.backHeading ?? { x: 50, y: 28, scale: 1 };
    const cx = backX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 14 * (pos.scale || 1);
    const headMaxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: backHeadStr.toUpperCase(),
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '700',
        lineHeightMult: 1.32,
        letterSpacingEm: 0.14,
        color: '#0f172a',
        maxWidthIn: headMaxW,
        withPill: hasBackImg,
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
    const fontSize = 11.5 * (pos.scale || 1);
    const maxW = Math.min(panelW - safePadX * 2 - 0.15, 5.2);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: backBody,
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '400',
        lineHeightMult: 1.44,
        color: '#1e293b',
        maxWidthIn: maxW,
        withPill: hasBackImg,
      }),
      cx,
      cy,
      backBounds
    );
  }

  // --- SPINE (center strip — text ONLY when 80+ pp per official KDP spec) ---
  const effectivePages = options.pageCountOverride ?? metrics.evenSpinePageCount;
  if (effectivePages >= 80 && spineW >= 0.28) {
    const spineLabel = config.author
      ? `${config.title || 'My Book'}  —  ${config.author}`
      : config.title || 'My Book';
    const labelPng = renderVerticalLabelPng(spineLabel, true, 300);
    if (labelPng) {
      const maxSpineTextH = Math.max(1.0, contentH - 1.2);
      const scaleK = Math.min(1, maxSpineTextH / labelPng.hIn, (spineW * 0.65) / labelPng.wIn);
      const drawW = labelPng.wIn * scaleK;
      const drawH = labelPng.hIn * scaleK;
      pdf.addImage(
        labelPng.dataUrl,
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

  // Front Title (300 DPI PNG clamped strictly inside 0.375" safe bounds)
  const frontTitle = config.title || 'My Book';
  {
    const pos = design.frontTitle ?? { x: 50, y: 15, scale: 1 };
    const cx = frontX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = Math.min(34, Math.max(16, panelW * 3.2)) * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: frontTitle,
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '700',
        lineHeightMult: 1.24,
        color: '#0f172a',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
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
    const fontSize = 12.5 * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: config.subtitle.trim(),
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '400',
        fontStyle: 'italic',
        lineHeightMult: 1.32,
        color: '#334155',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
      }),
      cx,
      cy,
      frontBounds
    );
  }

  // Front Author
  if (config.author?.trim()) {
    const pos = design.frontAuthor ?? { x: 50, y: 90, scale: 1 };
    const cx = frontX + (pos.x / 100) * panelW;
    const cy = contentY + (pos.y / 100) * contentH;
    const fontSize = 14 * (pos.scale || 1);
    const maxW = Math.max(1.2, panelW - safePadX * 2 - 0.15);
    placeCoverTextPng(
      renderCoverTextBoxPng({
        text: config.author.trim(),
        fontCss: coverCssFont,
        fontSizePt: fontSize,
        fontWeight: '400',
        lineHeightMult: 1.32,
        color: '#0f172a',
        maxWidthIn: maxW,
        withPill: hasFrontImg,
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
