import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ChecklistView } from './components/ChecklistView';
import { CoverAndSpecsView } from './components/CoverAndSpecsView';
import { DraftsView } from './components/DraftsView';
import { ImportPdfModal, type PdfImportDestination } from './components/ImportPdfModal';
import { InspectorSidebar } from './components/InspectorSidebar';
import { InstallAppBanner } from './components/InstallAppBanner';
import { JournalView } from './components/JournalView';
import { NewStoryModal } from './components/NewStoryModal';
import { ProofCanvas } from './components/ProofCanvas';
import { PromptStudioView } from './components/PromptStudioView';
import { ResearchLabView } from './components/ResearchLabView';
import { SakuraAmbientLayer } from './components/SakuraAmbientLayer';
import { StoryEditorModal } from './components/StoryEditorModal';
import { TearOutGallery } from './components/TearOutGallery';
import { TopBar, type StudioView } from './components/TopBar';
import {
  DEFAULT_BOOK_CONFIG,
  PAPER_SPECS,
  computeKdpMetrics,
  getExpectedManuscriptPageCount,
  getMaxPages,
  getMinPages,
  getTrimPreset,
  reflowCoverDesignerForConfigChange,
  resolveCompatibleBookConfig,
  runComplianceChecks,
  type BindingType,
  type BookConfig,
  type BookFormatType,
  type ComplianceCheck,
  type CoverDesignerState,
  type IndexStyle,
  type OverlayImageItem,
} from './lib/kdpSpecs';
import {
  SVG_ACTIVITY_LIBRARY,
  buildCompleteManuscriptSequence,
  buildRenderedSequence,
  clearLegacyLocalStorageLibrary,
  countMaxConsecutiveBlankPages,
  createNewDraft,
  downloadDraftAsJson,
  getDefaultIndexHeading,
  insertOrUpdateIndexPage,
  loadDeviceLibrary,
  makeDefaultPage,
  migrateLegacyCoversToConfig,
  normalizeDraft,
  resolveAboutThisBook,
  type ActivityTemplateId,
  type ActivityType,
  type BookDraft,
  type BookPageItem,
  type JournalEntry,
} from './lib/bookModel';
import {
  getSavedActiveDraftId,
  loadAllDraftsFromDb,
  requestPersistentStorage,
  saveDraftsDiffToDb,
  setSavedActiveDraftId,
} from './lib/deviceStorage';
import { exportKdpCoverWrapPdf, exportKdpPdf } from './lib/pdfExport';
import { enhanceImageFileForPrint } from './lib/imageEnhancer';
import { sampleCoverPaletteForSpine } from './lib/coverStyle';
import { sliceStyleRanges } from './lib/inlineText';
import type { PromptPackResult } from './lib/promptGenerator';

const MOBILE_TABS: Array<{ id: StudioView; label: string }> = [
  { id: 'studio', label: 'Proof Studio' },
  { id: 'pages', label: 'Pages' },
  { id: 'journal', label: 'Journal' },
  { id: 'prompts', label: 'Prompt Pack' },
  { id: 'research', label: 'Research' },
  { id: 'specs', label: 'Specs' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'checklist', label: 'Checklist' },
];

async function readImageFile(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  cleanName: string;
  wasUpscaled?: boolean;
  enhanced?: boolean;
} | null> {
  const result = await enhanceImageFileForPrint(file);
  if (!result) return null;
  return {
    dataUrl: result.dataUrl,
    width: result.width,
    height: result.height,
    cleanName: result.cleanName,
    wasUpscaled: result.wasUpscaled,
    enhanced: result.enhanced,
  };
}

export default function App() {
  const [drafts, setDrafts] = useState<BookDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string>('');
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [activeView, setActiveView] = useState<StudioView>('studio');
  const [selectedPageIndex, setSelectedPageIndex] = useState<number>(0);
  const [isNewStoryOpen, setIsNewStoryOpen] = useState(false);
  const [isImportPdfOpen, setIsImportPdfOpen] = useState(false);
  const [storyEditorPageId, setStoryEditorPageId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [sidebarTabOverride, setSidebarTabOverride] = useState<{ tab: 'book' | 'page'; seq: number } | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const studioTopRef = useRef<HTMLDivElement>(null);

  const openPageEditorPanel = () => {
    setIsSidebarOpen(true);
    setSidebarTabOverride((prev) => ({ tab: 'page', seq: (prev?.seq ?? 0) + 1 }));
    if (window.innerWidth < 1024) {
      studioTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const bulkInputRef = useRef<HTMLInputElement>(null);
  const singleInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const backCoverInputRef = useRef<HTMLInputElement>(null);
  const backPageImageInputRef = useRef<HTMLInputElement>(null);
  const storyImageInputRef = useRef<HTMLInputElement>(null);
  const extraPageImageInputRef = useRef<HTMLInputElement>(null);
  const extraCoverImageInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetPageIdRef = useRef<string | null>(null);
  const backPageTargetIdRef = useRef<string | null>(null);
  const storyImageTargetIdRef = useRef<string | null>(null);
  const extraPageTargetIdRef = useRef<string | null>(null);
  const extraCoverSideRef = useRef<'front' | 'back'>('front');
  const persistedMetaRef = useRef<Map<string, number>>(new Map());
  const latestDraftsRef = useRef<BookDraft[]>([]);
  const saveTimerRef = useRef<number | null>(null);
  const historyRef = useRef<{
    draftId: string;
    past: BookDraft[];
    future: BookDraft[];
    lastPushAt: number;
  }>({ draftId: '', past: [], future: [], lastPushAt: 0 });
  const [historyMeta, setHistoryMeta] = useState<{
    canUndo: boolean;
    canRedo: boolean;
    undoCount: number;
    redoCount: number;
  }>({
    canUndo: false,
    canRedo: false,
    undoCount: 0,
    redoCount: 0,
  });

  const syncHistoryMeta = () => {
    const h = historyRef.current;
    setHistoryMeta({
      canUndo: h.past.length > 0,
      canRedo: h.future.length > 0,
      undoCount: h.past.length,
      redoCount: h.future.length,
    });
  };

  // Fast async hydration from IndexedDB (+ one-time migration off 5 MB localStorage)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const dbDrafts = await loadAllDraftsFromDb();
      let resolved: BookDraft[] = dbDrafts.map((d) => normalizeDraft(d));

      if (resolved.length === 0) {
        const legacy = loadDeviceLibrary();
        if (legacy.length > 0) {
          resolved = legacy;
          const migrated = await saveDraftsDiffToDb(legacy, []);
          if (migrated.ok) {
            clearLegacyLocalStorageLibrary();
          }
        }
      } else {
        // Ensure any leftover legacy localStorage blob is cleared so quota never fills
        clearLegacyLocalStorageLibrary();
      }

      if (cancelled) return;
      const meta = new Map<string, number>();
      for (const d of resolved) {
        meta.set(d.id, d.updatedAt || 0);
      }
      persistedMetaRef.current = meta;
      latestDraftsRef.current = resolved;

      const savedActiveId = getSavedActiveDraftId();
      const nextActiveId =
        resolved.find((d) => d.id === savedActiveId)?.id ?? resolved[0]?.id ?? '';

      setDrafts(resolved);
      setActiveDraftId(nextActiveId);
      setIsStorageReady(true);
      void requestPersistentStorage();
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist tiny activeDraftId pointer
  useEffect(() => {
    if (!isStorageReady) return;
    setSavedActiveDraftId(activeDraftId);
  }, [activeDraftId, isStorageReady]);

  const flushPendingSaves = () => {
    if (!isStorageReady) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const current = latestDraftsRef.current;
    const prevMeta = persistedMetaRef.current;
    const changed: BookDraft[] = [];
    const seen = new Set<string>();

    for (const d of current) {
      seen.add(d.id);
      const stamp = d.updatedAt || 0;
      if (prevMeta.get(d.id) !== stamp) {
        changed.push(d);
      }
    }
    const deletedIds: string[] = [];
    for (const oldId of prevMeta.keys()) {
      if (!seen.has(oldId)) deletedIds.push(oldId);
    }

    if (changed.length === 0 && deletedIds.length === 0) return;

    const nextMeta = new Map<string, number>();
    for (const d of current) {
      nextMeta.set(d.id, d.updatedAt || 0);
    }
    persistedMetaRef.current = nextMeta;

    void saveDraftsDiffToDb(changed, deletedIds).then((res) => {
      if (!res.ok && res.error) {
        setNotice({ kind: 'error', text: res.error });
      }
    });
  };

  // Debounced incremental diff saves to IndexedDB (keeps dragging & typing silky smooth)
  useEffect(() => {
    latestDraftsRef.current = drafts;
    if (!isStorageReady) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      flushPendingSaves();
    }, 280);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [drafts, isStorageReady]);

  // Flush pending IndexedDB writes immediately when tab closes or backgrounds
  useEffect(() => {
    const onHide = () => flushPendingSaves();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingSaves();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isStorageReady]);

  const activeDraft: BookDraft | null = useMemo(() => {
    if (drafts.length === 0) return null;
    return drafts.find((d) => d.id === activeDraftId) ?? drafts[0] ?? null;
  }, [drafts, activeDraftId]);

  const config = activeDraft ? activeDraft.config : DEFAULT_BOOK_CONFIG;
  const pages = activeDraft ? activeDraft.pages : [];

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Reset undo/redo history cleanly whenever switching to a different draft
  useEffect(() => {
    if (historyRef.current.draftId !== activeDraftId) {
      historyRef.current = { draftId: activeDraftId, past: [], future: [], lastPushAt: 0 };
      setHistoryMeta({ canUndo: false, canRedo: false, undoCount: 0, redoCount: 0 });
    }
  }, [activeDraftId]);

  const updateActiveDraft = (
    updater: (draft: BookDraft) => BookDraft,
    opts?: { coalesce?: boolean; skipHistory?: boolean }
  ) => {
    if (!activeDraft) return;
    if (!opts?.skipHistory) {
      const h = historyRef.current;
      if (h.draftId !== activeDraft.id) {
        h.draftId = activeDraft.id;
        h.past = [];
        h.future = [];
        h.lastPushAt = 0;
      }
      const now = Date.now();
      const shouldPush = !opts?.coalesce || now - h.lastPushAt > 450 || h.past.length === 0;
      if (shouldPush) {
        h.past.push(activeDraft);
        if (h.past.length > 30) h.past.shift();
        h.lastPushAt = now;
      }
      h.future = [];
      syncHistoryMeta();
    }
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === activeDraft.id
          ? { ...updater(d), updatedAt: Date.now() }
          : d
      )
    );
  };

  const handleUndo = () => {
    const h = historyRef.current;
    if (!activeDraft || h.draftId !== activeDraft.id || h.past.length === 0) return;
    const previous = h.past.pop()!;
    h.future.push(activeDraft);
    h.lastPushAt = 0;
    syncHistoryMeta();
    setDrafts((prev) =>
      prev.map((d) => (d.id === activeDraft.id ? { ...previous, updatedAt: Date.now() } : d))
    );
  };

  const handleRedo = () => {
    const h = historyRef.current;
    if (!activeDraft || h.draftId !== activeDraft.id || h.future.length === 0) return;
    const next = h.future.pop()!;
    h.past.push(activeDraft);
    h.lastPushAt = 0;
    syncHistoryMeta();
    setDrafts((prev) =>
      prev.map((d) => (d.id === activeDraft.id ? { ...next, updatedAt: Date.now() } : d))
    );
  };

  // Global keyboard shortcuts for Undo (Cmd/Ctrl+Z) & Redo (Cmd/Ctrl+Shift+Z or Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const sequence = useMemo(
    () =>
      buildRenderedSequence(
        pages,
        config.singleSidedTearOut,
        config.readingDirection,
        config.defaultBackDesign
      ),
    [pages, config.singleSidedTearOut, config.readingDirection, config.defaultBackDesign]
  );

  const completeManuscriptSeq = useMemo(() => {
    const minP = getMinPages(config.binding, config.paperType);
    return buildCompleteManuscriptSequence(pages, config, minP);
  }, [
    pages,
    config.binding,
    config.paperType,
    config.targetPageCount,
    config.lockCoverSize,
    config.autoPageCountFromContent,
    config.formatType,
    config.singleSidedTearOut,
    config.readingDirection,
    config.defaultBackDesign,
  ]);

  const metrics = useMemo(
    () => computeKdpMetrics(config, Math.max(sequence.length, completeManuscriptSeq.length)),
    [config, sequence.length, completeManuscriptSeq.length]
  );

  const checks = useMemo(() => {
    const baseChecks = runComplianceChecks(config, metrics, sequence.length);
    const { maxMidConsecutive, trailingBlankCount } = countMaxConsecutiveBlankPages(completeManuscriptSeq);
    const blankIssue = maxMidConsecutive > 4 || trailingBlankCount > 10;
    const blankCheck: ComplianceCheck = {
      id: 'blank-pages',
      title: blankIssue
        ? `Too many consecutive blank pages (${maxMidConsecutive} mid · ${trailingBlankCount} end)`
        : 'Consecutive blank pages within KDP limits',
      status: blankIssue ? 'warning' : 'pass',
      detail: blankIssue
        ? 'KDP allows at most 4 consecutive blank pages mid-book and 10 at the end.'
        : `Max ${maxMidConsecutive} consecutive blank mid-book · ${trailingBlankCount} trailing blank leaf(ves) including reserved barcode sheet.`,
    };
    return [...baseChecks, blankCheck];
  }, [config, metrics, sequence.length, completeManuscriptSeq]);

  const activeSequencePage = sequence[Math.min(Math.max(selectedPageIndex, 0), Math.max(sequence.length - 1, 0))];
  const owningPageId = activeSequencePage
    ? activeSequencePage.item.id
        .replace(/^auto-backing-/, '')
        .replace(/^auto-pad-before-/, '')
    : null;
  const activeMasterPage = owningPageId
    ? pages.find((p) => p.id === owningPageId) ?? pages[0] ?? null
    : pages[0] ?? null;

  const handleUpdateConfig = (patch: Partial<BookConfig>) => {
    // Format is locked when a book is created so each draft stays focused on one format.
    const { formatType: _lockedFormat, ...safePatch } = patch;
    void _lockedFormat;
    const prevConfig = activeDraft?.config;
    const switchingBinding =
      Boolean(prevConfig) &&
      safePatch.binding !== undefined &&
      safePatch.binding !== prevConfig!.binding;

    if (switchingBinding && prevConfig) {
      const nextResolved = resolveCompatibleBookConfig(prevConfig, safePatch);
      const nextSeqLen = Math.max(1, sequence.length + 1);
      const nextEvenPages = getExpectedManuscriptPageCount(nextResolved, nextSeqLen);
      const nextTrim = getTrimPreset(nextResolved.trimId);
      const notes: string[] = [];
      if (nextResolved.trimId !== prevConfig.trimId) {
        notes.push(`trim → ${nextTrim.label}`);
      }
      if (nextResolved.paperType !== prevConfig.paperType) {
        notes.push(`paper → ${PAPER_SPECS[nextResolved.paperType].label}`);
      }
      notes.push(`${nextEvenPages} pp even`);
      if (prevConfig.coverDesigner) {
        notes.push('cover wrap reflowed');
      }
      setNotice({
        kind: 'success',
        text: `Switched to ${nextResolved.binding === 'hardcover' ? 'Hardcover' : 'Paperback'} (${notes.join(' · ')}).`,
      });
    }

    updateActiveDraft(
      (d) => {
        const resolved = resolveCompatibleBookConfig(d.config, safePatch);
        const geometryChanged =
          resolved.binding !== d.config.binding ||
          resolved.trimId !== d.config.trimId ||
          resolved.customTrimWidth !== d.config.customTrimWidth ||
          resolved.customTrimHeight !== d.config.customTrimHeight ||
          resolved.paperType !== d.config.paperType ||
          resolved.targetPageCount !== d.config.targetPageCount ||
          resolved.autoPageCountFromContent !== d.config.autoPageCountFromContent ||
          resolved.hasBleed !== d.config.hasBleed ||
          resolved.lockCoverSize !== d.config.lockCoverSize;
        let reflowedDesigner = resolved.coverDesigner;
        if (geometryChanged && d.config.coverDesigner && !('coverDesigner' in safePatch)) {
          const baseSeq = buildRenderedSequence(
            d.pages,
            resolved.singleSidedTearOut,
            resolved.readingDirection,
            resolved.defaultBackDesign
          );
          const expectedPages = getExpectedManuscriptPageCount(resolved, Math.max(1, baseSeq.length + 1));
          reflowedDesigner = reflowCoverDesignerForConfigChange(d.config, resolved, expectedPages);
        }
        const nextConfig: BookConfig = reflowedDesigner
          ? { ...resolved, coverDesigner: reflowedDesigner }
          : resolved;
        // When Bleed is turned OFF, cleanly reset any full-bleed pages back to safe 'contain' fit so images never clip unexpectedly
        const nextPages =
          safePatch.hasBleed === false
            ? d.pages.map((p) =>
                p.scaleMode === 'cover_bleed' ? { ...p, scaleMode: 'contain' as const } : p
              )
            : d.pages;
        return {
          ...d,
          config: nextConfig,
          pages: nextPages,
        };
      },
      { coalesce: !switchingBinding }
    );
  };

  const handleApplyFullBleedAll = () => {
    updateActiveDraft((d) => ({
      ...d,
      config: resolveCompatibleBookConfig(d.config, { hasBleed: true }),
      pages: d.pages.map((p) =>
        p.kind === 'artwork' || p.kind === 'svg_activity'
          ? { ...p, scaleMode: 'cover_bleed' as const }
          : p
      ),
    }));
    setNotice({
      kind: 'success',
      text: 'Bleed enabled and all artwork pages set to full bleed edge-to-edge.',
    });
  };

  const handleUpdatePage = (id: string, patch: Partial<BookPageItem>) => {
    updateActiveDraft(
      (d) => ({
        ...d,
        config:
          patch.scaleMode === 'cover_bleed' && !d.config.hasBleed
            ? resolveCompatibleBookConfig(d.config, { hasBleed: true })
            : d.config,
        pages: d.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }),
      { coalesce: true }
    );
  };

  const importFilesAsNewPages = async (files: File[]) => {
    const parsedFiles: Array<{ dataUrl: string; width: number; height: number; cleanName: string }> = [];
    for (const file of files) {
      const parsed = await readImageFile(file);
      if (parsed) parsedFiles.push(parsed);
    }
    if (!parsedFiles.length) return;

    const addedInterior = parsedFiles.length;

    updateActiveDraft((d) => {
      const existingCount = d.pages.length;
      const isCutoutBook = d.config.formatType === 'kids_cutout';
      const interiorItems = parsedFiles.map((parsed, idx) => {
        const absIdx = existingCount + idx;
        const activityType: ActivityType = isCutoutBook
          ? absIdx % 2 === 0
            ? 'cutout'
            : 'coloring'
          : 'activity';
        return makeDefaultPage({
          role: 'interior',
          activityType,
          title: parsed.cleanName || `Page ${absIdx + 1}`,
          caption: '',
          category:
            activityType === 'coloring'
              ? 'Coloring Sheet'
              : activityType === 'cutout'
              ? 'Cutout Sheet'
              : 'Imported Image',
          imageUrl: parsed.dataUrl,
          imageNaturalWidth: parsed.width,
          imageNaturalHeight: parsed.height,
          isTearOut: isCutoutBook,
          scaleMode: d.config.formatType === 'kids_story' && d.config.hasBleed ? 'cover_bleed' : 'contain',
          showHeaderText: false,
        });
      });

      return {
        ...d,
        pages: [...d.pages, ...interiorItems],
      };
    });

    setSelectedPageIndex(sequence.length);
    setNotice({
      kind: 'success',
      text: `Added ${addedInterior} interior ${addedInterior === 1 ? 'page' : 'pages'} to your ${config.binding} book. (Edit covers in Book Specs.)`,
    });
  };

  const handleBulkInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) await importFilesAsNewPages(files);
    e.target.value = '';
  };

  const handleSingleInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetPageIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    const parsed = await readImageFile(file);
    if (!parsed) return;

    const targetPage = pages.find((p) => p.id === targetId);
    const isTitleTarget = targetPage?.kind === 'title';

    handleUpdatePage(targetId, {
      imageUrl: parsed.dataUrl,
      imageNaturalWidth: parsed.width,
      imageNaturalHeight: parsed.height,
      ...(isTitleTarget
        ? { hideTitleArt: false }
        : {
            category: targetPage?.activityType === 'coloring' ? 'Coloring Sheet' : 'Imported Image',
            title: parsed.cleanName || targetPage?.title || 'Imported Page',
          }),
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      imageRotation: 0,
    });
    const fitW = config.formatType === 'kids_cutout' ? metrics.tearOutFrameWidth : metrics.safeWidth;
    const fitH = config.formatType === 'kids_cutout' ? metrics.tearOutFrameHeight : metrics.safeHeight;
    setNotice({
      kind: 'success',
      text: isTitleTarget
        ? 'Updated artwork on your Title Page.'
        : `Image fitted to ${fitW.toFixed(2)} × ${fitH.toFixed(2)} in.`,
    });
  };

  const applyCoverImageFile = async (side: 'front' | 'back', file: File) => {
    const parsed = await readImageFile(file);
    if (!parsed) return;
    const prevDesign = activeDraft?.config.coverDesigner ?? {};
    const nextFrontUrl =
      side === 'front'
        ? parsed.dataUrl
        : prevDesign.frontImage?.url === ''
        ? undefined
        : prevDesign.frontImage?.url ?? activeDraft?.config.coverImageUrl;
    const nextBackUrl =
      side === 'back'
        ? parsed.dataUrl
        : prevDesign.backImage?.url === ''
        ? undefined
        : prevDesign.backImage?.url;
    const shouldAutoSampleSpine = prevDesign.spine?.style === 'cover_match';
    const sampledSpine = shouldAutoSampleSpine
      ? await sampleCoverPaletteForSpine(nextFrontUrl, nextBackUrl)
      : null;

    updateActiveDraft((d) => {
      const curDesign = d.config.coverDesigner ?? {};
      const nextSpine = sampledSpine
        ? {
            ...curDesign.spine,
            style: 'cover_match' as const,
            leftColor: sampledSpine.leftColor,
            middleColor: sampledSpine.middleColor,
            rightColor: sampledSpine.rightColor,
            bgColor: sampledSpine.bgColor,
            bgColorEnd: sampledSpine.bgColorEnd,
            accentColor: sampledSpine.accentColor,
            textColor: sampledSpine.textColor,
          }
        : curDesign.spine;
      if (side === 'front') {
        return {
          ...d,
          config: {
            ...d.config,
            coverImageUrl: parsed.dataUrl,
            coverDesigner: {
              ...curDesign,
              ...(nextSpine ? { spine: nextSpine } : {}),
              frontImage: {
                x: 50,
                y: 50,
                scale: 1,
                fit: 'cover',
                url: parsed.dataUrl,
              },
            },
          },
        };
      }
      return {
        ...d,
        config: {
          ...d.config,
          coverDesigner: {
            ...curDesign,
            ...(nextSpine ? { spine: nextSpine } : {}),
            backImage: {
              x: 50,
              y: 50,
              scale: 1,
              fit: 'cover',
              url: parsed.dataUrl,
            },
          },
        },
      };
    });
    setNotice({
      kind: 'success',
      text:
        side === 'front'
          ? `Placed full-size artwork on the Front Cover${sampledSpine ? ' and auto-matched the spine palette' : ''}.`
          : `Placed full-size artwork on the Back Cover${sampledSpine ? ' and auto-matched the spine palette' : ''}.`,
    });
  };

  const handleCoverInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await applyCoverImageFile('front', file);
  };

  const handleBackCoverInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await applyCoverImageFile('back', file);
  };

  const handleRemoveCoverImage = (side: 'front' | 'back') => {
    updateActiveDraft((d) => {
      const prevDesign = d.config.coverDesigner ?? {};
      if (side === 'front') {
        return {
          ...d,
          config: {
            ...d.config,
            coverImageUrl: undefined,
            coverDesigner: {
              ...prevDesign,
              frontImage: {
                x: 50,
                y: 50,
                scale: 1,
                fit: prevDesign.frontImage?.fit ?? 'cover',
                url: '',
              },
            },
          },
        };
      }
      return {
        ...d,
        config: {
          ...d.config,
          coverDesigner: {
            ...prevDesign,
            backImage: {
              x: 50,
              y: 50,
              scale: 1,
              fit: prevDesign.backImage?.fit ?? 'cover',
              url: '',
            },
          },
        },
      };
    });
    setNotice({
      kind: 'success',
      text: side === 'front' ? 'Removed Front Cover artwork.' : 'Removed Back Cover artwork.',
    });
  };

  const handleUpdateCoverDesigner = (next: CoverDesignerState) => {
    handleUpdateConfig({ coverDesigner: next });
  };

  const triggerPageUpload = (pageId: string) => {
    replaceTargetPageIdRef.current = pageId;
    singleInputRef.current?.click();
  };

  const handleBackPageImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = backPageTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    const parsed = await readImageFile(file);
    if (!parsed) return;
    handleUpdatePage(targetId, {
      backDesign: 'custom_image',
      backImageUrl: parsed.dataUrl,
    });
    setNotice({
      kind: 'success',
      text: 'Added custom design to the reverse (BACK) side of this sheet.',
    });
  };

  const triggerBackPageImageUpload = (pageId: string) => {
    backPageTargetIdRef.current = pageId;
    backPageImageInputRef.current?.click();
  };

  const handleClearBackPageImage = (pageId: string) => {
    handleUpdatePage(pageId, {
      backImageUrl: undefined,
      backDesign: undefined,
    });
  };

  const handleStoryImageInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = storyImageTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    const parsed = await readImageFile(file);
    if (!parsed) return;
    const targetPage = pages.find((p) => p.id === targetId);
    handleUpdatePage(targetId, {
      storyImageUrl: parsed.dataUrl,
      storyImageNaturalWidth: parsed.width,
      storyImageNaturalHeight: parsed.height,
      storyImagePosition: targetPage?.storyImagePosition ?? 'top',
      storyImageWidthPct: targetPage?.storyImageWidthPct ?? 85,
    });
    setNotice({
      kind: 'success',
      text: 'Added inline illustration inside your story page.',
    });
  };

  const triggerStoryImageUpload = (pageId: string) => {
    storyImageTargetIdRef.current = pageId;
    storyImageInputRef.current?.click();
  };

  const handleClearStoryImage = (pageId: string) => {
    handleUpdatePage(pageId, {
      storyImageUrl: undefined,
      storyImageCaption: undefined,
      storyImageNaturalWidth: undefined,
      storyImageNaturalHeight: undefined,
    });
    setNotice({ kind: 'success', text: 'Removed inline story image.' });
  };

  const triggerExtraPageImageUpload = (pageId: string) => {
    extraPageTargetIdRef.current = pageId;
    extraPageImageInputRef.current?.click();
  };

  const handleExtraPageImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const targetId = extraPageTargetIdRef.current;
    e.target.value = '';
    if (files.length === 0 || !targetId) return;
    const newItems: OverlayImageItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const parsed = await readImageFile(files[i]);
      if (!parsed) continue;
      newItems.push({
        id: `ov-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        url: parsed.dataUrl,
        alt: parsed.cleanName || 'Extra image',
        x: 50 + (i % 3) * 8 - 8,
        y: 50 + (i % 3) * 6 - 6,
        widthPct: 30,
        rotation: 0,
        opacity: 1,
        radiusPct: 6,
        borderStyle: 'none',
        shadow: true,
        naturalWidth: parsed.width,
        naturalHeight: parsed.height,
      });
    }
    if (newItems.length === 0) return;
    updateActiveDraft((d) => ({
      ...d,
      pages: d.pages.map((p) =>
        p.id === targetId
          ? { ...p, extraImages: [...(p.extraImages ?? []), ...newItems] }
          : p
      ),
    }));
    setNotice({
      kind: 'success',
      text: `Added ${newItems.length} print-enhanced ${newItems.length === 1 ? 'image' : 'images'} to this page.`,
    });
  };

  const handleUpdatePageExtraImage = (
    pageId: string,
    imageId: string,
    patch: Partial<OverlayImageItem>
  ) => {
    updateActiveDraft((d) => ({
      ...d,
      pages: d.pages.map((p) =>
        p.id === pageId
          ? {
              ...p,
              extraImages: (p.extraImages ?? []).map((img) =>
                img.id === imageId ? { ...img, ...patch } : img
              ),
            }
          : p
      ),
    }));
  };

  const triggerExtraCoverImageUpload = (side: 'front' | 'back') => {
    extraCoverSideRef.current = side;
    extraCoverImageInputRef.current?.click();
  };

  const handleExtraCoverImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const side = extraCoverSideRef.current;
    e.target.value = '';
    if (files.length === 0) return;
    const newItems: OverlayImageItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const parsed = await readImageFile(files[i]);
      if (!parsed) continue;
      newItems.push({
        id: `cov-ov-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        url: parsed.dataUrl,
        alt: parsed.cleanName || 'Cover accent',
        x: 50 + (i % 3) * 10 - 10,
        y: side === 'front' ? 56 : 64,
        widthPct: 28,
        rotation: 0,
        opacity: 1,
        radiusPct: 8,
        borderStyle: 'white',
        shadow: true,
        naturalWidth: parsed.width,
        naturalHeight: parsed.height,
      });
    }
    if (newItems.length === 0) return;
    updateActiveDraft((d) => {
      const prevDesign = d.config.coverDesigner ?? {};
      const key = side === 'front' ? 'frontExtraImages' : 'backExtraImages';
      return {
        ...d,
        config: {
          ...d.config,
          coverDesigner: {
            ...prevDesign,
            [key]: [...(prevDesign[key] ?? []), ...newItems],
          },
        },
      };
    });
    setNotice({
      kind: 'success',
      text: `Added ${newItems.length} print-enhanced accent ${newItems.length === 1 ? 'image' : 'images'} to the ${side === 'front' ? 'Front' : 'Back'} Cover.`,
    });
  };

  const handleSplitStoryPage = (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    if (!target) return;
    const raw = (target.bodyText || '').trim();
    const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim());
    if (paragraphs.length < 2) {
      setNotice({
        kind: 'error',
        text: 'Add a blank line between paragraphs to split onto the next page.',
      });
      return;
    }
    const mid = Math.ceil(paragraphs.length / 2);
    const firstHalf = paragraphs.slice(0, mid).join('\n\n');
    const secondHalf = paragraphs.slice(mid).join('\n\n');
    const originalBody = target.bodyText || '';
    const firstStart = Math.max(0, originalBody.indexOf(paragraphs[0]));
    const secondStart = Math.max(firstHalf.length, originalBody.indexOf(paragraphs[mid], firstStart + firstHalf.length));
    const firstRanges = sliceStyleRanges(
      target.bodyStyleRanges,
      firstStart,
      firstStart + firstHalf.length
    );
    const secondRanges = sliceStyleRanges(
      target.bodyStyleRanges,
      secondStart,
      secondStart + secondHalf.length
    );
    const continuation = makeDefaultPage({
      kind: 'story_text',
      role: 'interior',
      activityType: 'story',
      title: `${target.title || 'Story'} (cont.)`,
      bodyText: secondHalf,
      bodyStyleRanges: secondRanges,
      category: 'Text Page',
      isTearOut: false,
      showHeaderText: false,
      typography: target.typography ? { ...target.typography } : undefined,
    });
    updateActiveDraft((d) => {
      const idx = d.pages.findIndex((p) => p.id === pageId);
      if (idx < 0) return d;
      const copy = [...d.pages];
      copy[idx] = { ...copy[idx], bodyText: firstHalf, bodyStyleRanges: firstRanges };
      copy.splice(idx + 1, 0, continuation);
      return { ...d, pages: copy };
    });
    setNotice({
      kind: 'success',
      text: 'Split remaining paragraphs onto a new continuation page.',
    });
  };

  const handleClearPageImage = (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    handleUpdatePage(pageId, {
      imageUrl: undefined,
      imageNaturalWidth: undefined,
      imageNaturalHeight: undefined,
      category:
        target?.activityType === 'coloring'
          ? 'Coloring Sheet'
          : config.formatType === 'kids_cutout'
          ? 'Empty Cutout Slot'
          : 'Empty Artwork Page',
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      imageRotation: 0,
    });
  };

  const handleAddEmptyCutoutPage = (activityType: ActivityType = 'cutout') => {
    const interiorCount = pages.length;
    const shouldCut =
      config.formatType === 'kids_cutout' &&
      (activityType === 'cutout' ||
        activityType === 'cutout_and_color' ||
        activityType === 'coloring');
    const newPage = makeDefaultPage({
      role: 'interior',
      activityType,
      title:
        activityType === 'coloring'
          ? `Coloring Page ${interiorCount + 1}`
          : activityType === 'cutout_and_color'
          ? `Cut & Color ${interiorCount + 1}`
          : `Page ${interiorCount + 1}`,
      caption: '',
      category:
        activityType === 'coloring'
          ? 'Coloring Sheet'
          : activityType === 'cutout_and_color'
          ? 'Cut & Color'
          : config.formatType === 'kids_cutout'
          ? 'Cutout Sheet'
          : 'Empty Artwork Page',
      isTearOut: shouldCut,
      scaleMode: config.formatType === 'kids_story' && config.hasBleed ? 'cover_bleed' : 'contain',
      showHeaderText: false,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    setSelectedPageIndex(sequence.length);
  };

  const handleAddSvgTemplatePage = (templateId: ActivityTemplateId) => {
    const tpl = SVG_ACTIVITY_LIBRARY.find((t) => t.id === templateId);
    if (!tpl) return;
    const isColoringOnly = tpl.id.startsWith('coloring_');
    const newPage = makeDefaultPage({
      kind: 'svg_activity',
      role: 'interior',
      activityType: isColoringOnly ? 'coloring' : 'cutout_and_color',
      svgTemplateId: tpl.id,
      title: tpl.title,
      caption: tpl.caption,
      category: tpl.category,
      isTearOut: config.formatType === 'kids_cutout',
      showHeaderText: true,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    setSelectedPageIndex(sequence.length);
    setNotice({ kind: 'success', text: `Added "${tpl.title}" template.` });
  };

  const handleLoadPromptPack = (pack: PromptPackResult) => {
    updateActiveDraft((d) => {
      const interiorPages = pack.pages.map((p) => {
        const act: ActivityType = p.activityType === 'cover' ? 'activity' : p.activityType;
        const isStorySlot = act === 'story';
        return makeDefaultPage({
          kind: isStorySlot ? 'story_text' : 'artwork',
          role: 'interior',
          activityType: act,
          title: p.title,
          caption: p.caption,
          bodyText: isStorySlot
            ? [
                p.verseRef ? `${p.verseRef}${p.verseTheme ? ` — ${p.verseTheme}` : ''}` : '',
                '',
                p.prompt,
              ]
                .filter((line, idx) => idx === 2 || Boolean(line))
                .join('\n')
            : undefined,
          category: isStorySlot
            ? 'Text Page'
            : act === 'coloring'
            ? 'Coloring Sheet'
            : act === 'cutout_and_color'
            ? 'Cut & Color'
            : act === 'cutout'
            ? 'Cutout Sheet'
            : 'Activity Sheet',
          isTearOut: d.config.formatType === 'kids_cutout' && p.isTearOut,
          showHeaderText: true,
        });
      });

      const maxP = getMaxPages(
        d.config.binding,
        d.config.paperType,
        d.config.trimId,
        d.config.customTrimWidth,
        d.config.customTrimHeight
      );
      const renderedCount = d.config.singleSidedTearOut
        ? interiorPages.reduce((acc, item) => acc + (item.isTearOut || item.activityType === 'coloring' || item.activityType === 'cutout_and_color' ? 2 : 1), 0)
        : interiorPages.length;
      const evenTarget = renderedCount % 2 === 0 ? renderedCount : renderedCount + 1;

      return {
        ...d,
        config: {
          ...d.config,
          title: pack.bookTitle,
          targetPageCount: Math.min(maxP, Math.max(getMinPages(d.config.binding, d.config.paperType), evenTarget)),
        },
        pages: interiorPages,
      };
    });
    setSelectedPageIndex(0);
    setActiveView('pages');
    setNotice({
      kind: 'success',
      text: `Loaded ${pack.pages.length} unique interior slots into "${pack.bookTitle}". Edit covers in Book Specs.`,
    });
  };

  const handleStoryTextPageAdded = () => {
    setSelectedPageIndex(sequence.length);
  };

  const handleAddStoryTextPage = () => {
    const newPage = makeDefaultPage({
      kind: 'story_text',
      role: 'interior',
      activityType: 'story',
      title: `Chapter ${pages.filter((p) => p.kind === 'story_text').length + 1}`,
      bodyText: 'Write your story or chapter text here...',
      category: 'Text Page',
      isTearOut: false,
      showHeaderText: true,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    handleStoryTextPageAdded();
  };

  const handleAddMatchingIllustration = (storyPageId: string) => {
    if (!activeDraft) return;
    const sourceIdx = activeDraft.pages.findIndex((p) => p.id === storyPageId);
    if (sourceIdx < 0) return;
    const sourcePage = activeDraft.pages[sourceIdx];
    const hintSource = (sourcePage.title || sourcePage.bodyText || '').trim();
    const shortHint = hintSource
      ? `${hintSource.slice(0, 42).trim()}${hintSource.length > 42 ? '…' : ''}`
      : 'this page';
    const illustrationPage = makeDefaultPage({
      kind: 'artwork',
      role: 'interior',
      activityType: config.formatType === 'kids_cutout' ? 'coloring' : 'story',
      title: '',
      caption: `Illustration for: ${shortHint}`,
      category: 'Illustration Page',
      isTearOut: config.formatType === 'kids_cutout',
      showHeaderText: false,
      scaleMode: config.hasBleed ? 'cover_bleed' : 'contain',
    });

    const nextPages = [...activeDraft.pages];
    nextPages.splice(sourceIdx + 1, 0, illustrationPage);
    updateActiveDraft((d) => {
      const idx = d.pages.findIndex((p) => p.id === storyPageId);
      if (idx < 0) return d;
      const copy = [...d.pages];
      copy.splice(idx + 1, 0, illustrationPage);
      return { ...d, pages: copy };
    });

    const nextSeq = buildRenderedSequence(
      nextPages,
      config.singleSidedTearOut,
      config.readingDirection,
      config.defaultBackDesign
    );
    const jumpIdx = nextSeq.findIndex((s) => s.item.id === illustrationPage.id);
    if (jumpIdx >= 0) setSelectedPageIndex(jumpIdx);
    setActiveView('studio');
    setSidebarTabOverride((prev) => ({ tab: 'page', seq: (prev?.seq ?? 0) + 1 }));
    setNotice({
      kind: 'success',
      text: 'Added a matching illustration page right next to this text page.',
    });
  };

  const handleAddWordsAndIllustrationPair = () => {
    if (!activeDraft) return;
    const storyNum = activeDraft.pages.filter((p) => p.kind === 'story_text').length + 1;
    const wordsPage = makeDefaultPage({
      kind: 'story_text',
      role: 'interior',
      activityType: 'story',
      title: '',
      bodyText: 'Write a sentence or paragraph for this spread...',
      category: 'Text Page',
      isTearOut: false,
      showHeaderText: false,
    });
    const illustrationPage = makeDefaultPage({
      kind: 'artwork',
      role: 'interior',
      activityType: config.formatType === 'kids_cutout' ? 'coloring' : 'story',
      title: '',
      caption: `Illustration for spread ${storyNum}`,
      category: 'Illustration Page',
      isTearOut: config.formatType === 'kids_cutout',
      showHeaderText: false,
      scaleMode: config.hasBleed ? 'cover_bleed' : 'contain',
    });

    const nextPages = [...activeDraft.pages, wordsPage, illustrationPage];
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, wordsPage, illustrationPage] }));

    const nextSeq = buildRenderedSequence(
      nextPages,
      config.singleSidedTearOut,
      config.readingDirection,
      config.defaultBackDesign
    );
    const jumpIdx = nextSeq.findIndex((s) => s.item.id === wordsPage.id);
    if (jumpIdx >= 0) setSelectedPageIndex(jumpIdx);
    setActiveView('studio');
    setSidebarTabOverride((prev) => ({ tab: 'page', seq: (prev?.seq ?? 0) + 1 }));
    setNotice({
      kind: 'success',
      text: 'Added a paired Words + Picture spread.',
    });
  };

  const handleImportPdfPages = (
    importedPages: BookPageItem[],
    mode: PdfImportDestination,
    fileName: string,
    meta?: { resumeAfterPageId?: string | null; skippedDuplicates?: number; blendedCount?: number }
  ) => {
    if (!activeDraft || importedPages.length === 0) return;
    const firstImportedId = importedPages[0].id;
    let nextPages: BookPageItem[];

    const computeMerged = (existing: BookPageItem[]): BookPageItem[] => {
      if (mode === 'replace') {
        const frontMatter = existing.filter((p) => p.kind === 'title' || p.kind === 'index');
        return [...frontMatter, ...importedPages];
      }
      if (mode === 'resume' && meta?.resumeAfterPageId) {
        const anchorIdx = existing.findIndex((p) => p.id === meta.resumeAfterPageId);
        if (anchorIdx >= 0) {
          const copy = [...existing];
          copy.splice(anchorIdx + 1, 0, ...importedPages);
          return copy;
        }
      }
      return [...existing, ...importedPages];
    };

    nextPages = computeMerged(activeDraft.pages);
    updateActiveDraft((d) => ({ ...d, pages: computeMerged(d.pages) }));

    const nextSeq = buildRenderedSequence(
      nextPages,
      config.singleSidedTearOut,
      config.readingDirection,
      config.defaultBackDesign
    );
    const jumpIdx = nextSeq.findIndex((s) => s.item.id === firstImportedId);
    if (jumpIdx >= 0) setSelectedPageIndex(jumpIdx);
    setActiveView('studio');
    const detailParts: string[] = [];
    if (meta?.skippedDuplicates && meta.skippedDuplicates > 0) {
      detailParts.push(`skipped ${meta.skippedDuplicates} duplicate ${meta.skippedDuplicates === 1 ? 'page' : 'pages'}`);
    }
    if (meta?.blendedCount && meta.blendedCount > 0) {
      detailParts.push(`blended ${meta.blendedCount} partial ${meta.blendedCount === 1 ? 'page' : 'pages'}`);
    }
    const detailNote = detailParts.length > 0 ? ` (${detailParts.join(' · ')})` : '';
    setNotice({
      kind: 'success',
      text: `${mode === 'resume' ? 'Resumed with' : mode === 'replace' ? 'Replaced body with' : 'Imported'} ${importedPages.length} KDP-formatted ${
        importedPages.length === 1 ? 'page' : 'pages'
      } from "${fileName}"${detailNote}.`,
    });
  };

  const handleAddTitlePage = () => {
    const newPage = makeDefaultPage({
      kind: 'title',
      role: 'interior',
      activityType: 'title',
      title: 'Title Page',
      category: 'Front Matter',
      isTearOut: false,
      isFrontPage: true,
      showHeaderText: false,
    });
    updateActiveDraft((d) => ({ ...d, pages: [newPage, ...d.pages] }));
    setSelectedPageIndex(0);
  };

  const handleToggleIndexPage = (style: IndexStyle | null) => {
    if (!activeDraft) return;
    if (style === null) {
      updateActiveDraft((d) => ({
        ...d,
        pages: d.pages.filter((p) => p.kind !== 'index'),
      }));
      setNotice({ kind: 'success', text: 'Removed Index / Glossary page.' });
      return;
    }
    const nextPages = insertOrUpdateIndexPage(activeDraft.pages, style);
    updateActiveDraft((d) => ({
      ...d,
      config: { ...d.config, indexStyle: style },
      pages: insertOrUpdateIndexPage(d.pages, style),
    }));
    const idxPageIndex = buildRenderedSequence(
      nextPages,
      config.singleSidedTearOut,
      config.readingDirection,
      config.defaultBackDesign
    ).findIndex((s) => s.item.kind === 'index');
    if (idxPageIndex >= 0) setSelectedPageIndex(idxPageIndex);
    setNotice({
      kind: 'success',
      text: `${getDefaultIndexHeading(style)} placed on Page 2 right after Title Page.`,
    });
  };

  const handleMovePage = (id: string, dir: -1 | 1) => {
    updateActiveDraft((d) => {
      const idx = d.pages.findIndex((p) => p.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= d.pages.length) return d;
      const copy = [...d.pages];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...d, pages: copy };
    });
  };

  const handleDeletePage = (id: string) => {
    updateActiveDraft((d) => ({
      ...d,
      pages: d.pages.filter((p) => p.id !== id),
    }));
    setSelectedPageIndex((i) => Math.max(0, i - 1));
    if (storyEditorPageId === id) setStoryEditorPageId(null);
  };

  const handleClearAllPages = () => {
    updateActiveDraft((d) => ({ ...d, pages: [] }));
    setSelectedPageIndex(0);
    setNotice({ kind: 'success', text: 'Cleared interior pages. Your cover artwork stays in Book Specs.' });
  };

  const handleFillToMinimum = () => {
    const needed = metrics.minPages - sequence.length;
    if (needed <= 0) return;
    const count = config.singleSidedTearOut ? Math.ceil(needed / 2) : needed;
    const existingInterior = pages.length;
    const extra: BookPageItem[] = [];
    const isCutoutMode = config.formatType === 'kids_cutout';
    for (let i = 0; i < count; i++) {
      const idx = existingInterior + i;
      if (!isCutoutMode) {
        extra.push(
          makeDefaultPage({
            kind: 'practice',
            role: 'interior',
            activityType: 'activity',
            title: 'Notes',
            caption: '',
            category: 'Notes Page',
            isTearOut: false,
            showHeaderText: false,
          })
        );
        continue;
      }
      const mod = idx % 3;
      const activityType: ActivityType =
        mod === 0 ? 'cutout' : mod === 1 ? 'coloring' : 'cutout_and_color';
      extra.push(
        makeDefaultPage({
          role: 'interior',
          activityType,
          title:
            activityType === 'coloring'
              ? `Coloring Page ${idx + 1}`
              : activityType === 'cutout_and_color'
              ? `Cut & Color ${idx + 1}`
              : `Cutout Page ${idx + 1}`,
          caption: '',
          category:
            activityType === 'coloring'
              ? 'Coloring Sheet'
              : activityType === 'cutout_and_color'
              ? 'Cut & Color'
              : 'Cutout Sheet',
          isTearOut: true,
          showHeaderText: false,
        })
      );
    }
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, ...extra] }));
    setNotice({
      kind: 'success',
      text: isCutoutMode
        ? `Added ${extra.length} alternating Cutout / Coloring / Cut & Color interior pages.`
        : `Added ${extra.length} clean lined Notes pages to reach KDP's minimum page count.`,
    });
  };

  const handleCreateNewStory = (opts: {
    title: string;
    author: string;
    formatType: BookFormatType;
    binding: BindingType;
    includeStarterPage: boolean;
  }) => {
    const fresh = createNewDraft(opts);
    setDrafts((prev) => [fresh, ...prev]);
    setActiveDraftId(fresh.id);
    setSelectedPageIndex(0);
    setActiveView('studio');
    setNotice({ kind: 'success', text: `Created "${fresh.config.title}".` });
  };

  const handleRenameDraft = (id: string, title: string) => {
    const cleaned = title.trim();
    if (!cleaned) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, updatedAt: Date.now(), config: { ...d.config, title: cleaned } }
          : d
      )
    );
    setNotice({ kind: 'success', text: `Renamed book to "${cleaned}".` });
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      if (remaining.length === 0) {
        setActiveDraftId('');
        setSelectedPageIndex(0);
        return [];
      }
      if (id === activeDraftId) {
        setActiveDraftId(remaining[0].id);
        setSelectedPageIndex(0);
      }
      return remaining;
    });
    setNotice({ kind: 'success', text: 'Draft permanently removed from this browser.' });
  };

  const handleDeleteAllDrafts = () => {
    setDrafts([]);
    setActiveDraftId('');
    setSelectedPageIndex(0);
    setNotice({ kind: 'success', text: 'All drafts removed from this browser.' });
  };

  const handleImportJsonDraft = (draft: BookDraft) => {
    const normalized: BookDraft = migrateLegacyCoversToConfig({
      ...draft,
      pages: Array.isArray(draft.pages) ? draft.pages : [],
    });
    setDrafts((prev) => [normalized, ...prev]);
    setActiveDraftId(normalized.id);
    setSelectedPageIndex(0);
    setActiveView('studio');
    setNotice({ kind: 'success', text: `Imported draft "${normalized.config.title}".` });
  };

  const handleApplyFix = (action: NonNullable<ComplianceCheck['fixAction']>) => {
    if (action === 'switch_trim') {
      handleUpdateConfig({ trimId: metrics.recommendedFallbackTrimId ?? '8.25x11' });
    } else if (action === 'switch_paper') {
      handleUpdateConfig({ paperType: 'premium_color' });
    } else if (action === 'raise_pages') {
      handleUpdateConfig({ targetPageCount: metrics.minPages });
    } else if (action === 'clamp_pages') {
      handleUpdateConfig({ targetPageCount: metrics.maxPages });
    } else if (action === 'clamp_custom_trim') {
      handleUpdateConfig({
        customTrimWidth: Math.min(8.5, Math.max(4, config.customTrimWidth)),
        customTrimHeight: Math.min(11.69, Math.max(6, config.customTrimHeight)),
      });
    } else if (action === 'snap_margins') {
      handleUpdateConfig({ tearOutClearance: 0.25 });
    } else if (action === 'disable_bleed') {
      handleUpdateConfig({ hasBleed: false });
    }
  };

  const exportDraftPdf = async (draft: BookDraft, includeGuides: boolean) => {
    if (isExporting) return;
    const seq = buildRenderedSequence(
      draft.pages,
      draft.config.singleSidedTearOut,
      draft.config.readingDirection,
      draft.config.defaultBackDesign
    );
    const m = computeKdpMetrics(draft.config, seq.length);
    setIsExporting(true);
    setExportProgress('Preparing...');
    try {
      await exportKdpPdf(draft.config, m, seq, {
        includeGuides,
        onProgress: (cur, total) => setExportProgress(`${cur}/${total} pp`),
      });
      setNotice({
        kind: 'success',
        text: includeGuides
          ? `Downloaded Proof PDF with guides (${seq.length} pages).`
          : `Downloaded KDP Upload PDF (${seq.length} pages).`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const exportCompleteManuscriptPdf = async (draft: BookDraft) => {
    if (isExporting) return;
    const minP = getMinPages(draft.config.binding, draft.config.paperType);
    const fullSeq = buildCompleteManuscriptSequence(draft.pages, draft.config, minP);
    const m = computeKdpMetrics(draft.config, fullSeq.length);
    setIsExporting(true);
    setExportProgress('Preparing manuscript...');
    try {
      await exportKdpPdf(draft.config, m, fullSeq, {
        includeGuides: false,
        filenameSuffix: `kdp-manuscript-${fullSeq.length}pp`,
        onProgress: (cur, total) => setExportProgress(`${cur}/${total} pp`),
      });
      setNotice({
        kind: 'success',
        text: `Downloaded Complete KDP Manuscript PDF (${fullSeq.length} pages, ready to upload!).`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Manuscript export failed.',
      });
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const exportCoverWrapPdf = async (draft: BookDraft) => {
    if (isExporting) return;
    const minP = getMinPages(draft.config.binding, draft.config.paperType);
    const fullSeq = buildCompleteManuscriptSequence(draft.pages, draft.config, minP);
    // Use the exact locked KDP metrics matching the Complete Manuscript PDF so cover spine & interior ALWAYS agree 1:1
    const m = computeKdpMetrics(draft.config, fullSeq.length);
    const frontUrlOverride = draft.config.coverDesigner?.frontImage?.url;
    const coverArtUrl =
      frontUrlOverride === ''
        ? undefined
        : frontUrlOverride || draft.config.coverImageUrl;
    const backUrlOverride = draft.config.coverDesigner?.backImage?.url;
    const backArtUrl = backUrlOverride === '' ? undefined : backUrlOverride;
    const about = resolveAboutThisBook(draft.config);

    setIsExporting(true);
    setExportProgress('Building cover...');
    try {
      await exportKdpCoverWrapPdf(draft.config, m, {
        frontImageUrl: coverArtUrl,
        backImageUrl: backArtUrl,
        backHeading: about.text ? about.heading : undefined,
        backText: about.text || undefined,
        pageCountOverride: m.evenSpinePageCount,
      });
      setNotice({
        kind: 'success',
        text: `Downloaded KDP Cover Wrap PDF (${m.coverWrapWidth.toFixed(3)}×${m.coverWrapHeight.toFixed(3)}").`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Cover export failed.',
      });
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  return (
    <div className="fp-app-backdrop min-h-dvh w-full max-w-full overflow-x-hidden flex flex-col text-slate-900">
      <SakuraAmbientLayer />
      <input
        ref={bulkInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleBulkInputChange}
        className="sr-only"
      />
      <input
        ref={singleInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleSingleInputChange}
        className="sr-only"
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleCoverInputChange}
        className="sr-only"
      />
      <input
        ref={backCoverInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleBackCoverInputChange}
        className="sr-only"
      />
      <input
        ref={backPageImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleBackPageImageChange}
        className="sr-only"
      />
      <input
        ref={storyImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleStoryImageInputChange}
        className="sr-only"
      />
      <input
        ref={extraPageImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleExtraPageImageChange}
        className="sr-only"
      />
      <input
        ref={extraCoverImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleExtraCoverImageChange}
        className="sr-only"
      />

      <div className="relative z-10 flex-1 flex flex-col w-full max-w-full">
      <InstallAppBanner />

      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        onExportCompleteManuscript={() => activeDraft && exportCompleteManuscriptPdf(activeDraft)}
        onExportCoverWrap={() => activeDraft && exportCoverWrapPdf(activeDraft)}
        onExportCurrentPages={() => activeDraft && exportDraftPdf(activeDraft, false)}
        onExportProofGuides={() => activeDraft && exportDraftPdf(activeDraft, true)}
        isExporting={isExporting}
        exportProgress={exportProgress}
        draftCount={drafts.length}
        canExport={Boolean(activeDraft && activeDraft.pages.length > 0)}
        expectedManuscriptPages={completeManuscriptSeq.length}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        undoCount={historyMeta.undoCount}
        redoCount={historyMeta.redoCount}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      <div className="md:hidden bg-white/84 backdrop-blur-lg border-b border-pink-200/70 px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
        {MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveView(tab.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-all ${
              activeView === tab.id
                ? 'fp-glow-btn text-white'
                : 'text-slate-600 hover:bg-pink-50/80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {!isStorageReady ? (
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="text-xs font-medium text-slate-400">Loading library…</div>
        </main>
      ) : activeView !== 'drafts' && !activeDraft ? (
        <main className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-md w-full bg-white border border-dashed border-slate-300 rounded-lg p-10 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-slate-900">
              Start your own KDP book
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your drafts stay private to this browser. Create a fresh book with your own title, author name, and official Amazon KDP format—or import a saved JSON backup from another device.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsNewStoryOpen(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
              >
                New Book
              </button>
              <button
                type="button"
                onClick={() => setActiveView('drafts')}
                className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
              >
                Import Draft JSON
              </button>
            </div>
          </div>
        </main>
      ) : (
        <>
          {activeView === 'studio' && activeDraft && (
            <div ref={studioTopRef} className="flex-1 w-full max-w-full overflow-x-hidden flex flex-col lg:flex-row">
              {isSidebarOpen && (
                <InspectorSidebar
                  config={config}
                  metrics={metrics}
                  activePage={activeMasterPage}
                  onUpdateConfig={handleUpdateConfig}
                  onUpdatePage={handleUpdatePage}
                  onUploadForPage={triggerPageUpload}
                  onUploadBackPageImage={triggerBackPageImageUpload}
                  onClearBackPageImage={handleClearBackPageImage}
                  onUploadStoryImage={triggerStoryImageUpload}
                  onClearStoryImage={handleClearStoryImage}
                  onUploadExtraPageImage={triggerExtraPageImageUpload}
                  onAddMatchingIllustration={handleAddMatchingIllustration}
                  onOpenStoryEditor={setStoryEditorPageId}
                  onOpenImportPdf={() => setIsImportPdfOpen(true)}
                  onBulkUpload={() => bulkInputRef.current?.click()}
                  onClearPageImage={handleClearPageImage}
                  onDeletePage={handleDeletePage}
                  onNewStory={() => setIsNewStoryOpen(true)}
                  onApplyFullBleedAll={handleApplyFullBleedAll}
                  totalMasterPages={pages.length}
                  tabOverride={sidebarTabOverride}
                  sequence={sequence}
                  onToggleIndexPage={handleToggleIndexPage}
                  onSelectPageIndex={setSelectedPageIndex}
                />
              )}
              <ProofCanvas
                config={config}
                metrics={metrics}
                sequence={sequence}
                selectedPageIndex={selectedPageIndex}
                onSelectPageIndex={setSelectedPageIndex}
                onDropImageFiles={importFilesAsNewPages}
                onTriggerBulkUpload={() => bulkInputRef.current?.click()}
                onTriggerPageUpload={triggerPageUpload}
                onAddEmptyCutoutPage={() =>
                  config.formatType === 'kids_cutout'
                    ? handleAddEmptyCutoutPage('cutout')
                    : handleAddStoryTextPage()
                }
                onOpenStoryEditor={setStoryEditorPageId}
                onEditActivePage={openPageEditorPanel}
                onUpdateExtraImage={handleUpdatePageExtraImage}
                isSidebarOpen={isSidebarOpen}
                onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
                canUndo={historyMeta.canUndo}
                canRedo={historyMeta.canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
              />
            </div>
          )}

          {activeView === 'pages' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter">
              <TearOutGallery
                pages={pages}
                sequence={sequence}
                config={config}
                metrics={metrics}
                renderedPageCount={sequence.length}
                onTriggerBulkUpload={() => bulkInputRef.current?.click()}
                onTriggerPageUpload={triggerPageUpload}
                onOpenImportPdf={() => setIsImportPdfOpen(true)}
                onAddEmptyCutoutPage={handleAddEmptyCutoutPage}
                onAddSvgTemplatePage={handleAddSvgTemplatePage}
                onAddStoryTextPage={handleAddStoryTextPage}
                onAddWordsAndIllustrationPair={handleAddWordsAndIllustrationPair}
                onAddTitlePage={handleAddTitlePage}
                onAddOrOpenIndex={() => {
                  const existing = pages.find((p) => p.kind === 'index');
                  if (!existing) {
                    handleToggleIndexPage(config.indexStyle ?? 'contents');
                  } else {
                    const idx = sequence.findIndex((p) => p.item.id === existing.id);
                    if (idx >= 0) setSelectedPageIndex(idx);
                  }
                  setActiveView('studio');
                  setSidebarTabOverride((prev) => ({ tab: 'page', seq: (prev?.seq ?? 0) + 1 }));
                }}
                onUpdatePage={handleUpdatePage}
                onClearPageImage={handleClearPageImage}
                onMovePage={handleMovePage}
                onDeletePage={handleDeletePage}
                onClearAllPages={handleClearAllPages}
                onFillToMinimum={handleFillToMinimum}
                onOpenStoryEditor={setStoryEditorPageId}
                onJumpToPageInStudio={(pageId) => {
                  const idx = sequence.findIndex((p) => p.item.id === pageId);
                  if (idx >= 0) setSelectedPageIndex(idx);
                  setActiveView('studio');
                  setSidebarTabOverride((prev) => ({ tab: 'page', seq: (prev?.seq ?? 0) + 1 }));
                }}
                onOpenSpecs={() => setActiveView('specs')}
                canUndo={historyMeta.canUndo}
                canRedo={historyMeta.canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
              />
            </div>
          )}

          {activeView === 'journal' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter flex flex-col min-h-0">
              <JournalView
                bookTitle={config.title}
                config={config}
                entries={activeDraft.journalEntries ?? []}
                scratchpad={activeDraft.journalScratchpad ?? ''}
                dailyGoal={activeDraft.journalDailyGoal ?? 500}
                onUpdateEntries={(next: JournalEntry[], opts) =>
                  updateActiveDraft(
                    (d) => ({ ...d, journalEntries: next }),
                    opts?.coalesce ? { coalesce: true } : undefined
                  )
                }
                onUpdateScratchpad={(next: string) =>
                  updateActiveDraft((d) => ({ ...d, journalScratchpad: next }), { coalesce: true })
                }
                onUpdateDailyGoal={(next: number) =>
                  updateActiveDraft((d) => ({ ...d, journalDailyGoal: next }), { coalesce: true })
                }
                onSendEntryToBook={(title, plainBody) => {
                  const newPage = makeDefaultPage({
                    kind: 'story_text',
                    role: 'interior',
                    activityType: 'story',
                    title,
                    bodyText: plainBody,
                    category: 'Text Page',
                    isTearOut: false,
                    showHeaderText: true,
                  });
                  updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
                  setNotice({
                    kind: 'success',
                    text: `Sent "${title}" to your book as a new story page.`,
                  });
                }}
                onNotify={(kind, text) => setNotice({ kind, text })}
              />
            </div>
          )}

          {activeView === 'prompts' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter">
              <PromptStudioView
                key={activeDraft.id}
                config={config}
                metrics={metrics}
                onLoadPromptPack={handleLoadPromptPack}
                onNotify={(kind, text) => setNotice({ kind, text })}
              />
            </div>
          )}

          {activeView === 'research' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter">
              <ResearchLabView
                config={config}
                metrics={metrics}
                pageCount={sequence.length}
                onNotify={(kind, text) => setNotice({ kind, text })}
                onOpenPromptsForNiche={() => setActiveView('prompts')}
              />
            </div>
          )}

          {activeView === 'specs' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter">
              {(() => {
                const about = resolveAboutThisBook(config);
                return (
                  <CoverAndSpecsView
                    config={config}
                    metrics={metrics}
                    renderedPageCount={sequence.length}
                    frontImageUrl={
                      config.coverDesigner?.frontImage?.url === ''
                        ? undefined
                        : config.coverDesigner?.frontImage?.url || config.coverImageUrl
                    }
                    backImageUrl={
                      config.coverDesigner?.backImage?.url === ''
                        ? undefined
                        : config.coverDesigner?.backImage?.url
                    }
                    backHeading={about.text ? about.heading : undefined}
                    backText={about.text || undefined}
                    isExporting={isExporting}
                    onUploadCoverImage={() => coverInputRef.current?.click()}
                    onUploadBackCoverImage={() => backCoverInputRef.current?.click()}
                    onUploadExtraCoverImage={triggerExtraCoverImageUpload}
                    onDropCoverImageFile={applyCoverImageFile}
                    onRemoveCoverImage={handleRemoveCoverImage}
                    onUpdateCoverDesigner={handleUpdateCoverDesigner}
                    onDownloadCoverPdf={() => exportCoverWrapPdf(activeDraft)}
                    onUpdateConfig={handleUpdateConfig}
                  />
                );
              })()}
            </div>
          )}

          {activeView === 'checklist' && activeDraft && (
            <div className="flex-1 fp-3d-view-enter">
              <ChecklistView
                config={config}
                metrics={metrics}
                checks={checks}
                renderedPageCount={sequence.length}
                expectedManuscriptPages={completeManuscriptSeq.length}
                isExporting={isExporting}
                onUpdateConfig={handleUpdateConfig}
                onApplyFix={handleApplyFix}
                onExportCompleteManuscript={() => exportCompleteManuscriptPdf(activeDraft)}
                onExportCoverWrap={() => exportCoverWrapPdf(activeDraft)}
                onExportClean={() => exportDraftPdf(activeDraft, false)}
                onExportWithGuides={() => exportDraftPdf(activeDraft, true)}
                onDownloadJson={() => downloadDraftAsJson(activeDraft)}
              />
            </div>
          )}
        </>
      )}

      {activeView === 'drafts' && (
        <div className="flex-1 fp-3d-view-enter">
          <DraftsView
            drafts={drafts}
            activeDraftId={activeDraft?.id ?? ''}
            onOpenDraft={(id) => {
              setActiveDraftId(id);
              setSelectedPageIndex(0);
              setActiveView('studio');
            }}
            onNewStory={() => setIsNewStoryOpen(true)}
            onRenameDraft={handleRenameDraft}
            onDeleteDraft={handleDeleteDraft}
            onDeleteAllDrafts={handleDeleteAllDrafts}
            onImportJsonDraft={handleImportJsonDraft}
            onDownloadDraftPdf={(d) => exportDraftPdf(d, false)}
            isExporting={isExporting}
          />
        </div>
      )}

      <NewStoryModal
        open={isNewStoryOpen}
        onClose={() => setIsNewStoryOpen(false)}
        onCreate={handleCreateNewStory}
      />

      <ImportPdfModal
        open={isImportPdfOpen}
        config={config}
        metrics={metrics}
        existingPages={pages}
        onClose={() => setIsImportPdfOpen(false)}
        onImportPages={handleImportPdfPages}
      />

      <StoryEditorModal
        open={Boolean(storyEditorPageId)}
        page={storyEditorPageId ? pages.find((p) => p.id === storyEditorPageId) ?? null : null}
        pageNumber={
          storyEditorPageId
            ? (sequence.find((s) => s.item.id === storyEditorPageId)?.pageNumber ?? 1)
            : 1
        }
        config={config}
        metrics={metrics}
        sequence={sequence}
        onClose={() => setStoryEditorPageId(null)}
        onUpdatePage={handleUpdatePage}
        onUploadStoryImage={triggerStoryImageUpload}
        onClearStoryImage={handleClearStoryImage}
        onSplitPage={handleSplitStoryPage}
      />

      {notice && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md shadow-lg text-xs font-medium border ${
            notice.kind === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {notice.text}
        </div>
      )}
      </div>
    </div>
  );
}
