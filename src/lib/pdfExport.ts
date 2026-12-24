import { GState, jsPDF } from 'jspdf';
import type { BookConfig, KdpMetrics } from './kdpSpecs';
import {
  buildActivitySvgMarkup,
  type RenderedSpreadPage,
} from './bookModel';

export interface PdfExportOptions {
  includeGuides: boolean;
  onProgress?: (current: number, total: number) => void;
}

async function loadImageTransformed(
  url: string,
  rotationDeg: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const srcW = img.naturalWidth || 1200;
      const srcH = img.naturalHeight || 1600;
      const rot = ((rotationDeg % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? srcH : srcW;
      canvas.height = swap ? srcW : srcH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.92),
        width: canvas.width,
        height: canvas.height,
      });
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

  const total = sequence.length;

  for (let i = 0; i < total; i++) {
    if (i > 0) {
      pdf.addPage(
        [metrics.pdfWidth, metrics.pdfHeight],
        metrics.pdfWidth > metrics.pdfHeight ? 'landscape' : 'portrait'
      );
    }

    const page = sequence[i];
    const isRecto = page.side === 'recto'; // spine on left edge
    const bleed = metrics.bleedAmount;

    const isCutoutMode = config.formatType === 'kids_cutout';
    const showCutoutFrame = isCutoutMode && page.item.isTearOut;

    const leftMargin = isRecto ? metrics.effectiveInsideMargin : metrics.outsideMargin;
    const rightMargin = isRecto ? metrics.outsideMargin : metrics.effectiveInsideMargin;
    const tearLeft = isRecto ? metrics.tearOutGutterEdge : metrics.outsideMargin;
    const tearRight = isRecto ? metrics.outsideMargin : metrics.tearOutGutterEdge;

    const frameX = showCutoutFrame ? tearLeft : leftMargin;
    const frameY = metrics.topMargin;
    const frameW = Math.max(0.5, metrics.pdfWidth - (showCutoutFrame ? tearLeft + tearRight : leftMargin + rightMargin));
    const frameH = Math.max(0.5, metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin);

    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, metrics.pdfWidth, metrics.pdfHeight, 'F');

    if (page.item.kind === 'title') {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.015);
      pdf.rect(leftMargin + 0.15, metrics.topMargin + 0.2, metrics.pdfWidth - leftMargin - rightMargin - 0.3, metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin - 0.4);

      const cx = leftMargin + (metrics.pdfWidth - leftMargin - rightMargin) / 2;
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(26);
      const titleLines = pdf.splitTextToSize(config.title || 'My Book', frameW - 0.8);
      pdf.text(titleLines, cx, metrics.pdfHeight * 0.35, { align: 'center' });

      if (config.subtitle) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(13);
        pdf.setTextColor(71, 85, 105);
        const subLines = pdf.splitTextToSize(config.subtitle, frameW - 0.9);
        pdf.text(subLines, cx, metrics.pdfHeight * 0.48, { align: 'center' });
      }

      if (config.formatType !== 'regular') {
        const boxW = Math.min(4.4, frameW - 0.8);
        const boxX = cx - boxW / 2;
        const boxY = metrics.pdfHeight * 0.6;
        pdf.setDrawColor(100, 116, 139);
        pdf.setLineWidth(0.014);
        pdf.setLineDashPattern([0.08, 0.06], 0);
        pdf.rect(boxX, boxY, boxW, 1.2);
        pdf.setLineDashPattern([], 0);
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(51, 65, 85);
        pdf.text('THIS BOOK BELONGS TO', cx, boxY + 0.38, { align: 'center' });
        pdf.setDrawColor(15, 23, 42);
        pdf.line(boxX + 0.35, boxY + 0.86, boxX + boxW - 0.35, boxY + 0.86);
      }

      if (config.author) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(11);
        pdf.setTextColor(71, 85, 105);
        pdf.text(config.author, cx, metrics.pdfHeight - metrics.bottomMargin - 0.5, { align: 'center' });
      }
    } else if (page.item.kind === 'story_text') {
      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(20);
      pdf.text(page.item.title || 'Chapter', frameX + 0.1, frameY + 0.45);
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.015);
      pdf.line(frameX + 0.1, frameY + 0.62, frameX + frameW - 0.1, frameY + 0.62);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11.5);
      pdf.setTextColor(30, 41, 59);
      const bodyLines = pdf.splitTextToSize(page.item.bodyText || '', frameW - 0.2);
      pdf.text(bodyLines, frameX + 0.1, frameY + 0.98);
    } else if (page.item.kind === 'backing') {
      // Intentionally clean blank reverse sheet
    } else {
      const showHeader = config.showTearOutCaption && page.item.showHeaderText && showCutoutFrame;
      const hasCutoutCaption = showCutoutFrame && config.showTearOutCaption && Boolean(page.item.caption);
      const hasStoryCaption = config.formatType === 'kids_story' && Boolean(page.item.caption);
      const headerReserve = showHeader ? 0.4 : 0.08;
      const footerReserve = hasCutoutCaption ? 0.34 : 0.08;

      const isFullBleed = page.item.scaleMode === 'cover_bleed' && config.hasBleed;
      const boxX = isFullBleed ? 0 : frameX + (showCutoutFrame ? 0.1 : 0);
      const boxY = isFullBleed ? 0 : frameY + (showCutoutFrame ? headerReserve : 0);
      const boxW = isFullBleed ? metrics.pdfWidth : frameW - (showCutoutFrame ? 0.2 : 0);
      const boxH = isFullBleed
        ? metrics.pdfHeight
        : frameH - (showCutoutFrame ? headerReserve + footerReserve : 0);

      if (page.item.kind === 'artwork' && page.item.imageUrl) {
        try {
          const loaded = await loadImageTransformed(page.item.imageUrl, page.item.imageRotation || 0);
          const imgRatio = loaded.width / loaded.height;
          const boxRatio = boxW / boxH;
          const scaleFactor = page.item.imageScale || 1;
          let baseW = boxW;
          let baseH = boxH;

          if (page.item.scaleMode === 'contain') {
            if (imgRatio > boxRatio) {
              baseW = boxW;
              baseH = boxW / imgRatio;
            } else {
              baseH = boxH;
              baseW = boxH * imgRatio;
            }
          } else {
            if (imgRatio > boxRatio) {
              baseH = boxH;
              baseW = boxH * imgRatio;
            } else {
              baseW = boxW;
              baseH = boxW / imgRatio;
            }
          }

          const drawW = baseW * scaleFactor;
          const drawH = baseH * scaleFactor;
          const offX = ((page.item.imageOffsetX || 0) / 100) * boxW;
          const offY = ((page.item.imageOffsetY || 0) / 100) * boxH;
          const drawX = boxX + (boxW - drawW) / 2 + offX;
          const drawY = boxY + (boxH - drawH) / 2 + offY;

          // Clip strictly to the target box so zoomed/panned images stay cleanly framed
          pdf.saveGraphicsState();
          pdf.rect(boxX, boxY, boxW, boxH, null);
          pdf.clip();
          pdf.discardPath();
          pdf.addImage(loaded.dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
          pdf.restoreGraphicsState();
        } catch {
          pdf.setTextColor(185, 28, 28);
          pdf.setFontSize(10);
          pdf.text(`Image failed: ${page.item.title}`, boxX + boxW / 2, boxY + boxH / 2, {
            align: 'center',
          });
        }
      } else if (page.item.kind === 'svg_activity' && page.item.svgTemplateId) {
        const svgMarkup = buildActivitySvgMarkup(page.item.svgTemplateId);
        const pngData = await rasterizeSvgToDataUrl(svgMarkup, 1200, 1600);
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

      if (showCutoutFrame && config.showCutLine) {
        pdf.setDrawColor(71, 85, 105);
        pdf.setLineWidth(0.014);
        const dash = config.cutLineStyle === 'dotted' ? [0.03, 0.05] : [0.1, 0.07];
        pdf.setLineDashPattern(dash, 0);
        pdf.rect(frameX, frameY, frameW, frameH);
        pdf.setLineDashPattern([], 0);
      }

      if (showHeader) {
        pdf.setTextColor(51, 65, 85);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.text(page.item.title, frameX + 0.14, frameY + 0.24);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text('Cut on dashed line', frameX + frameW - 0.14, frameY + 0.24, { align: 'right' });
      }

      if (hasCutoutCaption) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(100, 116, 139);
        pdf.text(page.item.caption, frameX + frameW / 2, frameY + frameH - 0.12, {
          align: 'center',
          maxWidth: frameW - 0.3,
        });
      } else if (hasStoryCaption) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10.5);
        const captionMaxW = Math.max(1.5, frameW - 0.5);
        const lines = pdf.splitTextToSize(page.item.caption, captionMaxW);
        const lineHeightIn = 0.18;
        const padX = 0.18;
        const padY = 0.09;
        const maxLineW = Math.min(captionMaxW, Math.max(...lines.map((l: string) => pdf.getTextWidth(l))));
        const pillW = maxLineW + padX * 2;
        const pillH = lines.length * lineHeightIn + padY * 2;
        const pillX = frameX + (frameW - pillW) / 2;
        const pillY = frameY + frameH - pillH - 0.12;
        pdf.setFillColor(255, 255, 255);
        pdf.setGState(new GState({ opacity: 0.88 }));
        pdf.roundedRect(pillX, pillY, pillW, pillH, 0.06, 0.06, 'F');
        pdf.setGState(new GState({ opacity: 1 }));
        pdf.setTextColor(15, 23, 42);
        pdf.text(lines, frameX + frameW / 2, pillY + padY + 0.12, {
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
        metrics.pdfHeight - Math.max(0.18, metrics.bottomMargin * 0.45),
        { align: 'center' }
      );
    }

    if (includeGuides) {
      pdf.setFillColor(29, 78, 216);
      pdf.setGState(new GState({ opacity: 0.08 }));
      const gutterX = isRecto ? 0 : metrics.pdfWidth - metrics.effectiveInsideMargin;
      pdf.rect(gutterX, 0, metrics.effectiveInsideMargin, metrics.pdfHeight, 'F');
      pdf.setGState(new GState({ opacity: 1 }));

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
        `PROOF p.${page.pageNumber} (${page.side.toUpperCase()}) | ${config.binding.toUpperCase()} | ${showCutoutFrame ? 'CUTOUT' : 'SAFE'} ${frameW.toFixed(3)}x${frameH.toFixed(3)}in | GUTTER ${metrics.effectiveInsideMargin.toFixed(3)}in`,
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
  const suffix = includeGuides ? 'proof-guides' : 'kdp-interior';
  pdf.save(`${safeSlug || 'kdp-book'}-${config.binding}-${metrics.trimWidth}x${metrics.trimHeight}-${suffix}.pdf`);
}
