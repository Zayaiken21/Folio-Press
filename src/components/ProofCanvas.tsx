import { useEffect, useMemo, useRef, useState, type DragEvent, type TouchEvent } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Redo2,
  Square,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  isPageOnFrontSide,
  isReservedBarcodeLeaf,
  resolveActiveChapterForPage,
  shouldShowCutoutLine,
  type RenderedSpreadPage,
} from '../lib/bookModel';
import { FullscreenBookViewer } from './FullscreenBookViewer';
import { InfoTip } from './InfoTip';
import { PageSheet, type GuideVisibility } from './PageSheet';

interface ProofCanvasProps {
  config: BookConfig;
  metrics: KdpMetrics;
  sequence: RenderedSpreadPage[];
  selectedPageIndex: number;
  onSelectPageIndex: (index: number) => void;
  onDropImageFiles: (files: File[]) => void;
  onTriggerBulkUpload: () => void;
  onTriggerPageUpload: (pageId: string) => void;
  onAddEmptyCutoutPage: () => void;
  onOpenStoryEditor?: (pageId: string) => void;
  onEditActivePage?: () => void;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

export function ProofCanvas({
  config,
  metrics,
  sequence,
  selectedPageIndex,
  onSelectPageIndex,
  onDropImageFiles,
  onTriggerBulkUpload,
  onTriggerPageUpload,
  onAddEmptyCutoutPage,
  onOpenStoryEditor,
  onEditActivePage,
  isSidebarOpen = true,
  onToggleSidebar,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: ProofCanvasProps) {
  const [viewMode, setViewMode] = useState<'spread' | 'single'>('single');
  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 800, h: 520 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; t: number; locked: 'x' | 'y' | null } | null>(null);

  const [guides, setGuides] = useState<GuideVisibility>({
    bleed: true,
    trim: true,
    safeMargin: true,
    gutter: true,
    tearOut: true,
    dimensions: false,
  });

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({
        w: Math.max(300, el.clientWidth),
        h: Math.max(320, el.clientHeight),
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
  }, []);

  // Block native pinch-zoom collapse and horizontal screen panning while swiping pages on mobile
  useEffect(() => {
    const el = viewportRef.current;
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
    const onGesture = (e: Event) => {
      if (zoom <= 1.05) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    el.addEventListener('gesturestart', onGesture, { passive: false });
    el.addEventListener('gesturechange', onGesture, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
      el.removeEventListener('gesturestart', onGesture);
      el.removeEventListener('gesturechange', onGesture);
    };
  }, [zoom]);

  const isCutoutMode = config.formatType === 'kids_cutout';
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
      onSelectPageIndex(Math.min(Math.max(safeIndex + dir, 0), sequence.length - 1));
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
    if (safeIndex <= 2) {
      onSelectPageIndex(0);
      return;
    }
    const leftIdx = spreadPair.left
      ? sequence.findIndex((p) => p.pageNumber === spreadPair.left!.pageNumber)
      : safeIndex;
    onSelectPageIndex(Math.max(0, leftIdx - 2));
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || sequence.length <= 1 || zoom > 1.05) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now(), locked: null };
    setIsSwiping(false);
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (start.locked === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (start.locked !== 'x') return;

    setIsSwiping(true);
    // Gentle resistance when pulling past the first or last page
    const atStart = safeIndex === 0 && (config.readingDirection === 'ltr' ? dx > 0 : dx < 0);
    const atEnd =
      safeIndex >= sequence.length - 1 && (config.readingDirection === 'ltr' ? dx < 0 : dx > 0);
    const damped = atStart || atEnd ? dx * 0.25 : Math.max(-140, Math.min(140, dx * 0.72));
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
    const isSwipe = Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && velocity >= 0.35);

    if (isSwipe) {
      const swipedLeft = dx < 0;
      const dir: -1 | 1 =
        config.readingDirection === 'ltr'
          ? swipedLeft
            ? 1
            : -1
          : swipedLeft
          ? -1
          : 1;
      handleStep(dir);
    }

    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    setIsSwiping(false);
    setSwipeOffsetX(0);
  };

  // Dynamically fit EVERY trim size cleanly inside the visible viewport with zero scroll at 100% zoom
  const sheetAspect = metrics.pdfWidth / metrics.pdfHeight;
  const isCompactMobile = viewportSize.w < 640;
  const availW = Math.max(240, viewportSize.w - (isCompactMobile ? 16 : 40));
  const availH = Math.max(220, viewportSize.h - (isCompactMobile ? 104 : 114));
  const perSheetMaxW = viewMode === 'spread' ? (availW - 10) / 2 : availW;
  const naturalW = Math.max(
    140,
    Math.min(perSheetMaxW, availH * sheetAspect, viewMode === 'spread' ? 560 : 720)
  );
  const sheetWidthPx = Math.round(naturalW * zoom);

  const toggleGuide = (key: keyof GuideVisibility) => {
    setGuides((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (files.length) onDropImageFiles(files);
  };

  const isFrontSide = (page: RenderedSpreadPage) =>
    isPageOnFrontSide(page.side, config.readingDirection);

  const getActivityBadge = (page: RenderedSpreadPage) => {
    const front = isFrontSide(page);
    const isCutout = config.formatType === 'kids_cutout';
    if (isReservedBarcodeLeaf(page)) return 'Back · Reserved Barcode Leaf';
    if (page.item.kind === 'title') {
      return `${front ? 'Front' : 'Back'} · Title Page`;
    }
    if (page.item.kind === 'index') {
      const styleName =
        page.item.indexStyle === 'glossary'
          ? 'Glossary'
          : page.item.indexStyle === 'index'
          ? 'Index'
          : 'Contents';
      return `${front ? 'Front' : 'Back'} · ${styleName}`;
    }
    if (page.item.kind === 'backing') {
      if (page.item.bodyText?.trim()) return `Back · ${page.item.title?.trim() || 'Dedication'}`;
      if (page.item.backImageUrl || (page.item.backDesign && page.item.backDesign !== 'blank')) {
        return `Back · ${page.item.title?.trim() || 'Design'}`;
      }
      return 'Back · Blank Reverse';
    }
    if (!isCutout) {
      const ch = resolveActiveChapterForPage(page, sequence);
      const sideLabel = page.side === 'recto' ? 'Right' : 'Left';
      if (ch) {
        if (ch.isStartPage && (ch.entry.isExplicit || page.item.isChapterStart)) {
          return `${sideLabel} · Chapter Start`;
        }
        return `${sideLabel} · ${page.item.kind === 'story_text' ? 'Story Page' : 'Book Page'}`;
      }
      return `${sideLabel} · ${page.item.kind === 'story_text' ? 'Story Page' : 'Book Page'}`;
    }
    const act = page.item.activityType;
    if (front) {
      if (act === 'coloring') {
        return shouldShowCutoutLine(page, config)
          ? 'Front · Coloring & Cutout'
          : 'Front · Coloring (no cut line)';
      }
      if (act === 'cutout_and_color') return 'Front · Cut & Color';
      if (act === 'activity') return 'Front · Activity';
      return 'Front · Flip Side';
    }
    return act === 'coloring' ? 'Back · Coloring' : 'Back Side (no cut line)';
  };

  const describeSide = (page: RenderedSpreadPage) => {
    const front = isFrontSide(page);
    const isCutout = config.formatType === 'kids_cutout';
    if (isReservedBarcodeLeaf(page)) {
      return `PDF p. ${page.pageNumber} · BACK (Reserved KDP Barcode Space — blank)`;
    }
    if (page.item.kind === 'backing') {
      if (page.item.bodyText?.trim()) {
        return `PDF p. ${page.pageNumber} · BACK (${page.item.title?.trim() || 'Dedication'})`;
      }
      if (page.item.backImageUrl || (page.item.backDesign && page.item.backDesign !== 'blank')) {
        return `PDF p. ${page.pageNumber} · BACK (${page.item.title?.trim() || 'Decorative Design'})`;
      }
      return `PDF p. ${page.pageNumber} · BACK (Blank Reverse)`;
    }
    if (page.item.kind === 'title') {
      return `PDF p. ${page.pageNumber} · Title Page (unnumbered)`;
    }
    if (page.item.kind === 'index') {
      const styleName =
        page.item.indexStyle === 'glossary'
          ? 'Glossary'
          : page.item.indexStyle === 'index'
          ? 'Index'
          : 'Contents';
      return `PDF p. ${page.pageNumber} · ${styleName} (live page numbers)`;
    }
    if (!isCutout) {
      const ch = resolveActiveChapterForPage(page, sequence);
      const sideText = page.side === 'recto' ? 'Right' : 'Left';
      if (ch) {
        const shortTitle =
          ch.entry.title.length > 26 ? `${ch.entry.title.slice(0, 25)}…` : ch.entry.title;
        return `PDF p. ${page.pageNumber} · ${sideText} · ${ch.isStartPage ? 'Start of' : 'In'} “${shortTitle}”`;
      }
      return `PDF p. ${page.pageNumber} · ${sideText}`;
    }
    if (shouldShowCutoutLine(page, config)) {
      return `PDF p. ${page.pageNumber} · FRONT (Cut line on Gutter / Spine)`;
    }
    if (page.item.activityType === 'coloring') {
      return `PDF p. ${page.pageNumber} · ${front ? 'FRONT' : 'BACK'} (Coloring — no cut line)`;
    }
    return front
      ? `PDF p. ${page.pageNumber} · FRONT (${page.side === 'recto' ? 'Right' : 'Left'})`
      : `PDF p. ${page.pageNumber} · BACK (${page.side === 'recto' ? 'Right' : 'Left'} — no cut line)`;
  };

  return (
    <div
      className="flex-1 min-w-0 flex flex-col lg:h-[calc(100dvh-3.5rem)]"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Toolbar */}
      <div className="bg-white/92 backdrop-blur-md border-b border-pink-200/70 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={isSidebarOpen ? 'Hide side panel for a bigger book view' : 'Show side panel'}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-indigo-200/80 bg-white text-slate-700 hover:bg-pink-50 hover:border-pink-300 transition-colors whitespace-nowrap"
            >
              {isSidebarOpen ? (
                <>
                  <PanelLeftClose className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  Focus View
                </>
              ) : (
                <>
                  <PanelLeftOpen className="w-3.5 h-3.5 text-pink-600" aria-hidden="true" />
                  Show Panel
                </>
              )}
            </button>
          )}
          {(onUndo || onRedo) && (
            <>
              <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200/80 rounded-md">
                <button
                  type="button"
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  disabled={!canUndo}
                  onClick={onUndo}
                  className="p-1.5 rounded text-slate-700 hover:bg-white disabled:opacity-35 transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Redo"
                  title="Redo (Ctrl+Shift+Z)"
                  disabled={!canRedo}
                  onClick={onRedo}
                  className="p-1.5 rounded text-slate-700 hover:bg-white disabled:opacity-35 transition-colors"
                >
                  <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="h-4 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
            </>
          )}

          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                viewMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Single
            </button>
            <button
              type="button"
              onClick={() => setViewMode('spread')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                viewMode === 'spread'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              Spread
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => handleStep(-1)}
              disabled={!canStepPrev}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs text-slate-700 tabular-nums px-1 whitespace-nowrap">
              {sequence.length === 0
                ? '0 pp'
                : viewMode === 'spread' && spreadPair.left && spreadPair.right
                ? `pp. ${spreadPair.left.pageNumber}–${spreadPair.right.pageNumber} / ${sequence.length}`
                : `p. ${currentPage?.pageNumber ?? 0} / ${sequence.length}`}
            </span>
            <button
              type="button"
              aria-label="Next page"
              onClick={() => handleStep(1)}
              disabled={!canStepNext}
              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium">
            <button
              type="button"
              onClick={() => toggleGuide('dimensions')}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                guides.dimensions
                  ? 'border-slate-500 bg-slate-100 text-slate-900'
                  : 'border-slate-200 text-slate-500 hover:text-slate-800'
              }`}
            >
              Dimensions
            </button>
            <button
              type="button"
              onClick={() => toggleGuide('gutter')}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                guides.gutter
                  ? 'border-blue-300 bg-blue-50 text-blue-800'
                  : 'border-slate-200 text-slate-500 hover:text-slate-800'
              }`}
            >
              Gutter
            </button>
            <button
              type="button"
              onClick={() => toggleGuide('safeMargin')}
              className={`px-2 py-1 rounded border whitespace-nowrap ${
                guides.safeMargin
                  ? 'border-sky-300 bg-sky-50 text-sky-800'
                  : 'border-slate-200 text-slate-500 hover:text-slate-800'
              }`}
            >
              Safe Area
            </button>
            {config.hasBleed && (
              <button
                type="button"
                onClick={() => toggleGuide('bleed')}
                className={`px-2 py-1 rounded border whitespace-nowrap ${
                  guides.bleed
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-slate-200 text-slate-500 hover:text-slate-800'
                }`}
              >
                Bleed
              </button>
            )}
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={zoom <= 0.5}
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              title="Reset zoom to fit frame"
              className="font-mono text-[11px] text-slate-600 hover:text-blue-700 tabular-nums w-11 text-center"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={zoom >= 2.0}
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={sequence.length === 0}
            onClick={() => setIsFullscreenOpen(true)}
            title="Open full-screen swipeable book viewer"
            className="fp-glow-btn inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-white rounded-md whitespace-nowrap disabled:opacity-40"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Full Screen</span>
          </button>
        </div>
      </div>

      {/* Main Drafting Viewport — locked horizontally at 100% zoom so swipes & pinches never shift or collapse the frame */}
      <div
        ref={viewportRef}
        className={`relative flex-1 min-h-0 drafting-canvas overscroll-x-none flex flex-col p-2 sm:p-3 md:p-4 transition-colors ${
          zoom > 1.05 ? 'overflow-auto' : 'overflow-x-hidden overflow-y-auto touch-pan-y'
        } ${isDragging ? 'ring-2 ring-inset ring-blue-700 bg-blue-50/40' : ''}`}
      >
        <div
          className={`m-auto w-full max-w-full flex flex-col items-center shrink-0 touch-pan-y ${
            isSwiping ? '' : 'transition-transform duration-200 ease-out'
          }`}
          style={{
            transform: swipeOffsetX !== 0 ? `translateX(${swipeOffsetX}px)` : undefined,
            willChange: isSwiping ? 'transform' : undefined,
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
        >
          {/* Quiet KDP Metrics Strip floating softly on the glowing Royal Blue × Sakura studio backdrop */}
          <div className="mb-1.5 sm:mb-2 flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3 gap-y-0.5 bg-white/12 backdrop-blur-md border border-white/20 rounded-md px-2.5 py-0.5 text-[9.5px] sm:text-[10.5px] max-w-full text-blue-50/90 shadow-lg">
            <span className="inline-flex items-center text-blue-100/90">
              <span className="mr-1">
                {isCutoutMode ? 'Cutout:' : 'Safe Area:'}
              </span>
              <span className="font-mono font-semibold text-pink-200 tabular-nums">
                {(isCutoutMode ? metrics.tearOutFrameWidth : metrics.safeWidth).toFixed(3)}&quot; ×{' '}
                {(isCutoutMode ? metrics.tearOutFrameHeight : metrics.safeHeight).toFixed(3)}&quot;
              </span>
              <InfoTip
                title={isCutoutMode ? 'Cutout Area' : 'Live Safe Area'}
                description={
                  isCutoutMode
                    ? 'Exact size of the dashed cutout frame on the front (flip) side after subtracting KDP’s gutter, extra cutout clearance, and outer margins.'
                    : 'Exact printable zone inside Amazon KDP’s required inside gutter and outer/top/bottom margins.'
                }
              />
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono text-blue-100/90 tabular-nums">
              PDF {metrics.pdfWidth.toFixed(3)} × {metrics.pdfHeight.toFixed(3)}&quot;
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono text-blue-100/90 tabular-nums">
              {isCutoutMode
                ? `Spine ${metrics.tearOutGutterEdge.toFixed(3)}"`
                : `Gutter ${metrics.effectiveInsideMargin.toFixed(3)}"`}
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono text-blue-100/90 tabular-nums">
              Outer {metrics.outsideMargin.toFixed(3)}&quot;
            </span>
          </div>

          {sequence.length === 0 ? (
            <div className="max-w-md w-full bg-white border border-dashed border-slate-300 rounded-lg p-10 text-center shadow-xs">
              <Upload className="w-8 h-8 text-blue-700 mx-auto mb-3" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Fresh {config.binding === 'hardcover' ? 'Hardcover' : 'Paperback'} Canvas Ready
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Drop images here or click below to import. Every page auto-formats to{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {metrics.trimWidth}×{metrics.trimHeight}&quot;
                </span>
                {config.hasBleed ? ' with +0.125" bleed.' : ' (no bleed).'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onTriggerBulkUpload}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-sm rounded-md"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import Images
                </button>
                <button
                  type="button"
                  onClick={onAddEmptyCutoutPage}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Empty Page
                </button>
              </div>
            </div>
          ) : viewMode === 'spread' ? (
            <div className="fp-3d-stage inline-flex items-start">
              {spreadPair.left ? (
                <div className="flex flex-col items-center">
                  <span
                    className={`mb-1 text-[10px] font-mono font-bold tracking-wider uppercase ${
                      isFrontSide(spreadPair.left) ? 'text-pink-200' : 'text-blue-200/80'
                    }`}
                  >
                    {getActivityBadge(spreadPair.left)}
                  </span>
                  <div
                    key={`spread-l-${spreadPair.left.item.id}-${spreadPair.left.pageNumber}`}
                    className="fp-3d-book-frame cursor-pointer"
                    title={
                      spreadPair.left.item.kind === 'story_text'
                        ? 'Click again to open Full Story Editor'
                        : 'Click to select page'
                    }
                  >
                    <PageSheet
                      page={spreadPair.left}
                      config={config}
                      metrics={metrics}
                      guides={guides}
                      widthPx={sheetWidthPx}
                      sequence={sequence}
                      isLastPage={isReservedBarcodeLeaf(spreadPair.left)}
                      onRequestUpload={() => onTriggerPageUpload(spreadPair.left!.item.id)}
                      onClick={() => {
                        const targetIdx = Math.max(
                          0,
                          sequence.findIndex((p) => p.pageNumber === spreadPair.left!.pageNumber)
                        );
                        if (
                          targetIdx === safeIndex &&
                          spreadPair.left!.item.kind === 'story_text' &&
                          onOpenStoryEditor
                        ) {
                          onOpenStoryEditor(spreadPair.left!.item.id);
                        } else {
                          onSelectPageIndex(targetIdx);
                        }
                      }}
                    />
                  </div>
                  <span className="mt-1.5 font-mono text-[10.5px] text-blue-100/90 tabular-nums">
                    p. {spreadPair.left.pageNumber} · {isFrontSide(spreadPair.left) ? 'FRONT' : 'BACK'}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <span className="mb-1 text-[10px] font-mono font-semibold tracking-wider uppercase text-blue-200/60">
                    Inside Cover
                  </span>
                  <div
                    style={{
                      width: sheetWidthPx,
                      height: (metrics.pdfHeight / metrics.pdfWidth) * sheetWidthPx,
                    }}
                    className="border border-dashed border-white/25 bg-white/8 backdrop-blur-xs flex items-center justify-center text-xs text-blue-100/70"
                  >
                    Inside front cover
                  </div>
                </div>
              )}

              <div aria-hidden="true" className="w-[2px] self-stretch bg-gradient-to-b from-blue-300/60 via-pink-300/60 to-blue-300/60 mt-5" />

              {spreadPair.right ? (
                <div className="flex flex-col items-center">
                  <span
                    className={`mb-1 text-[10px] font-mono font-bold tracking-wider uppercase ${
                      isFrontSide(spreadPair.right) ? 'text-pink-200' : 'text-blue-200/80'
                    }`}
                  >
                    {getActivityBadge(spreadPair.right)}
                  </span>
                  <div
                    key={`spread-r-${spreadPair.right.item.id}-${spreadPair.right.pageNumber}`}
                    className="fp-3d-book-frame cursor-pointer"
                    title={
                      spreadPair.right.item.kind === 'story_text'
                        ? 'Click again to open Full Story Editor'
                        : 'Click to select page'
                    }
                  >
                    <PageSheet
                      page={spreadPair.right}
                      config={config}
                      metrics={metrics}
                      guides={guides}
                      widthPx={sheetWidthPx}
                      sequence={sequence}
                      isLastPage={isReservedBarcodeLeaf(spreadPair.right)}
                      onRequestUpload={() => onTriggerPageUpload(spreadPair.right!.item.id)}
                      onClick={() => {
                        const targetIdx = Math.max(
                          0,
                          sequence.findIndex((p) => p.pageNumber === spreadPair.right!.pageNumber)
                        );
                        if (
                          targetIdx === safeIndex &&
                          spreadPair.right!.item.kind === 'story_text' &&
                          onOpenStoryEditor
                        ) {
                          onOpenStoryEditor(spreadPair.right!.item.id);
                        } else {
                          onSelectPageIndex(targetIdx);
                        }
                      }}
                    />
                  </div>
                  <span className="mt-1.5 font-mono text-[10.5px] text-blue-100/90 tabular-nums">
                    p. {spreadPair.right.pageNumber} · {isFrontSide(spreadPair.right) ? 'FRONT' : 'BACK'}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <span className="mb-1 text-[10px] font-mono font-semibold tracking-wider uppercase text-blue-200/60">
                    Inside Cover
                  </span>
                  <div
                    style={{
                      width: sheetWidthPx,
                      height: (metrics.pdfHeight / metrics.pdfWidth) * sheetWidthPx,
                    }}
                    className="border border-dashed border-white/25 bg-white/8 backdrop-blur-xs flex items-center justify-center text-xs text-blue-100/70"
                  >
                    Inside back cover
                  </div>
                </div>
              )}
            </div>
          ) : (
            currentPage && (
              <div className="fp-3d-stage flex flex-col items-center">
                <span
                  className={`mb-1 text-[10px] font-mono font-bold tracking-wider uppercase ${
                    isFrontSide(currentPage) ? 'text-pink-200' : 'text-blue-200/85'
                  }`}
                >
                  {getActivityBadge(currentPage)}
                </span>
                <div
                  key={`single-${currentPage.item.id}-${currentPage.pageNumber}`}
                  className={`fp-3d-book-frame ${
                    (currentPage.item.kind === 'story_text' && onOpenStoryEditor) || onEditActivePage
                      ? 'cursor-pointer'
                      : ''
                  }`}
                  title={
                    currentPage.item.kind === 'story_text'
                      ? 'Click page to open Full Story Editor'
                      : 'Click page to edit'
                  }
                >
                  <PageSheet
                    page={currentPage}
                    config={config}
                    metrics={metrics}
                    guides={guides}
                    widthPx={sheetWidthPx}
                    sequence={sequence}
                    isLastPage={isReservedBarcodeLeaf(currentPage)}
                    onRequestUpload={() => onTriggerPageUpload(currentPage.item.id)}
                    onClick={() => {
                      if (currentPage.item.kind === 'story_text' && onOpenStoryEditor) {
                        onOpenStoryEditor(currentPage.item.id);
                      } else if (onEditActivePage) {
                        onEditActivePage();
                      }
                    }}
                  />
                </div>
                {sequence.length > 1 && (
                  <span className="sm:hidden mt-1 text-[10px] text-blue-100/75">
                    Swipe left or right to flip pages
                  </span>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* Pinned Edit Action Bar — ALWAYS visible above the thumbnail strip with zero scrolling */}
      {sequence.length > 0 && currentPage && (
        <div className="shrink-0 px-3 sm:px-5 py-1.5 bg-slate-950/55 backdrop-blur-md border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] sm:text-[11px] text-blue-100/90 tabular-nums truncate max-w-full sm:max-w-[52%]">
            {describeSide(currentPage)}
          </span>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {viewMode === 'spread' && onOpenStoryEditor ? (
              <>
                {spreadPair.left?.item.kind === 'story_text' && (
                  <button
                    type="button"
                    onClick={() => onOpenStoryEditor(spreadPair.left!.item.id)}
                    className="fp-glow-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white rounded-md whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                    Edit p. {spreadPair.left.pageNumber}
                  </button>
                )}
                {spreadPair.right?.item.kind === 'story_text' && (
                  <button
                    type="button"
                    onClick={() => onOpenStoryEditor(spreadPair.right!.item.id)}
                    className="fp-glow-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white rounded-md whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3" aria-hidden="true" />
                    Edit p. {spreadPair.right.pageNumber}
                  </button>
                )}
              </>
            ) : (
              currentPage.item.kind === 'story_text' &&
              onOpenStoryEditor && (
                <button
                  type="button"
                  onClick={() => onOpenStoryEditor(currentPage.item.id)}
                  className="fp-glow-btn inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold text-white rounded-md whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  Open Full Story Editor
                </button>
              )
            )}

            {onEditActivePage && (
              <button
                type="button"
                onClick={onEditActivePage}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-white/14 hover:bg-white/24 border border-white/25 rounded-md shadow-xs transition-all whitespace-nowrap"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                Edit This Page
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Thumbnail Strip */}
      <div className="bg-white border-t border-slate-200 px-3 sm:px-5 py-2 flex items-center gap-2 sm:gap-2.5 overflow-x-auto shrink-0">
        {sequence.map((page, idx) => {
          const isSelected = idx === safeIndex;
          const front = isFrontSide(page);
          return (
            <button
              key={`${page.item.id}-${page.pageNumber}`}
              type="button"
              onClick={() => onSelectPageIndex(idx)}
              className="fp-3d-thumb flex flex-col items-center gap-0.5 shrink-0 group focus-visible:outline-none rounded-sm"
            >
              <PageSheet
                page={page}
                config={config}
                metrics={metrics}
                guides={{
                  bleed: false,
                  trim: false,
                  safeMargin: false,
                  gutter: guides.gutter,
                  tearOut: false,
                  dimensions: false,
                }}
                widthPx={42}
                compact
                sequence={sequence}
                isSelected={isSelected}
              />
              <span
                className={`font-mono text-[9.5px] tabular-nums whitespace-nowrap ${
                  isSelected
                    ? 'text-blue-700 font-bold'
                    : front
                    ? 'text-slate-700 group-hover:text-slate-900 font-medium'
                    : 'text-slate-400 group-hover:text-slate-700'
                }`}
              >
                {page.pageNumber} · {front ? 'FRONT' : 'BACK'}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onTriggerBulkUpload}
          className="w-11 h-14 rounded-xs border border-dashed border-slate-300 hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-800 text-slate-500 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors"
          title="Import images as pages"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[9px] font-semibold">Import</span>
        </button>

        <button
          type="button"
          onClick={onAddEmptyCutoutPage}
          className="w-11 h-14 rounded-xs border border-dashed border-slate-300 hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-800 text-slate-500 flex flex-col items-center justify-center gap-1 shrink-0 transition-colors"
          title={isCutoutMode ? 'Add blank cutout page' : 'Add blank text/story page'}
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[9px] font-semibold">{isCutoutMode ? 'Page' : 'Text'}</span>
        </button>
      </div>

      {/* Full-Screen Swipeable Book Viewer (Mobile / Tablet / Desktop) */}
      <FullscreenBookViewer
        open={isFullscreenOpen}
        config={config}
        metrics={metrics}
        sequence={sequence}
        selectedPageIndex={safeIndex}
        initialViewMode={viewMode}
        onSelectPageIndex={onSelectPageIndex}
        onChangeViewMode={setViewMode}
        onOpenStoryEditor={onOpenStoryEditor}
        onClose={() => setIsFullscreenOpen(false)}
      />
    </div>
  );
}
