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
  AlignCenterVertical,
  ArrowLeftRight,
  Check,
  Copy,
  Crosshair,
  Download,
  GripHorizontal,
  ImagePlus,
  Move,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  GUTTER_TABLE,
  computeCoverGeometry,
  computeCoverImageBox,
  computeKdpMetrics,
  getFallbackTrimForBinding,
  getMaxPages,
  getMinPages,
  getTrimPreset,
  resolveCompatibleBookConfig,
  type BookConfig,
  type CoverDesignerState,
  type CoverElementLayout,
  type CoverImageLayer,
  type CoverSpineState,
  type CoverTextBackdropStyle,
  type KdpMetrics,
  type OverlayImageItem,
} from '../lib/kdpSpecs';
import { formatAuthorByline, getCssFontFamily } from '../lib/bookModel';
import {
  COVER_BACKDROP_OPTIONS,
  SPINE_BG_SWATCHES,
  SPINE_LUXURY_PRESETS,
  SPINE_STYLE_OPTIONS,
  SPINE_TEXT_SWATCHES,
  buildSpineBackgroundCss,
  computeSpineFontSizesPt,
  getCoverBackdropMeta,
  getCoverTextPlateCss,
  getSpineDisplayParts,
  isHorizontalSpineStyle,
  resolveCoverBackdrop,
  resolveSpineConfig,
  sampleCoverEdgeGradient,
  sampleCoverPaletteForSpine,
} from '../lib/coverStyle';
import { FontFamilySelect } from './FontFamilySelect';
import { InfoTip } from './InfoTip';
import { KdpBarcodePreview } from './KdpBarcodePreview';
import { OverlayImagesPanel } from './OverlayImagesPanel';

type LayerKey =
  | Exclude<keyof CoverDesignerState, 'textBackdrop' | 'spine' | 'frontExtraImages' | 'backExtraImages'>
  | 'spine';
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
  onUploadExtraCoverImage?: (side: PanelSide) => void;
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

const LAYER_META: Array<{ key: LayerKey; label: string; side: PanelSide; isImage?: boolean; isSpine?: boolean }> = [
  { key: 'frontImage', label: 'Front Image', side: 'front', isImage: true },
  { key: 'frontTitle', label: 'Title', side: 'front' },
  { key: 'frontSubtitle', label: 'Subtitle', side: 'front' },
  { key: 'frontAuthor', label: 'Author', side: 'front' },
  { key: 'spine', label: 'Spine', side: 'front', isSpine: true },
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
  onUploadExtraCoverImage,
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
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [linkAboutLayers, setLinkAboutLayers] = useState<boolean>(true);
  const [snapAxis, setSnapAxis] = useState<{ side: PanelSide; x: boolean; y: boolean } | null>(null);
  const [zoomPct, setZoomPct] = useState<number | null>(null); // null = Fit to container width (shows Back + Spine + Front on mobile!)
  const [copiedSpecKey, setCopiedSpecKey] = useState<string | null>(null);
  const [imgDims, setImgDims] = useState<{
    back?: { w: number; h: number };
    front?: { w: number; h: number };
  }>({});
  const [selectedExtraCover, setSelectedExtraCover] = useState<{ side: PanelSide; id: string } | null>(null);
  const dragExtraRef = useRef<{
    side: PanelSide;
    id: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopySpec = (key: string, value: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedSpecKey(key);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedSpecKey(null), 1600);
  };

  const toPx300 = (inVal: number) => Math.round(inVal * 300);
  const fmtPxPair = (w: number, h: number) =>
    `${toPx300(w).toLocaleString()} × ${toPx300(h).toLocaleString()} px`;
  const fmtInPair = (w: number, h: number) => `${w.toFixed(3)} × ${h.toFixed(3)}"`;

  const dragStateRef = useRef<{
    key: LayerKey;
    side: PanelSide;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    partnerStartX?: number;
    partnerStartY?: number;
    panelRect: DOMRect;
  } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setWrapWidthPx(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const design = config.coverDesigner ?? {};
  const geom = useMemo(
    () => computeCoverGeometry(config, metrics),
    [config.binding, config.readingDirection, metrics]
  );
  const {
    wrapW,
    wrapH,
    bleedWrap,
    hinge,
    spineW,
    panelW,
    contentY,
    contentH,
    backX,
    leftHingeX,
    spineX,
    rightHingeX,
    frontX,
    safePadX,
    safePadY,
    barcodeW,
    barcodeH,
    barcodeX,
    barcodeY,
  } = geom;

  const toXPct = (inVal: number) => (inVal / wrapW) * 100;
  const toYPct = (inVal: number) => (inVal / wrapH) * 100;

  const pxPerIn = wrapWidthPx / wrapW;
  const ptToPx = (pt: number) => (pt / 72) * pxPerIn;

  // Keep back-cover text safely above Amazon KDP's 2.0" × 1.2" barcode keep-out zone
  const backSafeTopPct = (safePadY / contentH) * 100;
  const backHeadingMaxY = clamp(((contentH - (barcodeH + 0.65)) / contentH) * 100, 35, 82);
  const backTextMaxY = clamp(((contentH - (barcodeH + 0.85)) / contentH) * 100, 40, 78);
  const frontSafeTopPct = clamp((safePadY / contentH) * 100, 4, 20);
  const frontSafeBottomPct = clamp(((contentH - safePadY) / contentH) * 100, 80, 96);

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
  const hasRealBackText = Boolean(effectiveBackText);
  const showAbout = Boolean(config.showAboutThisBook) && hasRealBackText;
  const showAboutOnCanvas = Boolean(config.showAboutThisBook);
  const isAboutPlaceholder = showAboutOnCanvas && !hasRealBackText;
  const resolvedBackHeading = showAboutOnCanvas ? effectiveBackHeading || 'About This Book' : '';
  const resolvedBackText = showAboutOnCanvas ? effectiveBackText : '';
  const coverFontCss = getCssFontFamily(config.coverFontFamily ?? 'serif');
  const backdropStyleId = resolveCoverBackdrop(design.textBackdrop);
  const backdropMeta = getCoverBackdropMeta(backdropStyleId);
  const spineCfg = resolveSpineConfig(config);
  const spineFontCss = getCssFontFamily(spineCfg.fontFamily);
  const spineParts = getSpineDisplayParts(config);
  const spineBgCss = buildSpineBackgroundCss(spineCfg);
  const spineFontSizes = useMemo(
    () => computeSpineFontSizesPt(spineW, spineCfg.textScale),
    [spineW, spineCfg.textScale]
  );
  const spineTitlePx = ptToPx(spineFontSizes.titlePt);
  const spineAuthorPx = ptToPx(spineFontSizes.authorPt);
  const spineIsHorizontal = isHorizontalSpineStyle(spineCfg.style);
  const spinePhysicallyFits =
    spineW >= 0.24 &&
    (metrics.evenSpinePageCount >= 79 || (config.binding === 'hardcover' && spineW >= 0.3));
  const spineTextAllowed = spineCfg.showText !== false && spinePhysicallyFits;
  const plateScale = clamp(pxPerIn / 72, 0.35, 1.35);
  const backHeadPlateCss = getCoverTextPlateCss(backdropStyleId, hasBackImg, plateScale, false);
  const backBodyPlateCss = getCoverTextPlateCss(backdropStyleId, hasBackImg, plateScale, true);
  const frontTitlePlateCss = getCoverTextPlateCss(backdropStyleId, hasFrontImg, plateScale * 1.1, false);
  const frontSubPlateCss = getCoverTextPlateCss(backdropStyleId, hasFrontImg, plateScale * 0.9, false);
  const frontAuthorPlateCss = getCoverTextPlateCss(backdropStyleId, hasFrontImg, plateScale * 0.95, false);

  const patchSpine = (patch: Partial<CoverSpineState>) => {
    if (!onUpdateCoverDesigner) return;
    onUpdateCoverDesigner({
      ...design,
      spine: { ...design.spine, ...patch },
    });
  };

  const lastAutoSpineKeyRef = useRef<string>('');
  const patchSpineRef = useRef(patchSpine);
  patchSpineRef.current = patchSpine;

  // Automatically re-blend spine Left/Middle/Right from front & back cover art whenever Auto Cover is active
  useEffect(() => {
    if (spineCfg.style !== 'cover_match') {
      lastAutoSpineKeyRef.current = '';
      return;
    }
    if (!resolvedFrontUrl && !resolvedBackUrl) return;
    const key = `${resolvedFrontUrl ?? ''}|${resolvedBackUrl ?? ''}`;
    if (lastAutoSpineKeyRef.current === key) return;
    lastAutoSpineKeyRef.current = key;
    let cancelled = false;
    void sampleCoverPaletteForSpine(resolvedFrontUrl, resolvedBackUrl).then((sampled) => {
      if (cancelled || !sampled) return;
      patchSpineRef.current({
        style: 'cover_match',
        leftColor: sampled.leftColor,
        middleColor: sampled.middleColor,
        rightColor: sampled.rightColor,
        bgColor: sampled.bgColor,
        bgColorEnd: sampled.bgColorEnd,
        accentColor: sampled.accentColor,
        textColor: sampled.textColor,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [spineCfg.style, resolvedFrontUrl, resolvedBackUrl]);

  const handleAutoMatchSpineColors = async (enableAutoMode = false) => {
    if (!resolvedFrontUrl && !resolvedBackUrl) return;
    const sampled = await sampleCoverPaletteForSpine(resolvedFrontUrl, resolvedBackUrl);
    if (sampled) {
      lastAutoSpineKeyRef.current = `${resolvedFrontUrl ?? ''}|${resolvedBackUrl ?? ''}`;
      patchSpine({
        style: enableAutoMode ? 'cover_match' : spineCfg.style === 'solid' ? 'tri_blend' : spineCfg.style,
        leftColor: sampled.leftColor,
        middleColor: sampled.middleColor,
        rightColor: sampled.rightColor,
        bgColor: sampled.bgColor,
        bgColorEnd: sampled.bgColorEnd,
        accentColor: sampled.accentColor,
        textColor: sampled.textColor,
      });
      return;
    }
    const fallbackUrl = resolvedFrontUrl || resolvedBackUrl;
    if (!fallbackUrl) return;
    const edge = await sampleCoverEdgeGradient(fallbackUrl, resolvedFrontUrl ? 'left' : 'right');
    if (edge) {
      patchSpine({
        style: spineCfg.style === 'solid' ? 'silk' : spineCfg.style,
        bgColor: edge.top,
        bgColorEnd: edge.bottom,
        textColor: edge.textColor,
      });
    }
  };

  const patchLayer = (key: LayerKey, patch: Partial<CoverImageLayer>) => {
    if (!onUpdateCoverDesigner || key === 'spine') return;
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
      case 'spine':
        return { x: 50, y: 50, scale: spineCfg.textScale };
    }
  };

  const getLayerBounds = (key: LayerKey) => {
    const isImage = key === 'frontImage' || key === 'backImage';
    const safeMinX = clamp(((safePadX + 0.35) / panelW) * 100, 8, 25);
    const safeMaxX = 100 - safeMinX;
    const minX = isImage ? -25 : safeMinX;
    const maxX = isImage ? 125 : safeMaxX;
    const maxY = isImage
      ? 125
      : key === 'backHeading'
      ? backHeadingMaxY
      : key === 'backText'
      ? backTextMaxY
      : frontSafeBottomPct - 2;
    const minY = isImage
      ? -25
      : key === 'backHeading' || key === 'backText'
      ? backSafeTopPct + 3
      : frontSafeTopPct + 3;
    return { minX, maxX, minY, maxY, isImage };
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
    const partnerLayout =
      linkAboutLayers && key === 'backHeading'
        ? backTextLayout
        : linkAboutLayers && key === 'backText'
        ? backHeadingLayout
        : null;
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
      partnerStartX: partnerLayout?.x,
      partnerStartY: partnerLayout?.y,
      panelRect: panelEl.getBoundingClientRect(),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: ReactPointerEvent<HTMLElement>) => {
    const st = dragStateRef.current;
    if (!st || e.pointerId !== st.pointerId || !onUpdateCoverDesigner) return;
    e.stopPropagation();
    const dxPct = ((e.clientX - st.startClientX) / Math.max(1, st.panelRect.width)) * 100;
    const dyPct = ((e.clientY - st.startClientY) / Math.max(1, st.panelRect.height)) * 100;

    const bounds = getLayerBounds(st.key);
    let nextX = clamp(st.startX + dxPct, bounds.minX, bounds.maxX);
    let nextY = clamp(st.startY + dyPct, bounds.minY, bounds.maxY);

    // Subtle magnet snap to horizontal & vertical axis centers while dragging
    const snappedX = Math.abs(nextX - 50) <= 1.4;
    const snappedY = Math.abs(nextY - 50) <= 1.4;
    if (snappedX) nextX = 50;
    if (snappedY) nextY = clamp(50, bounds.minY, bounds.maxY);
    setSnapAxis({ side: st.side, x: snappedX, y: snappedY });

    const isLinkedAbout =
      linkAboutLayers &&
      (st.key === 'backHeading' || st.key === 'backText') &&
      st.partnerStartX !== undefined &&
      st.partnerStartY !== undefined;

    if (isLinkedAbout) {
      const partnerKey: LayerKey = st.key === 'backHeading' ? 'backText' : 'backHeading';
      const pBounds = getLayerBounds(partnerKey);
      const appliedDx = nextX - st.startX;
      const appliedDy = nextY - st.startY;
      const pNextX = clamp((st.partnerStartX ?? 50) + appliedDx, pBounds.minX, pBounds.maxX);
      const pNextY = clamp((st.partnerStartY ?? 48) + appliedDy, pBounds.minY, pBounds.maxY);
      const curSelf = st.key === 'backHeading' ? backHeadingLayout : backTextLayout;
      const curPartner = partnerKey === 'backHeading' ? backHeadingLayout : backTextLayout;
      onUpdateCoverDesigner({
        ...design,
        [st.key]: { ...curSelf, x: round2(nextX), y: round2(nextY) },
        [partnerKey]: { ...curPartner, x: round2(pNextX), y: round2(pNextY) },
      });
      return;
    }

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
    setSnapAxis(null);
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

  const applyAxisCenter = (mode: 'x' | 'y' | 'both') => {
    if (!onUpdateCoverDesigner) return;
    const bounds = getLayerBounds(selectedLayer);
    const cur = getLayerLayout(selectedLayer);
    const targetX = mode === 'y' ? cur.x : 50;
    const targetY = mode === 'x' ? cur.y : clamp(50, bounds.minY, bounds.maxY);

    const isLinkedAbout =
      linkAboutLayers &&
      (selectedLayer === 'backHeading' || selectedLayer === 'backText') &&
      showAboutOnCanvas;

    if (isLinkedAbout) {
      const partnerKey: LayerKey = selectedLayer === 'backHeading' ? 'backText' : 'backHeading';
      const pBounds = getLayerBounds(partnerKey);
      const curSelf = selectedLayer === 'backHeading' ? backHeadingLayout : backTextLayout;
      const curPartner = partnerKey === 'backHeading' ? backHeadingLayout : backTextLayout;
      const dy = targetY - curSelf.y;
      onUpdateCoverDesigner({
        ...design,
        [selectedLayer]: { ...curSelf, x: round2(targetX), y: round2(targetY) },
        [partnerKey]: {
          ...curPartner,
          x: mode === 'y' ? curPartner.x : 50,
          y: mode === 'x' ? curPartner.y : round2(clamp(curPartner.y + dy, pBounds.minY, pBounds.maxY)),
        },
      });
      return;
    }

    patchLayer(selectedLayer, { x: round2(targetX), y: round2(targetY) });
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
      ...(design.textBackdrop ? { textBackdrop: design.textBackdrop } : {}),
      ...(design.spine ? { spine: design.spine } : {}),
    });
  };

  const activeLayerMeta = LAYER_META.find((l) => l.key === selectedLayer) ?? LAYER_META[0];
  const activeLayout = getLayerLayout(selectedLayer);
  const activeHasImage =
    selectedLayer === 'frontImage' ? hasFrontImg : selectedLayer === 'backImage' ? hasBackImg : false;

  const { pbTrimId, pbMin, pbMax, pbMetrics, hcTrimId, hcMin, hcMax, hcMetrics } = useMemo(() => {
    const pbConfig = resolveCompatibleBookConfig(config, {
      binding: 'paperback',
      trimId: getFallbackTrimForBinding(config.trimId, 'paperback'),
    });
    const pbMinVal = getMinPages('paperback', pbConfig.paperType);
    const pbMaxVal = getMaxPages(
      'paperback',
      pbConfig.paperType,
      pbConfig.trimId,
      pbConfig.customTrimWidth,
      pbConfig.customTrimHeight
    );
    const pbM = computeKdpMetrics(pbConfig, renderedPageCount);

    const hcConfig = resolveCompatibleBookConfig(config, {
      binding: 'hardcover',
      trimId: getFallbackTrimForBinding(config.trimId, 'hardcover'),
    });
    const hcMinVal = getMinPages('hardcover', hcConfig.paperType);
    const hcMaxVal = getMaxPages('hardcover', hcConfig.paperType, hcConfig.trimId);
    const hcM = computeKdpMetrics(hcConfig, renderedPageCount);

    return {
      pbTrimId: pbConfig.trimId,
      pbMin: pbMinVal,
      pbMax: pbMaxVal,
      pbMetrics: pbM,
      hcTrimId: hcConfig.trimId,
      hcMin: hcMinVal,
      hcMax: hcMaxVal,
      hcMetrics: hcM,
    };
  }, [
    config.trimId,
    config.paperType,
    config.customTrimWidth,
    config.customTrimHeight,
    config.hasBleed,
    config.customOutsideMargin,
    config.customTopMargin,
    config.customBottomMargin,
    config.targetPageCount,
    config.autoPageCountFromContent,
    config.formatType,
    config.tearOutClearance,
    config.lockCoverSize,
    renderedPageCount,
  ]);

  const handleSwitchBinding = (mode: 'paperback' | 'hardcover') => {
    if (mode === config.binding) return;
    onUpdateConfig({
      binding: mode,
      trimId: getFallbackTrimForBinding(config.trimId, mode),
    });
  };

  const frontTitleFontPx = ptToPx(Math.min(34, Math.max(16, panelW * 3.2)) * frontTitleLayout.scale);
  const frontSubFontPx = ptToPx(12.5 * frontSubtitleLayout.scale);
  const frontAuthorFontPx = ptToPx(14 * frontAuthorLayout.scale);
  const backHeadFontPx = ptToPx(14 * backHeadingLayout.scale);
  const backTextFontPx = ptToPx(11.5 * backTextLayout.scale);

  const backImgBox = computeCoverImageBox('back', backImgLayer.fit ?? 'cover', geom);
  const frontImgBox = computeCoverImageBox('front', frontImgLayer.fit ?? 'cover', geom);
  const backBleedBox = computeCoverImageBox('back', 'cover', geom);
  const backSafeBox = computeCoverImageBox('back', 'contain', geom);
  const frontBleedBox = computeCoverImageBox('front', 'cover', geom);
  const frontSafeBox = computeCoverImageBox('front', 'contain', geom);
  const activeImgBox =
    selectedLayer === 'backImage'
      ? backImgBox
      : selectedLayer === 'frontImage'
      ? frontImgBox
      : null;

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-5 md:px-8 py-5 sm:py-8 space-y-8 sm:space-y-10 overflow-x-hidden">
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
            <strong className="font-semibold text-slate-900">{metrics.evenSpinePageCount}-page</strong>{' '}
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
            <p className="font-mono text-[10.5px] text-slate-500 tabular-nums">
              {metrics.coverWrapWidth.toFixed(3)} × {metrics.coverWrapHeight.toFixed(3)} in
              {' · '}
              Spine {metrics.spineWidth.toFixed(3)} in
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 disabled:from-slate-400 disabled:to-slate-400 shadow-sm rounded-md whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Cover Wrap PDF
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-3 sm:p-6 md:p-8 space-y-4">
          {/* Compact Zoom Toolbar (Fit shows Back + Spine + Front side-by-side even on narrow phones) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[10.5px] text-slate-500">
              Back Cover · Spine · Front Cover <span className="font-mono text-slate-400 tabular-nums">({wrapW.toFixed(3)} × {wrapH.toFixed(3)}&quot;)</span>
            </p>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-md">
              <button
                type="button"
                aria-label="Zoom out cover wrap"
                onClick={() =>
                  setZoomPct((cur) => {
                    if (cur === null) return 100;
                    const next = Math.max(100, cur - 25);
                    return next === 100 ? null : next;
                  })
                }
                disabled={zoomPct === null}
                className="p-1.5 text-slate-700 hover:bg-white disabled:opacity-35 rounded transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setZoomPct(null)}
                className={`px-2 py-1 text-[11px] font-mono font-semibold rounded transition-colors whitespace-nowrap ${
                  zoomPct === null ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {zoomPct === null ? 'Fit' : `${zoomPct}%`}
              </button>
              <button
                type="button"
                aria-label="Zoom in cover wrap"
                onClick={() =>
                  setZoomPct((cur) => Math.min(250, (cur ?? 100) + 25))
                }
                disabled={zoomPct !== null && zoomPct >= 250}
                className="p-1.5 text-slate-700 hover:bg-white disabled:opacity-35 rounded transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Interactive Cover Wrap Canvas (exact 1:1 absolute inch geometry with exportKdpCoverWrapPdf) */}
          <div className="overflow-x-auto pb-1">
            <div
              ref={wrapRef}
              style={{
                aspectRatio: `${wrapW} / ${wrapH}`,
                width: zoomPct === null ? '100%' : `${zoomPct}%`,
              }}
              className={`${
                zoomPct === null ? 'max-w-4xl mx-auto' : 'min-w-full'
              } relative bg-white shadow-[0_0_0_1px_rgba(248,113,113,0.9)] overflow-hidden select-none`}
            >
              {/* Soft bleed-hatch background visible anywhere outside images */}
              <div className="absolute inset-0 bleed-hatch pointer-events-none" />

              {/* Exact solid white trim-area backing inside bleed/wrap */}
              <div
                style={{
                  left: `${toXPct(bleedWrap)}%`,
                  top: `${toYPct(bleedWrap)}%`,
                  width: `${toXPct(wrapW - bleedWrap * 2)}%`,
                  height: `${toYPct(contentH)}%`,
                }}
                className="absolute bg-white pointer-events-none"
              />

              {/* BACK COVER IMAGE (exact shared computeCoverImageBox with pdfExport.ts) */}
              {hasBackImg && (
                <div
                  style={{
                    left: `${toXPct(backImgBox.x)}%`,
                    top: `${toYPct(backImgBox.y)}%`,
                    width: `${toXPct(backImgBox.w)}%`,
                    height: `${toYPct(backImgBox.h)}%`,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                  className="absolute z-[1]"
                >
                  <img
                    src={resolvedBackUrl}
                    alt="Back cover artwork"
                    draggable={false}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                        setImgDims((prev) => ({
                          ...prev,
                          back: { w: img.naturalWidth, h: img.naturalHeight },
                        }));
                      }
                    }}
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

              {/* FRONT COVER IMAGE (exact shared computeCoverImageBox with pdfExport.ts) */}
              {hasFrontImg && (
                <div
                  style={{
                    left: `${toXPct(frontImgBox.x)}%`,
                    top: `${toYPct(frontImgBox.y)}%`,
                    width: `${toXPct(frontImgBox.w)}%`,
                    height: `${toYPct(frontImgBox.h)}%`,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                  className="absolute z-[1]"
                >
                  <img
                    src={resolvedFrontUrl}
                    alt={config.title || 'Front cover artwork'}
                    draggable={false}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                        setImgDims((prev) => ({
                          ...prev,
                          front: { w: img.naturalWidth, h: img.naturalHeight },
                        }));
                      }
                    }}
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

              {/* BACK COVER PANEL (exact absolute coords, zero layout-shifting border) */}
              <div
                ref={backPanelRef}
                style={{
                  left: `${toXPct(backX)}%`,
                  top: `${toYPct(contentY)}%`,
                  width: `${toXPct(panelW)}%`,
                  height: `${toYPct(contentH)}%`,
                }}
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
                className={`absolute z-[5] touch-none ${
                  fileDropSide === 'back'
                    ? 'ring-2 ring-inset ring-blue-600'
                    : ''
                } ${hasBackImg ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                {!hasBackImg && (
                  <div
                    style={{
                      top: `${(safePadY / contentH) * 100}%`,
                      bottom: `${(Math.max(safePadY, barcodeH + 0.45) / contentH) * 100}%`,
                      left: `${(safePadX / panelW) * 100}%`,
                      right: `${(safePadX / panelW) * 100}%`,
                    }}
                    className="absolute border border-slate-200 rounded-xs flex flex-col items-center justify-start pt-2 px-1 text-center pointer-events-none"
                  >
                    <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-slate-500">
                      Back Cover · Drop Image
                    </span>
                    <span className="font-mono text-[8.5px] font-semibold text-blue-700/85 mt-1 tabular-nums">
                      {backBleedBox.w.toFixed(3)} × {backBleedBox.h.toFixed(3)}&quot;
                    </span>
                    <span className="font-mono text-[7.5px] text-slate-400 mt-0.5 tabular-nums">
                      {fmtPxPair(backBleedBox.w, backBleedBox.h)} @ 300 DPI
                    </span>
                    <span className="font-mono text-[7px] text-slate-400 mt-0.5 tabular-nums">
                      Trim {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
                    </span>
                  </div>
                )}

                {/* Back Cover Extra / Accent Images (draggable) */}
                {(design.backExtraImages ?? []).map((ov) => {
                  const isSel = selectedExtraCover?.side === 'back' && selectedExtraCover.id === ov.id;
                  const borderCss =
                    ov.borderStyle === 'white'
                      ? `${Math.max(1.5, panelW * pxPerIn * 0.008)}px solid #ffffff`
                      : ov.borderStyle === 'gold'
                      ? `${Math.max(1.2, panelW * pxPerIn * 0.006)}px solid #d4af37`
                      : ov.borderStyle === 'ink'
                      ? `${Math.max(1.2, panelW * pxPerIn * 0.005)}px solid #0f172a`
                      : undefined;
                  return (
                    <div
                      key={ov.id}
                      onPointerDown={(e) => {
                        if (!onUpdateCoverDesigner) return;
                        e.stopPropagation();
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        setSelectedExtraCover({ side: 'back', id: ov.id });
                        dragExtraRef.current = {
                          side: 'back',
                          id: ov.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          startX: ov.x,
                          startY: ov.y,
                        };
                      }}
                      onPointerMove={(e) => {
                        const drag = dragExtraRef.current;
                        const rect = backPanelRef.current?.getBoundingClientRect();
                        if (!drag || drag.side !== 'back' || !rect || !onUpdateCoverDesigner) return;
                        e.stopPropagation();
                        const nx = clamp(drag.startX + ((e.clientX - drag.startClientX) / rect.width) * 100, 4, 96);
                        const ny = clamp(drag.startY + ((e.clientY - drag.startClientY) / rect.height) * 100, 4, 96);
                        onUpdateCoverDesigner({
                          ...design,
                          backExtraImages: (design.backExtraImages ?? []).map((i) =>
                            i.id === drag.id ? { ...i, x: round2(nx), y: round2(ny) } : i
                          ),
                        });
                      }}
                      onPointerUp={(e) => {
                        if (dragExtraRef.current?.side === 'back') {
                          e.stopPropagation();
                          dragExtraRef.current = null;
                        }
                      }}
                      onPointerCancel={() => {
                        if (dragExtraRef.current?.side === 'back') dragExtraRef.current = null;
                      }}
                      style={{
                        position: 'absolute',
                        left: `${ov.x}%`,
                        top: `${ov.y}%`,
                        width: `${ov.widthPct}%`,
                        transform: `translate(-50%, -50%) rotate(${ov.rotation || 0}deg)`,
                        opacity: ov.opacity ?? 1,
                        zIndex: 8,
                      }}
                      className={`cursor-grab active:cursor-grabbing touch-none ${
                        isSel ? 'ring-2 ring-indigo-600 ring-offset-1 rounded' : 'hover:ring-1 hover:ring-indigo-400 rounded'
                      }`}
                    >
                      <img
                        src={ov.url}
                        alt={ov.alt || 'Back cover accent'}
                        draggable={false}
                        style={{
                          width: '100%',
                          height: 'auto',
                          display: 'block',
                          borderRadius: `${ov.radiusPct ?? 0}%`,
                          border: borderCss,
                          boxShadow: ov.shadow
                            ? `0 ${Math.max(2, panelW * pxPerIn * 0.01)}px ${Math.max(6, panelW * pxPerIn * 0.028)}px rgba(15,23,42,0.28)`
                            : undefined,
                          objectFit: 'cover',
                        }}
                      />
                    </div>
                  );
                })}

                {showAboutOnCanvas && (
                  <>
                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'backHeading', 'back')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${backHeadingLayout.x}%`,
                        top: `${backHeadingLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        maxWidth: `${(Math.max(1.2, panelW - safePadX * 2 - 0.5) / panelW) * 100}%`,
                      }}
                      className={`group absolute z-10 cursor-grab active:cursor-grabbing touch-none text-center rounded ${
                        selectedLayer === 'backHeading'
                          ? 'ring-2 ring-blue-600 ring-offset-1'
                          : isAboutPlaceholder
                          ? 'ring-1 ring-dashed ring-blue-400/90'
                          : 'hover:ring-1 hover:ring-blue-400/80'
                      }`}
                    >
                      {(selectedLayer === 'backHeading' || isAboutPlaceholder) && (
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-700 text-white text-[8px] font-sans font-semibold whitespace-nowrap shadow-xs pointer-events-none">
                          <GripHorizontal className="w-2.5 h-2.5" aria-hidden="true" />
                          {linkAboutLayers ? 'Drag About' : 'Heading'}
                        </span>
                      )}
                      <p
                        style={{
                          fontSize: `${backHeadFontPx}px`,
                          lineHeight: 1.32,
                          letterSpacing: '0.16em',
                          fontFamily: coverFontCss,
                          ...(isAboutPlaceholder
                            ? { padding: `${ptToPx(7)}px ${ptToPx(14)}px` }
                            : backHeadPlateCss),
                        }}
                        className={`font-bold uppercase break-words ${
                          isAboutPlaceholder
                            ? 'bg-blue-50/75 text-slate-800 rounded border border-blue-200'
                            : ''
                        }`}
                      >
                        {resolvedBackHeading}
                      </p>
                    </div>

                    <div
                      onPointerDown={(e) => handleStartDrag(e, 'backText', 'back')}
                      onPointerMove={handleDragMove}
                      onPointerUp={handleEndDrag}
                      onPointerCancel={handleEndDrag}
                      style={{
                        left: `${backTextLayout.x}%`,
                        top: `${backTextLayout.y}%`,
                        transform: 'translate(-50%, -50%)',
                        width: `${(Math.min(panelW - Math.max(1.0, safePadX * 2 + 0.4), 5.2) / panelW) * 100}%`,
                      }}
                      className={`group absolute z-10 cursor-grab active:cursor-grabbing touch-none text-center rounded ${
                        selectedLayer === 'backText'
                          ? 'ring-2 ring-blue-600 ring-offset-1'
                          : isAboutPlaceholder
                          ? 'ring-1 ring-dashed ring-blue-400/90'
                          : 'hover:ring-1 hover:ring-blue-400/80'
                      }`}
                    >
                      {(selectedLayer === 'backText' || isAboutPlaceholder) && (
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-700 text-white text-[8px] font-sans font-semibold whitespace-nowrap shadow-xs pointer-events-none">
                          <GripHorizontal className="w-2.5 h-2.5" aria-hidden="true" />
                          {linkAboutLayers ? 'Drag About This Book' : 'Drag Text'}
                        </span>
                      )}
                      {isAboutPlaceholder ? (
                        <p
                          style={{
                            fontSize: `${Math.max(10, backTextFontPx * 0.92)}px`,
                            lineHeight: 1.4,
                            fontFamily: coverFontCss,
                            padding: `${ptToPx(10)}px ${ptToPx(14)}px`,
                          }}
                          className="text-slate-500 italic bg-white/85 rounded border border-dashed border-slate-300"
                        >
                          Type your blurb below — drag here to place it anywhere on the back cover. (Won&apos;t print until you add text.)
                        </p>
                      ) : (
                        <p
                          style={{
                            fontSize: `${backTextFontPx}px`,
                            lineHeight: 1.5,
                            fontFamily: coverFontCss,
                            ...backBodyPlateCss,
                            ...(backdropStyleId === 'obsidian' && hasBackImg
                              ? { color: '#f1f5f9' }
                              : {}),
                          }}
                          className="whitespace-pre-wrap break-words"
                        >
                          {resolvedBackText}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {snapAxis?.side === 'back' && snapAxis.x && (
                  <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px w-0 border-l border-dashed border-blue-600/90 z-20 pointer-events-none" />
                )}
                {snapAxis?.side === 'back' && snapAxis.y && (
                  <div className="absolute left-0 right-0 top-1/2 -translate-y-px h-0 border-t border-dashed border-blue-600/90 z-20 pointer-events-none" />
                )}

                {fileDropSide === 'back' && (
                  <div className="absolute inset-0 z-40 bg-blue-700/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                    <span className="px-3 py-1.5 rounded bg-blue-700 text-white text-xs font-semibold shadow-sm">
                      Drop image on Back Cover
                    </span>
                  </div>
                )}
              </div>

              {/* HARDCOVER HINGES (exact absolute positions) */}
              {hinge > 0 && (
                <>
                  <div
                    style={{
                      left: `${toXPct(leftHingeX)}%`,
                      top: `${toYPct(contentY)}%`,
                      width: `${toXPct(hinge)}%`,
                      height: `${toYPct(contentH)}%`,
                    }}
                    className="absolute z-[8] bg-amber-100/45 border-x border-dashed border-amber-500/80 pointer-events-none"
                  />
                  <div
                    style={{
                      left: `${toXPct(rightHingeX)}%`,
                      top: `${toYPct(contentY)}%`,
                      width: `${toXPct(hinge)}%`,
                      height: `${toYPct(contentH)}%`,
                    }}
                    className="absolute z-[8] bg-amber-100/25 border-x border-dashed border-amber-500/80 pointer-events-none"
                  />
                </>
              )}

              {/* Seamless full-bleed Spine + Hinge cloth/gradient/silk backing (matches exported PDF 1:1) */}
              {!(spineCfg.style === 'solid' && spineCfg.bgColor.toLowerCase() === '#ffffff') && (
                <div
                  aria-hidden="true"
                  style={{
                    left: `${toXPct(backX + panelW)}%`,
                    top: 0,
                    width: `${toXPct(frontX - (backX + panelW))}%`,
                    height: '100%',
                    background: spineBgCss,
                  }}
                  className="absolute z-[7] pointer-events-none"
                />
              )}

              {/* SPINE (clickable, live-designed for both Hardcover & Paperback!) */}
              <button
                type="button"
                title="Click to design the spine blend, foil bands, title & author"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedLayer('spine');
                }}
                style={{
                  left: `${toXPct(spineX)}%`,
                  top: `${toYPct(contentY)}%`,
                  width: `${toXPct(spineW)}%`,
                  height: `${toYPct(contentH)}%`,
                  backgroundColor:
                    spineCfg.style === 'solid' && spineCfg.bgColor.toLowerCase() === '#ffffff'
                      ? '#eff6ff'
                      : 'transparent',
                }}
                className={`absolute z-[9] flex flex-col items-center justify-center overflow-hidden transition-shadow ${
                  selectedLayer === 'spine'
                    ? 'ring-2 ring-inset ring-blue-500'
                    : 'shadow-[inset_1px_0_0_rgba(255,255,255,0.16),inset_-1px_0_0_rgba(255,255,255,0.16)] hover:ring-1 hover:ring-inset hover:ring-sky-300'
                }`}
              >
                {spineCfg.showFoilBands && (
                  <>
                    <div
                      aria-hidden="true"
                      style={{
                        top: `${(0.55 / contentH) * 100}%`,
                        width: '72%',
                      }}
                      className="absolute flex flex-col gap-[2px] pointer-events-none"
                    >
                      <span
                        style={{ backgroundColor: spineCfg.accentColor, opacity: 0.9 }}
                        className="block h-[1.5px] w-full rounded-full"
                      />
                      <span
                        style={{ backgroundColor: spineCfg.accentColor, opacity: 0.45 }}
                        className="block h-[1px] w-full rounded-full"
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      style={{
                        bottom: `${(0.55 / contentH) * 100}%`,
                        width: '72%',
                      }}
                      className="absolute flex flex-col gap-[2px] pointer-events-none"
                    >
                      <span
                        style={{ backgroundColor: spineCfg.accentColor, opacity: 0.45 }}
                        className="block h-[1px] w-full rounded-full"
                      />
                      <span
                        style={{ backgroundColor: spineCfg.accentColor, opacity: 0.9 }}
                        className="block h-[1.5px] w-full rounded-full"
                      />
                    </div>
                  </>
                )}

                {spineTextAllowed ? (
                  <div
                    style={{
                      writingMode: 'vertical-rl',
                      fontFamily: spineFontCss,
                      color: spineCfg.textColor,
                      maxHeight: `${Math.max(24, (contentH - (spineCfg.showFoilBands ? 1.55 : 1.05)) * pxPerIn)}px`,
                    }}
                    className="flex items-center justify-center gap-2 whitespace-nowrap pointer-events-none select-none leading-none"
                  >
                    <span
                      style={{
                        fontSize: `${spineTitlePx}px`,
                        letterSpacing: '0.03em',
                      }}
                      className="font-bold whitespace-nowrap"
                    >
                      {spineParts.title}
                    </span>
                    {spineParts.author && (
                      <>
                        <span
                          aria-hidden="true"
                          style={{
                            width: `${clamp(spineTitlePx * 0.28, 2.5, 6)}px`,
                            height: `${clamp(spineTitlePx * 0.28, 2.5, 6)}px`,
                            backgroundColor: spineCfg.accentColor || spineCfg.textColor,
                          }}
                          className="rotate-45 shrink-0 opacity-85"
                        />
                        <span
                          style={{
                            fontSize: `${spineAuthorPx}px`,
                            letterSpacing: '0.09em',
                          }}
                          className="font-medium uppercase opacity-92 whitespace-nowrap"
                        >
                          {spineParts.author}
                        </span>
                      </>
                    )}
                  </div>
                ) : (
                  <span
                    style={{
                      color: spineCfg.textColor,
                      writingMode: 'vertical-rl',
                    }}
                    className="font-mono text-[6.5px] font-medium opacity-60 whitespace-nowrap tabular-nums pointer-events-none"
                  >
                    {spineW >= 0.16 ? `${spineW.toFixed(3)}"` : ''}
                  </span>
                )}
              </button>

              {/* FRONT COVER PANEL (exact absolute coords, zero layout-shifting border) */}
              <div
                ref={frontPanelRef}
                style={{
                  left: `${toXPct(frontX)}%`,
                  top: `${toYPct(contentY)}%`,
                  width: `${toXPct(panelW)}%`,
                  height: `${toYPct(contentH)}%`,
                }}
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
                className={`absolute z-[5] touch-none ${
                  fileDropSide === 'front'
                    ? 'ring-2 ring-inset ring-blue-600'
                    : ''
                } ${hasFrontImg ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                {!hasFrontImg && (
                  <div
                    style={{
                      top: `${(safePadY / contentH) * 100}%`,
                      bottom: `${(safePadY / contentH) * 100}%`,
                      left: `${(safePadX / panelW) * 100}%`,
                      right: `${(safePadX / panelW) * 100}%`,
                    }}
                    className="absolute border border-slate-200 rounded-xs flex flex-col items-center justify-center pointer-events-none"
                  >
                    <span className="text-[8.5px] font-mono font-bold uppercase tracking-wider text-blue-700/80">
                      Front Cover · Drop Image
                    </span>
                    <span className="font-mono text-[8.5px] font-semibold text-blue-700/85 mt-1 tabular-nums">
                      {frontBleedBox.w.toFixed(3)} × {frontBleedBox.h.toFixed(3)}&quot;
                    </span>
                    <span className="font-mono text-[7.5px] text-slate-400 mt-0.5 tabular-nums">
                      {fmtPxPair(frontBleedBox.w, frontBleedBox.h)} @ 300 DPI
                    </span>
                    <span className="font-mono text-[7px] text-slate-400 mt-0.5 tabular-nums">
                      Trim {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
                    </span>
                  </div>
                )}

                {/* Front Cover Extra / Accent Images (draggable) */}
                {(design.frontExtraImages ?? []).map((ov) => {
                  const isSel = selectedExtraCover?.side === 'front' && selectedExtraCover.id === ov.id;
                  const borderCss =
                    ov.borderStyle === 'white'
                      ? `${Math.max(1.5, panelW * pxPerIn * 0.008)}px solid #ffffff`
                      : ov.borderStyle === 'gold'
                      ? `${Math.max(1.2, panelW * pxPerIn * 0.006)}px solid #d4af37`
                      : ov.borderStyle === 'ink'
                      ? `${Math.max(1.2, panelW * pxPerIn * 0.005)}px solid #0f172a`
                      : undefined;
                  return (
                    <div
                      key={ov.id}
                      onPointerDown={(e) => {
                        if (!onUpdateCoverDesigner) return;
                        e.stopPropagation();
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        setSelectedExtraCover({ side: 'front', id: ov.id });
                        dragExtraRef.current = {
                          side: 'front',
                          id: ov.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          startX: ov.x,
                          startY: ov.y,
                        };
                      }}
                      onPointerMove={(e) => {
                        const drag = dragExtraRef.current;
                        const rect = frontPanelRef.current?.getBoundingClientRect();
                        if (!drag || drag.side !== 'front' || !rect || !onUpdateCoverDesigner) return;
                        e.stopPropagation();
                        const nx = clamp(drag.startX + ((e.clientX - drag.startClientX) / rect.width) * 100, 4, 96);
                        const ny = clamp(drag.startY + ((e.clientY - drag.startClientY) / rect.height) * 100, 4, 96);
                        onUpdateCoverDesigner({
                          ...design,
                          frontExtraImages: (design.frontExtraImages ?? []).map((i) =>
                            i.id === drag.id ? { ...i, x: round2(nx), y: round2(ny) } : i
                          ),
                        });
                      }}
                      onPointerUp={(e) => {
                        if (dragExtraRef.current?.side === 'front') {
                          e.stopPropagation();
                          dragExtraRef.current = null;
                        }
                      }}
                      onPointerCancel={() => {
                        if (dragExtraRef.current?.side === 'front') dragExtraRef.current = null;
                      }}
                      style={{
                        position: 'absolute',
                        left: `${ov.x}%`,
                        top: `${ov.y}%`,
                        width: `${ov.widthPct}%`,
                        transform: `translate(-50%, -50%) rotate(${ov.rotation || 0}deg)`,
                        opacity: ov.opacity ?? 1,
                        zIndex: 8,
                      }}
                      className={`cursor-grab active:cursor-grabbing touch-none ${
                        isSel ? 'ring-2 ring-indigo-600 ring-offset-1 rounded' : 'hover:ring-1 hover:ring-indigo-400 rounded'
                      }`}
                    >
                      <img
                        src={ov.url}
                        alt={ov.alt || 'Front cover accent'}
                        draggable={false}
                        style={{
                          width: '100%',
                          height: 'auto',
                          display: 'block',
                          borderRadius: `${ov.radiusPct ?? 0}%`,
                          border: borderCss,
                          boxShadow: ov.shadow
                            ? `0 ${Math.max(2, panelW * pxPerIn * 0.01)}px ${Math.max(6, panelW * pxPerIn * 0.028)}px rgba(15,23,42,0.28)`
                            : undefined,
                          objectFit: 'cover',
                        }}
                      />
                    </div>
                  );
                })}

                <div
                  onPointerDown={(e) => handleStartDrag(e, 'frontTitle', 'front')}
                  onPointerMove={handleDragMove}
                  onPointerUp={handleEndDrag}
                  onPointerCancel={handleEndDrag}
                  style={{
                    left: `${frontTitleLayout.x}%`,
                    top: `${frontTitleLayout.y}%`,
                    transform: 'translate(-50%, -50%)',
                    maxWidth: `${(Math.max(1.2, panelW - safePadX * 2 - 0.4) / panelW) * 100}%`,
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
                      letterSpacing: hasFrontImg ? '0.01em' : undefined,
                      ...frontTitlePlateCss,
                    }}
                    className="font-bold break-words"
                  >
                    {config.title || 'My Book'}
                  </p>
                </div>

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
                      maxWidth: `${(Math.max(1.2, panelW - safePadX * 2 - 0.5) / panelW) * 100}%`,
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
                        lineHeight: 1.32,
                        fontFamily: coverFontCss,
                        ...frontSubPlateCss,
                        ...(hasFrontImg
                          ? { color: backdropMeta.subtitleColor }
                          : { color: '#334155' }),
                      }}
                      className="italic break-words"
                    >
                      {config.subtitle.trim()}
                    </p>
                  </div>
                )}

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
                      maxWidth: `${(Math.max(1.2, panelW - safePadX * 2 - 0.4) / panelW) * 100}%`,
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
                        lineHeight: 1.32,
                        fontFamily: coverFontCss,
                        letterSpacing: hasFrontImg ? '0.09em' : '0.04em',
                        ...frontAuthorPlateCss,
                      }}
                      className={`font-medium break-words ${hasFrontImg ? 'uppercase text-[0.9em]' : ''}`}
                    >
                      {formatAuthorByline(config.author)}
                    </p>
                  </div>
                )}

                {snapAxis?.side === 'front' && snapAxis.x && (
                  <div className="absolute top-0 bottom-0 left-1/2 -translate-x-px w-0 border-l border-dashed border-blue-600/90 z-20 pointer-events-none" />
                )}
                {snapAxis?.side === 'front' && snapAxis.y && (
                  <div className="absolute left-0 right-0 top-1/2 -translate-y-px h-0 border-t border-dashed border-blue-600/90 z-20 pointer-events-none" />
                )}

                {fileDropSide === 'front' && (
                  <div className="absolute inset-0 z-40 bg-blue-700/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                    <span className="px-3 py-1.5 rounded bg-blue-700 text-white text-xs font-semibold shadow-sm">
                      Drop image on Front Cover
                    </span>
                  </div>
                )}
              </div>

              {/* Exact official Amazon KDP 2.0" × 1.2" ISBN barcode preview (preview only — no white box or barcode drawn in PDF) */}
              <div
                style={{
                  left: `${toXPct(barcodeX)}%`,
                  top: `${toYPct(barcodeY)}%`,
                  width: `${toXPct(barcodeW)}%`,
                  height: `${toYPct(barcodeH)}%`,
                }}
                className="absolute z-30 pointer-events-none"
              >
                <span
                  className={`hidden sm:block absolute -top-3.5 font-mono text-[6.5px] font-semibold text-amber-800/95 bg-white/95 border border-amber-200/80 px-1 rounded-[2px] whitespace-nowrap shadow-2xs ${
                    config.readingDirection === 'ltr' ? 'right-0' : 'left-0'
                  }`}
                >
                  KDP Barcode 2.0×1.2&quot;
                </span>
                <KdpBarcodePreview variant="isbn" className="w-full h-full" />
              </div>

              {/* TOP-LEVEL KDP TRIM & SAFE GUIDE OVERLAY (ALWAYS VISIBLE ABOVE ARTWORK — preview only, never printed in PDF!) */}
              {showGuides && (
                <div className="absolute inset-0 z-20 pointer-events-none">
                  {/* Semi-transparent red bleed/wrap strip tints on all 4 edges */}
                  <div
                    style={{ top: 0, left: 0, right: 0, height: `${toYPct(bleedWrap)}%` }}
                    className="absolute bg-red-500/20"
                  />
                  <div
                    style={{ bottom: 0, left: 0, right: 0, height: `${toYPct(bleedWrap)}%` }}
                    className="absolute bg-red-500/20"
                  />
                  <div
                    style={{
                      top: `${toYPct(bleedWrap)}%`,
                      bottom: `${toYPct(bleedWrap)}%`,
                      left: 0,
                      width: `${toXPct(bleedWrap)}%`,
                    }}
                    className="absolute bg-red-500/20"
                  />
                  <div
                    style={{
                      top: `${toYPct(bleedWrap)}%`,
                      bottom: `${toYPct(bleedWrap)}%`,
                      right: 0,
                      width: `${toXPct(bleedWrap)}%`,
                    }}
                    className="absolute bg-red-500/20"
                  />

                  {/* Outer Red Dashed Trim Cut Line */}
                  <div
                    style={{
                      left: `${toXPct(bleedWrap)}%`,
                      top: `${toYPct(contentY)}%`,
                      width: `${toXPct(wrapW - bleedWrap * 2)}%`,
                      height: `${toYPct(contentH)}%`,
                    }}
                    className="absolute border border-dashed border-red-600"
                  />

                  {/* Back Cover Live Safe Margin (sky-blue dashed) */}
                  <div
                    style={{
                      left: `${toXPct(backX + safePadX)}%`,
                      top: `${toYPct(contentY + safePadY)}%`,
                      width: `${toXPct(panelW - safePadX * 2)}%`,
                      height: `${toYPct(contentH - safePadY * 2)}%`,
                    }}
                    className="absolute border border-dashed border-sky-500/55"
                  >
                    <span className="absolute top-0.5 left-1 font-mono text-[6px] font-medium uppercase tracking-wide text-sky-700/70 bg-white/60 px-1 rounded-[2px]">
                      Safe {safePadX.toFixed(3)}&quot;
                    </span>
                  </div>

                  {/* Front Cover Live Safe Margin (sky-blue dashed) */}
                  <div
                    style={{
                      left: `${toXPct(frontX + safePadX)}%`,
                      top: `${toYPct(contentY + safePadY)}%`,
                      width: `${toXPct(panelW - safePadX * 2)}%`,
                      height: `${toYPct(contentH - safePadY * 2)}%`,
                    }}
                    className="absolute border border-dashed border-sky-500/55"
                  >
                    <span className="absolute top-0.5 right-1 font-mono text-[6px] font-medium uppercase tracking-wide text-sky-700/70 bg-white/60 px-1 rounded-[2px]">
                      Safe {safePadX.toFixed(3)}&quot;
                    </span>
                  </div>
                </div>
              )}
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
                      (layer.key === 'backHeading' && !showAboutOnCanvas) ||
                      (layer.key === 'backText' && !showAboutOnCanvas);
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

              {activeLayerMeta.isSpine ? (
                <div className="bg-gradient-to-br from-slate-50 via-white to-blue-50/40 border border-slate-200 rounded-lg p-4 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 flex items-center">
                        Spine Designer ({config.binding === 'hardcover' ? 'Hardcover' : 'Paperback'})
                        <InfoTip
                          title="Spine Designer"
                          description="Theme the back-side edge, middle, and front-side edge separately with 3-Zone Blend, or choose Auto Cover to automatically match your front & back cover palette whenever artwork changes. Text Size scales live and matches your exported Cover Wrap PDF 1:1."
                          example="Hardcover adds +0.189 in board wrap thickness so even 76-page spines fit bold title & author lettering. KDP officially recommends 79+ pages for guaranteed acceptance."
                        />
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Exact spine width: <span className="font-mono font-semibold text-slate-800 tabular-nums">{spineW.toFixed(3)}&quot;</span> ·{' '}
                        {metrics.evenSpinePageCount >= 79
                          ? '79+ pages — spine title & author print automatically!'
                          : config.binding === 'hardcover' && spineW >= 0.3
                          ? `Thick hardcover spine (${metrics.evenSpinePageCount} pp) — title & author ON! (KDP advises 79+ pp for guaranteed acceptance.)`
                          : `Under 79 pages (${metrics.evenSpinePageCount} pp) — add pages to print spine text safely.`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(resolvedFrontUrl || resolvedBackUrl) && (
                        <button
                          type="button"
                          onClick={() => void handleAutoMatchSpineColors(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold text-white bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-700 hover:brightness-110 rounded shadow-xs whitespace-nowrap transition"
                        >
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          {spineCfg.style === 'cover_match' ? 'Refresh Cover Palette' : 'Auto-Match Covers'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          patchSpine({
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
                            showAuthor: true,
                            showText: true,
                            textScale: 1,
                          })
                        }
                        className="px-2.5 py-1 text-[10.5px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded whitespace-nowrap"
                      >
                        Reset Navy &amp; Gold
                      </button>
                    </div>
                  </div>

                  {/* Finish Style + Luxury Presets */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                    <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-md border border-slate-200">
                      {SPINE_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.description}
                          onClick={() => {
                            if (opt.id === 'cover_match' && (resolvedFrontUrl || resolvedBackUrl)) {
                              void handleAutoMatchSpineColors(true);
                            } else {
                              patchSpine({
                                style: opt.id,
                                ...(opt.id === 'foil_banded' ? { showFoilBands: true, sheenEnabled: true } : {}),
                                ...(opt.id === 'silk' ? { sheenEnabled: true } : {}),
                              });
                            }
                          }}
                          className={`px-2.5 py-1 text-[10.5px] font-semibold rounded transition-colors whitespace-nowrap ${
                            spineCfg.style === opt.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] font-semibold text-slate-500">Presets</span>
                      {SPINE_LUXURY_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          title={`${preset.label} (${preset.style.replace('_', ' ')})`}
                          onClick={() =>
                            patchSpine({
                              style: preset.style,
                              bgColor: preset.bgColor,
                              bgColorEnd: preset.bgColorEnd,
                              leftColor: preset.leftColor ?? preset.bgColor,
                              middleColor: preset.middleColor ?? preset.bgColor,
                              rightColor: preset.rightColor ?? preset.bgColorEnd,
                              showFoilBands: preset.showFoilBands ?? preset.style === 'foil_banded',
                              sheenEnabled: preset.sheenEnabled ?? true,
                              accentColor: preset.accentColor,
                              textColor: preset.textColor,
                            })
                          }
                          style={{
                            background: isHorizontalSpineStyle(preset.style)
                              ? `linear-gradient(90deg, ${preset.leftColor ?? preset.bgColor} 0%, ${preset.middleColor ?? preset.bgColor} 50%, ${preset.rightColor ?? preset.bgColorEnd} 100%)`
                              : `linear-gradient(135deg, ${preset.bgColor} 0%, ${preset.bgColorEnd} 100%)`,
                          }}
                          className="h-5 px-2 rounded-full text-[9.5px] font-semibold text-white shadow-xs border border-white/70 hover:scale-105 transition-transform whitespace-nowrap"
                        >
                          <span style={{ color: preset.textColor }}>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Title, Font, Size, Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10.5px] font-semibold text-slate-600">Spine Title Override</span>
                      <input
                        type="text"
                        placeholder={config.title || 'Uses book title'}
                        value={spineCfg.customTitle}
                        onChange={(e) => patchSpine({ customTitle: e.target.value })}
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded text-xs"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-[10.5px] font-semibold text-slate-600">Spine Font</span>
                      <FontFamilySelect
                        ariaLabel="Spine font family"
                        value={spineCfg.fontFamily}
                        onChange={(fontFamily) => patchSpine({ fontFamily })}
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
                      />
                    </label>

                    <div className="space-y-1">
                      <div className="text-[10.5px] font-semibold text-slate-600 flex items-center justify-between gap-1">
                        <span>Text Size</span>
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono tabular-nums text-slate-800">
                            {Math.round(spineCfg.textScale * 100)}% · {spineFontSizes.titlePt.toFixed(1)}pt
                          </span>
                          {Math.abs(spineCfg.textScale - 1) > 0.01 && (
                            <button
                              type="button"
                              onClick={() => patchSpine({ textScale: 1 })}
                              className="text-[9.5px] text-blue-700 hover:underline font-medium"
                            >
                              Reset
                            </button>
                          )}
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Spine text size"
                        min={0.5}
                        max={2}
                        step={0.05}
                        value={spineCfg.textScale}
                        onChange={(e) => patchSpine({ textScale: Number(e.target.value) })}
                        className="w-full accent-blue-700 mt-1.5"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 items-center pt-1">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={spineCfg.showText}
                          onChange={(e) => patchSpine({ showText: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-700 rounded"
                        />
                        Title
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={spineCfg.showAuthor}
                          onChange={(e) => patchSpine({ showAuthor: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-700 rounded"
                        />
                        Author
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={spineCfg.showFoilBands}
                          onChange={(e) => patchSpine({ showFoilBands: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-700 rounded"
                        />
                        Foil bands
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={spineCfg.sheenEnabled}
                          onChange={(e) => patchSpine({ sheenEnabled: e.target.checked })}
                          className="w-3.5 h-3.5 accent-blue-700 rounded"
                        />
                        Cloth sheen
                      </label>
                    </div>
                  </div>

                  {/* 3-Zone Spine Editor (Back Side / Middle / Front Side) */}
                  <div className="pt-2.5 border-t border-slate-200/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-semibold text-slate-700">
                          {spineCfg.style === 'cover_match'
                            ? 'Auto Cover Palette (Back Side · Middle · Front Side)'
                            : spineIsHorizontal
                            ? '3-Zone Spine Colors (Back Side · Middle · Front Side)'
                            : 'Spine Colors'}
                        </span>
                        {spineCfg.style === 'cover_match' && (
                          <span className="text-[9.5px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                            Auto-updates with cover art
                          </span>
                        )}
                      </div>
                      {spineIsHorizontal ? (
                        <button
                          type="button"
                          onClick={() =>
                            patchSpine({
                              style: 'tri_blend',
                              leftColor: spineCfg.rightColor,
                              rightColor: spineCfg.leftColor,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded"
                        >
                          <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                          Swap Sides
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            patchSpine({
                              style: 'tri_blend',
                              leftColor: spineCfg.leftColor || spineCfg.bgColor,
                              middleColor: spineCfg.middleColor || spineCfg.bgColor,
                              rightColor: spineCfg.rightColor || spineCfg.bgColorEnd,
                            })
                          }
                          className="text-[10px] font-semibold text-blue-700 hover:underline"
                        >
                          Edit Back / Middle / Front separately →
                        </button>
                      )}
                    </div>

                    {spineIsHorizontal ? (
                      <div className="space-y-2.5">
                        <div
                          aria-hidden="true"
                          style={{ background: spineBgCss }}
                          className="h-5 w-full rounded-md border border-slate-300/80 shadow-inner"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                            <span className="min-w-0">
                              <span className="block text-[10.5px] font-semibold text-slate-800">Back Side (Left)</span>
                              <span className="block font-mono text-[9.5px] text-slate-500 uppercase">{spineCfg.leftColor}</span>
                            </span>
                            <input
                              type="color"
                              aria-label="Back side (left) spine color"
                              value={spineCfg.leftColor}
                              onChange={(e) => patchSpine({ style: 'tri_blend', leftColor: e.target.value })}
                              className="w-7 h-7 rounded border border-slate-300 bg-white cursor-pointer shrink-0"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                            <span className="min-w-0">
                              <span className="block text-[10.5px] font-semibold text-slate-800">Middle (Center)</span>
                              <span className="block font-mono text-[9.5px] text-slate-500 uppercase">{spineCfg.middleColor}</span>
                            </span>
                            <input
                              type="color"
                              aria-label="Middle spine color"
                              value={spineCfg.middleColor}
                              onChange={(e) => patchSpine({ style: 'tri_blend', middleColor: e.target.value })}
                              className="w-7 h-7 rounded border border-slate-300 bg-white cursor-pointer shrink-0"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                            <span className="min-w-0">
                              <span className="block text-[10.5px] font-semibold text-slate-800">Front Side (Right)</span>
                              <span className="block font-mono text-[9.5px] text-slate-500 uppercase">{spineCfg.rightColor}</span>
                            </span>
                            <input
                              type="color"
                              aria-label="Front side (right) spine color"
                              value={spineCfg.rightColor}
                              onChange={(e) => patchSpine({ style: 'tri_blend', rightColor: e.target.value })}
                              className="w-7 h-7 rounded border border-slate-300 bg-white cursor-pointer shrink-0"
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-500 mr-0.5">Quick Middle:</span>
                          {SPINE_BG_SWATCHES.map((sw) => (
                            <button
                              key={sw.hex}
                              type="button"
                              title={`Set middle to ${sw.label}`}
                              onClick={() => patchSpine({ style: 'tri_blend', middleColor: sw.hex })}
                              style={{ backgroundColor: sw.hex }}
                              className={`w-4.5 h-4.5 rounded-full border transition-transform hover:scale-110 ${
                                spineCfg.middleColor.toLowerCase() === sw.hex.toLowerCase()
                                  ? 'ring-2 ring-blue-600 ring-offset-1 border-white'
                                  : 'border-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10.5px] font-semibold text-slate-600 mr-0.5">
                            {spineCfg.style === 'solid' ? 'Spine Color' : 'Top Color'}
                          </span>
                          {SPINE_BG_SWATCHES.map((sw) => (
                            <button
                              key={sw.hex}
                              type="button"
                              title={sw.label}
                              onClick={() => patchSpine({ bgColor: sw.hex })}
                              style={{ backgroundColor: sw.hex }}
                              className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                                spineCfg.bgColor.toLowerCase() === sw.hex.toLowerCase()
                                  ? 'ring-2 ring-blue-600 ring-offset-1 border-white'
                                  : 'border-slate-300'
                              }`}
                            />
                          ))}
                          <input
                            type="color"
                            aria-label="Top spine color"
                            value={spineCfg.bgColor}
                            onChange={(e) => patchSpine({ bgColor: e.target.value })}
                            className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer"
                          />
                        </div>

                        {spineCfg.style !== 'solid' && (
                          <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600">
                            Bottom Blend
                            <input
                              type="color"
                              aria-label="Bottom spine blend color"
                              value={spineCfg.bgColorEnd}
                              onChange={(e) => patchSpine({ bgColorEnd: e.target.value })}
                              className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    {/* Letter Color & Foil Trim */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-semibold text-slate-600 mr-0.5">Letter Color</span>
                        {SPINE_TEXT_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.label}
                            onClick={() => patchSpine({ textColor: sw.hex })}
                            style={{ backgroundColor: sw.hex }}
                            className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                              spineCfg.textColor.toLowerCase() === sw.hex.toLowerCase()
                                ? 'ring-2 ring-blue-600 ring-offset-1 border-white'
                                : 'border-slate-300'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          aria-label="Custom spine text color"
                          value={spineCfg.textColor}
                          onChange={(e) => patchSpine({ textColor: e.target.value })}
                          className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer"
                        />
                      </div>

                      {spineCfg.showFoilBands && (
                        <label className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600">
                          Foil Trim
                          <input
                            type="color"
                            aria-label="Spine foil trim color"
                            value={spineCfg.accentColor}
                            onChange={(e) => patchSpine({ accentColor: e.target.value })}
                            className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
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
                            onClick={() =>
                              patchLayer(
                                selectedLayer,
                                fitMode === 'cover'
                                  ? { fit: 'cover', x: 50, y: 50, scale: Math.max(1, activeLayout.scale) }
                                  : { fit: 'contain' }
                              )
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              isActive
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {fitMode === 'cover' ? 'Fill Bleed' : 'Safe Box (Logo Only)'}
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
                  <FontFamilySelect
                    ariaLabel="Cover font family"
                    value={config.coverFontFamily ?? 'serif'}
                    onChange={(coverFontFamily) => onUpdateConfig({ coverFontFamily })}
                    className="h-7 px-2 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-800 max-w-[205px]"
                  />
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 shrink-0">
                  <span className="font-medium whitespace-nowrap">Text Plate</span>
                  <select
                    aria-label="Cover text plate style"
                    value={backdropStyleId}
                    onChange={(e) =>
                      onUpdateCoverDesigner({
                        ...design,
                        textBackdrop: e.target.value as CoverTextBackdropStyle,
                      })
                    }
                    className="h-7 px-2 text-[11px] font-medium bg-white border border-slate-300 rounded text-slate-800"
                  >
                    {COVER_BACKDROP_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowGuides((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border whitespace-nowrap ${
                      showGuides
                        ? 'bg-red-50 border-red-300 text-red-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {showGuides ? 'Hide Guides' : 'Show Guides'}
                  </button>
                  <div className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
                    <button
                      type="button"
                      title="Horizontal align (center left to right)"
                      onClick={() => applyAxisCenter('x')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 border-r border-slate-200 whitespace-nowrap"
                    >
                      <AlignCenterHorizontal className="w-3 h-3" aria-hidden="true" />
                      Horizontal
                    </button>
                    <button
                      type="button"
                      title="Vertical align (center top to bottom)"
                      onClick={() => applyAxisCenter('y')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 border-r border-slate-200 whitespace-nowrap"
                    >
                      <AlignCenterVertical className="w-3 h-3" aria-hidden="true" />
                      Vertical
                    </button>
                    <button
                      type="button"
                      title="Center on both axes"
                      onClick={() => applyAxisCenter('both')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <Crosshair className="w-3 h-3" aria-hidden="true" />
                      Center
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetLayout}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset Layout
                  </button>
                </div>
              </div>
              )}

              {/* Multiple Accent / Companion Images on Front & Back Covers */}
              {onUploadExtraCoverImage && onUpdateCoverDesigner && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {(['front', 'back'] as const).map((side) => {
                    const key = side === 'front' ? 'frontExtraImages' : 'backExtraImages';
                    const list = design[key] ?? [];
                    const selectedId =
                      selectedExtraCover?.side === side ? selectedExtraCover.id : null;
                    return (
                      <OverlayImagesPanel
                        key={side}
                        title={
                          side === 'front'
                            ? 'Front Cover Extra Images'
                            : 'Back Cover Extra Images'
                        }
                        tipTitle={`Multiple Images on ${side === 'front' ? 'Front' : 'Back'} Cover`}
                        tipDescription="Layer logos, badges, seals, author photos, or smaller decorative illustrations right over your cover. Drag them directly on the canvas above to place them perfectly."
                        items={list}
                        selectedId={selectedId}
                        onSelect={(id) =>
                          setSelectedExtraCover(id ? { side, id } : null)
                        }
                        onAdd={() => onUploadExtraCoverImage(side)}
                        onUpdate={(id, patch) => {
                          onUpdateCoverDesigner({
                            ...design,
                            [key]: list.map((img) =>
                              img.id === id ? { ...img, ...patch } : img
                            ),
                          });
                        }}
                        onRemove={(id) => {
                          onUpdateCoverDesigner({
                            ...design,
                            [key]: list.filter((img) => img.id !== id),
                          });
                          if (selectedExtraCover?.side === side && selectedExtraCover.id === id) {
                            setSelectedExtraCover(null);
                          }
                        }}
                        onDuplicate={(id) => {
                          const orig = list.find((i) => i.id === id);
                          if (!orig) return;
                          const clone: OverlayImageItem = {
                            ...orig,
                            id: `cov-ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            x: Math.min(90, orig.x + 6),
                            y: Math.min(90, orig.y + 6),
                          };
                          onUpdateCoverDesigner({ ...design, [key]: [...list, clone] });
                          setSelectedExtraCover({ side, id: clone.id });
                        }}
                        onReorder={(id, dir) => {
                          const copy = [...list];
                          const idx = copy.findIndex((i) => i.id === id);
                          if (idx < 0) return;
                          const target = dir === 'up' ? idx + 1 : idx - 1;
                          if (target < 0 || target >= copy.length) return;
                          const [moved] = copy.splice(idx, 1);
                          copy.splice(target, 0, moved);
                          onUpdateCoverDesigner({ ...design, [key]: copy });
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {activeImgBox && (() => {
                const side: PanelSide = selectedLayer === 'backImage' ? 'back' : 'front';
                const bleedBox = side === 'back' ? backBleedBox : frontBleedBox;
                const natural = imgDims[side];
                const isContain = (activeLayout.fit ?? 'cover') === 'contain';
                const isShortScale = (activeLayout.scale ?? 1) < 0.995;
                const isShiftedY = Math.abs((activeLayout.y ?? 50) - 50) > 0.5;
                const expectedRatio = bleedBox.w / bleedBox.h;
                const uploadedRatio = natural ? natural.w / natural.h : expectedRatio;
                const ratioTooWide = natural ? uploadedRatio > expectedRatio + 0.04 : false;
                const needsFix = activeHasImage && (isContain || isShortScale || isShiftedY);

                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] bg-blue-50/70 border border-blue-200/80 text-blue-950 rounded-md px-3 py-1.5 font-mono tabular-nums">
                      <span className="font-sans font-semibold text-blue-900">
                        {side === 'back' ? 'Back Backdrop' : 'Front Backdrop'} ({isContain ? 'Safe Box Only' : 'Full Fill Bleed'}):
                      </span>
                      <span className="font-semibold">{fmtInPair(activeImgBox.w, activeImgBox.h)}</span>
                      <span className="text-blue-700">·</span>
                      <span>{fmtPxPair(activeImgBox.w, activeImgBox.h)} @ 300 DPI</span>
                      {natural && (
                        <>
                          <span className="text-blue-700">·</span>
                          <span className="text-slate-700">
                            Uploaded: {natural.w.toLocaleString()} × {natural.h.toLocaleString()} px
                          </span>
                        </>
                      )}
                    </div>

                    {(needsFix || ratioTooWide) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-300/80 text-amber-950 rounded-md px-3 py-2 text-[11px]">
                        <span className="leading-snug">
                          {isContain
                            ? 'Safe Box mode leaves empty gaps on the top & bottom (use it only for logos/small art). Switch to Fill Bleed above for a full backdrop.'
                            : isShortScale || isShiftedY
                            ? 'This backdrop is scaled or shifted off the top/bottom bleed edge — tap Fill Bleed to snap it edge-to-edge.'
                            : `Your uploaded image is wider than the full ${bleedBox.w.toFixed(3)} × ${bleedBox.h.toFixed(3)}" panel — Fill Bleed crops cleanly so top & bottom stay covered.`}
                        </span>
                        <button
                          type="button"
                          onClick={() => patchLayer(selectedLayer, { fit: 'cover', x: 50, y: 50, scale: 1 })}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded whitespace-nowrap shrink-0"
                        >
                          Fill Bleed
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              <p className="text-[11px] text-slate-500 text-center">
                <strong>For full backdrops in Canva: always use Fill Bleed</strong> ({fmtInPair(backBleedBox.w, backBleedBox.h)} · {fmtPxPair(backBleedBox.w, backBleedBox.h)}) so art touches the very top &amp; bottom edges. <strong>Safe Box</strong> is only for small centered logos or illustrations (leaves a top/bottom border).
              </p>

              {/* Optional Back Cover "About This Book" Editor */}
              <div className="pt-3 border-t border-slate-200">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      About This Book (Back Cover)
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(config.showAboutThisBook)}
                        onChange={(e) => {
                          onUpdateConfig({ showAboutThisBook: e.target.checked });
                          if (e.target.checked) setSelectedLayer('backText');
                        }}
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
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={linkAboutLayers}
                          onChange={(e) => setLinkAboutLayers(e.target.checked)}
                          className="w-3.5 h-3.5 accent-blue-700 rounded"
                        />
                        Drag heading &amp; text together
                      </label>
                      {showAboutOnCanvas && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedLayer('backText');
                            wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded whitespace-nowrap"
                        >
                          <Move className="w-3 h-3" aria-hidden="true" />
                          Drag on Back Cover
                        </button>
                      )}
                    </div>
                    <p className="text-[10.5px] text-slate-500">
                      {showAbout
                        ? 'Live on the Back Cover above — drag it anywhere and it exports at that exact spot in your PDF.'
                        : showAboutOnCanvas
                        ? 'Preview box is live on the Back Cover above — drag it now, then type your blurb above to include it in the PDF.'
                        : 'Check "Show on cover & PDF" (or type text above) to place a draggable About This Book box on the Back Cover.'}
                    </p>
                  </div>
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
              KDP Barcode (2.0 × 1.2&quot; · Leave KDP barcode box unchecked)
              <InfoTip
                title="Amazon KDP Barcode Zone"
                description="Shown automatically at Amazon's exact 2.0 × 1.2 in placement (0.25 in from bottom & spine/right trim) so your text stays clear. No barcode or white box is drawn in your PDF — leave 'My cover has a barcode' unchecked when uploading to KDP."
              />
            </span>
          </div>
        </div>
      </section>

      {/* Cover Artwork Dimensions Guide (Always Visible — Inches + 300 DPI Pixels) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center">
              Cover Artwork Sizes (Back, Front &amp; Full Wrap)
              <InfoTip
                title="Exact Sizing for Back & Front Cover Art"
                description="Use the Fill Bleed size when making background art in Canva, Photoshop, or AI tools so zero white edges appear after cutting. Always keep text and faces away from the 2.0 × 1.2 in barcode box on the back bottom-right."
              />
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Exact canvas dimensions for{' '}
              <strong className="font-semibold text-slate-900">
                {metrics.trimWidth} × {metrics.trimHeight}&quot; {config.binding === 'hardcover' ? 'Hardcover' : 'Paperback'}
              </strong>{' '}
              ({metrics.evenSpinePageCount} pp) at print-ready <strong>300 DPI</strong>.
            </p>
          </div>
          <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
            Bleed / Wrap: {bleedWrap.toFixed(3)}&quot; · Spine: {spineW.toFixed(3)}&quot;
            {hinge > 0 ? ` · Hinge: ${hinge.toFixed(3)}"` : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              key: 'back',
              eyebrow: 'BACK COVER BACKDROP (USE THIS IN CANVA)',
              badge: (backImgLayer.fit ?? 'cover') === 'cover' ? 'Active: Fill Bleed' : 'Active: Safe Box',
              highlighted: true,
              primaryIn: fmtInPair(backBleedBox.w, backBleedBox.h),
              primaryPx: `${toPx300(backBleedBox.w)} × ${toPx300(backBleedBox.h)} px`,
              primaryPxDisplay: fmtPxPair(backBleedBox.w, backBleedBox.h),
              safeIn: fmtInPair(backSafeBox.w, backSafeBox.h),
              safePx: fmtPxPair(backSafeBox.w, backSafeBox.h),
              note: `Full top-to-bottom backdrop with ${bleedWrap.toFixed(3)}" ${config.binding === 'hardcover' ? 'wrap flap' : 'bleed'}. Keep text & faces clear of bottom ${config.readingDirection === 'ltr' ? 'right' : 'left'} barcode (2.0×1.2").`,
              onSelect: () => {
                setSelectedLayer('backImage');
                wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              },
              selectLabel: 'Highlight on wrap',
            },
            {
              key: 'front',
              eyebrow: 'FRONT COVER BACKDROP (USE THIS IN CANVA)',
              badge: (frontImgLayer.fit ?? 'cover') === 'cover' ? 'Active: Fill Bleed' : 'Active: Safe Box',
              highlighted: false,
              primaryIn: fmtInPair(frontBleedBox.w, frontBleedBox.h),
              primaryPx: `${toPx300(frontBleedBox.w)} × ${toPx300(frontBleedBox.h)} px`,
              primaryPxDisplay: fmtPxPair(frontBleedBox.w, frontBleedBox.h),
              safeIn: fmtInPair(frontSafeBox.w, frontSafeBox.h),
              safePx: fmtPxPair(frontSafeBox.w, frontSafeBox.h),
              note: `Full top-to-bottom backdrop with ${bleedWrap.toFixed(3)}" ${config.binding === 'hardcover' ? 'wrap flap' : 'bleed'}. Keep titles inside the ${safePadX.toFixed(3)}" blue safe line.`,
              onSelect: () => {
                setSelectedLayer('frontImage');
                wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              },
              selectLabel: 'Highlight on wrap',
            },
            {
              key: 'wrap',
              eyebrow: 'FULL COVER WRAP (PDF)',
              badge: `Spine ${spineW.toFixed(3)}"`,
              highlighted: false,
              primaryIn: fmtInPair(wrapW, wrapH),
              primaryPx: `${toPx300(wrapW)} × ${toPx300(wrapH)} px`,
              primaryPxDisplay: fmtPxPair(wrapW, wrapH),
              safeIn: `${barcodeW.toFixed(3)} × ${barcodeH.toFixed(3)}"`,
              safePx: fmtPxPair(barcodeW, barcodeH),
              isWrapCard: true,
              note: `Combined Back + ${hinge > 0 ? 'Hinges + ' : ''}Spine (${spineW.toFixed(3)}") + Front + outer ${bleedWrap.toFixed(3)}" ${config.binding === 'hardcover' ? 'wrap flap' : 'bleed'}.`,
              onSelect: undefined,
              selectLabel: undefined,
            },
          ].map((card) => {
            const pxCopied = copiedSpecKey === `${card.key}-px`;
            const inCopied = copiedSpecKey === `${card.key}-in`;
            return (
              <div
                key={card.key}
                className={`bg-white rounded-md p-4 flex flex-col justify-between gap-3 border ${
                  card.highlighted
                    ? 'border-blue-600/70 ring-1 ring-blue-600/15'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-bold tracking-wider ${
                        card.highlighted ? 'text-blue-700' : 'text-slate-500'
                      }`}
                    >
                      {card.eyebrow}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded tabular-nums whitespace-nowrap">
                      {card.badge}
                    </span>
                  </div>

                  <div>
                    <p className="font-mono text-lg font-bold text-slate-900 tabular-nums leading-tight">
                      {card.primaryIn}
                    </p>
                    <p className="font-mono text-xs text-blue-700 font-semibold tabular-nums mt-0.5">
                      {card.primaryPxDisplay}{' '}
                      <span className="text-[10px] font-normal text-slate-500">@ 300 DPI</span>
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-2 space-y-1 text-[11px] font-mono tabular-nums">
                    <div className="flex items-center justify-between gap-2 text-slate-600">
                      <span className="font-sans">
                        {card.isWrapCard ? 'Barcode keep-out' : 'Text / Logo Safe Zone'}
                      </span>
                      <span className="text-slate-900 font-medium">{card.safeIn}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-slate-500 text-[10.5px]">
                      <span className="font-sans">
                        {card.isWrapCard ? 'Keep-out (300 DPI)' : 'Not for full backdrop'}
                      </span>
                      <span>{card.safePx}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-snug">{card.note}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleCopySpec(`${card.key}-px`, card.primaryPx)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap"
                  >
                    {pxCopied ? (
                      <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    {pxCopied ? 'Copied px' : 'Copy px'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopySpec(`${card.key}-in`, card.primaryIn)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap"
                  >
                    {inCopied ? (
                      <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    {inCopied ? 'Copied in' : 'Copy in'}
                  </button>
                  {card.onSelect && (
                    <button
                      type="button"
                      onClick={card.onSelect}
                      className="ml-auto text-[10.5px] font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      {card.selectLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Exact Breakdown Table for Back Art / Front Art / Barcode Clearance */}
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-xs min-w-[560px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left py-2 px-4 font-semibold">Artwork Zone</th>
                <th className="text-right py-2 px-4 font-semibold">Width × Height (in)</th>
                <th className="text-right py-2 px-4 font-semibold">300 DPI Pixels</th>
                <th className="text-left py-2 px-4 font-semibold">What It Covers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
              <tr className="bg-blue-50/40">
                <td className="py-2 px-4 font-sans font-semibold text-slate-900">Back Cover Art (Fill Bleed)</td>
                <td className="py-2 px-4 text-right text-slate-900 font-semibold">{fmtInPair(backBleedBox.w, backBleedBox.h)}</td>
                <td className="py-2 px-4 text-right text-blue-800 font-semibold">{fmtPxPair(backBleedBox.w, backBleedBox.h)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">
                  Outer {bleedWrap.toFixed(3)}&quot; {config.binding === 'hardcover' ? 'wrap' : 'bleed'} + full back panel up to {hinge > 0 ? 'hinge' : 'spine'}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-sans text-slate-700">Text &amp; Logo Safe Zone Only (Inside)</td>
                <td className="py-2 px-4 text-right text-slate-900">{fmtInPair(backSafeBox.w, backSafeBox.h)}</td>
                <td className="py-2 px-4 text-right text-slate-700">{fmtPxPair(backSafeBox.w, backSafeBox.h)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">Keep titles/faces inside here — do NOT use this size for full backdrops</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-sans text-slate-700">Front Cover Art (Fill Bleed)</td>
                <td className="py-2 px-4 text-right text-slate-900">{fmtInPair(frontBleedBox.w, frontBleedBox.h)}</td>
                <td className="py-2 px-4 text-right text-slate-700">{fmtPxPair(frontBleedBox.w, frontBleedBox.h)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">
                  {hinge > 0 ? 'Hinge' : 'Spine'} to outer {bleedWrap.toFixed(3)}&quot; {config.binding === 'hardcover' ? 'wrap' : 'bleed'} edge
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-sans text-slate-700">Visible Panel (Trim Size)</td>
                <td className="py-2 px-4 text-right text-slate-900">{fmtInPair(metrics.trimWidth, metrics.trimHeight)}</td>
                <td className="py-2 px-4 text-right text-slate-700">{fmtPxPair(metrics.trimWidth, metrics.trimHeight)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">Final printed front or back face after trimming</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-sans text-slate-700">Spine Width</td>
                <td className="py-2 px-4 text-right text-slate-900">{spineW.toFixed(3)} × {metrics.trimHeight.toFixed(3)}&quot;</td>
                <td className="py-2 px-4 text-right text-slate-700">{fmtPxPair(spineW, metrics.trimHeight)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">
                  {metrics.evenSpinePageCount >= 80 ? 'Eligible for spine text' : 'Under 80 pp — leave spine blank'}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-sans text-slate-700">Barcode Keep-Out (Back)</td>
                <td className="py-2 px-4 text-right text-slate-900">{fmtInPair(barcodeW, barcodeH)}</td>
                <td className="py-2 px-4 text-right text-slate-700">{fmtPxPair(barcodeW, barcodeH)}</td>
                <td className="py-2 px-4 font-sans text-slate-600">
                  0.25&quot; from bottom &amp; {config.readingDirection === 'ltr' ? (hinge > 0 ? 'left hinge' : 'spine') : 'outer left edge'} (keep text clear)
                </td>
              </tr>
            </tbody>
          </table>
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
