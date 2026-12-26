import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import type { BookConfig, CutLineWeight, KdpMetrics, OverlayImageItem } from '../lib/kdpSpecs';
import {
  buildActivitySvgMarkup,
  buildBackDesignSvgMarkup,
  computeAllIndexRows,
  computePageBoxIn,
  computeTitleArtBoxIn,
  formatAuthorByline,
  getCssFontFamily,
  getDefaultIndexHeading,
  getRunningChapterHeaderText,
  isDuplicateChapterHeading,
  isReservedBarcodeLeaf,
  resolveActiveChapterForPage,
  resolvePageTypography,
  resolveTitlePageArtUrl,
  type RenderedSpreadPage,
} from '../lib/bookModel';

import {
  buildStyledSegments,
  isUntouchedStoryPlaceholder,
  normalizeProseLineBreaks,
  parseEditorialBlocks,
  sliceStyleRanges,
} from '../lib/inlineText';
import {
  formatTocPageLabel,
  getCoverBackdropMeta,
  getCoverTextPlateCss,
  parseChapterEyebrow,
  resolveCoverBackdrop,
} from '../lib/coverStyle';
import { KdpBarcodePreview } from './KdpBarcodePreview';

export interface GuideVisibility {
  bleed: boolean;
  trim: boolean;
  safeMargin: boolean;
  gutter: boolean;
  tearOut: boolean;
  dimensions: boolean;
}

interface PageSheetProps {
  page: RenderedSpreadPage;
  config: BookConfig;
  metrics: KdpMetrics;
  guides: GuideVisibility;
  widthPx: number;
  isSelected?: boolean;
  isLastPage?: boolean;
  onClick?: () => void;
  onRequestUpload?: () => void;
  onUpdateExtraImage?: (pageId: string, imageId: string, patch: Partial<OverlayImageItem>) => void;
  compact?: boolean;
  sequence?: RenderedSpreadPage[];
}

const WEIGHT_SCALE_IN: Record<CutLineWeight, number> = {
  fine: 0.01,
  standard: 0.018,
  bold: 0.03,
};

function VectorScissorsSvg({ sizePx }: { sizePx: number }) {
  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="block"
    >
      {/* Slim white outer stroke keeps the blades legible while leaving the continuous cut line visible edge-to-edge */}
      <ellipse cx="7.4" cy="5.6" rx="2.9" ry="3.3" stroke="#ffffff" strokeWidth="3.2" />
      <ellipse cx="16.6" cy="5.6" rx="2.9" ry="3.3" stroke="#ffffff" strokeWidth="3.2" />
      <line x1="9.2" y1="8.6" x2="13.2" y2="21.4" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
      <line x1="14.8" y1="8.6" x2="10.8" y2="21.4" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
      <ellipse cx="7.4" cy="5.6" rx="2.9" ry="3.3" stroke="#0f172a" strokeWidth="1.65" />
      <ellipse cx="16.6" cy="5.6" rx="2.9" ry="3.3" stroke="#0f172a" strokeWidth="1.65" />
      <line x1="9.2" y1="8.6" x2="13.2" y2="21.4" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="14.8" y1="8.6" x2="10.8" y2="21.4" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
      {/* Pivot centered strictly on x=12 (the cut line axis) */}
      <circle cx="12" cy="13.2" r="1.15" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
    </svg>
  );
}

export function PageSheet({
  page,
  config,
  metrics,
  guides,
  widthPx,
  isSelected = false,
  isLastPage = false,
  onClick,
  onRequestUpload,
  onUpdateExtraImage,
  compact = false,
  sequence = [],
}: PageSheetProps) {
  const [imgError, setImgError] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragOverlayRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const handleOverlayPointerDown = (e: ReactPointerEvent, item: OverlayImageItem) => {
    if (compact || !onUpdateExtraImage) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragOverlayRef.current = {
      id: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: item.x,
      startY: item.y,
    };
  };

  const handleOverlayPointerMove = (e: ReactPointerEvent) => {
    const drag = dragOverlayRef.current;
    const rect = sheetRef.current?.getBoundingClientRect();
    if (!drag || !rect || !onUpdateExtraImage) return;
    e.stopPropagation();
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nextX = Math.max(4, Math.min(96, drag.startX + dxPct));
    const nextY = Math.max(4, Math.min(96, drag.startY + dyPct));
    onUpdateExtraImage(page.item.id, drag.id, {
      x: Math.round(nextX * 10) / 10,
      y: Math.round(nextY * 10) / 10,
    });
  };

  const handleOverlayPointerUp = (e: ReactPointerEvent) => {
    if (!dragOverlayRef.current) return;
    e.stopPropagation();
    dragOverlayRef.current = null;
  };

  const isCutoutMode = config.formatType === 'kids_cutout';
  const cutLineMode = config.cutLineMode ?? 'single_edge';
  const cutLineStyle = config.cutLineStyle ?? 'perforated';
  const cutLineWeight = config.cutLineWeight ?? 'standard';
  const showScissorIcon = config.showScissorIcon ?? true;
  const showCornerMarks = config.showCornerMarks ?? false;

  const scale = widthPx / metrics.pdfWidth; // px per inch
  const ptToPx = (pt: number) => (pt / 72) * scale;
  const heightPx = metrics.pdfHeight * scale;

  // Shared 1:1 layout math with pdfExport.ts
  const layout = computePageBoxIn(page, config, metrics, { allowHeaders: !compact });
  const {
    isRecto,
    showCutoutFrame,
    isSingleEdge,
    cutOnRightEdge,
    leftMargin,
    rightMargin,
    tearLeft,
    tearRight,
    frameW: frameWIn,
    frameH: frameHIn,
    cutLineX: cutLineXIn,
    cutLineTop: cutLineTopIn,
    cutLineBottom: cutLineBottomIn,
    scissorSize: scissorSizeIn,
    scissorY: scissorYIn,
    hasHangFrame,
    hangFrameX: hangFrameXIn,
    hangFrameY: hangFrameYIn,
    hangFrameW: hangFrameWIn,
    hangFrameH: hangFrameHIn,
    hangLabelText,
    pageNumberReserve: pageNumberReserveIn,
    pageNumberY: pageNumberYIn,
    boxX,
    boxY,
    boxW,
    boxH,
    renderHeader,
    renderCutoutCaption,
    hasStoryCaption: renderStoryCaption,
    isFullBleed,
  } = layout;

  const activeChapter = useMemo(
    () => resolveActiveChapterForPage(page, sequence),
    [page, sequence]
  );
  const runningChapterHeader = useMemo(
    () => getRunningChapterHeaderText(page, config, sequence, !compact),
    [page, config, sequence, compact]
  );
  const hideDuplicateHeading = useMemo(
    () => isDuplicateChapterHeading(page, activeChapter),
    [page, activeChapter]
  );

  const bleedPx = metrics.bleedAmount * scale;
  const insideGutterPx = metrics.effectiveInsideMargin * scale;
  const topPx = metrics.topMargin * scale;
  const bottomPx = metrics.bottomMargin * scale;
  const safeLeftPx = leftMargin * scale;
  const safeRightPx = rightMargin * scale;
  const tearLeftPx = tearLeft * scale;
  const tearRightPx = tearRight * scale;

  const boxLeftPx = boxX * scale;
  const boxTopPx = boxY * scale;
  const boxWidthPx = boxW * scale;
  const boxHeightPx = boxH * scale;

  const svgMarkup = useMemo(() => {
    if (page.item.kind !== 'svg_activity' || !page.item.svgTemplateId) return null;
    return buildActivitySvgMarkup(page.item.svgTemplateId);
  }, [page.item.kind, page.item.svgTemplateId]);

  const trimLeftPx = isRecto ? 0 : bleedPx;
  const trimRightPx = isRecto ? bleedPx : 0;

  const gutterSideStyle = isRecto
    ? { left: 0, width: insideGutterPx }
    : { right: 0, width: insideGutterPx };

  const effectiveScaleMode =
    page.item.scaleMode === 'cover_bleed' && !config.hasBleed ? 'contain' : page.item.scaleMode;
  const imgFitClass =
    effectiveScaleMode === 'contain' ? 'object-contain' : 'object-cover';

  const strokePx = Math.max(1, WEIGHT_SCALE_IN[cutLineWeight] * scale);
  const dashArray =
    cutLineStyle === 'dotted'
      ? `${Math.max(1, strokePx)} ${Math.max(3, 0.048 * scale)}`
      : cutLineStyle === 'dashed'
      ? `${Math.max(4, 0.09 * scale)} ${Math.max(3, 0.055 * scale)}`
      : `${Math.max(6, 0.115 * scale)} ${Math.max(2.5, 0.045 * scale)} ${Math.max(1.5, 0.02 * scale)} ${Math.max(2.5, 0.045 * scale)}`;

  const cutLineX = cutLineXIn * scale;
  const cutLineTop = cutLineTopIn * scale;
  const cutLineBottom = cutLineBottomIn * scale;
  const scissorSizePx = Math.max(8, scissorSizeIn * scale);
  const scissorCenterY = scissorYIn * scale;
  const hangFrameLeftPx = hangFrameXIn * scale;
  const hangFrameTopPx = hangFrameYIn * scale;
  const hangFrameWidthPx = hangFrameWIn * scale;
  const hangFrameHeightPx = hangFrameHIn * scale;
  const pageNumBottomPx = Math.max(2, (metrics.pdfHeight - pageNumberYIn) * scale);
  const isRotatedQuarter = ((page.item.imageRotation || 0) % 180 + 180) % 180 === 90;
  const typo = resolvePageTypography(page.item, config);
  const cssFont = getCssFontFamily(typo.fontFamily);

  return (
    <div
      ref={sheetRef}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={{
        width: widthPx,
        height: heightPx,
        textRendering: 'geometricPrecision',
        WebkitFontSmoothing: 'subpixel-antialiased',
      }}
      className={`relative bg-white overflow-hidden select-none shrink-0 transition-shadow ${
        compact ? 'rounded-[2px]' : 'shadow-[0_14px_38px_rgba(15,23,42,0.13)]'
      } ${
        isSelected
          ? 'ring-2 ring-blue-700 ring-offset-2'
          : 'border border-slate-300/80'
      }`}
    >
      {/* Title Page (Non-bleed framed artwork with Title, Subtitle & Author overlaid in Cover Wrap style) */}
      {page.item.kind === 'title' && (() => {
        const titleArtUrl = resolveTitlePageArtUrl(page.item, config);
        const isCutoutTitle = config.formatType === 'kids_cutout';
        const design = config.coverDesigner ?? {};
        const backdropId = resolveCoverBackdrop(design.textBackdrop);
        const backdropMeta = getCoverBackdropMeta(backdropId);
        const coverFontCss = getCssFontFamily(config.coverFontFamily ?? typo.fontFamily);
        const safeWIn = Math.max(1, metrics.pdfWidth - leftMargin - rightMargin);
        const safeHIn = Math.max(1, metrics.pdfHeight - metrics.topMargin - metrics.bottomMargin);
        const artFrameScale = Math.max(0.28, Math.min(1.05, (widthPx / 620) * 0.86));
        const plateTitlePos = design.frontTitle ?? { x: 50, y: 17, scale: 1 };
        const plateSubPos = design.frontSubtitle ?? { x: 50, y: 29, scale: 1 };
        const plateAuthorPos = design.frontAuthor ?? { x: 50, y: 88, scale: 1 };
        const clampPct = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
        const authorLine = formatAuthorByline(config.author);

        if (titleArtUrl) {
          // Layered non-bleed Title Page filling KDP's legal minimum safe box 1:1 with PDF export
          const titleBox = computeTitleArtBoxIn(isRecto, config, metrics);
          const titleFontPt =
            Math.min(28, Math.max(13, titleBox.artW * 3.15)) * (plateTitlePos.scale || 1);
          const subFontPt = Math.max(8, Math.min(12.5, 11.2 * (plateSubPos.scale || 1)));
          const authorFontPt = Math.max(8.5, Math.min(13.5, 12.2 * (plateAuthorPos.scale || 1)));
          const belongsBox = titleBox.belongsBox;

          return (
            <>
              <div
                style={{
                  left: titleBox.artX * scale,
                  top: titleBox.artY * scale,
                  width: titleBox.artW * scale,
                  height: titleBox.artH * scale,
                  fontFamily: coverFontCss,
                }}
                className="absolute overflow-hidden rounded-[1px] border border-slate-300/90 bg-white"
              >
                <img
                  src={titleArtUrl}
                  alt={config.title ? `${config.title} cover artwork` : 'Title page artwork'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />

                {/* Overlaid Title */}
                <div
                  style={{
                    left: `${clampPct(plateTitlePos.x, 14, 86)}%`,
                    top: `${clampPct(plateTitlePos.y, 12, 86)}%`,
                    transform: 'translate(-50%, -50%)',
                    maxWidth: '88%',
                    ...getCoverTextPlateCss(backdropId, true, artFrameScale),
                    color: backdropMeta.textColor,
                  }}
                  className="absolute text-center pointer-events-none"
                >
                  <p
                    style={{
                      fontSize: ptToPx(titleFontPt),
                      lineHeight: 1.18,
                      textWrap: 'balance',
                      fontStyle: typo.isItalic ? 'italic' : 'normal',
                    }}
                    className="font-bold tracking-tight"
                  >
                    {config.title || 'My Book'}
                  </p>
                </div>

                {/* Overlaid Subtitle */}
                {config.subtitle?.trim() && (
                  <div
                    style={{
                      left: `${clampPct(plateSubPos.x, 14, 86)}%`,
                      top: `${clampPct(plateSubPos.y, 14, 86)}%`,
                      transform: 'translate(-50%, -50%)',
                      maxWidth: '84%',
                      ...getCoverTextPlateCss(backdropId, true, artFrameScale * 0.85),
                      color: backdropMeta.subtitleColor,
                    }}
                    className="absolute text-center pointer-events-none"
                  >
                    <p
                      style={{
                        fontSize: ptToPx(subFontPt),
                        lineHeight: 1.3,
                        textWrap: 'balance',
                      }}
                      className="italic font-normal"
                    >
                      {config.subtitle.trim()}
                    </p>
                  </div>
                )}

                {/* Overlaid Author */}
                {authorLine && (
                  <div
                    style={{
                      left: `${clampPct(plateAuthorPos.x, 16, 84)}%`,
                      top: `${clampPct(plateAuthorPos.y, 12, 91)}%`,
                      transform: 'translate(-50%, -50%)',
                      maxWidth: '82%',
                      ...getCoverTextPlateCss(backdropId, true, artFrameScale * 0.85),
                      color: backdropMeta.textColor,
                    }}
                    className="absolute text-center pointer-events-none"
                  >
                    <p
                      style={{
                        fontSize: ptToPx(authorFontPt),
                        letterSpacing: '0.04em',
                      }}
                      className="font-medium whitespace-nowrap"
                    >
                      {authorLine}
                    </p>
                  </div>
                )}
              </div>

              {isCutoutTitle && belongsBox && (
                <div
                  style={{
                    left: belongsBox.x * scale,
                    top: belongsBox.y * scale,
                    width: belongsBox.w * scale,
                    height: belongsBox.h * scale,
                    padding: `${Math.max(3, 0.08 * scale)}px ${Math.max(6, 0.16 * scale)}px`,
                    fontFamily: coverFontCss,
                  }}
                  className="absolute flex flex-col justify-between border border-dashed border-slate-400 bg-white text-center"
                >
                  <p
                    style={{ fontSize: ptToPx(8.5) }}
                    className="font-semibold tracking-[0.14em] text-slate-600 uppercase"
                  >
                    This book belongs to
                  </p>
                  <div
                    style={{ marginBottom: Math.max(4, 0.16 * scale) }}
                    className="border-b border-slate-800 w-full"
                  />
                </div>
              )}
            </>
          );
        }

        // Classic Big-5 Editorial Title Page (no cover image attached)
        return (
          <div
            style={{
              top: topPx,
              bottom: bottomPx,
              left: safeLeftPx,
              right: safeRightPx,
              padding: Math.max(10, 0.34 * scale),
              fontFamily: cssFont,
            }}
            className={`absolute flex flex-col items-center justify-between text-center gap-2 overflow-hidden ${
              config.formatType === 'regular' ? '' : 'border border-slate-900'
            }`}
          >
            <div className="pt-[18%] shrink-0 w-full flex flex-col items-center">
              <div
                style={{ width: Math.max(18, 0.52 * scale), marginBottom: Math.max(6, 0.24 * scale) }}
                className="h-[1.5px] bg-slate-800/80"
                aria-hidden="true"
              />
              <p
                style={{
                  fontSize: ptToPx(Math.min(typo.titleSizePt, safeHIn < 6.5 ? 24 : 30)),
                  color: '#0f172a',
                  fontStyle: typo.isItalic ? 'italic' : 'normal',
                  textWrap: 'balance',
                  lineHeight: 1.18,
                }}
                className="font-bold tracking-tight max-w-[94%]"
              >
                {config.title || 'My Book'}
              </p>

              <div className="flex items-center justify-center gap-2 my-3 w-full max-w-[46%]" aria-hidden="true">
                <span className="flex-1 h-px bg-slate-300" />
                <span className="w-1.5 h-1.5 rotate-45 border border-slate-400" />
                <span className="flex-1 h-px bg-slate-300" />
              </div>

              {config.subtitle?.trim() && (
                <p
                  style={{
                    fontSize: ptToPx(Math.max(10, Math.min(typo.bodySizePt + 1.5, 14.5))),
                    color: '#475569',
                    textWrap: 'balance',
                    lineHeight: 1.4,
                  }}
                  className="italic leading-snug max-w-[88%] mx-auto"
                >
                  {config.subtitle.trim()}
                </p>
              )}
            </div>

            {!compact && onRequestUpload && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestUpload();
                }}
                style={{ fontSize: Math.max(8, Math.min(11, 0.12 * scale)) }}
                className="my-auto inline-flex flex-col items-center justify-center gap-1 px-4 py-3 border border-dashed border-slate-300/90 hover:border-blue-600 hover:bg-blue-50/40 text-slate-400 hover:text-blue-700 rounded-md transition-colors"
              >
                <ImagePlus
                  style={{ width: Math.max(14, 0.24 * scale), height: Math.max(14, 0.24 * scale) }}
                  aria-hidden="true"
                />
                <span className="font-medium leading-tight">
                  Add Cover / Title Art
                </span>
              </button>
            )}

            {isCutoutTitle && (
              <div
                style={{
                  width: '82%',
                  padding: `${Math.max(3, 0.11 * scale)}px ${Math.max(6, 0.18 * scale)}px`,
                }}
                className="border border-dashed border-slate-400 shrink-0"
              >
                <p
                  style={{ fontSize: ptToPx(9) }}
                  className="font-semibold tracking-wider text-slate-600 uppercase"
                >
                  This book belongs to
                </p>
                <div
                  style={{ marginTop: Math.max(6, 0.26 * scale) }}
                  className="border-b border-slate-800 w-full"
                />
              </div>
            )}

            {authorLine && (
              <p
                style={{ fontSize: ptToPx(11), letterSpacing: '0.12em' }}
                className="text-slate-700 font-medium uppercase pb-[6%] shrink-0"
              >
                {authorLine}
              </p>
            )}
          </div>
        );
      })()}

      {/* Index / Table of Contents / Glossary Page (auto-calculates live PDF page numbers) */}
      {page.item.kind === 'index' && (() => {
        const entries = computeAllIndexRows(page.item, sequence);
        const heading = (page.item.title || getDefaultIndexHeading(page.item.indexStyle)).trim();
        const isGlossary = page.item.indexStyle === 'glossary';
        const showSubtitle =
          !compact && (page.item.caption?.trim() || (isGlossary ? 'Key chapters, stories, and terms' : ''));
        return (
          <div
            style={{
              top: topPx,
              bottom: bottomPx,
              left: safeLeftPx,
              right: safeRightPx,
              padding: `${Math.max(10, 0.36 * scale)}px ${Math.max(8, 0.26 * scale)}px`,
              fontFamily: cssFont,
            }}
            className="absolute flex flex-col overflow-hidden"
          >
            <div
              style={{
                paddingBottom: Math.max(4, 0.14 * scale),
                marginBottom: Math.max(6, 0.26 * scale),
                textAlign: compact ? 'center' : typo.textAlign === 'right' ? 'right' : typo.textAlign === 'center' ? 'center' : 'left',
              }}
              className="border-b border-slate-300/90 shrink-0"
            >
              {!compact && (
                <p
                  style={{ fontSize: Math.max(4.5, ptToPx(7.2)) }}
                  className="font-sans font-semibold uppercase tracking-[0.22em] text-slate-400 mb-1"
                >
                  {isGlossary ? 'Reference' : 'Table of Contents'}
                </p>
              )}
              <p
                style={{
                  fontSize: ptToPx(Math.min(typo.titleSizePt, 24)),
                  color: '#0f172a',
                  fontStyle: typo.isItalic ? 'italic' : 'normal',
                }}
                className="font-bold leading-tight tracking-tight"
              >
                {heading}
              </p>
              <div
                style={{
                  width: Math.max(14, 0.42 * scale),
                  marginTop: Math.max(3, 0.08 * scale),
                  marginLeft: typo.textAlign === 'center' || compact ? 'auto' : typo.textAlign === 'right' ? 'auto' : 0,
                  marginRight: typo.textAlign === 'center' || compact ? 'auto' : 0,
                }}
                className="h-[1.5px] bg-slate-800/80"
                aria-hidden="true"
              />
              {showSubtitle && (
                <p
                  style={{
                    fontSize: ptToPx(Math.max(8, typo.bodySizePt - 1.5)),
                  }}
                  className="text-slate-500 mt-1.5 leading-snug italic"
                >
                  {showSubtitle}
                </p>
              )}
            </div>

            {compact ? (
              <div className="flex flex-col gap-[3px] mt-1">
                {Array.from({ length: Math.min(5, Math.max(3, entries.length)) }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-1">
                    <div className="flex-1 h-[1.5px] bg-slate-400/80" />
                    <div className="w-2 h-[1.5px] bg-slate-600/80" />
                  </div>
                ))}
              </div>
            ) : entries.length === 0 ? (
              <p
                style={{ fontSize: ptToPx(10) }}
                className="text-slate-400 italic mt-4 text-center"
              >
                Add story or chapter pages to build this {heading.toLowerCase()} automatically.
              </p>
            ) : (
              <ul
                className="flex-1 overflow-hidden"
                style={{ display: 'flex', flexDirection: 'column', gap: Math.max(5, 0.14 * scale) }}
              >
                {entries.map((entry) => (
                  <li key={entry.pageId} className="flex flex-col">
                    <div
                      style={{
                        fontSize: ptToPx(Math.max(9, Math.min(12.5, typo.bodySizePt))),
                        color: '#1c2331',
                        fontWeight: typo.isBold ? 700 : 500,
                        fontStyle: typo.isItalic ? 'italic' : 'normal',
                      }}
                      className="flex items-baseline gap-2 leading-snug"
                    >
                      <span className="truncate max-w-[74%]">{entry.title}</span>
                      <span
                        aria-hidden="true"
                        className="flex-1 border-b border-dotted border-slate-300 min-w-[10px] translate-y-[-2px]"
                      />
                      <span className="font-sans text-[0.88em] font-semibold text-slate-600 tabular-nums shrink-0 whitespace-nowrap">
                        {formatTocPageLabel(entry.rangeLabel)}
                      </span>
                    </div>
                    {isGlossary && entry.note && (
                      <p
                        style={{ fontSize: ptToPx(Math.max(7.5, typo.bodySizePt - 2)) }}
                        className="text-slate-500 leading-snug pl-2 mt-0.5 line-clamp-2"
                      >
                        {entry.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })()}

      {/* Regular / Story Text Page (Book-Grade Typography + Smooth Unwrapped Prose + Hanging Bullets) */}
      {page.item.kind === 'story_text' && (() => {
        const hasStoryImg = Boolean(page.item.storyImageUrl);
        const imgPos = page.item.storyImagePosition ?? 'top';
        const imgWidthPct = Math.min(100, Math.max(40, page.item.storyImageWidthPct ?? 85));
        const rawBody = page.item.bodyText || '';
        const isStarterPlaceholder = isUntouchedStoryPlaceholder(rawBody);
        const normBody = normalizeProseLineBreaks(rawBody);
        const bodyRanges = page.item.bodyStyleRanges;
        const isShortWithImage = hasStoryImg && rawBody.trim().length > 0 && rawBody.trim().length < 180;
        const maxImgRatio = isShortWithImage ? 0.66 : 0.48;
        const paras = normBody.split(/\n{2,}/);
        const splitIdx = Math.max(1, Math.ceil(paras.length / 2));
        const topText = paras.slice(0, splitIdx).join('\n\n');
        const bottomText = paras.slice(splitIdx).join('\n\n');
        const bottomOffsetStart = (() => {
          if (!bottomText) return normBody.length;
          const idx = normBody.indexOf(bottomText, topText.length);
          return idx >= 0 ? idx : normBody.length - bottomText.length;
        })();

        // Comfortable deep editorial ink instead of harsh pure black
        const readingInk =
          typo.textColor.toLowerCase() === '#0f172a' || typo.textColor.toLowerCase() === '#000000'
            ? '#1c2331'
            : typo.textColor;
        const effectiveLineHeight = Math.max(typo.lineHeight, 1.48);

        const baseTextStyle = {
          fontSize: ptToPx(typo.bodySizePt),
          lineHeight: effectiveLineHeight,
          color: isStarterPlaceholder ? '#94a3b8' : readingInk,
          textAlign: typo.textAlign as 'left' | 'center' | 'right',
          fontWeight: typo.isBold ? 700 : 400,
          fontStyle: isStarterPlaceholder ? 'italic' : typo.isItalic ? 'italic' : 'normal',
          letterSpacing: typo.letterSpacingEm ? `${typo.letterSpacingEm}em` : undefined,
        };

        const renderRichSpan = (fullSource: string, startOffset: number, endOffset: number) => {
          const segmentText = fullSource.slice(startOffset, endOffset);
          if (!bodyRanges || bodyRanges.length === 0) return segmentText;
          const localRanges = sliceStyleRanges(bodyRanges, startOffset, endOffset);
          if (localRanges.length === 0) return segmentText;
          const segs = buildStyledSegments(segmentText, localRanges);
          return segs.map((seg) => {
            const st = seg.style;
            return (
              <span
                key={`${startOffset}-${seg.start}-${seg.end}`}
                style={{
                  fontWeight: st.isBold !== undefined ? (st.isBold ? 700 : 400) : undefined,
                  fontStyle: st.isItalic !== undefined ? (st.isItalic ? 'italic' : 'normal') : undefined,
                  fontSize: st.sizePt !== undefined ? ptToPx(st.sizePt) : undefined,
                  color: st.color ?? undefined,
                  letterSpacing:
                    st.letterSpacingEm !== undefined ? `${st.letterSpacingEm}em` : undefined,
                }}
              >
                {seg.text}
              </span>
            );
          });
        };

        const renderEditorialFlow = (sliceText: string, sliceStartOffset: number, stretch = false) => {
          if (isStarterPlaceholder) {
            return (
              <p
                style={baseTextStyle}
                className={stretch ? 'flex-1 overflow-hidden' : 'shrink-0'}
              >
                {compact ? '' : 'Empty chapter page — start writing in the Editor (skipped in PDF until edited).'}
              </p>
            );
          }
          const blocks = parseEditorialBlocks(sliceText);
          return (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: Math.max(1.5, ptToPx(typo.bodySizePt * 0.42)),
              }}
              className={stretch ? 'flex-1 overflow-hidden' : 'shrink-0'}
            >
              {blocks.map((blk, i) => {
                if (blk.kind === 'blank') {
                  return (
                    <div
                      key={`b-${sliceStartOffset}-${i}`}
                      style={{ height: Math.max(2, ptToPx(typo.bodySizePt * 0.42)) }}
                      aria-hidden="true"
                    />
                  );
                }
                if (blk.kind === 'subheading') {
                  return (
                    <p
                      key={`h-${sliceStartOffset}-${i}`}
                      style={{
                        ...baseTextStyle,
                        fontSize: ptToPx(typo.bodySizePt * 1.05),
                        lineHeight: 1.32,
                        color: '#0f172a',
                        fontWeight: 700,
                        marginTop: i === 0 ? 0 : Math.max(2, ptToPx(typo.bodySizePt * 0.35)),
                        textWrap: 'balance',
                      }}
                    >
                      {renderRichSpan(normBody, sliceStartOffset + blk.start, sliceStartOffset + blk.end)}
                    </p>
                  );
                }
                if (blk.kind === 'bullet') {
                  return (
                    <div
                      key={`li-${sliceStartOffset}-${i}`}
                      style={{
                        ...baseTextStyle,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: Math.max(3, ptToPx(typo.bodySizePt * 0.55)),
                        paddingLeft: Math.max(2, ptToPx(typo.bodySizePt * 0.4)),
                        lineHeight: Math.min(effectiveLineHeight, 1.5),
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{ color: '#475569', flexShrink: 0, fontWeight: 700 }}
                      >
                        {blk.bulletMarker}
                      </span>
                      <span style={{ flex: 1, textWrap: 'pretty' }}>
                        {renderRichSpan(normBody, sliceStartOffset + blk.textStart, sliceStartOffset + blk.end)}
                      </span>
                    </div>
                  );
                }
                return (
                  <p
                    key={`p-${sliceStartOffset}-${i}`}
                    style={{
                      ...baseTextStyle,
                      textWrap: 'pretty',
                    }}
                  >
                    {renderRichSpan(normBody, sliceStartOffset + blk.start, sliceStartOffset + blk.end)}
                  </p>
                );
              })}
            </div>
          );
        };

        const renderStoryImg = () =>
          hasStoryImg ? (
            <div
              style={{
                width: `${imgWidthPct}%`,
                marginTop: Math.max(3, 0.12 * scale),
                marginBottom: Math.max(3, 0.12 * scale),
              }}
              className="mx-auto shrink-0 flex flex-col items-center"
            >
              <img
                src={page.item.storyImageUrl}
                alt={page.item.storyImageCaption || page.item.title || 'Story illustration'}
                decoding="async"
                referrerPolicy="no-referrer"
                style={{ maxHeight: Math.max(24, frameHIn * maxImgRatio * scale) }}
                className="w-full object-contain bg-white rounded-[2px]"
              />
              {page.item.storyImageCaption?.trim() && !compact && (
                <p
                  style={{ fontSize: ptToPx(Math.max(8, typo.bodySizePt - 2)) }}
                  className="text-slate-500 italic text-center mt-1 leading-snug"
                >
                  {page.item.storyImageCaption.trim()}
                </p>
              )}
            </div>
          ) : null;

        const headingRaw = (page.item.title || '').trim();
        const showMainHeading = Boolean(headingRaw) && !hideDuplicateHeading;
        const parsedHeading = parseChapterEyebrow(headingRaw);
        const isChapterOpener = Boolean(parsedHeading.eyebrow) && !runningChapterHeader;

        return (
          <div
            style={{
              top: topPx,
              bottom: bottomPx + pageNumberReserveIn * scale,
              left: safeLeftPx,
              right: safeRightPx,
              padding: `${Math.max(3, 0.12 * scale)}px ${Math.max(4, 0.14 * scale)}px`,
              fontFamily: cssFont,
            }}
            className={`absolute flex flex-col overflow-hidden ${isShortWithImage ? 'justify-between' : ''}`}
          >
            {runningChapterHeader && (
              <div
                style={{
                  paddingBottom: Math.max(2, 0.06 * scale),
                  marginBottom: Math.max(4, 0.15 * scale),
                }}
                className="border-b border-slate-200/80 shrink-0 text-center"
              >
                <p
                  style={{ fontSize: Math.max(4.5, ptToPx(7)) }}
                  className="font-sans font-medium uppercase tracking-[0.16em] text-slate-400 truncate leading-none"
                >
                  {runningChapterHeader}
                </p>
              </div>
            )}

            {showMainHeading && (
              <div
                style={{
                  textAlign: typo.textAlign,
                  marginTop: isChapterOpener ? Math.max(4, 0.18 * scale) : 0,
                  marginBottom: Math.max(4, (isChapterOpener ? 0.2 : 0.14) * scale),
                }}
                className="shrink-0"
              >
                {isChapterOpener && parsedHeading.eyebrow && (
                  <p
                    style={{
                      fontSize: Math.max(4.8, ptToPx(8)),
                      marginBottom: Math.max(2, 0.06 * scale),
                    }}
                    className="font-sans font-semibold uppercase tracking-[0.22em] text-slate-400"
                  >
                    {parsedHeading.eyebrow}
                  </p>
                )}
                <p
                  style={{
                    fontSize: ptToPx(isChapterOpener ? Math.max(typo.titleSizePt, 19) : typo.titleSizePt),
                    color: '#0f172a',
                    fontStyle: typo.isItalic ? 'italic' : 'normal',
                    textWrap: 'balance',
                    lineHeight: 1.18,
                  }}
                  className="font-bold tracking-tight"
                >
                  {isChapterOpener ? parsedHeading.mainTitle : headingRaw}
                </p>
                <div
                  style={{
                    marginTop: Math.max(3, 0.09 * scale),
                  }}
                  className={`flex items-center gap-2 ${
                    typo.textAlign === 'center'
                      ? 'justify-center'
                      : typo.textAlign === 'right'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                  aria-hidden="true"
                >
                  <span
                    style={{ width: Math.max(14, (isChapterOpener ? 0.48 : 0.34) * scale) }}
                    className="h-[1.5px] bg-slate-800/75 shrink-0"
                  />
                  <span className="flex-1 h-px bg-slate-200/90" />
                </div>
              </div>
            )}

            {hasStoryImg && imgPos === 'top' && (
              <div
                className={`flex flex-col overflow-hidden flex-1 ${
                  isShortWithImage ? 'justify-center gap-2' : ''
                }`}
              >
                {renderStoryImg()}
                {renderEditorialFlow(normBody, 0, !isShortWithImage)}
              </div>
            )}

            {hasStoryImg && imgPos === 'middle' && (
              <div
                className={`flex flex-col overflow-hidden flex-1 ${
                  isShortWithImage ? 'justify-center gap-2' : ''
                }`}
              >
                {renderEditorialFlow(topText, 0, false)}
                {renderStoryImg()}
                {bottomText ? renderEditorialFlow(bottomText, bottomOffsetStart, !isShortWithImage) : null}
              </div>
            )}

            {hasStoryImg && imgPos === 'bottom' && (
              <div
                className={`flex flex-col overflow-hidden flex-1 ${
                  isShortWithImage ? 'justify-center gap-2' : ''
                }`}
              >
                {renderEditorialFlow(normBody, 0, !isShortWithImage)}
                {renderStoryImg()}
              </div>
            )}

            {!hasStoryImg && renderEditorialFlow(normBody, 0, true)}
          </div>
        );
      })()}

      {/* Backing / Reverse Sheet (decorative pattern, custom back image, keepsake text, or blank bleed guard) */}
      {page.item.kind === 'backing' && !isReservedBarcodeLeaf(page) && (
        <div
          style={{
            top: topPx,
            bottom: bottomPx,
            left: safeLeftPx,
            right: safeRightPx,
          }}
          className="absolute flex flex-col items-center justify-center text-center overflow-hidden"
        >
          {(() => {
            const backDesign = page.item.backDesign ?? 'blank';
            const hasBackImage = Boolean(page.item.backImageUrl);
            const isSpacer = page.item.id.startsWith('auto-pad-before-');
            const backSvg =
              !isSpacer && !hasBackImage && backDesign !== 'blank' && backDesign !== 'custom_image'
                ? buildBackDesignSvgMarkup(backDesign)
                : '';
            const hasPattern = Boolean(backSvg);
            const hasBody = Boolean(page.item.bodyText?.trim());

            return (
              <>
                {hasBackImage && (
                  <img
                    src={page.item.backImageUrl}
                    alt={page.item.title || 'Back side design'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain bg-white"
                  />
                )}
                {hasPattern && (
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(backSvg)}`}
                    alt={page.item.title || 'Back side pattern'}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                  />
                )}
                {hasBody ? (
                  compact ? (
                    <div className="relative z-10 flex flex-col items-center gap-[2px] px-1 bg-white/90 rounded-[2px] py-[2px]">
                      <div className="w-4 h-[1px] bg-slate-500" />
                      <div className="w-6 h-[1px] bg-slate-300" />
                      <div className="w-5 h-[1px] bg-slate-300" />
                      <div className="w-6 h-[1px] bg-slate-300" />
                      <div className="w-4 h-[1px] bg-slate-500" />
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: `${Math.max(10, 0.34 * scale)}px ${Math.max(10, 0.38 * scale)}px`,
                      }}
                      className={`relative z-10 max-w-[82%] flex flex-col items-center rounded-sm ${
                        hasPattern || hasBackImage ? 'bg-white/92 border border-slate-200/90' : ''
                      }`}
                    >
                      <div
                        style={{ width: Math.max(24, 0.9 * scale), marginBottom: Math.max(6, 0.2 * scale) }}
                        className="h-px bg-slate-400"
                        aria-hidden="true"
                      />
                      {page.item.title?.trim() && (
                        <p
                          style={{
                            fontSize: ptToPx(16),
                            marginBottom: Math.max(6, 0.26 * scale),
                            letterSpacing: '0.12em',
                          }}
                          className="font-serif font-bold uppercase text-slate-900"
                        >
                          {page.item.title.trim()}
                        </p>
                      )}
                      <div
                        style={{
                          fontSize: ptToPx(13.5),
                          lineHeight: 1.44,
                        }}
                        className="font-serif text-slate-800 whitespace-pre-line text-balance"
                      >
                        {page.item.bodyText!.trim()}
                      </div>
                      <div
                        style={{ width: Math.max(24, 0.9 * scale), marginTop: Math.max(8, 0.28 * scale) }}
                        className="h-px bg-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                  )
                ) : (
                  !compact &&
                  !hasBackImage &&
                  !hasPattern &&
                  isCutoutMode && (
                    <span
                      style={{ fontSize: Math.max(8, Math.min(11, 0.125 * scale)) }}
                      className="text-slate-400 font-medium"
                    >
                      Blank Reverse Side
                    </span>
                  )
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Artwork / Empty Blueprint Slot / Activity Sheet */}
      {(page.item.kind === 'artwork' || page.item.kind === 'svg_activity' || page.item.kind === 'practice') && (
        <>
          <div
            style={{
              left: boxLeftPx,
              top: boxTopPx,
              width: boxWidthPx,
              height: boxHeightPx,
            }}
            className="absolute flex items-center justify-center overflow-hidden bg-white"
          >
            {page.item.kind === 'practice' ? (
              !isCutoutMode ? (
                <div className="w-full h-full flex flex-col px-[6%] pt-[3.5%] pb-[4%]">
                  <div
                    style={{ marginBottom: Math.max(4, 0.18 * scale) }}
                    className="flex items-center justify-center gap-2 shrink-0"
                  >
                    <span className="flex-1 h-px bg-slate-300/80" aria-hidden="true" />
                    <p
                      style={{
                        fontSize: Math.max(4.5, ptToPx(8.5)),
                        fontFamily: cssFont,
                      }}
                      className="font-semibold tracking-[0.26em] uppercase text-slate-500 text-center shrink-0"
                    >
                      {page.item.title || 'Notes'}
                    </p>
                    <span className="flex-1 h-px bg-slate-300/80" aria-hidden="true" />
                  </div>
                  {!compact && (
                    <div
                      style={{ marginBottom: Math.max(3, 0.14 * scale), fontSize: Math.max(4, ptToPx(6.5)) }}
                      className="flex items-center justify-between gap-4 text-slate-400 font-sans tracking-[0.16em] uppercase shrink-0"
                    >
                      <span className="flex items-end gap-1.5 flex-1">
                        <span>Date</span>
                        <span className="flex-1 border-b border-slate-300/80 translate-y-[-1px]" />
                      </span>
                      <span className="flex items-end gap-1.5 flex-[1.6]">
                        <span>Topic</span>
                        <span className="flex-1 border-b border-slate-300/80 translate-y-[-1px]" />
                      </span>
                    </div>
                  )}
                  <div className="flex-1 flex flex-col justify-between py-1">
                    {Array.from({ length: Math.max(6, Math.floor((boxH - 0.85) / 0.34)) }).map((_, idx, arr) => (
                      <div
                        key={idx}
                        className={`w-full border-b ${
                          idx === 0 || idx === arr.length - 1
                            ? 'border-slate-300/95'
                            : 'border-slate-200/95'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="w-full h-full border border-dashed border-slate-300 rounded-xs flex flex-col items-center justify-center p-4 text-center">
                  {!compact && (
                    <>
                      <p
                        style={{ fontSize: ptToPx(12) }}
                        className="font-serif font-semibold text-slate-700"
                      >
                        {page.item.title}
                      </p>
                      <p
                        style={{ fontSize: ptToPx(9.5) }}
                        className="text-slate-400 mt-1 max-w-[210px]"
                      >
                        {page.item.activityType === 'coloring'
                          ? 'Open drawing & coloring space'
                          : 'Draw, color & cut along the side line'}
                      </p>
                    </>
                  )}
                </div>
              )
            ) : page.item.kind === 'artwork' && page.item.imageUrl && !imgError ? (
              <img
                src={page.item.imageUrl}
                alt={page.item.title}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                style={
                  isRotatedQuarter
                    ? {
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        width: boxHeightPx,
                        height: boxWidthPx,
                        maxWidth: 'none',
                        maxHeight: 'none',
                        transform: `translate(calc(-50% + ${((page.item.imageOffsetX || 0) / 100) * boxWidthPx}px), calc(-50% + ${((page.item.imageOffsetY || 0) / 100) * boxHeightPx}px)) scale(${page.item.imageScale || 1}) rotate(${page.item.imageRotation || 0}deg)`,
                        transformOrigin: 'center center',
                      }
                    : {
                        width: '100%',
                        height: '100%',
                        transform: `translate(${page.item.imageOffsetX || 0}%, ${page.item.imageOffsetY || 0}%) scale(${page.item.imageScale || 1}) rotate(${page.item.imageRotation || 0}deg)`,
                        transformOrigin: 'center center',
                      }
                }
                className={`${imgFitClass} transition-transform duration-75`}
              />
            ) : svgMarkup ? (
              <div
                className={`w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full ${
                  isFullBleed ? '[&>svg]:object-cover' : ''
                }`}
                dangerouslySetInnerHTML={{
                  __html: isFullBleed
                    ? svgMarkup.replace(
                        '<svg ',
                        '<svg preserveAspectRatio="xMidYMid slice" '
                      )
                    : svgMarkup,
                }}
              />
            ) : compact ? (
              <div className="w-full h-full flex items-center justify-center bg-slate-50/70">
                <span className="text-[7px] font-mono text-slate-400">EMPTY</span>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center bg-slate-50/45 border border-dashed border-slate-300/80 px-4">
                <ImagePlus
                  style={{ width: Math.max(18, 0.38 * scale), height: Math.max(18, 0.38 * scale) }}
                  className="text-slate-400 mb-2"
                  aria-hidden="true"
                />
                <p
                  style={{ fontSize: Math.max(9, Math.min(13, 0.155 * scale)) }}
                  className="font-semibold text-slate-800"
                >
                  {showCutoutFrame
                    ? 'Empty Cutout Page'
                    : config.formatType === 'kids_story'
                    ? 'Empty Story Illustration'
                    : 'Empty Page Slot'}
                </p>
                <p
                  style={{ fontSize: Math.max(7, Math.min(9.5, 0.105 * scale)) }}
                  className="font-mono text-blue-700/75 font-medium tabular-nums mt-1"
                >
                  {isFullBleed
                    ? `${metrics.pdfWidth.toFixed(3)}" × ${metrics.pdfHeight.toFixed(3)}" (Full Bleed)`
                    : `${frameWIn.toFixed(3)}" × ${frameHIn.toFixed(3)}"`}
                </p>
                <p
                  style={{ fontSize: Math.max(7.5, Math.min(10.5, 0.11 * scale)) }}
                  className="text-slate-500 mt-1 max-w-[215px] leading-snug"
                >
                  Import an image to format directly for your KDP {config.binding} ({metrics.trimWidth}×{metrics.trimHeight}&quot;).
                </p>
                {onRequestUpload && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestUpload();
                    }}
                    className="mt-3 px-3 py-1.5 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
                  >
                    Import Image
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Optional Corner Registration Ticks */}
          {!compact && showCutoutFrame && showCornerMarks && !isFullBleed && (
            <div
              style={{
                left: boxLeftPx,
                top: boxTopPx,
                width: boxWidthPx,
                height: boxHeightPx,
              }}
              className="absolute pointer-events-none"
            >
              <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t border-l border-slate-500" />
              <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t border-r border-slate-500" />
              <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l border-slate-500" />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r border-slate-500" />
            </div>
          )}

          {/* Optional Clean Editorial Title / Caption (matches pdfExport.ts pt sizes & font 1:1) */}
          {renderHeader && (
            <div
              style={{
                top: topPx + 0.08 * scale,
                left: boxLeftPx + 2,
                width: Math.max(0, boxWidthPx - 4),
                fontSize: ptToPx(Math.min(14, Math.max(8, typo.titleSizePt))),
                fontFamily: cssFont,
                color: typo.textColor,
                textAlign: typo.textAlign,
                fontStyle: typo.isItalic ? 'italic' : 'normal',
              }}
              className="absolute pb-0.5 border-b border-slate-200 font-bold truncate pointer-events-none"
            >
              {page.item.title}
            </div>
          )}

          {(renderCutoutCaption || renderStoryCaption) && (
            <div
              style={{
                bottom: bottomPx + (pageNumberReserveIn > 0 ? pageNumberReserveIn : 0.08) * scale,
                left: renderStoryCaption ? safeLeftPx + 4 : boxLeftPx + 2,
                width: renderStoryCaption
                  ? Math.max(0, widthPx - safeLeftPx - safeRightPx - 8)
                  : Math.max(0, boxWidthPx - 4),
                fontSize: ptToPx(
                  config.formatType === 'kids_story'
                    ? Math.min(15, Math.max(8.5, typo.bodySizePt))
                    : Math.min(13, Math.max(7.5, typo.bodySizePt))
                ),
                fontFamily: cssFont,
                color: typo.textColor,
                fontStyle: typo.isItalic ? 'italic' : 'normal',
                fontWeight: typo.isBold ? 700 : 500,
              }}
              className={`absolute text-center truncate pointer-events-none ${
                renderStoryCaption
                  ? 'bg-white/95 px-2.5 py-0.5 rounded-xs shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'pt-0.5 border-t border-slate-200'
              }`}
            >
              {page.item.caption}
            </div>
          )}

          {/* Advanced Precision Vector Cut Line (matches PDF 1:1 — continuous edge-to-edge so no uncut tab remains) */}
          {showCutoutFrame && config.showCutLine && cutLineMode === 'single_edge' && (
            <div className="absolute inset-0 pointer-events-none">
              <svg width={widthPx} height={heightPx} className="block">
                <line
                  x1={cutLineX}
                  y1={cutLineTop}
                  x2={cutLineX}
                  y2={cutLineBottom}
                  stroke="#1e293b"
                  strokeWidth={strokePx}
                  strokeDasharray={dashArray}
                />
                {/* Crisp end ticks sitting directly on the start & end of the continuous cut line */}
                <line x1={cutLineX - 4} y1={cutLineTop} x2={cutLineX + 4} y2={cutLineTop} stroke="#64748b" strokeWidth={1} />
                <line x1={cutLineX - 4} y1={cutLineBottom} x2={cutLineX + 4} y2={cutLineBottom} stroke="#64748b" strokeWidth={1} />
              </svg>

              {!compact && showScissorIcon && (
                <div
                  style={{
                    left: cutLineX - scissorSizePx / 2,
                    top: scissorCenterY - scissorSizePx / 2,
                  }}
                  className="absolute"
                >
                  <VectorScissorsSvg sizePx={scissorSizePx} />
                </div>
              )}

              {!compact && (
                <span
                  style={{
                    left: cutLineX,
                    top: heightPx / 2,
                    fontSize: Math.max(5.5, Math.min(7.2, 0.085 * scale)),
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 bg-white/85 px-1 py-0.5 font-mono font-medium tracking-wider text-slate-500/80 whitespace-nowrap ${
                    cutOnRightEdge ? 'rotate-90' : '-rotate-90'
                  }`}
                >
                  CUT OUT BOOK
                </span>
              )}
            </div>
          )}

          {showCutoutFrame && config.showCutLine && cutLineMode === 'frame' && (
            <>
              <svg
                width={widthPx}
                height={heightPx}
                className="absolute inset-0 pointer-events-none block"
              >
                <rect
                  x={tearLeftPx}
                  y={topPx}
                  width={Math.max(1, widthPx - tearLeftPx - tearRightPx)}
                  height={Math.max(1, heightPx - topPx - bottomPx)}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth={strokePx}
                  strokeDasharray={dashArray}
                />
              </svg>
              {!compact && showScissorIcon && (
                <div
                  style={{
                    left: cutLineX - scissorSizePx / 2,
                    top: scissorCenterY - scissorSizePx / 2,
                  }}
                  className="absolute pointer-events-none"
                >
                  <VectorScissorsSvg sizePx={scissorSizePx} />
                </div>
              )}
            </>
          )}

          {/* Dual-Layer Inner Picture Hang-Frame Cutout with Measured Dimensions */}
          {hasHangFrame && (
            <div
              style={{
                left: hangFrameLeftPx,
                top: hangFrameTopPx,
                width: hangFrameWidthPx,
                height: hangFrameHeightPx,
              }}
              className="absolute pointer-events-none"
            >
              <svg
                width={Math.max(1, hangFrameWidthPx)}
                height={Math.max(1, hangFrameHeightPx)}
                className="block overflow-visible"
              >
                <rect
                  x={0.5}
                  y={0.5}
                  width={Math.max(1, hangFrameWidthPx - 1)}
                  height={Math.max(1, hangFrameHeightPx - 1)}
                  rx={Math.max(2, 0.04 * scale)}
                  fill="none"
                  stroke="#1d4ed8"
                  strokeOpacity={0.78}
                  strokeWidth={Math.max(1, strokePx * 0.9)}
                  strokeDasharray={`${Math.max(4, 0.08 * scale)} ${Math.max(2.5, 0.05 * scale)}`}
                />
              </svg>
              {!compact && (
                <>
                  {/* Tiny hang-pin guide mark centered at top frame edge */}
                  <span
                    style={{
                      width: Math.max(4, 0.06 * scale),
                      height: Math.max(4, 0.06 * scale),
                      top: -Math.max(2, 0.03 * scale),
                    }}
                    className="absolute left-1/2 -translate-x-1/2 rounded-full bg-white border border-blue-700/70"
                  />
                  {/* Measured cut-and-hang dimension label printed crisply along bottom border */}
                  <span
                    style={{
                      fontSize: Math.max(5, Math.min(7.2, 0.08 * scale)),
                      bottom: -Math.max(4, 0.055 * scale),
                    }}
                    className="absolute left-1/2 -translate-x-1/2 bg-white/80 px-1 font-mono font-medium tracking-wide text-blue-700/75 whitespace-nowrap tabular-nums leading-none"
                  >
                    {hangLabelText}
                  </span>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Small Running Chapter Header on non-story continuation pages (e.g., illustrations/plates inside a chapter) */}
      {runningChapterHeader && page.item.kind !== 'story_text' && (
        <div
          style={{
            top: Math.max(2, topPx + 0.02 * scale),
            left: safeLeftPx,
            right: safeRightPx,
            fontSize: Math.max(4.5, ptToPx(7.2)),
          }}
          className="absolute text-center font-sans font-medium uppercase tracking-[0.12em] text-slate-500 pointer-events-none leading-none z-10"
        >
          <span
            className={
              isFullBleed
                ? 'inline-block max-w-[92%] truncate bg-white/90 text-slate-600 px-2 py-0.5 rounded-xs shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                : 'inline-block max-w-[92%] truncate bg-white/85 px-1.5 py-0.5 rounded-xs'
            }
          >
            {runningChapterHeader}
          </span>
        </div>
      )}

      {/* Secondary / Companion Extra Overlay Images (draggable in Proof Studio, synced 1:1 with PDF) */}
      {page.item.extraImages && page.item.extraImages.length > 0 && !page.isAutoInsertedBacking && (
        <div className="absolute inset-0 z-[15] pointer-events-none">
          {page.item.extraImages.map((ov) => {
            const borderCss =
              ov.borderStyle === 'white'
                ? `${Math.max(1.5, widthPx * 0.008)}px solid #ffffff`
                : ov.borderStyle === 'gold'
                ? `${Math.max(1.2, widthPx * 0.006)}px solid #d4af37`
                : ov.borderStyle === 'ink'
                ? `${Math.max(1.2, widthPx * 0.005)}px solid #0f172a`
                : undefined;
            return (
              <div
                key={ov.id}
                onPointerDown={(e) => handleOverlayPointerDown(e, ov)}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={handleOverlayPointerUp}
                onPointerCancel={handleOverlayPointerUp}
                onClick={(e) => {
                  if (!compact && onUpdateExtraImage) e.stopPropagation();
                }}
                style={{
                  position: 'absolute',
                  left: `${ov.x}%`,
                  top: `${ov.y}%`,
                  width: `${ov.widthPct}%`,
                  transform: `translate(-50%, -50%) rotate(${ov.rotation || 0}deg)`,
                  opacity: ov.opacity ?? 1,
                  pointerEvents: !compact && onUpdateExtraImage ? 'auto' : 'none',
                }}
                className={!compact && onUpdateExtraImage ? 'cursor-grab active:cursor-grabbing touch-none hover:ring-2 hover:ring-indigo-500/70 rounded' : ''}
              >
                <img
                  src={ov.url}
                  alt={ov.alt || 'Accent image'}
                  draggable={false}
                  decoding="async"
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    borderRadius: `${ov.radiusPct ?? 0}%`,
                    border: borderCss,
                    boxShadow: ov.shadow
                      ? `0 ${Math.max(2, widthPx * 0.012)}px ${Math.max(6, widthPx * 0.032)}px rgba(15,23,42,0.28)`
                      : undefined,
                    objectFit: 'cover',
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Printed Running Page Number (strictly inside KDP safe margin, synced 1:1 with PDF across all book types) */}
      {config.showPageNumbers && page.item.kind !== 'title' && page.item.kind !== 'index' && page.item.kind !== 'backing' && (
        <div
          style={{
            bottom: pageNumBottomPx,
            left: safeLeftPx,
            right: safeRightPx,
            fontSize: Math.max(5, ptToPx(9)),
          }}
          className="absolute text-center font-sans text-slate-500 tabular-nums pointer-events-none leading-none"
        >
          <span
            className={
              isFullBleed
                ? 'inline-block bg-white/95 text-slate-700 px-1.5 py-0.5 rounded-xs shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                : undefined
            }
          >
            {page.pageNumber}
          </span>
        </div>
      )}

      {/* Bleed Zone Hatch */}
      {guides.bleed && metrics.bleedAmount > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          <div style={{ top: 0, left: 0, right: 0, height: bleedPx }} className="absolute bleed-hatch" />
          <div style={{ bottom: 0, left: 0, right: 0, height: bleedPx }} className="absolute bleed-hatch" />
          <div
            style={{
              top: bleedPx,
              bottom: bleedPx,
              width: bleedPx,
              ...(isRecto ? { right: 0 } : { left: 0 }),
            }}
            className="absolute bleed-hatch"
          />
        </div>
      )}

      {/* Trim Cut Line */}
      {guides.trim && metrics.bleedAmount > 0 && (
        <div
          style={{
            top: bleedPx,
            bottom: bleedPx,
            left: trimLeftPx,
            right: trimRightPx,
          }}
          className="absolute border border-dashed border-red-600 pointer-events-none"
        />
      )}

      {/* Inside Binding Gutter Zone */}
      {guides.gutter && (
        <div
          style={gutterSideStyle}
          className={`absolute top-0 bottom-0 gutter-hatch pointer-events-none ${
            isRecto ? 'border-r border-blue-700/35' : 'border-l border-blue-700/35'
          }`}
        >
          {!compact && guides.dimensions && widthPx >= 240 && (
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 font-mono text-[6.5px] font-medium text-blue-700/75 whitespace-nowrap bg-white/80 px-1 rounded-[2px] tabular-nums">
              Gutter {metrics.effectiveInsideMargin.toFixed(2)}&quot;
            </span>
          )}
        </div>
      )}

      {/* Live Safe Margin Outline */}
      {guides.safeMargin && (
        <div
          style={{
            top: topPx,
            bottom: bottomPx,
            left: safeLeftPx,
            right: safeRightPx,
          }}
          className="absolute border border-dashed border-sky-500/45 pointer-events-none"
        />
      )}

      {/* Non-Invasive Dimensions Readout — compact corner micro-tag toggled by Dimensions button */}
      {!compact && !showCutoutFrame && guides.dimensions && (
        <span
          className="absolute top-[2px] right-1.5 bg-white/90 px-1.5 py-[1px] font-mono text-[6.5px] font-medium text-sky-800 whitespace-nowrap border border-sky-200/70 rounded-[2px] tabular-nums pointer-events-none z-20 leading-none"
        >
          {config.binding === 'hardcover' ? 'HC' : 'PB'} {metrics.trimWidth}×{metrics.trimHeight}&quot; · Safe {metrics.safeWidth.toFixed(2)}×{metrics.safeHeight.toFixed(2)}&quot;
        </span>
      )}

      {/* Website-Only Preview of Amazon KDP Manufacturing Barcode — always shown until PDF export (never drawn in PDF) */}
      {!compact && (isReservedBarcodeLeaf(page) || isLastPage) && page.item.kind === 'backing' && (
        <div
          style={{
            bottom: Math.max(8, (metrics.bleedAmount + 0.35) * scale),
            width: Math.max(96, Math.min(widthPx * 0.44, 2.1 * scale)),
          }}
          className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
        >
          <KdpBarcodePreview variant="mfg" />
        </div>
      )}

      {/* Quiet Spine Shadow */}
      {!compact && (
        <div
          aria-hidden="true"
          style={{
            width: Math.max(12, 0.28 * scale),
            ...(isRecto
              ? {
                  left: 0,
                  background:
                    'linear-gradient(to right, rgba(15,23,42,0.14), rgba(15,23,42,0.03) 55%, transparent)',
                }
              : {
                  right: 0,
                  background:
                    'linear-gradient(to left, rgba(15,23,42,0.14), rgba(15,23,42,0.03) 55%, transparent)',
                }),
          }}
          className="absolute top-0 bottom-0 pointer-events-none"
        />
      )}
    </div>
  );
}
