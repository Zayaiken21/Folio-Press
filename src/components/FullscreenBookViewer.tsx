import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  Maximize2,
  RotateCcw,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  computeOptimalBookFit,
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

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 4.0;
const DOUBLE_TAP_ZOOM = 2.25;

function clampZoom(z: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) * 100) / 100;
}

function touchDistance(a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }): number {
  return Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
}

function touchMidpoint(
  a: { clientX: number; clientY: number },
  b: { clientX: number; clientY: number }
): { x: number; y: number } {
  return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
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
  const [committedZoom, setCommittedZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showGuides, setShowGuides] = useState(false);
  const [swipeDragX, setSwipeDragX] = useState(0);
  const [isGesturing, setIsGesturing] = useState(false);
  const [flipState, setFlipState] = useState<{ dir: 'next' | 'prev'; seq: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 960, h: 640 });

  const stageRef = useRef<HTMLDivElement>(null);
  const prevPageIndexRef = useRef<number>(selectedPageIndex);
  const touchSwipeRef = useRef<{ x: number; y: number; t: number; locked: 'x' | 'y' | null } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const touchPanRef = useRef<{
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const mousePanRef = useRef<{
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const lastTapRef = useRef<{ t: number; x: number; y: number }>({ t: 0, x: 0, y: 0 });

  // Always keep latest zoom/pan accessible inside native event listeners
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  // Reset viewer cleanly each time popup opens
  useEffect(() => {
    if (!open) return;
    setViewMode(initialViewMode);
    setZoom(1);
    setCommittedZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeDragX(0);
    setIsGesturing(false);
    setFlipState(null);
    prevPageIndexRef.current = selectedPageIndex;
  }, [open, initialViewMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trigger crisp 3D page-turn animation whenever moving forward or backward
  useEffect(() => {
    if (!open) return;
    const prev = prevPageIndexRef.current;
    if (prev !== selectedPageIndex) {
      const dir: 'next' | 'prev' = selectedPageIndex > prev ? 'next' : 'prev';
      setFlipState((s) => ({ dir, seq: (s?.seq ?? 0) + 1 }));
      prevPageIndexRef.current = selectedPageIndex;
    }
  }, [open, selectedPageIndex]);

  // Lock background page scroll while popup is open
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [open]);

  // Measure live stage so pages auto-fit HUGE & readable without needing to zoom
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        w: Math.max(260, el.clientWidth),
        h: Math.max(240, el.clientHeight),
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

  const isCompact = stageSize.w < 640;
  const optimalFit = useMemo(
    () =>
      computeOptimalBookFit({
        containerW: stageSize.w,
        containerH: stageSize.h,
        pageWIn: metrics.pdfWidth,
        pageHIn: metrics.pdfHeight,
        viewMode,
        reservedW: isCompact ? 8 : 96,
        reservedH: isCompact ? 8 : 16,
      }),
    [stageSize.w, stageSize.h, metrics.pdfWidth, metrics.pdfHeight, viewMode, isCompact]
  );

  const baseWidthPx = optimalFit.sheetWidthPx;
  const baseHeightPx = optimalFit.sheetHeightPx;
  const spineGapPx = optimalFit.spineGapPx;

  // Two-stage razor-sharp zoom:
  // While gesturing (pinching), scale smoothly on GPU at 60fps.
  // Once settled, re-render PageSheet at native higher widthPx (up to 2.5x) so text & SVGs stay vector-sharp!
  const renderZoom = Math.min(2.5, Math.max(1, committedZoom));
  const renderedWidthPx = Math.round(baseWidthPx * renderZoom);
  const renderedHeightPx = Math.round(baseHeightPx * renderZoom);
  const visualScale = zoom / renderZoom;
  const contentW = viewMode === 'spread' ? baseWidthPx * 2 + spineGapPx : baseWidthPx;
  const contentH = baseHeightPx;

  const clampPan = useCallback(
    (x: number, y: number, z: number) => {
      if (z <= 1.01) return { x: 0, y: 0 };
      const maxX = Math.max(120, ((contentW * z - stageSize.w) / 2) + 120);
      const maxY = Math.max(120, ((contentH * z - stageSize.h) / 2) + 120);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [contentW, contentH, stageSize.w, stageSize.h]
  );

  const applyZoom = useCallback(
    (nextZoom: number, resetPanIfFit = true) => {
      const clamped = clampZoom(nextZoom);
      setZoom(clamped);
      setCommittedZoom(clamped);
      if (clamped <= 1.02 && resetPanIfFit) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, clamped));
      }
    },
    [clampPan]
  );

  const handleResetView = useCallback(() => {
    setZoom(1);
    setCommittedZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeDragX(0);
  }, []);

  const handleSetViewMode = useCallback(
    (mode: 'single' | 'spread') => {
      setViewMode(mode);
      setZoom(1);
      setCommittedZoom(1);
      setPan({ x: 0, y: 0 });
      onChangeViewMode?.(mode);
    },
    [onChangeViewMode]
  );

  const canStepPrev = safeIndex > 0 && sequence.length > 0;
  const canStepNext =
    sequence.length > 0 &&
    (viewMode === 'single'
      ? safeIndex < sequence.length - 1
      : spreadPair.right
      ? sequence.findIndex((p) => p.pageNumber === spreadPair.right!.pageNumber) < sequence.length - 1
      : safeIndex < sequence.length - 1);

  const handleStep = useCallback(
    (dir: -1 | 1) => {
      if (sequence.length === 0) return;
      setPan({ x: 0, y: 0 });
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
    },
    [onSelectPageIndex, safeIndex, sequence, spreadPair.left, spreadPair.right, viewMode]
  );

  const toggleZoomAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (zoomRef.current > 1.15) {
        handleResetView();
        return;
      }
      const el = stageRef.current;
      const targetZoom = DOUBLE_TAP_ZOOM;
      if (!el) {
        applyZoom(targetZoom);
        return;
      }
      const rect = el.getBoundingClientRect();
      const ox = clientX - (rect.left + rect.width / 2);
      const oy = clientY - (rect.top + rect.height / 2);
      const nextPan = clampPan(-ox * (targetZoom - 1), -oy * (targetZoom - 1), targetZoom);
      setZoom(targetZoom);
      setPan(nextPan);
    },
    [applyZoom, clampPan, handleResetView]
  );

  // Keyboard shortcuts (Escape, arrows, S for Single/Spread, + / - / 0 for zoom)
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
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom(zoomRef.current + 0.25);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoom(zoomRef.current - 0.25);
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetView();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, handleStep, config.readingDirection, handleSetViewMode, viewMode, applyZoom, handleResetView]);

  // Native non-passive touch & wheel listeners so pinch-zoom and trackpad zoom never fight the browser
  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;

    const onNativeTouchMove = (e: globalThis.TouchEvent) => {
      if (e.touches.length >= 2 || pinchRef.current || touchPanRef.current || touchSwipeRef.current?.locked === 'x') {
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      // Ctrl/Cmd + wheel or trackpad pinch zooms toward the pointer!
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const nextZoom = clampZoom(zoomRef.current * factor);
        if (nextZoom <= 1.02) {
          setZoom(nextZoom);
          setPan({ x: 0, y: 0 });
          return;
        }
        const rect = el.getBoundingClientRect();
        const ox = e.clientX - (rect.left + rect.width / 2);
        const oy = e.clientY - (rect.top + rect.height / 2);
        const ratio = nextZoom / Math.max(0.01, zoomRef.current);
        const nextPan = clampPan(
          panRef.current.x * ratio - ox * (ratio - 1),
          panRef.current.y * ratio - oy * (ratio - 1),
          nextZoom
        );
        setZoom(nextZoom);
        setPan(nextPan);
        return;
      }

      // Plain wheel pans freely when zoomed in
      if (zoomRef.current > 1.02) {
        e.preventDefault();
        setPan((prev) => clampPan(prev.x - e.deltaX, prev.y - e.deltaY, zoomRef.current));
      }
    };

    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
      el.removeEventListener('wheel', onWheel);
    };
  }, [open, clampPan]);

  // Global mouse-up cleanup for smooth desktop drag-panning
  useEffect(() => {
    if (!open) return;
    const onMouseMove = (e: globalThis.MouseEvent) => {
      const drag = mousePanRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setPan(clampPan(drag.startPanX + dx, drag.startPanY + dy, zoomRef.current));
    };
    const onMouseUp = () => {
      if (!mousePanRef.current) return;
      mousePanRef.current = null;
      setIsGesturing(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [open, clampPan]);

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      // Begin smooth two-finger pinch-to-zoom!
      touchSwipeRef.current = null;
      touchPanRef.current = null;
      setSwipeOffsetX(0);
      const a = e.touches[0];
      const b = e.touches[1];
      const mid = touchMidpoint(a, b);
      pinchRef.current = {
        startDist: Math.max(12, touchDistance(a, b)),
        startZoom: zoomRef.current,
        startMidX: mid.x,
        startMidY: mid.y,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
      };
      setIsGesturing(true);
      return;
    }

    if (e.touches.length !== 1) return;
    const t = e.touches[0];

    // Check double-tap for quick zoom toggle on mobile
    const now = Date.now();
    const dtTap = now - lastTapRef.current.t;
    const distTap = Math.hypot(t.clientX - lastTapRef.current.x, t.clientY - lastTapRef.current.y);
    if (dtTap > 40 && dtTap < 280 && distTap < 36) {
      lastTapRef.current = { t: 0, x: 0, y: 0 };
      touchSwipeRef.current = null;
      touchPanRef.current = null;
      toggleZoomAtPoint(t.clientX, t.clientY);
      return;
    }
    lastTapRef.current = { t: now, x: t.clientX, y: t.clientY };

    // When zoomed in, 1 finger pans smoothly anywhere on the page
    if (zoomRef.current > 1.04) {
      touchSwipeRef.current = null;
      touchPanRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
      };
      setIsGesturing(true);
      return;
    }

    // At Fit zoom, 1 finger horizontally swipes pages
    if (sequence.length <= 1) return;
    touchPanRef.current = null;
    touchSwipeRef.current = { x: t.clientX, y: t.clientY, t: now, locked: null };
    setIsGesturing(false);
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    // Active 2-finger pinch zoom
    const pinch = pinchRef.current;
    if (pinch && e.touches.length === 2) {
      const a = e.touches[0];
      const b = e.touches[1];
      const dist = Math.max(12, touchDistance(a, b));
      const mid = touchMidpoint(a, b);
      const nextZoom = clampZoom(pinch.startZoom * (dist / pinch.startDist));

      if (nextZoom <= 1.02) {
        setZoom(nextZoom);
        setPan({ x: 0, y: 0 });
        return;
      }

      const el = stageRef.current;
      const rect = el?.getBoundingClientRect();
      const centerX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const centerY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const ox = pinch.startMidX - centerX;
      const oy = pinch.startMidY - centerY;
      const ratio = nextZoom / Math.max(0.01, pinch.startZoom);
      const panX = pinch.startPanX * ratio - ox * (ratio - 1) + (mid.x - pinch.startMidX);
      const panY = pinch.startPanY * ratio - oy * (ratio - 1) + (mid.y - pinch.startMidY);
      setZoom(nextZoom);
      setPan(clampPan(panX, panY, nextZoom));
      return;
    }

    // Active 1-finger pan while zoomed in
    const panDrag = touchPanRef.current;
    if (panDrag && e.touches.length === 1) {
      const t = e.touches[0];
      setPan(
        clampPan(
          panDrag.startPanX + (t.clientX - panDrag.startX),
          panDrag.startPanY + (t.clientY - panDrag.startY),
          zoomRef.current
        )
      );
      return;
    }

    // Active 1-finger page swipe at Fit zoom
    const start = touchSwipeRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (start.locked === null) {
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      start.locked = Math.abs(dx) >= Math.abs(dy) * 0.75 ? 'x' : 'y';
    }
    if (start.locked !== 'x') return;

    setIsGesturing(true);
    const pullBlockedStart =
      !canStepPrev && (config.readingDirection === 'ltr' ? dx > 0 : dx < 0);
    const pullBlockedEnd =
      !canStepNext && (config.readingDirection === 'ltr' ? dx < 0 : dx > 0);
    const damped =
      pullBlockedStart || pullBlockedEnd
        ? dx * 0.16
        : Math.max(-180, Math.min(180, dx));
    setSwipeDragX(damped);
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    // Transition gracefully if one finger lifts while still zoomed in after pinching
    if (pinchRef.current && e.touches.length === 1) {
      pinchRef.current = null;
      setCommittedZoom(zoomRef.current);
      if (zoomRef.current > 1.04) {
        const t = e.touches[0];
        touchPanRef.current = {
          startX: t.clientX,
          startY: t.clientY,
          startPanX: panRef.current.x,
          startPanY: panRef.current.y,
        };
        return;
      }
      setIsGesturing(false);
      return;
    }

    if (pinchRef.current) {
      pinchRef.current = null;
      setIsGesturing(false);
      if (zoomRef.current < 1.04 && zoomRef.current > 0.94) {
        setZoom(1);
        setCommittedZoom(1);
        setPan({ x: 0, y: 0 });
      } else {
        setCommittedZoom(zoomRef.current);
      }
      return;
    }

    if (touchPanRef.current) {
      touchPanRef.current = null;
      setIsGesturing(false);
      return;
    }

    const start = touchSwipeRef.current;
    touchSwipeRef.current = null;
    if (!start || start.locked !== 'x') {
      setIsGesturing(false);
      setSwipeDragX(0);
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? start.x;
    const dx = endX - start.x;
    const dt = Math.max(1, Date.now() - start.t);
    const velocity = Math.abs(dx) / dt;
    const triggered = Math.abs(dx) >= 40 || (Math.abs(dx) >= 18 && velocity >= 0.28);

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

    setIsGesturing(false);
    setSwipeDragX(0);
  };

  const handleTouchCancel = () => {
    pinchRef.current = null;
    touchPanRef.current = null;
    touchSwipeRef.current = null;
    setIsGesturing(false);
    setSwipeDragX(0);
  };

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || zoomRef.current <= 1.04) return;
    e.preventDefault();
    mousePanRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panRef.current.x,
      startPanY: panRef.current.y,
    };
    setIsGesturing(true);
  };

  const handleDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    toggleZoomAtPoint(e.clientX, e.clientY);
  };

  if (!open || typeof document === 'undefined') return null;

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

  const isZoomed = zoom > 1.04;
  const zoomLabel = Math.abs(zoom - 1) < 0.02 ? 'Fit' : `${Math.round(zoom * 100)}%`;

  const popup = (
    <div
      className="fixed inset-0 z-[100] h-dvh w-screen fp-fullscreen-bg flex flex-col overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen book viewer popup"
    >
      {/* Top Popup Header */}
      <header className="relative z-20 shrink-0 px-2.5 sm:px-5 py-2 bg-slate-950/75 backdrop-blur-lg border-b border-white/15 flex items-center justify-between gap-2">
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

          {/* Toggle print guides (defaults OFF for clean reading) */}
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-label={showGuides ? 'Hide KDP margin guides' : 'Show KDP margin guides'}
            title={showGuides ? 'Hide KDP margin guides' : 'Show KDP margin guides'}
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
              showGuides
                ? 'bg-pink-500/35 border-pink-300/60 text-white'
                : 'bg-white/10 border-white/15 text-blue-100 hover:bg-white/20'
            }`}
          >
            {showGuides ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
            <span className="hidden sm:inline">Guides</span>
          </button>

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

      {/* Main Full-Screen Pinch / Zoom / Swipe / Pan Book Stage */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        className={`relative flex-1 min-h-0 flex items-center justify-center overflow-hidden touch-none ${
          isZoomed ? (isGesturing ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        {/* Left Navigation Button (Desktop / Tablet) */}
        <button
          type="button"
          aria-label="Previous page"
          onClick={(e) => {
            e.stopPropagation();
            handleStep(-1);
          }}
          disabled={!canStepPrev}
          className="hidden sm:flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-slate-950/65 hover:bg-slate-900/95 border border-white/25 text-white shadow-xl backdrop-blur-md disabled:opacity-25 disabled:pointer-events-none transition-all cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Smooth Pinch-Zoomable / Pannable / 3D-Flippable Book Surface (screen NEVER moves on swipe!) */}
        <div
          className={`flex items-center justify-center origin-center ${
            isGesturing ? '' : 'transition-transform duration-180 ease-out'
          }`}
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${visualScale})`,
            willChange: isGesturing || isZoomed ? 'transform' : undefined,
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
            <div
              key={`fs-spread-${spreadPair.left?.pageNumber ?? 'x'}-${spreadPair.right?.pageNumber ?? 'x'}-${flipState?.seq ?? 0}`}
              style={{
                transform:
                  isGesturing && swipeDragX !== 0
                    ? `perspective(2200px) rotateY(${Math.max(-18, Math.min(18, -swipeDragX * 0.12))}deg) scale(${Math.max(0.96, 1 - Math.abs(swipeDragX) * 0.00025)})`
                    : undefined,
                transition: isGesturing ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={`inline-flex items-stretch shadow-[0_24px_70px_rgba(0,0,0,0.65)] rounded-xs ${
                !isGesturing && flipState
                  ? flipState.dir === 'next'
                    ? 'fp-spread-flip-next'
                    : 'fp-spread-flip-prev'
                  : ''
              }`}
            >
              {spreadPair.left ? (
                <div
                  key={`fs-l-${spreadPair.left.item.id}-${spreadPair.left.pageNumber}`}
                  className="relative"
                >
                  <PageSheet
                    page={spreadPair.left}
                    config={config}
                    metrics={metrics}
                    guides={guides}
                    widthPx={renderedWidthPx}
                    sequence={sequence}
                    isLastPage={isReservedBarcodeLeaf(spreadPair.left)}
                    onClick={() => {
                      if (isZoomed) return;
                      const idx = sequence.findIndex(
                        (p) => p.pageNumber === spreadPair.left!.pageNumber
                      );
                      if (idx >= 0) onSelectPageIndex(idx);
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-[10%] max-w-[32px] bg-gradient-to-l from-slate-900/15 via-slate-900/5 to-transparent"
                  />
                </div>
              ) : (
                <div
                  style={{ width: renderedWidthPx, height: renderedHeightPx }}
                  className="bg-white/8 border border-dashed border-white/25 flex items-center justify-center text-xs text-blue-100/70"
                >
                  Inside front cover
                </div>
              )}

              <div
                aria-hidden="true"
                style={{ width: Math.max(2, Math.round(spineGapPx * renderZoom)) }}
                className="self-stretch bg-gradient-to-b from-slate-300/70 via-pink-200/80 to-slate-300/70 shrink-0"
              />

              {spreadPair.right ? (
                <div
                  key={`fs-r-${spreadPair.right.item.id}-${spreadPair.right.pageNumber}`}
                  className="relative"
                >
                  <PageSheet
                    page={spreadPair.right}
                    config={config}
                    metrics={metrics}
                    guides={guides}
                    widthPx={renderedWidthPx}
                    sequence={sequence}
                    isLastPage={isReservedBarcodeLeaf(spreadPair.right)}
                    onClick={() => {
                      if (isZoomed) return;
                      const idx = sequence.findIndex(
                        (p) => p.pageNumber === spreadPair.right!.pageNumber
                      );
                      if (idx >= 0) onSelectPageIndex(idx);
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-[10%] max-w-[32px] bg-gradient-to-r from-slate-900/15 via-slate-900/5 to-transparent"
                  />
                </div>
              ) : (
                <div
                  style={{ width: renderedWidthPx, height: renderedHeightPx }}
                  className="bg-white/8 border border-dashed border-white/25 flex items-center justify-center text-xs text-blue-100/70"
                >
                  Inside back cover
                </div>
              )}
            </div>
          ) : (
            currentPage && (
              <div
                key={`fs-s-${currentPage.item.id}-${currentPage.pageNumber}-${flipState?.seq ?? 0}`}
                style={{
                  transform:
                    isGesturing && swipeDragX !== 0
                      ? `perspective(1800px) rotateY(${Math.max(-24, Math.min(24, -swipeDragX * 0.16))}deg) scale(${Math.max(0.95, 1 - Math.abs(swipeDragX) * 0.0003)})`
                      : undefined,
                  transformOrigin: swipeDragX < 0 ? 'left center' : swipeDragX > 0 ? 'right center' : 'center center',
                  transition: isGesturing ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={`shadow-[0_24px_70px_rgba(0,0,0,0.65)] ${
                  !isGesturing && flipState
                    ? flipState.dir === 'next'
                      ? 'fp-page-flip-next'
                      : 'fp-page-flip-prev'
                    : ''
                }`}
              >
                <PageSheet
                  page={currentPage}
                  config={config}
                  metrics={metrics}
                  guides={guides}
                  widthPx={renderedWidthPx}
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
          onClick={(e) => {
            e.stopPropagation();
            handleStep(1);
          }}
          disabled={!canStepNext}
          className="hidden sm:flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-slate-950/65 hover:bg-slate-900/95 border border-white/25 text-white shadow-xl backdrop-blur-md disabled:opacity-25 disabled:pointer-events-none transition-all cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Subtle Zoom Status Toast (only shown when zoomed in) */}
        {isZoomed && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleResetView();
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-pink-300/45 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-pink-300" aria-hidden="true" />
            <span className="font-mono tabular-nums">{Math.round(zoom * 100)}%</span>
            <span className="text-blue-100/80">· Reset to Fit</span>
          </button>
        )}
      </div>

      {/* Bottom Popup Footer — Page Navigation + Full Zoom Controls on ALL devices */}
      <footer className="relative z-20 shrink-0 px-2.5 sm:px-5 py-2 bg-slate-950/80 backdrop-blur-lg border-t border-white/15 flex flex-col gap-1.5">
        {sequence.length > 1 && (
          <div className="sm:hidden flex items-center gap-2 px-1">
            <input
              type="range"
              aria-label="Jump to page"
              min={0}
              max={sequence.length - 1}
              value={safeIndex}
              onChange={(e) => {
                setPan({ x: 0, y: 0 });
                onSelectPageIndex(Number(e.target.value));
              }}
              className="w-full accent-pink-400"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            disabled={!canStepPrev}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-md disabled:opacity-30 transition-colors shrink-0"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {/* Desktop / Tablet Scrubber + Status */}
          <div className="hidden sm:flex flex-1 min-w-0 max-w-md flex-col items-center gap-0.5">
            {sequence.length > 1 && (
              <input
                type="range"
                aria-label="Jump to page"
                min={0}
                max={sequence.length - 1}
                value={safeIndex}
                onChange={(e) => {
                  setPan({ x: 0, y: 0 });
                  onSelectPageIndex(Number(e.target.value));
                }}
                className="w-full accent-pink-400"
              />
            )}
            <div className="flex items-center gap-2 text-[10.5px] font-mono text-blue-100/80 tabular-nums">
              <span>{pageLabel}</span>
              {currentPage && (
                <>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span>
                    {isPageOnFrontSide(currentPage.side, config.readingDirection) ? 'FRONT' : 'BACK'}
                  </span>
                </>
              )}
              <span className="hidden lg:inline text-white/30" aria-hidden="true">·</span>
              <span className="hidden lg:inline font-sans text-blue-100/65">
                {isZoomed ? 'Drag to pan · Double-click to fit' : 'Ctrl+Scroll or double-click to zoom'}
              </span>
            </div>
          </div>

          {/* Universal Zoom Controls (visible on BOTH mobile AND computer!) */}
          <div className="inline-flex items-center gap-1 px-1 py-0.5 rounded-md bg-white/10 border border-white/20 shrink-0">
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out (-)"
              disabled={zoom <= MIN_ZOOM}
              onClick={() => applyZoom(zoom - 0.25)}
              className="p-1.5 rounded text-blue-100 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <input
              type="range"
              aria-label="Zoom level"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => applyZoom(Number(e.target.value))}
              className="hidden md:block w-24 accent-pink-400 mx-1"
            />

            <button
              type="button"
              onClick={handleResetView}
              title="Reset zoom to Auto-Fit (0)"
              className="min-w-[44px] px-1.5 py-1 text-[11px] font-mono font-semibold text-white hover:text-pink-200 tabular-nums text-center rounded hover:bg-white/10 transition-colors"
            >
              {zoomLabel}
            </button>

            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in (+)"
              disabled={zoom >= MAX_ZOOM}
              onClick={() => applyZoom(zoom + 0.25)}
              className="p-1.5 rounded text-blue-100 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors"
            >
              <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleStep(1)}
            disabled={!canStepNext}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white bg-white/12 hover:bg-white/22 border border-white/20 rounded-md disabled:opacity-30 transition-colors shrink-0"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="sm:hidden text-center text-[10px] font-mono text-blue-100/75 tabular-nums">
          {pageLabel} · {isZoomed ? 'Drag to pan · Double-tap Fit' : 'Swipe to flip · Pinch or + to zoom'}
        </p>
      </footer>
    </div>
  );

  return createPortal(popup, document.body);
}
