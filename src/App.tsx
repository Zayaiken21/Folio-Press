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
  computeKdpMetrics,
  runComplianceChecks,
  type BindingType,
  type BookConfig,
  type BookFormatType,
  type ComplianceCheck,
} from './lib/kdpSpecs';
import {
  SVG_ACTIVITY_LIBRARY,
  buildRenderedSequence,
  createNewDraft,
  downloadDraftAsJson,
  loadDeviceLibrary,
  makeDefaultPage,
  saveDeviceLibrary,
  type ActivityTemplateId,
  type BookDraft,
  type BookPageItem,
} from './lib/bookModel';
import { exportKdpPdf } from './lib/pdfExport';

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
  const replaceTargetPageIdRef = useRef<string | null>(null);

  // Active draft (fall back safely if deleted)
  const activeDraft = useMemo(() => {
    return drafts.find((d) => d.id === activeDraftId) ?? drafts[0];
  }, [drafts, activeDraftId]);

  const config = activeDraft.config;
  const pages = activeDraft.pages;

  // Persist entire device library as JSON in localStorage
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
  const activeMasterPage = activeSequencePage
    ? pages.find((p) => p.id === activeSequencePage.item.id) ?? pages[0] ?? null
    : pages[0] ?? null;

  const handleUpdateConfig = (patch: Partial<BookConfig>) => {
    updateActiveDraft((d) => ({ ...d, config: { ...d.config, ...patch } }));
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
          caption: config.formatType === 'kids_cutout' ? 'Color & cut along the dashed line.' : '',
          category: 'Imported Image',
          imageUrl: parsed.dataUrl,
          imageNaturalWidth: parsed.width,
          imageNaturalHeight: parsed.height,
          isTearOut: config.formatType === 'kids_cutout',
          scaleMode: config.formatType === 'kids_story' && config.hasBleed ? 'cover_bleed' : 'contain',
          showHeaderText: config.formatType === 'kids_cutout',
        })
      );
    }
    if (!newItems.length) return;

    updateActiveDraft((d) => {
      // If there's a single empty starter cutout placeholder with no image, replace it smoothly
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
    setNotice({
      kind: 'success',
      text: `Image fitted to ${metrics.tearOutFrameWidth.toFixed(2)} × ${metrics.tearOutFrameHeight.toFixed(2)} in.`,
    });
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
      category: 'Empty Cutout Slot',
      imageScale: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
      imageRotation: 0,
    });
  };

  const handleAddEmptyCutoutPage = () => {
    const newPage = makeDefaultPage({
      title: `Page ${pages.length + 1}`,
      caption: config.formatType === 'kids_cutout' ? 'Color & cut along the dashed line.' : '',
      category: config.formatType === 'kids_cutout' ? 'Empty Cutout Slot' : 'Empty Artwork Page',
      isTearOut: config.formatType === 'kids_cutout',
      scaleMode: config.formatType === 'kids_story' && config.hasBleed ? 'cover_bleed' : 'contain',
      showHeaderText: config.formatType === 'kids_cutout',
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

  const handleAddActivityPage = (templateId: ActivityTemplateId) => {
    const tpl = SVG_ACTIVITY_LIBRARY.find((t) => t.id === templateId);
    if (!tpl) return;
    const newItem = makeDefaultPage({
      kind: 'svg_activity',
      title: tpl.title,
      caption: tpl.caption,
      category: tpl.category,
      svgTemplateId: tpl.id,
      isTearOut: true,
      showHeaderText: true,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newItem] }));
    setNotice({ kind: 'success', text: `Added "${tpl.title}".` });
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

  const handleDuplicatePage = (id: string) => {
    updateActiveDraft((d) => {
      const idx = d.pages.findIndex((p) => p.id === id);
      if (idx < 0) return d;
      const src = d.pages[idx];
      const clone: BookPageItem = {
        ...src,
        id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${src.title} (Copy)`,
      };
      const copy = [...d.pages];
      copy.splice(idx + 1, 0, clone);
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
          caption: config.formatType === 'kids_cutout' ? 'Color & cut along the dashed line.' : '',
          category: config.formatType === 'kids_cutout' ? 'Empty Cutout Slot' : 'Empty Artwork Page',
          isTearOut: config.formatType === 'kids_cutout',
          showHeaderText: config.formatType === 'kids_cutout',
        })
      );
    }
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, ...extra] }));
    setNotice({ kind: 'success', text: `Added ${extra.length} blank formatted slots.` });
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

  const handleDuplicateDraft = (id: string) => {
    const src = drafts.find((d) => d.id === id);
    if (!src) return;
    const now = Date.now();
    const clone: BookDraft = {
      ...src,
      id: `draft-${now}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
      config: { ...src.config, title: `${src.config.title} (Copy)` },
    };
    setDrafts((prev) => [clone, ...prev]);
    setNotice({ kind: 'success', text: `Duplicated "${src.config.title}".` });
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      if (remaining.length === 0) {
        const fresh = createNewDraft({
          title: 'My Kids Cutout Book',
          formatType: 'kids_cutout',
          includeStarterPage: true,
        });
        setActiveDraftId(fresh.id);
        return [fresh];
      }
      if (id === activeDraftId) setActiveDraftId(remaining[0].id);
      return remaining;
    });
    setNotice({ kind: 'success', text: 'Draft deleted from this browser.' });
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

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7] text-slate-900">
      {/* Shared hidden file inputs for bulk import & single-page replacement */}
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

      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        onExportPdf={() => exportDraftPdf(activeDraft, false)}
        isExporting={isExporting}
        exportProgress={exportProgress}
        draftCount={drafts.length}
      />

      {/* Mobile navigation strip */}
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

      {activeView === 'studio' && (
        <div className="flex-1 flex flex-col lg:flex-row">
          <InspectorSidebar
            config={config}
            metrics={metrics}
            activePage={activeMasterPage}
            onUpdateConfig={handleUpdateConfig}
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

      {activeView === 'pages' && (
        <div className="flex-1">
          <TearOutGallery
            pages={pages}
            config={config}
            metrics={metrics}
            renderedPageCount={sequence.length}
            onTriggerBulkUpload={() => bulkInputRef.current?.click()}
            onTriggerPageUpload={triggerPageUpload}
            onAddEmptyCutoutPage={handleAddEmptyCutoutPage}
            onAddStoryTextPage={handleAddStoryTextPage}
            onAddTitlePage={handleAddTitlePage}
            onAddActivityPage={handleAddActivityPage}
            onUpdatePage={handleUpdatePage}
            onClearPageImage={handleClearPageImage}
            onMovePage={handleMovePage}
            onDuplicatePage={handleDuplicatePage}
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

      {activeView === 'specs' && (
        <div className="flex-1">
          <CoverAndSpecsView
            config={config}
            metrics={metrics}
            renderedPageCount={sequence.length}
            onUpdateConfig={handleUpdateConfig}
          />
        </div>
      )}

      {activeView === 'drafts' && (
        <div className="flex-1">
          <DraftsView
            drafts={drafts}
            activeDraftId={activeDraft.id}
            onOpenDraft={(id) => {
              setActiveDraftId(id);
              setSelectedPageIndex(0);
              setActiveView('studio');
            }}
            onNewStory={() => setIsNewStoryOpen(true)}
            onDuplicateDraft={handleDuplicateDraft}
            onDeleteDraft={handleDeleteDraft}
            onImportJsonDraft={handleImportJsonDraft}
            onDownloadDraftPdf={(d) => exportDraftPdf(d, false)}
            isExporting={isExporting}
          />
        </div>
      )}

      {activeView === 'checklist' && (
        <div className="flex-1">
          <ChecklistView
            config={config}
            metrics={metrics}
            checks={checks}
            renderedPageCount={sequence.length}
            isExporting={isExporting}
            onUpdateConfig={handleUpdateConfig}
            onApplyFix={handleApplyFix}
            onExportClean={() => exportDraftPdf(activeDraft, false)}
            onExportWithGuides={() => exportDraftPdf(activeDraft, true)}
            onDownloadJson={() => downloadDraftAsJson(activeDraft)}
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
