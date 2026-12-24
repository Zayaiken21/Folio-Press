import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ChecklistView } from './components/ChecklistView';
import { CoverAndSpecsView } from './components/CoverAndSpecsView';
import { DraftsView } from './components/DraftsView';
import { InspectorSidebar } from './components/InspectorSidebar';
import { NewStoryModal } from './components/NewStoryModal';
import { ProofCanvas } from './components/ProofCanvas';
import { TearOutGallery } from './components/TearOutGallery';
import { TopBar, type StudioView } from './components/TopBar';
import {
  BOOK_FORMAT_PRESETS,
  DEFAULT_BOOK_CONFIG,
  computeKdpMetrics,
  getAvailablePapers,
  getAvailableTrims,
  getMaxPages,
  getMinPages,
  getTrimPreset,
  runComplianceChecks,
  type BindingType,
  type BookConfig,
  type BookFormatType,
  type ComplianceCheck,
  type CoverDesignerState,
} from './lib/kdpSpecs';
import {
  buildCompleteManuscriptSequence,
  buildRenderedSequence,
  createNewDraft,
  downloadDraftAsJson,
  loadDeviceLibrary,
  makeDefaultPage,
  saveDeviceLibrary,
  type BookDraft,
  type BookPageItem,
} from './lib/bookModel';
import { exportKdpCoverWrapPdf, exportKdpPdf } from './lib/pdfExport';

const MOBILE_TABS: Array<{ id: StudioView; label: string }> = [
  { id: 'studio', label: 'Proof Studio' },
  { id: 'pages', label: 'Pages' },
  { id: 'specs', label: 'Specs' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'checklist', label: 'Checklist' },
];

async function readImageFile(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  cleanName: string;
} | null> {
  if (!file.type.startsWith('image/')) return null;
  const dataUrl = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
  if (!dataUrl) return null;
  const dims = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return { dataUrl, width: dims.width, height: dims.height, cleanName };
}

export default function App() {
  const initialDrafts = useMemo(() => loadDeviceLibrary(), []);
  const [drafts, setDrafts] = useState<BookDraft[]>(initialDrafts);
  const [activeDraftId, setActiveDraftId] = useState<string>(initialDrafts[0]?.id ?? '');
  const [activeView, setActiveView] = useState<StudioView>('studio');
  const [selectedPageIndex, setSelectedPageIndex] = useState<number>(0);
  const [isNewStoryOpen, setIsNewStoryOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const bulkInputRef = useRef<HTMLInputElement>(null);
  const singleInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const backCoverInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetPageIdRef = useRef<string | null>(null);

  const activeDraft: BookDraft | null = useMemo(() => {
    if (drafts.length === 0) return null;
    return drafts.find((d) => d.id === activeDraftId) ?? drafts[0] ?? null;
  }, [drafts, activeDraftId]);

  const config = activeDraft ? activeDraft.config : DEFAULT_BOOK_CONFIG;
  const pages = activeDraft ? activeDraft.pages : [];

  useEffect(() => {
    const res = saveDeviceLibrary(drafts);
    if (!res.ok && res.error) {
      setNotice({ kind: 'error', text: res.error });
    }
  }, [drafts]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const updateActiveDraft = (updater: (draft: BookDraft) => BookDraft) => {
    if (!activeDraft) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === activeDraft.id
          ? { ...updater(d), updatedAt: Date.now() }
          : d
      )
    );
  };

  const sequence = useMemo(
    () => buildRenderedSequence(pages, config.singleSidedTearOut, config.readingDirection),
    [pages, config.singleSidedTearOut, config.readingDirection]
  );

  const metrics = useMemo(
    () => computeKdpMetrics(config, sequence.length),
    [config, sequence.length]
  );

  const checks = useMemo(
    () => runComplianceChecks(config, metrics, sequence.length),
    [config, metrics, sequence.length]
  );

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
    updateActiveDraft((d) => ({ ...d, config: { ...d.config, ...patch } }));
  };

  const handleSwitchFormat = (formatType: BookFormatType) => {
    const preset = BOOK_FORMAT_PRESETS[formatType].defaults;
    const binding = config.binding;
    const validTrims = getAvailableTrims(binding);
    const desiredTrimId = preset.trimId ?? config.trimId;

    let nextTrimId = desiredTrimId;
    if (!validTrims.some((t) => t.id === nextTrimId)) {
      if (desiredTrimId === '8.5x11') nextTrimId = '8.25x11';
      else if (desiredTrimId === '8.5x8.5') nextTrimId = '7x10';
      else nextTrimId = validTrims[0]?.id ?? '6x9';
    }

    const validPapers = getAvailablePapers(binding, nextTrimId);
    const desiredPaper = preset.paperType ?? config.paperType;
    const nextPaper = validPapers.includes(desiredPaper)
      ? desiredPaper
      : validPapers.includes('premium_color')
      ? 'premium_color'
      : validPapers[0];

    const minP = getMinPages(binding, nextPaper);
    const maxP = getMaxPages(binding, nextPaper, nextTrimId, config.customTrimWidth, config.customTrimHeight);
    const nextPageCount = Math.min(maxP, Math.max(minP, config.targetPageCount));
    const nextHasBleed = Boolean(preset.hasBleed);

    updateActiveDraft((d) => ({
      ...d,
      config: {
        ...d.config,
        ...preset,
        binding,
        trimId: nextTrimId,
        paperType: nextPaper,
        targetPageCount: nextPageCount,
      },
      pages: d.pages.map((page) => {
        const wasCutoutCaption = page.caption === 'Color & cut along the dashed line.';
        if (formatType === 'kids_cutout') {
          const canCut = page.kind === 'artwork' || page.kind === 'svg_activity';
          return {
            ...page,
            isTearOut: canCut,
            scaleMode: 'contain',
            showHeaderText: canCut || page.kind === 'story_text',
          };
        }
        if (formatType === 'kids_story') {
          return {
            ...page,
            isTearOut: false,
            scaleMode: page.kind === 'artwork' && nextHasBleed ? 'cover_bleed' : 'contain',
            showHeaderText: false,
            caption: wasCutoutCaption ? '' : page.caption,
          };
        }
        return {
          ...page,
          isTearOut: false,
          scaleMode: 'contain',
          showHeaderText: page.kind === 'story_text',
          caption: wasCutoutCaption ? '' : page.caption,
        };
      }),
    }));

    setSelectedPageIndex(0);
    const trimLabel = getTrimPreset(nextTrimId).label;
    setNotice({
      kind: 'success',
      text: `Reformatted to ${BOOK_FORMAT_PRESETS[formatType].label} (${trimLabel}, ${binding}, ${nextHasBleed ? 'Bleed ON' : 'No Bleed'}).`,
    });
  };

  const handleUpdatePage = (id: string, patch: Partial<BookPageItem>) => {
    updateActiveDraft((d) => ({
      ...d,
      pages: d.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const importFilesAsNewPages = async (files: File[]) => {
    const newItems: BookPageItem[] = [];
    for (const file of files) {
      const parsed = await readImageFile(file);
      if (!parsed) continue;
      newItems.push(
        makeDefaultPage({
          title: parsed.cleanName || 'Imported Page',
          caption: '',
          category: 'Imported Image',
          imageUrl: parsed.dataUrl,
          imageNaturalWidth: parsed.width,
          imageNaturalHeight: parsed.height,
          isTearOut: config.formatType === 'kids_cutout',
          scaleMode: config.formatType === 'kids_story' && config.hasBleed ? 'cover_bleed' : 'contain',
          showHeaderText: false,
        })
      );
    }
    if (!newItems.length) return;

    updateActiveDraft((d) => {
      const onlyEmptyStarter =
        d.pages.length === 1 &&
        d.pages[0].kind === 'artwork' &&
        !d.pages[0].imageUrl;
      if (onlyEmptyStarter) {
        return { ...d, pages: newItems };
      }
      return { ...d, pages: [...d.pages, ...newItems] };
    });
    setSelectedPageIndex(0);
    setNotice({
      kind: 'success',
      text: `Imported and formatted ${newItems.length} ${newItems.length === 1 ? 'image' : 'images'} for ${config.binding}.`,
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
    handleUpdatePage(targetId, {
      imageUrl: parsed.dataUrl,
      imageNaturalWidth: parsed.width,
      imageNaturalHeight: parsed.height,
      category: 'Imported Image',
      title: parsed.cleanName || 'Imported Page',
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      imageRotation: 0,
    });
    const fitW = config.formatType === 'kids_cutout' ? metrics.tearOutFrameWidth : metrics.safeWidth;
    const fitH = config.formatType === 'kids_cutout' ? metrics.tearOutFrameHeight : metrics.safeHeight;
    setNotice({
      kind: 'success',
      text: `Image fitted to ${fitW.toFixed(2)} × ${fitH.toFixed(2)} in.`,
    });
  };

  const applyCoverImageFile = async (side: 'front' | 'back', file: File) => {
    const parsed = await readImageFile(file);
    if (!parsed) return;
    updateActiveDraft((d) => {
      const prevDesign = d.config.coverDesigner ?? {};
      if (side === 'front') {
        return {
          ...d,
          config: {
            ...d.config,
            coverImageUrl: parsed.dataUrl,
            coverDesigner: {
              ...prevDesign,
              frontImage: {
                x: 50,
                y: 50,
                scale: 1,
                fit: prevDesign.frontImage?.fit ?? 'cover',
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
            ...prevDesign,
            backImage: {
              x: 50,
              y: 50,
              scale: 1,
              fit: prevDesign.backImage?.fit ?? 'cover',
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
          ? 'Placed full-size artwork on the Front Cover.'
          : 'Placed full-size artwork on the Back Cover.',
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

  const handleClearPageImage = (pageId: string) => {
    handleUpdatePage(pageId, {
      imageUrl: undefined,
      imageNaturalWidth: undefined,
      imageNaturalHeight: undefined,
      category: config.formatType === 'kids_cutout' ? 'Empty Cutout Slot' : 'Empty Artwork Page',
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      imageRotation: 0,
    });
  };

  const handleAddEmptyCutoutPage = () => {
    const newPage = makeDefaultPage({
      title: `Page ${pages.length + 1}`,
      caption: '',
      category: config.formatType === 'kids_cutout' ? 'Empty Cutout Slot' : 'Empty Artwork Page',
      isTearOut: config.formatType === 'kids_cutout',
      scaleMode: config.formatType === 'kids_story' && config.hasBleed ? 'cover_bleed' : 'contain',
      showHeaderText: false,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    setSelectedPageIndex(sequence.length);
  };

  const handleAddStoryTextPage = () => {
    const newPage = makeDefaultPage({
      kind: 'story_text',
      title: `Chapter ${pages.filter((p) => p.kind === 'story_text').length + 1}`,
      bodyText: 'Write your story or chapter text here...',
      category: 'Text Page',
      isTearOut: false,
      showHeaderText: true,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    setSelectedPageIndex(sequence.length);
  };

  const handleAddTitlePage = () => {
    const newPage = makeDefaultPage({
      kind: 'title',
      title: 'Title Page',
      category: 'Front Matter',
      isTearOut: false,
      showHeaderText: false,
    });
    updateActiveDraft((d) => ({ ...d, pages: [newPage, ...d.pages] }));
    setSelectedPageIndex(0);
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
  };

  const handleClearAllPages = () => {
    updateActiveDraft((d) => ({ ...d, pages: [] }));
    setSelectedPageIndex(0);
    setNotice({ kind: 'success', text: 'Cleared all pages. Ready for a fresh import.' });
  };

  const handleFillToMinimum = () => {
    const needed = metrics.minPages - sequence.length;
    if (needed <= 0) return;
    const count = config.singleSidedTearOut ? Math.ceil(needed / 2) : needed;
    const extra: BookPageItem[] = [];
    for (let i = 0; i < count; i++) {
      extra.push(
        makeDefaultPage({
          title: `Page ${pages.length + i + 1}`,
          caption: '',
          category: config.formatType === 'kids_cutout' ? 'Empty Cutout Slot' : 'Empty Artwork Page',
          isTearOut: config.formatType === 'kids_cutout',
          showHeaderText: false,
        })
      );
    }
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, ...extra] }));
    setNotice({ kind: 'success', text: `Added ${extra.length} blank formatted pages.` });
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
    setDrafts((prev) => [draft, ...prev]);
    setActiveDraftId(draft.id);
    setSelectedPageIndex(0);
    setActiveView('studio');
    setNotice({ kind: 'success', text: `Imported draft "${draft.config.title}".` });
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
      draft.config.readingDirection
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
    const m = computeKdpMetrics(draft.config, fullSeq.length);
    const frontUrlOverride = draft.config.coverDesigner?.frontImage?.url;
    const coverArtUrl =
      frontUrlOverride === ''
        ? undefined
        : frontUrlOverride ||
          draft.config.coverImageUrl ||
          draft.pages.find((p) => p.kind === 'artwork' && p.imageUrl)?.imageUrl;
    const backUrlOverride = draft.config.coverDesigner?.backImage?.url;
    const backArtUrl = backUrlOverride === '' ? undefined : backUrlOverride;
    const backOwner = draft.pages.find((p) => p.backText?.trim());
    setIsExporting(true);
    setExportProgress('Building cover...');
    try {
      await exportKdpCoverWrapPdf(draft.config, m, {
        frontImageUrl: coverArtUrl,
        backImageUrl: backArtUrl,
        backHeading: backOwner?.backHeading || 'About This Book',
        backText: backOwner?.backText || draft.config.subtitle,
        pageCountOverride: fullSeq.length,
      });
      setNotice({
        kind: 'success',
        text: `Downloaded KDP Cover Wrap PDF (${m.coverWrapWidth.toFixed(2)}×${m.coverWrapHeight.toFixed(2)}").`,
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
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-slate-900">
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

      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        onExportPdf={() => activeDraft && exportDraftPdf(activeDraft, false)}
        isExporting={isExporting}
        exportProgress={exportProgress}
        draftCount={drafts.length}
        canExport={Boolean(activeDraft && activeDraft.pages.length > 0)}
      />

      <div className="md:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1 overflow-x-auto">
        {MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveView(tab.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap shrink-0 ${
              activeView === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeView !== 'drafts' && !activeDraft ? (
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
            <div className="flex-1 flex flex-col lg:flex-row">
              <InspectorSidebar
                config={config}
                metrics={metrics}
                activePage={activeMasterPage}
                onUpdateConfig={handleUpdateConfig}
                onSwitchFormat={handleSwitchFormat}
                onUpdatePage={handleUpdatePage}
                onUploadForPage={triggerPageUpload}
                onBulkUpload={() => bulkInputRef.current?.click()}
                onClearPageImage={handleClearPageImage}
                onDeletePage={handleDeletePage}
                onNewStory={() => setIsNewStoryOpen(true)}
                totalMasterPages={pages.length}
              />
              <ProofCanvas
                config={config}
                metrics={metrics}
                sequence={sequence}
                selectedPageIndex={selectedPageIndex}
                onSelectPageIndex={setSelectedPageIndex}
                onDropImageFiles={importFilesAsNewPages}
                onTriggerBulkUpload={() => bulkInputRef.current?.click()}
                onTriggerPageUpload={triggerPageUpload}
                onAddEmptyCutoutPage={handleAddEmptyCutoutPage}
              />
            </div>
          )}

          {activeView === 'pages' && activeDraft && (
            <div className="flex-1">
              <TearOutGallery
                pages={pages}
                sequence={sequence}
                config={config}
                metrics={metrics}
                renderedPageCount={sequence.length}
                onTriggerBulkUpload={() => bulkInputRef.current?.click()}
                onTriggerPageUpload={triggerPageUpload}
                onAddEmptyCutoutPage={handleAddEmptyCutoutPage}
                onAddStoryTextPage={handleAddStoryTextPage}
                onAddTitlePage={handleAddTitlePage}
                onUpdatePage={handleUpdatePage}
                onClearPageImage={handleClearPageImage}
                onMovePage={handleMovePage}
                onDeletePage={handleDeletePage}
                onClearAllPages={handleClearAllPages}
                onFillToMinimum={handleFillToMinimum}
                onJumpToPageInStudio={(pageId) => {
                  const idx = sequence.findIndex((p) => p.item.id === pageId);
                  if (idx >= 0) setSelectedPageIndex(idx);
                  setActiveView('studio');
                }}
              />
            </div>
          )}

          {activeView === 'specs' && activeDraft && (
            <div className="flex-1">
              <CoverAndSpecsView
                config={config}
                metrics={metrics}
                renderedPageCount={sequence.length}
                frontImageUrl={
                  config.coverDesigner?.frontImage?.url === ''
                    ? undefined
                    : config.coverDesigner?.frontImage?.url ||
                      config.coverImageUrl ||
                      pages.find((p) => p.kind === 'artwork' && p.imageUrl)?.imageUrl
                }
                backImageUrl={
                  config.coverDesigner?.backImage?.url === ''
                    ? undefined
                    : config.coverDesigner?.backImage?.url
                }
                backHeading={pages.find((p) => p.backText?.trim())?.backHeading}
                backText={pages.find((p) => p.backText?.trim())?.backText}
                isExporting={isExporting}
                onUploadCoverImage={() => coverInputRef.current?.click()}
                onUploadBackCoverImage={() => backCoverInputRef.current?.click()}
                onDropCoverImageFile={applyCoverImageFile}
                onRemoveCoverImage={handleRemoveCoverImage}
                onUpdateCoverDesigner={handleUpdateCoverDesigner}
                onDownloadCoverPdf={() => exportCoverWrapPdf(activeDraft)}
                onUpdateConfig={handleUpdateConfig}
              />
            </div>
          )}

          {activeView === 'checklist' && activeDraft && (
            <div className="flex-1">
              <ChecklistView
                config={config}
                metrics={metrics}
                checks={checks}
                renderedPageCount={sequence.length}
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
        <div className="flex-1">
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
  );
}
