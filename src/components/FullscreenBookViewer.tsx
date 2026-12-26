import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  Maximize2,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  isPageOnFrontSide,
  isReservedBarcodeLeaf,
  type RenderedSpreadPage,
} from '../lib/bookModel';
import { PageSheet, type GuideVisibility } from './PageSheet';

interface FullscreenBookViewerProps {
  open: boolean;
  config: BookConfig;
  metrics: KdpMetrics;
  sequence: RenderedSpreadPage[];
  selectedPageIndex: number;
  initialViewMode: 'single' | 'spread';
  onSelectPageIndex: (index: number) => void;
  onChangeViewMode?: (mode: 'single' | 'spread') => void;
  onOpenStoryEditor?: (pageId: string) => void;
  onClose: () => void;
}

export function FullscreenBookViewer({
  open,
  config,
  metrics,
  sequence,
  selectedPageIndex,
  initialViewMode,
  onSelectPageIndex,
  onChangeViewMode,
  onOpenStoryEditor,
  onClose,
}: FullscreenBookViewerProps) {
  const [viewMode, setViewMode] = useState<'single' | 'spread'>(initialViewMode);
  const [zoom, setZoom] = useState<number>(1);
  const [showGuides, setShowGuides] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 960, h: 640 });

  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number; locked: 'x' | 'y' | null } | null>(null);

  // Sync viewMode & reset zoom cleanly each time viewer opens
  useEffect(() => {
    if (!open) return;
    setViewMode(initialViewMode);
    setZoom(1);
    setSwipeOffsetX(0);
    setIsSwiping(false);
  }, [open, initialViewMode]);

  // Lock background page scroll while reading full screen
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Measure live viewer stage so pages auto-fit HUGE & crystal clear without zooming on every screen
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        w: Math.max(260, el.clientWidth),
        h: Math.max(260, el.clientHeight),
      });
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  const safeIndex = Math.min(Math.max(selectedPageIndex, 0), Math.max(sequence.length - 1, 0));
  const currentPage = sequence[safeIndex];

  const spreadPair = useMemo((): { left: RenderedSpreadPage | null; right: RenderedSpreadPage | null } => {
    if (!currentPage) return { left: null, right: null };
    if (viewMode === 'single') return { left: null, right: currentPage };

    if (currentPage.pageNumber === 1) {
      return config.readingDirection === 'ltr'
        ? { left: null, right: currentPage }
        : { left: currentPage, right: null };
    }
    if (currentPage.side === 'verso') {
      return { left: currentPage, right: sequence[safeIndex + 1] ?? null };
    }
    return { left: sequence[safeIndex - 1] ?? null, right: currentPage };
  }, [config.readingDirection, currentPage, safeIndex, sequence, viewMode]);

  const handleSetViewMode = (mode: 'single' | 'spread') => {
    setViewMode(mode);
    setZoom(1);
    onChangeViewMode?.(mode);
  };

  const canStepPrev = safeIndex > 0 && sequence.length > 0;
  const canStepNext =
    sequence.length > 0 &&
    (viewMode === 'single'
      ? safeIndex < sequence.length - 1
      : spreadPair.right
      ? sequence.findIndex((p) => p.pageNumber === spreadPair.right!.pageNumber) < sequence.length - 1
      : safeIndex < sequence.length - 1);

  const handleStep = (dir: -1 | 1) => {
    if (sequence.length === 0) return;
    if (viewMode === 'single') {
      const next = Math.min(Math.max(safeIndex + dir, 0), sequence.length - 1);
      onSelectPageIndex(next);
      return;
    }
    if (dir === 1) {
      if (safeIndex === 0) {
        onSelectPageIndex(Math.min(1, sequence.length - 1));
        return;
      }
      const rightIdx = spreadPair.right
        ? sequence.findIndex((p) => p.pageNumber === spreadPair.right!.pageNumber)
        : safeIndex;
      onSelectPageIndex(Math.min(rightIdx + 1, sequence.length - 1));
      return;
    }
    // Step backward by spread
    if (safeIndex <= 2) {
      onSelectPageIndex(0);
      return;
    }
    const leftIdx = spreadPair.left
      ? sequence.findIndex((p) => p.pageNumber === spreadPair.left!.pageNumber)
      : safeIndex;
    onSelectPageIndex(Math.max(0, leftIdx - 2));
  };

  // Keyboard navigation (Escape, Left/Right arrows, S to switch Single/Spread)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(config.readingDirection === 'ltr' ? 1 : -1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(config.readingDirection === 'ltr' ? -1 : 1);
      } else if (e.key.toLowerCase() === 's') {
        handleSetViewMode(viewMode === 'single' ? 'spread' : 'single');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Prevent browser native horizontal back-swipe / accidental pinch-collapse inside the viewer at Auto-Fit
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const onNativeTouchMove = (e: globalThis.TouchEvent) => {
      if (e.touches.length > 1 && zoom <= 1.05) {
        e.preventDefault();
        return;
      }
      if (touchStartRef.current?.locked === 'x') {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
    };
  }, [open, zoom]);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || sequence.length <= 1 || zoom > 1.05) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now(), locked: null };
    setIsSwiping(false);
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.locked === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (start.locked !== 'x') return;

    setIsSwiping(true);
    const pullBlockedStart =
      !canStepPrev && (config.readingDirection === 'ltr' ? dx > 0 : dx < 0);
    const pullBlockedEnd =
      !canStepNext && (config.readingDirection === 'ltr' ? dx < 0 : dx > 0);
    const damped =
      pullBlockedStart || pullBlockedEnd
        ? dx * 0.22
        : Math.max(-180, Math.min(180, dx * 0.8));
    setSwipeOffsetX(damped);
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.locked !== 'x') {
      setIsSwiping(false);
      setSwipeOffsetX(0);
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? start.x;
    const dx = endX - start.x;
    const dt = Math.max(1, Date.now() - start.t);
    const velocity = Math.abs(dx) / dt;
    const triggered = Math.abs(dx) >= 44 || (Math.abs(dx) >= 22 && velocity >= 0.32);

    if (triggered) {
      const swipedLeft = dx < 0;
      const dir: -1 | 1 =
        config.readingDirection === 'ltr'
          ? swipedLeft
            ? 1
            : -1
          : swipedLeft
          ? -1
          : 1;
      if ((dir === -1 && canStepPrev) || (dir === 1 && canStepNext)) {
        handleStep(dir);
      }
    }

    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  if (!open) return null;

  const isCompact = stageSize.w < 640;
  const sheetAspect = metrics.pdfWidth / metrics.pdfHeight;
  const availW = Math.max(240, stageSize.w - (isCompact ? 16 : 96));
  const availH = Math.max(240, stageSize.h - (isCompact ? 28 : 40));
  const perSheetMaxW = viewMode === 'spread' ? (availW - 8) / 2 : availW;
  const baseWidthPx = Math.max(120, Math.min(perSheetMaxW, availH * sheetAspect));
  const sheetWidthPx = Math.round(baseWidthPx * zoom);

  const guides: GuideVisibility = showGuides
    ? {
        bleed: config.hasBleed,
        trim: true,
        safeMargin: true,
        gutter: true,
        tearOut: config.formatType === 'kids_cutout',
        dimensions: false,
      }
    : {
        bleed: false,
        trim: false,
        safeMargin: false,
        gutter: false,
        tearOut: false,
        dimensions: false,
      };

  const pageLabel =
    sequence.length === 0
      ? '0 pp'
      : viewMode === 'spread' && spreadPair.left && spreadPair.right
      ? `pp. ${spreadPair.left.pageNumber}–${spreadPair.right.pageNumber} of ${sequence.length}`
      : `Page ${currentPage?.pageNumber ?? 0} of ${sequence.length}`;

  const activeStoryPage =
    currentPage?.item.kind === 'story_text'
      ? currentPage.item
      : spreadPair.left?.item.kind === 'story_text'
      ? spreadPair.left.item
      : spreadPair.right?.item.kind === 'story_text'
      ? spreadPair.right.item
      : null;

  return (
    <div
      className="fixed inset-0 z-50 h-dvh w-screen drafting-canvas flex flex-col overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen book viewer"
    >
      {/* Top Compact Controls Bar */}
      <header className="relative z-20 shrink-0 px-2.5 sm:px-5 py-2 bg-slate-950/65 backdrop-blur-lg border-b border-white/15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Maximize2 className="w-4 h-4 text-pink-300 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-semibold text-white truncate">
              {config.title || 'Book Preview'}
            </h2>
            <p className="text-[10px] font-mono text-blue-100/75 tabular-nums truncate">
              {pageLabel} · {metrics.trimWidth}×{metrics.trimHeight}&quot;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Single / Spread Switch */}
          <div className="inline-flex items-center p-0.5 rounded-md bg-white/10 border border-white/15">
            <button
              type="button"
              onClick={() => handleSetViewMode('single')}
              aria-pressed={viewMode === 'single'}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                viewMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-blue-100/85 hover:text-white'
              }`}
            >
              <Square className="w-3 h-3" aria-hidden="true" />
              <span>Single</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('spread')}
              aria-pressed={viewMode === 'spread'}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                viewMode === 'spread'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-blue-100/85 hover:text-white'
              }`}
            >
              <Columns2 className="w-3 h-3" aria-hidden="true" />
              <span>Spread</span>
            </button>
          </div>

          {/* Toggle print guides (defaults OFF for clean real-book reading!) */}
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-label={showGuides ? 'Hide KDP margin guides' : 'Show KDP margin guides'}
            title={showGuides ? 'Hide KDP margin guides' : 'Show KDP margin guides'}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
              showGuides
                ? 'bg-pink-500/30 border-pink-300/60 text-white'
                : 'bg-white/10 border-white/15 text-blue-100 hover:bg-white/20'
            }`}
          >
            {showGuides ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">Guides</span>
          </button>

          {/* Optional Zoom Controls (defaults to Fit so zooming is never required) */}
          <div className="hidden md:inline-flex items-center gap-0.5 px-1 py-0.5 rounded-md bg-white/10 border border-white/15">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={zoom <= 0.75}
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="p-1 text-blue-100 hover:text-white disabled:opacity-35"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset to Auto-Fit"
              className="px-1.5 text-[10.5px] font-mono font-semibold text-white tabular-nums"
            >
              {zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)}%`}
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={zoom >= 2.0}
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
              className="p-1 text-blue-100 hover:text-white disabled:opacity-35"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {activeStoryPage && onOpenStoryEditor && (
            <button
              type="button"
              aria-label="Edit Story"
              title="Open Full Story Editor"
              onClick={() => {
                onClose();
                onOpenStoryEditor(activeStoryPage.id);
              }}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-indigo-500/35 hover:bg-indigo-500/55 border border-indigo-300/40 text-white whitespace-nowrap transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Edit Story</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-screen viewer"
            className="fp-glow-btn inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-white rounded-md whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen Swipeable Book Stage */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        className={`relative flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 ${
          zoom > 1.05 ? 'overflow-auto' : 'overflow-hidden touch-pan-y'
        }`}
      >
        {/* Left Navigation Button (Desktop / Tablet) */}
        <button
          type="button"
          aria-label="Previous page"
          onClick={() => handleStep(-1)}
          disabled={!canStepPrev}
          className="hidden sm:flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-slate-950/60 hover:bg-slate-900/90 border border-white/25 text-white shadow-xl backdrop-blur-md disabled:opacity-25 disabled:pointer-events-none transition-all"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Swipeable Page / Spread Container */}
        <div
          className={`m-auto flex items-center justify-center ${
            isSwiping ? '' : 'transition-transform duration-200 ease-out'
          }`}
          style={{
            transform: swipeOffsetX !== 0 ? `translate3d(${swipeOffsetX}px, 0, 0)` : undefined,
            willChange: isSwiping ? 'transform' : undefined,
          }}
        >
          {sequence.length === 0 ? (
            <div className="bg-white/95 rounded-lg p-8 text-center shadow-2xl max-w-sm">
              <p className="text-sm font-semibold text-slate-900">No pages to preview yet</p>
              <p className="text-xs text-slate-600 mt-1">
                Add or import pages in Proof Studio to read them full screen.
              </p>
            </div>
          ) : viewMode === 'spread' ? (
            <div className="fp-3d-stage inline-flex items-stretch shadow-[0_24px_70px_rgba(0,0,0,0.6)] rounded-xs">
              {spreadPair.left ? (
                <div
                  key={`fs-l-${spreadPair.left.item.id}-${spreadPair.left.pageNumber}`}
                  className="fp-3d-book-frame"
                >
                  <PageSheet
                    page={spreadPair.left}
                    config={config}
                    metrics={metrics}
                    guides={guides}
                    widthPx={sheetWidthPx}
                    sequence={sequence}
                    isLastPage={isReservedBarcodeLeaf(spreadPair.left)}
                    onClick={() => {
                      const idx = sequence.findIndex(
                        (p) => p.pageNumber === spreadPair.left!.pageNumber
                      );
                      if (idx >= 0) onSelectPageIndex(idx);
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: sheetWidthPx,
                    height: (metrics.pdfHeight / metrics.pdfWidth) * sheetWidthPx,
                  }}
                  className="bg-white/8 border border-dashed border-white/25 flex items-center justify-center text-xs text-blue-100/70"
                >
                  Inside front cover
                </div>
              )}

              <div
                aria-hidden="true"
                className="w-[2px] self-stretch bg-gradient-to-b from-slate-300/60 via-pink-300/70 to-slate-300/60"
              />

              {spreadPair.right ? (
                <div
                  key={`fs-r-${spreadPair.right.item.id}-${spreadPair.right.pageNumber}`}
                  className="fp-3d-book-frame"
                >
                  <PageSheet
                    page={spreadPair.right}
                    config={config}
                    metrics={metrics}
                    guides={guides}
                    widthPx={sheetWidthPx}
                    sequence={sequence}
                    isLastPage={isReservedBarcodeLeaf(spreadPair.right)}
                    onClick={() => {
                      const idx = sequence.findIndex(
                        (p) => p.pageNumber === spreadPair.right!.pageNumber
                      );
                      if (idx >= 0) onSelectPageIndex(idx);
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: sheetWidthPx,
                    height: (metrics.pdfHeight / metrics.pdfWidth) * sheetWidthPx,
                  }}
                  className="bg-white/8 border border-dashed border-white/25 flex items-center justify-center text-xs text-blue-100/70"
                >
                  Inside back cover
                </div>
              )}
            </div>
          ) : (
            currentPage && (
              <div
                key={`fs-s-${currentPage.item.id}-${currentPage.pageNumber}`}
                className="fp-3d-book-frame shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
              >
                <PageSheet
                  page={currentPage}
                  config={config}
                  metrics={metrics}
                  guides={guides}
                  widthPx={sheetWidthPx}
                  sequence={sequence}
                  isLastPage={isReservedBarcodeLeaf(currentPage)}
                />
              </div>
            )
          )}
        </div>

        {/* Right Navigation Button (Desktop / Tablet) */}
        <button
          type="button"
          aria-label="Next page"
          onClick={() => handleStep(1)}
          disabled={!canStepNext}
          className="hidden sm:flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-slate-950/60 hover:bg-slate-900/90 border border-white/25 text-white shadow-xl backdrop-blur-md disabled:opacity-25 disabled:pointer-events-none transition-all"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom Compact Reader Navigation Bar (Touch-Friendly!) */}
      <footer className="relative z-20 shrink-0 px-3 sm:px-6 py-2.5 bg-slate-950/70 backdrop-blur-lg border-t border-white/15 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleStep(-1)}
          disabled={!canStepPrev}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-md disabled:opacity-30 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        <div className="flex-1 min-w-0 max-w-md flex flex-col items-center gap-1">
          {sequence.length > 1 ? (
            <input
              type="range"
              aria-label="Jump to page"
              min={0}
              max={sequence.length - 1}
              value={safeIndex}
              onChange={(e) => onSelectPageIndex(Number(e.target.value))}
              className="w-full accent-pink-400"
            />
          ) : null}
          <div className="flex items-center gap-2 text-[10.5px] font-mono text-blue-100/85 tabular-nums">
            <span>{pageLabel}</span>
            {currentPage && (
              <>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span>{isPageOnFrontSide(currentPage.side, config.readingDirection) ? 'FRONT' : 'BACK'}</span>
              </>
            )}
            <span className="sm:hidden text-pink-200/85">· Swipe to flip</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleStep(1)}
          disabled={!canStepNext}
          aria-label="Next page"
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-md disabled:opacity-30 transition-colors"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
}
