import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlignCenterHorizontal,
  Download,
  ImagePlus,
  Move,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GUTTER_TABLE,
  computeKdpMetrics,
  getAvailablePapers,
  getAvailableTrims,
  getMaxPages,
  getMinPages,
  getTrimPreset,
  type BookConfig,
  type CoverDesignerState,
  type CoverElementLayout,
  type CoverImageLayer,
  type FontFamilyId,
  type KdpMetrics,
} from '../lib/kdpSpecs';
import { FONT_FAMILY_OPTIONS, getCssFontFamily } from '../lib/bookModel';
import { InfoTip } from './InfoTip';
import { KdpBarcodePreview } from './KdpBarcodePreview';

type LayerKey = keyof CoverDesignerState;
type PanelSide = 'front' | 'back';

interface CoverAndSpecsViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  renderedPageCount: number;
  frontImageUrl?: string;
  backImageUrl?: string;
  backHeading?: string;
  backText?: string;
  isExporting?: boolean;
  onUploadCoverImage?: () => void;
  onUploadBackCoverImage?: () => void;
  onDropCoverImageFile?: (side: PanelSide, file: File) => void;
  onRemoveCoverImage?: (side: PanelSide) => void;
  onUpdateCoverDesigner?: (next: CoverDesignerState) => void;
  onDownloadCoverPdf?: () => void;
  onUpdateConfig: (patch: Partial<BookConfig>) => void;
}

const DEFAULT_LAYOUTS: {
  frontImage: CoverImageLayer;
  frontTitle: CoverElementLayout;
  frontSubtitle: CoverElementLayout;
  frontAuthor: CoverElementLayout;
  backImage: CoverImageLayer;
  backHeading: CoverElementLayout;
  backText: CoverElementLayout;
} = {
  frontImage: { x: 50, y: 50, scale: 1, fit: 'cover' },
  frontTitle: { x: 50, y: 15, scale: 1 },
  frontSubtitle: { x: 50, y: 24, scale: 1 },
  frontAuthor: { x: 50, y: 90, scale: 1 },
  backImage: { x: 50, y: 50, scale: 1, fit: 'cover' },
  backHeading: { x: 50, y: 28, scale: 1 },
  backText: { x: 50, y: 48, scale: 1 },
};

const LAYER_META: Array<{ key: LayerKey; label: string; side: PanelSide; isImage?: boolean }> = [
  { key: 'frontImage', label: 'Front Image', side: 'front', isImage: true },
  { key: 'frontTitle', label: 'Title', side: 'front' },
  { key: 'frontSubtitle', label: 'Subtitle', side: 'front' },
  { key: 'frontAuthor', label: 'Author', side: 'front' },
  { key: 'backImage', label: 'Back Image', side: 'back', isImage: true },
  { key: 'backHeading', label: 'Back Heading', side: 'back' },
  { key: 'backText', label: 'Back Text', side: 'back' },
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function CoverAndSpecsView({
  config,
  metrics,
  renderedPageCount,
  frontImageUrl,
  backImageUrl,
  backHeading,
  backText,
  isExporting = false,
  onUploadCoverImage,
  onUploadBackCoverImage,
  onDropCoverImageFile,
  onRemoveCoverImage,
  onUpdateCoverDesigner,
  onDownloadCoverPdf,
  onUpdateConfig,
}: CoverAndSpecsViewProps) {
  const isCutoutMode = config.formatType === 'kids_cutout';
  const wrapRef = useRef<HTMLDivElement>(null);
  const backPanelRef = useRef<HTMLDivElement>(null);
  const frontPanelRef = useRef<HTMLDivElement>(null);

  const [wrapWidthPx, setWrapWidthPx] = useState<number>(896);
  const [selectedLayer, setSelectedLayer] = useState<LayerKey>('frontTitle');
  const [draggingKey, setDraggingKey] = useState<LayerKey | null>(null);
  const [fileDropSide, setFileDropSide] = useState<PanelSide | null>(null);

  const dragStateRef = useRef<{
    key: LayerKey;
    side: PanelSide;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    panelRect: DOMRect;
  } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setWrapWidthPx(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const design = config.coverDesigner ?? {};
  const pxPerIn = wrapWidthPx / metrics.coverWrapWidth;
  const panelW = metrics.trimWidth + metrics.boardOverhang;
  const contentH = metrics.coverWrapHeight - metrics.coverBleedOrWrap * 2;
  const ptToPx = (pt: number) => (pt / 72) * pxPerIn;

  // Keep back-cover text safely above Amazon KDP's 2.0" × 1.2" barcode keep-out zone
  const backHeadingMaxY = clamp(((contentH - 1.9) / contentH) * 100, 40, 82);
  const backTextMaxY = clamp(((contentH - 2.15) / contentH) * 100, 45, 78);

  const frontImgLayer: CoverImageLayer = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.frontImage, ...design.frontImage }),
    [design.frontImage]
  );
  const backImgLayer: CoverImageLayer = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.backImage, ...design.backImage }),
    [design.backImage]
  );
  const frontTitleLayout: CoverElementLayout = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.frontTitle, ...design.frontTitle }),
    [design.frontTitle]
  );
  const frontSubtitleLayout: CoverElementLayout = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.frontSubtitle, ...design.frontSubtitle }),
    [design.frontSubtitle]
  );
  const frontAuthorLayout: CoverElementLayout = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.frontAuthor, ...design.frontAuthor }),
    [design.frontAuthor]
  );
  const backHeadingLayout: CoverElementLayout = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.backHeading, ...design.backHeading }),
    [design.backHeading]
  );
  const backTextLayout: CoverElementLayout = useMemo(
    () => ({ ...DEFAULT_LAYOUTS.backText, ...design.backText }),
    [design.backText]
  );

  const resolvedFrontUrl =
    frontImgLayer.url === '' ? undefined : frontImgLayer.url ?? frontImageUrl;
  const resolvedBackUrl =
    backImgLayer.url === '' ? undefined : backImgLayer.url ?? backImageUrl;
  const hasFrontImg = Boolean(resolvedFrontUrl);
  const hasBackImg = Boolean(resolvedBackUrl);

  const effectiveBackHeading = (config.aboutBookHeading ?? backHeading ?? 'About This Book').trim();
  const effectiveBackText = (config.aboutBookText ?? backText ?? '').trim();
  const showAbout = Boolean(config.showAboutThisBook) && Boolean(effectiveBackText);
  const resolvedBackHeading = showAbout ? effectiveBackHeading : '';
  const resolvedBackText = showAbout ? effectiveBackText : '';
  const coverFontCss = getCssFontFamily(config.coverFontFamily ?? 'serif');

  const patchLayer = (key: LayerKey, patch: Partial<CoverImageLayer>) => {
    if (!onUpdateCoverDesigner) return;
    if (key === 'frontImage') {
      onUpdateCoverDesigner({
        ...design,
        frontImage: { ...frontImgLayer, ...patch },
      });
    } else if (key === 'backImage') {
      onUpdateCoverDesigner({
        ...design,
        backImage: { ...backImgLayer, ...patch },
      });
    } else {
      const current =
        key === 'frontTitle'
          ? frontTitleLayout
          : key === 'frontSubtitle'
          ? frontSubtitleLayout
          : key === 'frontAuthor'
          ? frontAuthorLayout
          : key === 'backHeading'
          ? backHeadingLayout
          : backTextLayout;
      onUpdateCoverDesigner({
        ...design,
        [key]: { ...current, x: patch.x ?? current.x, y: patch.y ?? current.y, scale: patch.scale ?? current.scale },
      });
    }
  };

  const getLayerLayout = (key: LayerKey): CoverElementLayout & { fit?: 'cover' | 'contain' } => {
    switch (key) {
      case 'frontImage':
        return frontImgLayer;
      case 'backImage':
        return backImgLayer;
      case 'frontTitle':
        return frontTitleLayout;
      case 'frontSubtitle':
        return frontSubtitleLayout;
      case 'frontAuthor':
        return frontAuthorLayout;
      case 'backHeading':
        return backHeadingLayout;
      case 'backText':
        return backTextLayout;
    }
  };

  const handleStartDrag = (
    e: ReactPointerEvent<HTMLElement>,
    key: LayerKey,
    side: PanelSide
  ) => {
    if (!onUpdateCoverDesigner) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const panelEl = side === 'front' ? frontPanelRef.current : backPanelRef.current;
    if (!panelEl) return;

    e.stopPropagation();
    const cur = getLayerLayout(key);
    setSelectedLayer(key);
    setDraggingKey(key);
    dragStateRef.current = {
      key,
      side,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: cur.x,
      startY: cur.y,
      panelRect: panelEl.getBoundingClientRect(),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: ReactPointerEvent<HTMLElement>) => {
    const st = dragStateRef.current;
    if (!st || e.pointerId !== st.pointerId) return;
    e.stopPropagation();
    const dxPct = ((e.clientX - st.startClientX) / Math.max(1, st.panelRect.width)) * 100;
    const dyPct = ((e.clientY - st.startClientY) / Math.max(1, st.panelRect.height)) * 100;

    const isImage = st.key === 'frontImage' || st.key === 'backImage';
    const nextX = isImage
      ? clamp(st.startX + dxPct, -25, 125)
      : clamp(st.startX + dxPct, 12, 88);
    const maxY = isImage
      ? 125
      : st.key === 'backHeading'
      ? backHeadingMaxY
      : st.key === 'backText'
      ? backTextMaxY
      : 94;
    const minY = isImage ? -25 : 6;
    const nextY = clamp(st.startY + dyPct, minY, maxY);

    patchLayer(st.key, { x: round2(nextX), y: round2(nextY) });
  };

  const handleEndDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const st = dragStateRef.current;
    if (!st || e.pointerId !== st.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer may already be released
    }
    dragStateRef.current = null;
    setDraggingKey(null);
  };

  const handlePanelDragOver = (side: PanelSide, e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (fileDropSide !== side) setFileDropSide(side);
  };

  const handlePanelDragLeave = (side: PanelSide, e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (fileDropSide === side) setFileDropSide(null);
  };

  const handlePanelDrop = (side: PanelSide, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setFileDropSide(null);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file && onDropCoverImageFile) {
      onDropCoverImageFile(side, file);
      setSelectedLayer(side === 'front' ? 'frontImage' : 'backImage');
    }
  };

  const handleCenterSelected = () => {
    const def = DEFAULT_LAYOUTS[selectedLayer];
    patchLayer(selectedLayer, { x: 50, y: def.y });
  };

  const handleResetLayout = () => {
    if (!onUpdateCoverDesigner) return;
    onUpdateCoverDesigner({
      frontImage: {
        ...DEFAULT_LAYOUTS.frontImage,
        ...(design.frontImage?.url !== undefined ? { url: design.frontImage.url } : {}),
      },
      frontTitle: { ...DEFAULT_LAYOUTS.frontTitle },
      frontSubtitle: { ...DEFAULT_LAYOUTS.frontSubtitle },
      frontAuthor: { ...DEFAULT_LAYOUTS.frontAuthor },
      backImage: {
        ...DEFAULT_LAYOUTS.backImage,
        ...(design.backImage?.url !== undefined ? { url: design.backImage.url } : {}),
      },
      backHeading: { ...DEFAULT_LAYOUTS.backHeading },
      backText: { ...DEFAULT_LAYOUTS.backText },
    });
  };

  const activeLayerMeta = LAYER_META.find((l) => l.key === selectedLayer) ?? LAYER_META[0];
  const activeLayout = getLayerLayout(selectedLayer);
  const activeHasImage =
    selectedLayer === 'frontImage' ? hasFrontImg : selectedLayer === 'backImage' ? hasBackImg : false;

  const pbTrims = getAvailableTrims('paperback');
  const pbTrimId = pbTrims.some((t) => t.id === config.trimId) ? config.trimId : '8.5x11';
  const pbPapers = getAvailablePapers('paperback', pbTrimId);
  const pbPaper = pbPapers.includes(config.paperType) ? config.paperType : pbPapers[0];
  const pbMin = getMinPages('paperback', pbPaper);
  const pbMax = getMaxPages('paperback', pbPaper, pbTrimId, config.customTrimWidth, config.customTrimHeight);
  const pbMetrics = computeKdpMetrics(
    {
      ...config,
      binding: 'paperback',
      trimId: pbTrimId,
      paperType: pbPaper,
      targetPageCount: Math.min(pbMax, Math.max(pbMin, config.targetPageCount)),
    },
    renderedPageCount
  );

  const hcTrims = getAvailableTrims('hardcover');
  const hcTrimId = hcTrims.some((t) => t.id === config.trimId)
    ? config.trimId
    : config.trimId === '8.5x11' || config.trimId === '8x10' || config.trimId === '8.27x11.69' || config.trimId === 'custom'
    ? '8.25x11'
    : config.trimId === '8.5x8.5' || config.trimId === '8.25x8.25' || config.trimId === '7.5x9.25' || config.trimId === '7.44x9.69'
    ? '7x10'
    : config.trimId === '5x8' || config.trimId === '5.06x7.81' || config.trimId === '5.25x8'
    ? '5.5x8.5'
    : '6x9';
  const hcPapers = getAvailablePapers('hardcover', hcTrimId);
  const hcPaper = hcPapers.includes(config.paperType)
    ? config.paperType
    : config.paperType === 'standard_color'
    ? 'premium_color'
    : 'white_bw';
  const hcMin = getMinPages('hardcover', hcPaper);
  const hcMax = getMaxPages('hardcover', hcPaper, hcTrimId);
  const hcMetrics = computeKdpMetrics(
    {
      ...config,
      binding: 'hardcover',
      trimId: hcTrimId,
      paperType: hcPaper,
      targetPageCount: Math.min(hcMax, Math.max(hcMin, config.targetPageCount)),
    },
    renderedPageCount
  );

  const handleSwitchBinding = (mode: 'paperback' | 'hardcover') => {
    if (mode === config.binding) return;
    if (mode === 'hardcover') {
      onUpdateConfig({
        binding: 'hardcover',
        trimId: hcTrimId,
        paperType: hcPaper,
        targetPageCount: Math.min(hcMax, Math.max(hcMin, config.targetPageCount)),
      });
    } else {
      onUpdateConfig({
        binding: 'paperback',
        trimId: pbTrimId,
        paperType: pbPaper,
        targetPageCount: Math.min(pbMax, Math.max(pbMin, config.targetPageCount)),
      });
    }
  };

  const totalW = metrics.coverWrapWidth;
  const wrapPct = (metrics.coverBleedOrWrap / totalW) * 100;
  const hingePct = (metrics.hingeWidth / totalW) * 100;
  const panelPct = (panelW / totalW) * 100;
  const spinePct = (metrics.spineWidth / totalW) * 100;
  const heightWrapPct = (metrics.coverBleedOrWrap / metrics.coverWrapHeight) * 100;

  const frontTitleFontPx = ptToPx(Math.min(34, Math.max(16, panelW * 3.2)) * frontTitleLayout.scale);
  const frontSubFontPx = ptToPx(12.5 * frontSubtitleLayout.scale);
  const frontAuthorFontPx = ptToPx(14 * frontAuthorLayout.scale);
  const backHeadFontPx = ptToPx(14 * backHeadingLayout.scale);
  const backTextFontPx = ptToPx(11.5 * backTextLayout.scale);

  return (
    <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-10">
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            Cover Wrap &amp; KDP Spec Sheet
            <InfoTip
              title="What is a Cover Wrap?"
              description="Amazon KDP prints your back cover, spine, and front cover as one flat image wrapped around the book. Hardcover adds extra folding flap space (0.591 in) and hinge creases."
            />
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Auto-calculated for your{' '}
            <strong className="font-semibold text-slate-900">{metrics.pageCount}-page</strong>{' '}
            {config.binding === 'hardcover' ? 'Hardcover Case Laminate' : 'Paperback'} ·{' '}
            <span className="capitalize">{config.coverFinish}</span> finish ·{' '}
            {config.readingDirection === 'ltr' ? 'Left-to-Right' : 'Right-to-Left'}.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md shrink-0">
          {(['paperback', 'hardcover'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => handleSwitchBinding(mode)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                config.binding === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode === 'paperback' ? 'Paperback' : 'Hardcover'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Interactive Drag-and-Drop Cover Wrap Designer */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center">
            Full Cover Wrap Designer
            <InfoTip
              title="Drag & Drop Front and Back Covers"
              description="Drag any title, text block, or image inside the Front or Back Cover to position it, or drop an image file directly onto either cover. Full-size images fill the entire cover panel and export identically to your KDP Cover Wrap PDF."
            />
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-mono text-xs text-slate-700 tabular-nums">
              {metrics.coverWrapWidth.toFixed(3)} × {metrics.coverWrapHeight.toFixed(3)} in
              {' · '}
              Spine: {metrics.spineWidth.toFixed(3)} in
            </p>
            {onUploadBackCoverImage && (
              <button
                type="button"
                onClick={onUploadBackCoverImage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                Back Art
              </button>
            )}
            {onUploadCoverImage && (
              <button
                type="button"
                onClick={onUploadCoverImage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Front Art
              </button>
            )}
            {onDownloadCoverPdf && (
              <button
                type="button"
                disabled={isExporting}
                onClick={onDownloadCoverPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 rounded-md whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Cover Wrap PDF
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-6 md:p-8 space-y-5">
          {/* Interactive Cover Wrap Canvas (exact 1:1 with exportKdpCoverWrapPdf) */}
          <div className="overflow-x-auto pb-1">
            <div
              ref={wrapRef}
              style={{
                aspectRatio: `${metrics.coverWrapWidth} / ${metrics.coverWrapHeight}`,
              }}
              className="w-full min-w-[540px] max-w-4xl mx-auto relative bleed-hatch border border-red-400 overflow-hidden select-none"
            >
              <div
                style={{
                  top: `${heightWrapPct}%`,
                  bottom: `${heightWrapPct}%`,
                  left: `${wrapPct}%`,
                  right: `${wrapPct}%`,
                }}
                className="absolute flex"
              >
                {/* BACK COVER PANEL (draggable words + full-size image + file drop) */}
                <div
                  ref={backPanelRef}
                  style={{ width: `${(panelPct / (100 - wrapPct * 2)) * 100}%` }}
                  onDragOver={(e) => handlePanelDragOver('back', e)}
                  onDragLeave={(e) => handlePanelDragLeave('back', e)}
                  onDrop={(e) => handlePanelDrop('back', e)}
                  onPointerDown={(e) => {
                    if (hasBackImg) handleStartDrag(e, 'backImage', 'back');
                    else setSelectedLayer('backImage');
                  }}
                  onPointerMove={handleDragMove}
                  onPointerUp={handleEndDrag}
                  onPointerCancel={handleEndDrag}
                  className={`min-w-0 relative bg-white border border-dashed overflow-visible touch-none ${
                    fileDropSide === 'back'
                      ? 'border-blue-600 ring-2 ring-inset ring-blue-500/70'
                      : selectedLayer === 'backImage' && hasBackImg
                      ? 'border-blue-600'
                      : 'border-sky-600'
                  } ${hasBackImg ? 'cursor-grab active:cursor-grabbing' : ''}`}
                >
                  {/* Full-bleed Back Cover Image (extends into outer/top/bottom bleed — exact 1:1 with pdfExport.ts) */}
                  {hasBackImg && (
                    <div
                      style={{
                        position: 'absolute',
                        left: `-${(metrics.coverBleedOrWrap / panelW) * 100}%`,
                        right: 0,
                        top: `-${(metrics.coverBleedOrWrap / contentH) * 100}%`,
                        bottom: `-${(metrics.coverBleedOrWrap / contentH) * 100}%`,
                        overflow: 'hidden',
                        pointerEvents: 'none',
                      }}
                    >
                      <img
                        src={resolvedBackUrl}
                        alt="Back cover artwork"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={{
                          position: 'absolute',
                          left: `${backImgLayer.x}%`,
                          top: `${backImgLayer.y}%`,
                          width: '100%',
                          height: '100%',
                          objectFit: backImgLayer.fit,
                          transform: `translate(-50%, -50%) scale(${backImgLayer.scale})`,
                          transformOrigin: 'center center',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>
                  )}

                  {/* Subtle blended frame ONLY when no full-size image is placed */}
                  {!hasBackImg && (
                    <div
                      style={{
                        top: `${(0.375 / contentH) * 100}%`,
                        bottom: `${(1.65 / contentH) * 100}%`,
                        left: `${(0.375 / panelW) * 100}%`,
                        right: `${(0.375 / panelW) * 100}%`,
                      }}
                      className="absolute border border-slate-200 rounded-xs pointer-events-none"
                    >
                      <span className="absolute top-1.5 inset-x-0 text-center text-[8.5px] font-mono font-bold uppercase tracking-wider text-slate-400">
                        Back Cover · Drop Image
                      </span>
                    </div>
                  )}

                  {/* Draggable Back Heading */}
                  {resolvedBackHeading && (
                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'backHeading', 'back')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${backHeadingLayout.x}%`,
                        top: `${backHeadingLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        maxWidth: `${((panelW - 0.9) / panelW) * 100}%`,
                      }}
                      className={`absolute z-10 cursor-move touch-none text-center ${
                        selectedLayer === 'backHeading'
                          ? 'ring-2 ring-blue-600 ring-offset-1 rounded'
                          : 'hover:ring-1 hover:ring-blue-400/80 rounded'
                      }`}
                    >
                      <p
                        style={{
                          fontSize: `${backHeadFontPx}px`,
                          lineHeight: 1.25,
                          letterSpacing: '0.14em',
                          fontFamily: coverFontCss,
                          padding: hasBackImg ? `${ptToPx(8)}px ${ptToPx(16)}px` : '2px 4px',
                        }}
                        className={`font-bold uppercase text-slate-900 whitespace-nowrap ${
                          hasBackImg ? 'bg-white/88 backdrop-blur-[1px] rounded' : ''
                        }`}
                      >
                        {resolvedBackHeading}
                      </p>
                    </div>
                  )}

                  {/* Draggable Back Body / Dedication */}
                  {resolvedBackText && (
                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'backText', 'back')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${backTextLayout.x}%`,
                        top: `${backTextLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        width: `${(Math.min(panelW - 1.2, 5.2) / panelW) * 100}%`,
                      }}
                      className={`absolute z-10 cursor-move touch-none text-center ${
                        selectedLayer === 'backText'
                          ? 'ring-2 ring-blue-600 ring-offset-1 rounded'
                          : 'hover:ring-1 hover:ring-blue-400/80 rounded'
                      }`}
                    >
                      <p
                        style={{
                          fontSize: `${backTextFontPx}px`,
                          lineHeight: 1.44,
                          fontFamily: coverFontCss,
                          padding: hasBackImg ? `${ptToPx(9)}px ${ptToPx(17)}px` : '2px 4px',
                        }}
                        className={`text-slate-800 whitespace-pre-wrap break-words ${
                          hasBackImg ? 'bg-white/88 backdrop-blur-[1px] rounded' : ''
                        }`}
                      >
                        {resolvedBackText}
                      </p>
                    </div>
                  )}

                  {/* Exact official Amazon KDP 2.0" × 1.2" ISBN barcode (0.25" from spine & bottom trim — preview only, blank white in PDF) */}
                  <div
                    style={{
                      width: `${(2.0 / panelW) * 100}%`,
                      height: `${(1.2 / contentH) * 100}%`,
                      bottom: `${(0.25 / contentH) * 100}%`,
                      ...(config.readingDirection === 'ltr'
                        ? { right: `${(0.25 / panelW) * 100}%` }
                        : { left: `${(0.25 / panelW) * 100}%` }),
                    }}
                    className="absolute z-30 pointer-events-none"
                  >
                    <span
                      className={`hidden sm:block absolute -top-3.5 font-mono text-[7px] font-semibold text-amber-800 bg-white/90 px-1 rounded-xs whitespace-nowrap ${
                        config.readingDirection === 'ltr' ? 'right-0' : 'left-0'
                      }`}
                    >
                      2.0×1.2&quot; · 0.25&quot; margin
                    </span>
                    <KdpBarcodePreview variant="isbn" className="w-full h-full" />
                  </div>

                  {fileDropSide === 'back' && (
                    <div className="absolute inset-0 z-40 bg-blue-700/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                      <span className="px-3 py-1.5 rounded bg-blue-700 text-white text-xs font-semibold shadow-sm">
                        Drop image on Back Cover
                      </span>
                    </div>
                  )}
                </div>

                {hingePct > 0 && (
                  <div
                    style={{ width: `${(hingePct / (100 - wrapPct * 2)) * 100}%` }}
                    className="bg-amber-50 border-y border-dashed border-amber-500 shrink-0"
                  />
                )}

                {/* SPINE (non-draggable per KDP spec — text only on 80+ pp) */}
                <div
                  style={{ width: `${(spinePct / (100 - wrapPct * 2)) * 100}%` }}
                  className="min-w-[4px] bg-blue-50 border-y border-x border-blue-700/60 flex items-center justify-center overflow-hidden shrink-0"
                >
                  <span className="-rotate-90 font-mono text-[9px] font-semibold text-blue-800 whitespace-nowrap tabular-nums">
                    {metrics.spineWidth >= 0.45 ? `${metrics.spineWidth.toFixed(3)}"` : ''}
                  </span>
                </div>

                {hingePct > 0 && (
                  <div
                    style={{ width: `${(hingePct / (100 - wrapPct * 2)) * 100}%` }}
                    className="bg-amber-50 border-y border-dashed border-amber-500 shrink-0"
                  />
                )}

                {/* FRONT COVER PANEL (draggable words + full-size image + file drop) */}
                <div
                  ref={frontPanelRef}
                  style={{ width: `${(panelPct / (100 - wrapPct * 2)) * 100}%` }}
                  onDragOver={(e) => handlePanelDragOver('front', e)}
                  onDragLeave={(e) => handlePanelDragLeave('front', e)}
                  onDrop={(e) => handlePanelDrop('front', e)}
                  onPointerDown={(e) => {
                    if (hasFrontImg) handleStartDrag(e, 'frontImage', 'front');
                    else setSelectedLayer('frontImage');
                  }}
                  onPointerMove={handleDragMove}
                  onPointerUp={handleEndDrag}
                  onPointerCancel={handleEndDrag}
                  className={`min-w-0 relative bg-white border border-dashed overflow-visible touch-none ${
                    fileDropSide === 'front'
                      ? 'border-blue-600 ring-2 ring-inset ring-blue-500/70'
                      : selectedLayer === 'frontImage' && hasFrontImg
                      ? 'border-blue-600'
                      : 'border-sky-600'
                  } ${hasFrontImg ? 'cursor-grab active:cursor-grabbing' : ''}`}
                >
                  {/* Full-bleed Front Cover Image (extends into outer/top/bottom bleed — exact 1:1 with pdfExport.ts) */}
                  {hasFrontImg && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: `-${(metrics.coverBleedOrWrap / panelW) * 100}%`,
                        top: `-${(metrics.coverBleedOrWrap / contentH) * 100}%`,
                        bottom: `-${(metrics.coverBleedOrWrap / contentH) * 100}%`,
                        overflow: 'hidden',
                        pointerEvents: 'none',
                      }}
                    >
                      <img
                        src={resolvedFrontUrl}
                        alt={config.title || 'Front cover artwork'}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={{
                          position: 'absolute',
                          left: `${frontImgLayer.x}%`,
                          top: `${frontImgLayer.y}%`,
                          width: '100%',
                          height: '100%',
                          objectFit: frontImgLayer.fit,
                          transform: `translate(-50%, -50%) scale(${frontImgLayer.scale})`,
                          transformOrigin: 'center center',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>
                  )}

                  {/* Subtle blended frame ONLY when no full-size image is placed */}
                  {!hasFrontImg && (
                    <div
                      style={{
                        top: `${(0.375 / contentH) * 100}%`,
                        bottom: `${(0.375 / contentH) * 100}%`,
                        left: `${(0.375 / panelW) * 100}%`,
                        right: `${(0.375 / panelW) * 100}%`,
                      }}
                      className="absolute border border-slate-200 rounded-xs flex flex-col items-center justify-center pointer-events-none"
                    >
                      <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-blue-700/80">
                        Front Cover · Drop Image
                      </span>
                      <span className="font-mono text-[8.5px] text-slate-400 mt-1 tabular-nums">
                        {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
                      </span>
                    </div>
                  )}

                  {/* Draggable Front Title */}
                  <div
                    onPointerDown={(e) => handleStartDrag(e, 'frontTitle', 'front')}
                    onPointerMove={handleDragMove}
                    onPointerUp={handleEndDrag}
                    onPointerCancel={handleEndDrag}
                    style={{
                      left: `${frontTitleLayout.x}%`,
                      top: `${frontTitleLayout.y}%`,
                      transform: 'translate(-50%, -50%)',
                      maxWidth: `${((panelW - 0.9) / panelW) * 100}%`,
                    }}
                    className={`absolute z-10 cursor-move touch-none text-center ${
                      selectedLayer === 'frontTitle'
                        ? 'ring-2 ring-blue-600 ring-offset-1 rounded'
                        : 'hover:ring-1 hover:ring-blue-400/80 rounded'
                    }`}
                  >
                    <p
                      style={{
                        fontSize: `${frontTitleFontPx}px`,
                        lineHeight: 1.2,
                        fontFamily: coverFontCss,
                        padding: hasFrontImg ? `${ptToPx(8)}px ${ptToPx(17)}px` : '2px 4px',
                      }}
                      className={`font-bold text-slate-900 break-words ${
                        hasFrontImg ? 'bg-white/88 backdrop-blur-[1px] rounded' : ''
                      }`}
                    >
                      {config.title || 'My Book'}
                    </p>
                  </div>

                  {/* Draggable Front Subtitle */}
                  {config.subtitle?.trim() && (
                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'frontSubtitle', 'front')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${frontSubtitleLayout.x}%`,
                        top: `${frontSubtitleLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        maxWidth: `${((panelW - 1.1) / panelW) * 100}%`,
                      }}
                      className={`absolute z-10 cursor-move touch-none text-center ${
                        selectedLayer === 'frontSubtitle'
                          ? 'ring-2 ring-blue-600 ring-offset-1 rounded'
                          : 'hover:ring-1 hover:ring-blue-400/80 rounded'
                      }`}
                    >
                      <p
                        style={{
                          fontSize: `${frontSubFontPx}px`,
                          lineHeight: 1.3,
                          fontFamily: coverFontCss,
                          padding: hasFrontImg ? `${ptToPx(7)}px ${ptToPx(15)}px` : '2px 4px',
                        }}
                        className={`italic text-slate-700 break-words ${
                          hasFrontImg ? 'bg-white/88 backdrop-blur-[1px] rounded' : ''
                        }`}
                      >
                        {config.subtitle.trim()}
                      </p>
                    </div>
                  )}

                  {/* Draggable Front Author */}
                  {config.author?.trim() && (
                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'frontAuthor', 'front')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${frontAuthorLayout.x}%`,
                        top: `${frontAuthorLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        maxWidth: `${((panelW - 0.9) / panelW) * 100}%`,
                      }}
                      className={`absolute z-10 cursor-move touch-none text-center ${
                        selectedLayer === 'frontAuthor'
                          ? 'ring-2 ring-blue-600 ring-offset-1 rounded'
                          : 'hover:ring-1 hover:ring-blue-400/80 rounded'
                      }`}
                    >
                      <p
                        style={{
                          fontSize: `${frontAuthorFontPx}px`,
                          lineHeight: 1.25,
                          fontFamily: coverFontCss,
                          padding: hasFrontImg ? `${ptToPx(7)}px ${ptToPx(16)}px` : '2px 4px',
                        }}
                        className={`text-slate-900 whitespace-nowrap ${
                          hasFrontImg ? 'bg-white/88 backdrop-blur-[1px] rounded' : ''
                        }`}
                      >
                        {config.author.trim()}
                      </p>
                    </div>
                  )}

                  {fileDropSide === 'front' && (
                    <div className="absolute inset-0 z-40 bg-blue-700/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                      <span className="px-3 py-1.5 rounded bg-blue-700 text-white text-xs font-semibold shadow-sm">
                        Drop image on Front Cover
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Selected Layer Controls Bar */}
          {onUpdateCoverDesigner && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
                    <Move className="w-3.5 h-3.5" aria-hidden="true" />
                    Layer:
                  </span>
                  {LAYER_META.map((layer) => {
                    const isHidden =
                      (layer.key === 'frontSubtitle' && !config.subtitle?.trim()) ||
                      (layer.key === 'frontAuthor' && !config.author?.trim()) ||
                      (layer.key === 'backHeading' && !resolvedBackHeading) ||
                      (layer.key === 'backText' && !resolvedBackText);
                    if (isHidden) return null;
                    const active = selectedLayer === layer.key;
                    return (
                      <button
                        key={layer.key}
                        type="button"
                        onClick={() => setSelectedLayer(layer.key)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {layer.label}
                      </button>
                    );
                  })}
                </div>

                <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                  {draggingKey ? 'Dragging · ' : ''}X {Math.round(activeLayout.x)}% · Y{' '}
                  {Math.round(activeLayout.y)}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5">
                <label className="flex items-center gap-2 text-xs text-slate-700 shrink-0">
                  <span className="font-medium whitespace-nowrap">Scale</span>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    value={activeLayout.scale}
                    onChange={(e) =>
                      patchLayer(selectedLayer, { scale: Number(e.target.value) })
                    }
                    className="w-28 sm:w-36 accent-blue-700"
                  />
                  <span className="font-mono text-[11px] text-slate-800 w-10 text-right tabular-nums">
                    {Math.round(activeLayout.scale * 100)}%
                  </span>
                </label>

                {activeLayerMeta.isImage && (
                  <>
                    <div className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
                      {(['cover', 'contain'] as const).map((fitMode) => {
                        const isActive = (activeLayout.fit ?? 'cover') === fitMode;
                        return (
                          <button
                            key={fitMode}
                            type="button"
                            onClick={() => patchLayer(selectedLayer, { fit: fitMode })}
                            className={`px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {fitMode === 'cover' ? 'Fill Cover' : 'Fit Full Image'}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        activeLayerMeta.side === 'front'
                          ? onUploadCoverImage?.()
                          : onUploadBackCoverImage?.()
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded whitespace-nowrap"
                    >
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      {activeHasImage ? 'Replace Image' : 'Upload Image'}
                    </button>

                    {activeHasImage && onRemoveCoverImage && (
                      <button
                        type="button"
                        onClick={() => onRemoveCoverImage(activeLayerMeta.side)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded whitespace-nowrap"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </>
                )}

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 shrink-0">
                  <span className="font-medium whitespace-nowrap">Cover Font</span>
                  <select
                    aria-label="Cover font family"
                    value={config.coverFontFamily ?? 'serif'}
                    onChange={(e) =>
                      onUpdateConfig({ coverFontFamily: e.target.value as FontFamilyId })
                    }
                    className="h-7 px-2 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-800"
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={handleCenterSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded whitespace-nowrap"
                  >
                    <AlignCenterHorizontal className="w-3 h-3" aria-hidden="true" />
                    Center
                  </button>
                  <button
                    type="button"
                    onClick={handleResetLayout}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset Cover Layout
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                Front &amp; Back Covers are edited right here in Book Specs. Drag words or images inside either cover — or drop an image file directly onto the Front or Back Cover.
              </p>

              {/* Explicit Cover Size Lock + Optional Back Cover "About This Book" Editor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      About This Book (Back Cover)
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(config.showAboutThisBook)}
                        onChange={(e) => onUpdateConfig({ showAboutThisBook: e.target.checked })}
                        className="w-3.5 h-3.5 accent-blue-700 rounded"
                      />
                      Show on cover &amp; PDF
                    </label>
                  </div>
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Heading (e.g., About This Book)"
                      value={config.aboutBookHeading ?? 'About This Book'}
                      onChange={(e) => onUpdateConfig({ aboutBookHeading: e.target.value })}
                      className="w-full h-8 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded"
                    />
                    <textarea
                      rows={3}
                      placeholder="Write your back cover blurb here. It appears live on the Back Cover preview above AND in your real Cover Wrap PDF."
                      value={config.aboutBookText ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateConfig({
                          aboutBookText: val,
                          ...(val.trim() ? { showAboutThisBook: true } : {}),
                        });
                      }}
                      className="w-full p-2 text-xs bg-white border border-slate-300 rounded leading-relaxed"
                    />
                    <p className="text-[10.5px] text-slate-500">
                      {showAbout
                        ? 'Showing live on the Back Cover preview above and included in your Cover Wrap PDF.'
                        : 'Leave blank (or uncheck above) to keep your Back Cover clean with zero blurb.'}
                    </p>
                  </div>
                </div>

                <div className="bg-blue-50/50 border border-blue-200 rounded-md p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Locked KDP Cover Dimensions
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-900">
                      <input
                        type="checkbox"
                        checked={config.lockCoverSize ?? true}
                        onChange={(e) => onUpdateConfig({ lockCoverSize: e.target.checked })}
                        className="w-3.5 h-3.5 accent-blue-700 rounded"
                      />
                      Lock size
                    </label>
                  </div>
                  <p className="font-mono text-xs font-semibold text-blue-800 tabular-nums">
                    {metrics.coverWrapWidth.toFixed(3)}&quot; W × {metrics.coverWrapHeight.toFixed(3)}&quot; H
                  </p>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Trim {metrics.trimWidth}×{metrics.trimHeight}&quot; · {metrics.evenSpinePageCount} even pp · Spine {metrics.spineWidth.toFixed(3)}&quot;. Matches your downloaded Cover Wrap PDF down to 0.001&quot; — uploading cover artwork never changes these dimensions.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bleed-hatch border border-red-400 inline-block" />
              {config.binding === 'hardcover' ? 'Case wrap (0.591")' : 'Cover bleed (0.125")'}
              <InfoTip
                title={config.binding === 'hardcover' ? 'Case Laminate Wrap' : 'Cover Bleed'}
                description={
                  config.binding === 'hardcover'
                    ? 'Hardcover art folds 0.591 inches around the thick cardboard edges and is glued inside.'
                    : 'Paperback covers extend 0.125 inches past the edges so trimming leaves zero white slivers.'
                }
              />
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-blue-50 border border-blue-700/60 inline-block" />
              Spine ({metrics.spineWidth.toFixed(3)}&quot;)
              <InfoTip
                title="Spine Width"
                description="Calculated by multiplying your page count by your paper's exact thickness per sheet. Hardcover adds 0.189 in for board thickness."
              />
            </span>
            {config.binding === 'hardcover' && (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 bg-amber-50 border border-amber-500 inline-block" />
                Hinge crease (0.394&quot;)
                <InfoTip
                  title="Hardcover Hinge Crease"
                  description="The flexible bend between the spine and cover boards. Keep text out of this strip so letters don't warp when opened."
                />
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-white border border-dashed border-amber-500 inline-block" />
              KDP Barcode (2.0 × 1.2&quot; · Preview only)
              <InfoTip
                title="Amazon KDP Barcode Keep-Out Zone"
                description="Shown here so you can verify no art or text collides with it. Exported Cover Wrap and Manuscript PDFs automatically leave this exact space pure blank white so Amazon prints the real barcode cleanly."
              />
            </span>
          </div>
        </div>
      </section>

      {/* Exact Amazon KDP Print Sequence Map */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Exact Amazon KDP Print Order
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Amazon KDP prints your book using <strong>two separate PDF uploads</strong>: the outside Cover Wrap PDF and the inside Manuscript PDF.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
          {[
            { tag: 'BOOK SPECS · FRONT', title: 'Front Cover', note: 'Edited strictly here in Book Specs → Cover Wrap Front panel (full bleed).' },
            { tag: 'BOOK SPECS · BACK', title: 'Back Cover', note: 'Edited here with optional About This Book + fixed 2.0×1.2" barcode space.' },
            { tag: 'PDF p. 1 · FRONT', title: 'Interior Page 1', note: 'Right-hand page. Cutout books CAN place a cut line here!' },
            { tag: 'PDF p. 2 · BACK', title: 'Back Side Design', note: 'Keepsake pattern, custom image, or clean white bleed guard.' },
            { tag: 'PDF p. 3+ · MIX', title: 'Interior Content', note: 'Cutouts, coloring, or full formatted story chapters with images.' },
            { tag: 'FINAL LEAF', title: 'Reserved KDP Barcode', note: 'Dedicated blank end leaf so new backs never push the barcode.' },
          ].map((step) => (
            <div key={step.tag} className="bg-white border border-slate-200 rounded-md p-3 flex flex-col items-center">
              <span className="font-mono text-[9px] font-bold tracking-wider text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                {step.tag}
              </span>
              <p className="text-[11px] font-semibold text-slate-900 mt-2 leading-tight">
                {step.title}
              </p>
              <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                {step.note}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Side-by-Side Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Paperback vs Hardcover Comparison
          </h2>
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left py-2.5 px-4 font-semibold">Spec</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Paperback</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Hardcover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Trim Compared</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{getTrimPreset(pbTrimId).width} × {getTrimPreset(pbTrimId).height}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{getTrimPreset(hcTrimId).width} × {getTrimPreset(hcTrimId).height}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Min / Max Pages</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMin} – {pbMax}</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMin} – {hcMax}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Spine Text Rule</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">80+ pp</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">80+ pp</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">{isCutoutMode ? 'Cutout Area' : 'Live Safe Area'}</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">
                    {(isCutoutMode ? pbMetrics.tearOutFrameWidth : pbMetrics.safeWidth).toFixed(2)} × {(isCutoutMode ? pbMetrics.tearOutFrameHeight : pbMetrics.safeHeight).toFixed(2)}&quot;
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-900">
                    {(isCutoutMode ? hcMetrics.tearOutFrameWidth : hcMetrics.safeWidth).toFixed(2)} × {(isCutoutMode ? hcMetrics.tearOutFrameHeight : hcMetrics.safeHeight).toFixed(2)}&quot;
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Interior PDF</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.pdfWidth.toFixed(3)} × {pbMetrics.pdfHeight.toFixed(3)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.pdfWidth.toFixed(3)} × {hcMetrics.pdfHeight.toFixed(3)}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Spine Width</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.spineWidth.toFixed(3)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.spineWidth.toFixed(3)}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Cover Wrap</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.coverWrapWidth.toFixed(2)} × {pbMetrics.coverWrapHeight.toFixed(2)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.coverWrapWidth.toFixed(2)} × {hcMetrics.coverWrapHeight.toFixed(2)}&quot;</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed">
            Paperback offers 16 standard trims (including A4) plus custom sizes (4–8.5&quot; × 6–11.69&quot;); Standard Color requires 72–600 pages (unavailable on A4). Hardcover Case Laminate is strictly limited to 5 trims (5.5×8.5, 6×9, 6.14×9.21, 7×10, 8.25×11) with White, Cream, or Premium Color paper.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center">
            Official KDP Inside Gutter Table
            <InfoTip
              title="Inside Gutter Rule"
              description="Amazon KDP sets the minimum space along the glued spine edge based strictly on your total page count so thick books stay readable when opened flat."
            />
          </h2>
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left py-2.5 px-4 font-semibold">Page Count</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Min Gutter</th>
                  {isCutoutMode && (
                    <th className="text-right py-2.5 px-4 font-semibold">With +{config.tearOutClearance.toFixed(2)}&quot; Cut</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                {GUTTER_TABLE.map((row) => {
                  const active = metrics.pageCount >= row.min && metrics.pageCount <= row.max;
                  return (
                    <tr
                      key={row.label}
                      className={active ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-slate-800'}
                    >
                      <td className="py-2.5 px-4 font-sans">
                        {row.label}
                        {active ? ' (active)' : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right">{row.gutter.toFixed(3)}&quot;</td>
                      {isCutoutMode && (
                        <td className="py-2.5 px-4 text-right">
                          {(row.gutter + config.tearOutClearance).toFixed(3)}&quot;
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
