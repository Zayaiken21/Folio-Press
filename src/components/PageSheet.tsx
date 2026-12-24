import { useMemo, useState } from 'react';
import { ImagePlus, Scissors } from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  buildActivitySvgMarkup,
  type RenderedSpreadPage,
} from '../lib/bookModel';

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
  onClick?: () => void;
  onRequestUpload?: () => void;
  compact?: boolean;
}

export function PageSheet({
  page,
  config,
  metrics,
  guides,
  widthPx,
  isSelected = false,
  onClick,
  onRequestUpload,
  compact = false,
}: PageSheetProps) {
  const [imgError, setImgError] = useState(false);

  const isCutoutMode = config.formatType === 'kids_cutout';
  const showCutoutFrame = isCutoutMode && page.item.isTearOut;

  const scale = widthPx / metrics.pdfWidth; // px per inch
  const heightPx = metrics.pdfHeight * scale;
  const isRecto = page.side === 'recto'; // spine on left edge

  const bleedPx = metrics.bleedAmount * scale;
  const insideGutterPx = metrics.effectiveInsideMargin * scale;
  const outsidePx = metrics.outsideMargin * scale;
  const topPx = metrics.topMargin * scale;
  const bottomPx = metrics.bottomMargin * scale;

  const safeLeftPx = isRecto ? insideGutterPx : outsidePx;
  const safeRightPx = isRecto ? outsidePx : insideGutterPx;
  const tearLeftPx =
    (showCutoutFrame
      ? isRecto
        ? metrics.tearOutGutterEdge
        : metrics.outsideMargin
      : isRecto
      ? metrics.effectiveInsideMargin
      : metrics.outsideMargin) * scale;
  const tearRightPx =
    (showCutoutFrame
      ? isRecto
        ? metrics.outsideMargin
        : metrics.tearOutGutterEdge
      : isRecto
      ? metrics.outsideMargin
      : metrics.effectiveInsideMargin) * scale;

  const frameWIn = showCutoutFrame ? metrics.tearOutFrameWidth : metrics.safeWidth;
  const frameHIn = showCutoutFrame ? metrics.tearOutFrameHeight : metrics.safeHeight;

  const svgMarkup = useMemo(() => {
    if (page.item.kind !== 'svg_activity' || !page.item.svgTemplateId) return null;
    return buildActivitySvgMarkup(page.item.svgTemplateId);
  }, [page.item.kind, page.item.svgTemplateId]);

  const trimLeftPx = isRecto ? 0 : bleedPx;
  const trimRightPx = isRecto ? bleedPx : 0;

  const gutterSideStyle = isRecto
    ? { left: 0, width: insideGutterPx }
    : { right: 0, width: insideGutterPx };

  const showHeader = !compact && showCutoutFrame && config.showTearOutCaption && page.item.showHeaderText;
  const showFooter =
    !compact && Boolean(page.item.caption) && (showCutoutFrame ? config.showTearOutCaption : config.formatType === 'kids_story');
  const dimHeaderOffsetPx = !compact && showCutoutFrame && guides.dimensions ? Math.max(18, 0.34 * scale) : 0;
  const headerReservePx = showHeader ? dimHeaderOffsetPx + Math.max(16, 0.32 * scale) : dimHeaderOffsetPx + 0.08 * scale;
  const footerReservePx = showFooter ? Math.max(16, 0.32 * scale) : 0.08 * scale;

  const isFullBleed = page.item.scaleMode === 'cover_bleed' && config.hasBleed;
  const imgFitClass =
    page.item.scaleMode === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <div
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
      style={{ width: widthPx, height: heightPx }}
      className={`relative bg-white overflow-hidden select-none shrink-0 transition-shadow ${
        compact ? 'rounded-[2px]' : 'shadow-[0_14px_38px_rgba(15,23,42,0.13)]'
      } ${
        isSelected
          ? 'ring-2 ring-blue-700 ring-offset-2'
          : 'border border-slate-300/80'
      }`}
    >
      {/* Title Page */}
      {page.item.kind === 'title' && (
        <div
          style={{
            top: topPx,
            bottom: bottomPx,
            left: safeLeftPx,
            right: safeRightPx,
            padding: Math.max(8, 0.26 * scale),
          }}
          className={`absolute flex flex-col items-center justify-between text-center ${
            config.formatType === 'regular' ? '' : 'border border-slate-900'
          }`}
        >
          <div className="pt-[18%]">
            <p
              style={{ fontSize: Math.max(6, 0.36 * scale) }}
              className="font-display font-bold text-slate-900 leading-tight text-balance"
            >
              {config.title || 'My Book'}
            </p>
            {config.subtitle && (
              <p
                style={{
                  fontSize: Math.max(4, 0.16 * scale),
                  marginTop: Math.max(3, 0.12 * scale),
                }}
                className="text-slate-600 leading-snug max-w-[90%] mx-auto"
              >
                {config.subtitle}
              </p>
            )}
          </div>

          {config.formatType === 'kids_cutout' && (
            <div
              style={{
                width: '82%',
                padding: `${Math.max(4, 0.18 * scale)}px ${Math.max(6, 0.2 * scale)}px`,
              }}
              className="border border-dashed border-slate-500"
            >
              <p
                style={{ fontSize: Math.max(4, 0.12 * scale) }}
                className="font-semibold tracking-wider text-slate-600 uppercase"
              >
                This book belongs to
              </p>
              <div
                style={{ marginTop: Math.max(8, 0.38 * scale) }}
                className="border-b border-slate-900 w-full"
              />
            </div>
          )}

          <p
            style={{ fontSize: Math.max(4, 0.145 * scale) }}
            className="text-slate-500 pb-[6%]"
          >
            {config.author || ''}
          </p>
        </div>
      )}

      {/* Regular / Story Text Page */}
      {page.item.kind === 'story_text' && (
        <div
          style={{
            top: topPx,
            bottom: bottomPx,
            left: safeLeftPx,
            right: safeRightPx,
            padding: Math.max(4, 0.14 * scale),
          }}
          className="absolute flex flex-col overflow-hidden"
        >
          <p
            style={{ fontSize: Math.max(6, 0.24 * scale) }}
            className="font-display font-bold text-slate-900 pb-2 border-b border-slate-200"
          >
            {page.item.title || 'Chapter'}
          </p>
          <p
            style={{
              fontSize: Math.max(4.5, 0.14 * scale),
              marginTop: Math.max(4, 0.18 * scale),
            }}
            className="text-slate-700 leading-relaxed whitespace-pre-wrap overflow-hidden"
          >
            {page.item.bodyText || ''}
          </p>
        </div>
      )}

      {/* Blank Backing Sheet */}
      {page.item.kind === 'backing' && (
        <div
          style={{
            top: topPx,
            bottom: bottomPx,
            left: safeLeftPx,
            right: safeRightPx,
          }}
          className="absolute flex flex-col items-center justify-center text-center px-4"
        >
          {!compact && isCutoutMode && (
            <span
              style={{ fontSize: Math.max(8, Math.min(11, 0.125 * scale)) }}
              className="text-slate-400 font-medium"
            >
              Blank Reverse Side
            </span>
          )}
        </div>
      )}

      {/* Artwork / Empty Blueprint Slot / Activity Sheet */}
      {(page.item.kind === 'artwork' || page.item.kind === 'svg_activity') && (
        <>
          <div
            style={
              isFullBleed
                ? { inset: 0 }
                : {
                    top: topPx + headerReservePx,
                    bottom: bottomPx + footerReservePx,
                    left: tearLeftPx + (compact ? 1 : 0.08 * scale),
                    right: tearRightPx + (compact ? 1 : 0.08 * scale),
                  }
            }
            className="absolute flex items-center justify-center overflow-hidden bg-white"
          >
            {page.item.kind === 'artwork' && page.item.imageUrl && !imgError ? (
              <img
                src={page.item.imageUrl}
                alt={page.item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                style={{
                  transform: `translate(${page.item.imageOffsetX || 0}%, ${page.item.imageOffsetY || 0}%) scale(${page.item.imageScale || 1}) rotate(${page.item.imageRotation || 0}deg)`,
                  transformOrigin: 'center center',
                }}
                className={`w-full h-full ${imgFitClass} transition-transform duration-75`}
              />
            ) : svgMarkup ? (
              <div
                className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: svgMarkup }}
              />
            ) : compact ? (
              <div className="w-full h-full flex items-center justify-center bg-slate-50/70">
                <span className="text-[7px] font-mono text-slate-400">EMPTY</span>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center bg-slate-50/55 border border-dashed border-slate-300/90 px-4">
                <ImagePlus
                  style={{ width: Math.max(18, 0.4 * scale), height: Math.max(18, 0.4 * scale) }}
                  className="text-slate-400 mb-2"
                  aria-hidden="true"
                />
                <p
                  style={{ fontSize: Math.max(9, Math.min(13, 0.16 * scale)) }}
                  className="font-semibold text-slate-800"
                >
                  {showCutoutFrame
                    ? 'Empty Cutout Page'
                    : config.formatType === 'kids_story'
                    ? 'Empty Story Illustration'
                    : 'Empty Page Slot'}
                </p>
                <p
                  style={{ fontSize: Math.max(8, Math.min(11, 0.125 * scale)) }}
                  className="font-mono text-blue-700 font-semibold tabular-nums mt-1"
                >
                  {isFullBleed
                    ? `${metrics.pdfWidth.toFixed(3)}" × ${metrics.pdfHeight.toFixed(3)}" (Full Bleed)`
                    : `${frameWIn.toFixed(3)}" × ${frameHIn.toFixed(3)}"`}
                </p>
                <p
                  style={{ fontSize: Math.max(7.5, Math.min(10.5, 0.115 * scale)) }}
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

          {showHeader && (
            <div
              style={{
                top: topPx + dimHeaderOffsetPx + 0.04 * scale,
                left: tearLeftPx + 0.12 * scale,
                right: tearRightPx + 0.12 * scale,
                fontSize: Math.max(7, 0.125 * scale),
              }}
              className="absolute flex items-center justify-between gap-2 text-slate-700 pointer-events-none"
            >
              <span className="font-semibold truncate">{page.item.title}</span>
              <span
                style={{ fontSize: Math.max(5.5, 0.095 * scale) }}
                className="inline-flex items-center gap-1 text-slate-500 whitespace-nowrap shrink-0"
              >
                <Scissors
                  style={{ width: Math.max(8, 0.12 * scale), height: Math.max(8, 0.12 * scale) }}
                  aria-hidden="true"
                />
                Cut on dashed line
              </span>
            </div>
          )}

          {showFooter && (
            <div
              style={{
                bottom: bottomPx + 0.06 * scale,
                left: tearLeftPx + 0.12 * scale,
                right: tearRightPx + 0.12 * scale,
                fontSize: Math.max(6, config.formatType === 'kids_story' ? 0.145 * scale : 0.098 * scale),
              }}
              className={`absolute text-center truncate pointer-events-none ${
                config.formatType === 'kids_story'
                  ? 'font-medium text-slate-900 bg-white/85 px-2 py-0.5 rounded-xs'
                  : 'text-slate-500'
              }`}
            >
              {page.item.caption}
            </div>
          )}

          {/* Printable Cutout Dashed Line — STRICTLY ONLY on Kids Cutout Book */}
          {showCutoutFrame && (config.showCutLine || guides.tearOut) && (
            <div
              style={{
                top: topPx,
                bottom: bottomPx,
                left: tearLeftPx,
                right: tearRightPx,
                borderStyle: config.cutLineStyle,
              }}
              className={`absolute pointer-events-none ${
                compact ? 'border' : 'border-[1.5px]'
              } ${
                config.showCutLine ? 'border-slate-700' : 'border-slate-400/70'
              }`}
            >
              {!compact && guides.dimensions && (
                <span
                  style={{ fontSize: Math.max(7.5, Math.min(10, 0.12 * scale)) }}
                  className="absolute top-1 left-1/2 -translate-x-1/2 bg-white/95 px-1.5 py-0.5 font-mono font-semibold text-slate-800 whitespace-nowrap border border-slate-200 rounded-xs tabular-nums"
                >
                  Cutout {frameWIn.toFixed(2)}&quot; × {frameHIn.toFixed(2)}&quot;
                </span>
              )}
            </div>
          )}
        </>
      )}

      {/* Optional Running Page Number */}
      {config.showPageNumbers && page.item.kind !== 'title' && page.item.kind !== 'backing' && (
        <div
          style={{
            bottom: Math.max(2, metrics.bottomMargin * 0.35 * scale),
            left: safeLeftPx,
            right: safeRightPx,
            fontSize: Math.max(5, 0.12 * scale),
          }}
          className="absolute text-center font-mono text-slate-600 tabular-nums pointer-events-none"
        >
          {page.pageNumber}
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
            isRecto ? 'border-r border-blue-700/45' : 'border-l border-blue-700/45'
          }`}
        >
          {!compact && widthPx >= 240 && (
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 font-mono text-[9px] font-semibold text-blue-800 whitespace-nowrap bg-white/85 px-1 rounded-xs tabular-nums">
              Gutter {metrics.effectiveInsideMargin.toFixed(3)}&quot;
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
          className="absolute border border-dashed border-sky-600 pointer-events-none"
        >
          {!compact && !showCutoutFrame && guides.dimensions && (
            <span
              style={{ fontSize: Math.max(7.5, Math.min(10, 0.12 * scale)) }}
              className="absolute top-1 left-1/2 -translate-x-1/2 bg-white/95 px-1.5 py-0.5 font-mono font-semibold text-sky-800 whitespace-nowrap border border-sky-200 rounded-xs tabular-nums"
            >
              Safe {metrics.safeWidth.toFixed(2)}&quot; × {metrics.safeHeight.toFixed(2)}&quot;
            </span>
          )}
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
