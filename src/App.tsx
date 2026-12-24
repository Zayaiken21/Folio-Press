import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ChecklistView } from './components/ChecklistView';
import { CoverAndSpecsView } from './components/CoverAndSpecsView';
import { DraftsView } from './components/DraftsView';
import { InspectorSidebar } from './components/InspectorSidebar';
import { NewStoryModal } from './components/NewStoryModal';
import { ProofCanvas } from './components/ProofCanvas';
import { PromptStudioView } from './components/PromptStudioView';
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
  SVG_ACTIVITY_LIBRARY,
  buildCompleteManuscriptSequence,
  buildRenderedSequence,
  createNewDraft,
  downloadDraftAsJson,
  loadDeviceLibrary,
  makeDefaultPage,
  resolveAboutThisBook,
  saveDeviceLibrary,
  splitBookPages,
  type ActivityTemplateId,
  type ActivityType,
  type BookDraft,
  type BookPageItem,
  type PageRole,
} from './lib/bookModel';
import { exportKdpCoverWrapPdf, exportKdpPdf } from './lib/pdfExport';
import type { PromptPackResult } from './lib/promptGenerator';

const MOBILE_TABS: Array<{ id: StudioView; label: string }> = [
  { id: 'studio', label: 'Proof Studio' },
  { id: 'pages', label: 'Pages' },
  { id: 'prompts', label: 'Prompt Pack' },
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
        if (page.role === 'front_cover' || page.role === 'back_cover') {
          return { ...page, isTearOut: false, isFrontPage: true, showHeaderText: false };
        }
        const wasCutoutCaption = page.caption === 'Color & cut along the dashed line.';
        if (formatType === 'kids_cutout') {
          const isColoringOnly = page.activityType === 'coloring';
          const canCut = (page.kind === 'artwork' || page.kind === 'svg_activity') && !isColoringOnly;
          return {
            ...page,
            isTearOut: canCut,
            scaleMode: 'contain',
            showHeaderText: canCut || page.kind === 'story_text' || isColoringOnly,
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
    const parsedFiles: Array<{ dataUrl: string; width: number; height: number; cleanName: string }> = [];
    for (const file of files) {
      const parsed = await readImageFile(file);
      if (parsed) parsedFiles.push(parsed);
    }
    if (!parsedFiles.length) return;

    let filledFront = false;
    let filledBack = false;
    let addedInterior = 0;

    updateActiveDraft((d) => {
      const nextPages = [...d.pages];
      let nextConfig = { ...d.config };
      const prevDesigner = nextConfig.coverDesigner ?? {};
      let nextDesigner = { ...prevDesigner };
      let queue = [...parsedFiles];

      const frontIdx = nextPages.findIndex((p) => p.role === 'front_cover');
      const frontEmpty =
        frontIdx < 0 || (!nextPages[frontIdx].imageUrl && !nextDesigner.frontImage?.url && !nextConfig.coverImageUrl);
      if (frontEmpty && queue.length > 0) {
        const f = queue.shift()!;
        filledFront = true;
        if (frontIdx >= 0) {
          nextPages[frontIdx] = {
            ...nextPages[frontIdx],
            imageUrl: f.dataUrl,
            imageNaturalWidth: f.width,
            imageNaturalHeight: f.height,
            isTearOut: false,
          };
        } else {
          nextPages.unshift(
            makeDefaultPage({
              role: 'front_cover',
              title: 'Front Cover',
              category: 'Book Cover',
              imageUrl: f.dataUrl,
              imageNaturalWidth: f.width,
              imageNaturalHeight: f.height,
              isTearOut: false,
              isFrontPage: true,
              showHeaderText: false,
            })
          );
        }
        nextConfig.coverImageUrl = f.dataUrl;
        nextDesigner.frontImage = {
          x: 50,
          y: 50,
          scale: 1,
          fit: prevDesigner.frontImage?.fit ?? 'cover',
          url: f.dataUrl,
        };
      }

      const backIdx = nextPages.findIndex((p) => p.role === 'back_cover');
      const backEmpty = backIdx < 0 || (!nextPages[backIdx].imageUrl && !nextDesigner.backImage?.url);
      if (backEmpty && queue.length > 0) {
        const b = queue.shift()!;
        filledBack = true;
        if (backIdx >= 0) {
          nextPages[backIdx] = {
            ...nextPages[backIdx],
            imageUrl: b.dataUrl,
            imageNaturalWidth: b.width,
            imageNaturalHeight: b.height,
            isTearOut: false,
          };
        } else {
          const insertAt = nextPages.findIndex((p) => p.role === 'front_cover') + 1;
          nextPages.splice(
            insertAt,
            0,
            makeDefaultPage({
              role: 'back_cover',
              title: 'Back Cover',
              category: 'Book Cover',
              imageUrl: b.dataUrl,
              imageNaturalWidth: b.width,
              imageNaturalHeight: b.height,
              isTearOut: false,
              isFrontPage: true,
              showHeaderText: false,
            })
          );
        }
        nextDesigner.backImage = {
          x: 50,
          y: 50,
          scale: 1,
          fit: prevDesigner.backImage?.fit ?? 'cover',
          url: b.dataUrl,
        };
      }

      const interiorItems = queue.map((parsed, idx) => {
        const isCutoutBook = nextConfig.formatType === 'kids_cutout';
        const activityType: ActivityType = isCutoutBook
          ? idx % 2 === 0
            ? 'cutout'
            : 'coloring'
          : 'activity';
        return makeDefaultPage({
          role: 'interior',
          activityType,
          title: parsed.cleanName || `Page ${idx + 1}`,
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
          isTearOut: isCutoutBook && activityType !== 'coloring',
          scaleMode: nextConfig.formatType === 'kids_story' && nextConfig.hasBleed ? 'cover_bleed' : 'contain',
          showHeaderText: false,
        });
      });

      addedInterior = interiorItems.length;
      nextConfig.coverDesigner = nextDesigner;
      return {
        ...d,
        config: nextConfig,
        pages: [...nextPages, ...interiorItems],
      };
    });

    setSelectedPageIndex(0);
    const parts: string[] = [];
    if (filledFront) parts.push('Front Cover');
    if (filledBack) parts.push('Back Cover');
    if (addedInterior > 0) parts.push(`${addedInterior} interior ${addedInterior === 1 ? 'page' : 'pages'}`);
    setNotice({
      kind: 'success',
      text: `Placed ${parts.join(', ')} for your ${config.binding} book.`,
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
    if (targetPage?.role === 'front_cover') {
      await applyCoverImageFile('front', file);
      return;
    }
    if (targetPage?.role === 'back_cover') {
      await applyCoverImageFile('back', file);
      return;
    }

    handleUpdatePage(targetId, {
      imageUrl: parsed.dataUrl,
      imageNaturalWidth: parsed.width,
      imageNaturalHeight: parsed.height,
      category: targetPage?.activityType === 'coloring' ? 'Coloring Sheet' : 'Imported Image',
      title: parsed.cleanName || targetPage?.title || 'Imported Page',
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
        const nextPages = d.pages.some((p) => p.role === 'front_cover')
          ? d.pages.map((p) =>
              p.role === 'front_cover'
                ? { ...p, imageUrl: parsed.dataUrl, imageNaturalWidth: parsed.width, imageNaturalHeight: parsed.height, isTearOut: false }
                : p
            )
          : [
              makeDefaultPage({
                role: 'front_cover',
                title: 'Front Cover',
                category: 'Book Cover',
                imageUrl: parsed.dataUrl,
                imageNaturalWidth: parsed.width,
                imageNaturalHeight: parsed.height,
                isTearOut: false,
                isFrontPage: true,
                showHeaderText: false,
              }),
              ...d.pages,
            ];
        return {
          ...d,
          pages: nextPages,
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
      const nextPages = d.pages.some((p) => p.role === 'back_cover')
        ? d.pages.map((p) =>
            p.role === 'back_cover'
              ? { ...p, imageUrl: parsed.dataUrl, imageNaturalWidth: parsed.width, imageNaturalHeight: parsed.height, isTearOut: false }
              : p
          )
        : (() => {
            const copy = [...d.pages];
            const idx = copy.findIndex((p) => p.role === 'front_cover') + 1;
            copy.splice(
              idx,
              0,
              makeDefaultPage({
                role: 'back_cover',
                title: 'Back Cover',
                category: 'Book Cover',
                imageUrl: parsed.dataUrl,
                imageNaturalWidth: parsed.width,
                imageNaturalHeight: parsed.height,
                isTearOut: false,
                isFrontPage: true,
                showHeaderText: false,
              })
            );
            return copy;
          })();
      return {
        ...d,
        pages: nextPages,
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
          pages: d.pages.map((p) =>
            p.role === 'front_cover' ? { ...p, imageUrl: undefined } : p
          ),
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
        pages: d.pages.map((p) =>
          p.role === 'back_cover' ? { ...p, imageUrl: undefined } : p
        ),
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
    const target = pages.find((p) => p.id === pageId);
    if (target?.role === 'front_cover') {
      handleRemoveCoverImage('front');
      return;
    }
    if (target?.role === 'back_cover') {
      handleRemoveCoverImage('back');
      return;
    }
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

  const handleSetPageRole = (id: string, role: PageRole) => {
    updateActiveDraft((d) => {
      const nextPages = d.pages.map((p) => {
        if (p.id === id) {
          return {
            ...p,
            role,
            isTearOut:
              role === 'interior'
                ? config.formatType === 'kids_cutout' && p.activityType !== 'coloring'
                : false,
            isFrontPage: role !== 'interior',
          };
        }
        if (role !== 'interior' && p.role === role) {
          return {
            ...p,
            role: 'interior' as PageRole,
            isTearOut: config.formatType === 'kids_cutout' && p.activityType !== 'coloring',
            isFrontPage: false,
          };
        }
        return p;
      });
      const moved = nextPages.find((p) => p.id === id);
      const nextConfig = { ...d.config };
      if (role === 'front_cover' && moved?.imageUrl) {
        nextConfig.coverImageUrl = moved.imageUrl;
        nextConfig.coverDesigner = {
          ...(nextConfig.coverDesigner ?? {}),
          frontImage: {
            x: 50,
            y: 50,
            scale: 1,
            fit: nextConfig.coverDesigner?.frontImage?.fit ?? 'cover',
            url: moved.imageUrl,
          },
        };
      } else if (role === 'back_cover' && moved?.imageUrl) {
        nextConfig.coverDesigner = {
          ...(nextConfig.coverDesigner ?? {}),
          backImage: {
            x: 50,
            y: 50,
            scale: 1,
            fit: nextConfig.coverDesigner?.backImage?.fit ?? 'cover',
            url: moved.imageUrl,
          },
        };
      }
      return { ...d, config: nextConfig, pages: nextPages };
    });
    setNotice({
      kind: 'success',
      text:
        role === 'front_cover'
          ? 'Assigned as Page 1 · Front Cover.'
          : role === 'back_cover'
          ? 'Assigned as Page 2 · Back Cover.'
          : 'Moved page to Interior Manuscript.',
    });
  };

  const handleAddEmptyCutoutPage = (activityType: ActivityType = 'cutout') => {
    const interiorCount = splitBookPages(pages).interior.length;
    const shouldCut =
      config.formatType === 'kids_cutout' &&
      (activityType === 'cutout' || activityType === 'cutout_and_color');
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
      isTearOut: !isColoringOnly && config.formatType === 'kids_cutout',
      showHeaderText: true,
    });
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, newPage] }));
    setSelectedPageIndex(sequence.length);
    setNotice({ kind: 'success', text: `Added "${tpl.title}" template.` });
  };

  const handleLoadPromptPack = (pack: PromptPackResult) => {
    updateActiveDraft((d) => {
      const { frontCover, backCover } = splitBookPages(d.pages);
      const nextFront = frontCover
        ? { ...frontCover, title: pack.coverFront.title, caption: pack.coverFront.caption, isTearOut: false, isFrontPage: true }
        : makeDefaultPage({
            role: 'front_cover',
            title: pack.coverFront.title,
            caption: pack.coverFront.caption,
            category: 'Book Cover',
            isTearOut: false,
            isFrontPage: true,
            showHeaderText: false,
          });
      const nextBack = backCover
        ? { ...backCover, title: pack.coverBack.title, caption: pack.coverBack.caption, isTearOut: false, isFrontPage: true }
        : makeDefaultPage({
            role: 'back_cover',
            title: pack.coverBack.title,
            caption: pack.coverBack.caption,
            category: 'Book Cover',
            isTearOut: false,
            isFrontPage: true,
            showHeaderText: false,
          });

      const interiorPages = pack.pages.map((p) => {
        const act: ActivityType = p.activityType === 'cover' ? 'activity' : p.activityType;
        return makeDefaultPage({
          role: 'interior',
          activityType: act,
          title: p.title,
          caption: p.caption,
          category:
            act === 'coloring'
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
        pages: [nextFront, nextBack, ...interiorPages],
      };
    });
    setSelectedPageIndex(0);
    setActiveView('pages');
    setNotice({
      kind: 'success',
      text: `Loaded Front Cover, Back Cover, and ${pack.pages.length} unique interior slots into "${pack.bookTitle}".`,
    });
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
    setSelectedPageIndex(sequence.length);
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
    updateActiveDraft((d) => {
      const { frontCover, backCover, interior } = splitBookPages(d.pages);
      const covers = [frontCover, backCover].filter(Boolean) as BookPageItem[];
      return { ...d, pages: [...covers, newPage, ...interior] };
    });
    setSelectedPageIndex(0);
  };

  const handleMovePage = (id: string, dir: -1 | 1) => {
    updateActiveDraft((d) => {
      const { frontCover, backCover, interior } = splitBookPages(d.pages);
      const idx = interior.findIndex((p) => p.id === id);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= interior.length) return d;
      const copy = [...interior];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      const covers = [frontCover, backCover].filter(Boolean) as BookPageItem[];
      return { ...d, pages: [...covers, ...copy] };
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
    updateActiveDraft((d) => {
      const { frontCover, backCover } = splitBookPages(d.pages);
      const covers = [frontCover, backCover].filter(Boolean) as BookPageItem[];
      return { ...d, pages: covers };
    });
    setSelectedPageIndex(0);
    setNotice({ kind: 'success', text: 'Cleared interior pages. Front & Back covers were kept.' });
  };

  const handleFillToMinimum = () => {
    const needed = metrics.minPages - sequence.length;
    if (needed <= 0) return;
    const count = config.singleSidedTearOut ? Math.ceil(needed / 2) : needed;
    const existingInterior = splitBookPages(pages).interior.length;
    const extra: BookPageItem[] = [];
    for (let i = 0; i < count; i++) {
      const idx = existingInterior + i;
      const isCutoutMode = config.formatType === 'kids_cutout';
      const mod = idx % 3;
      const activityType: ActivityType = isCutoutMode
        ? mod === 0
          ? 'cutout'
          : mod === 1
          ? 'coloring'
          : 'cutout_and_color'
        : 'coloring';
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
          isTearOut: isCutoutMode && activityType !== 'coloring',
          showHeaderText: false,
        })
      );
    }
    updateActiveDraft((d) => ({ ...d, pages: [...d.pages, ...extra] }));
    setNotice({
      kind: 'success',
      text: `Added ${extra.length} alternating Cutout / Coloring / Cut & Color interior pages.`,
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
    const renderedSeq = buildRenderedSequence(
      draft.pages,
      draft.config.singleSidedTearOut,
      draft.config.readingDirection
    );
    // Use the exact locked KDP metrics shown in the UI so cover size NEVER shifts between preview and export
    const m = computeKdpMetrics(draft.config, renderedSeq.length);
    const { frontCover, backCover } = splitBookPages(draft.pages);
    const frontUrlOverride = draft.config.coverDesigner?.frontImage?.url;
    const coverArtUrl =
      frontUrlOverride === ''
        ? undefined
        : frontUrlOverride || frontCover?.imageUrl || draft.config.coverImageUrl;
    const backUrlOverride = draft.config.coverDesigner?.backImage?.url;
    const backArtUrl =
      backUrlOverride === '' ? undefined : backUrlOverride || backCover?.imageUrl;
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
                onSetPageRole={handleSetPageRole}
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
                onAddEmptyCutoutPage={() => handleAddEmptyCutoutPage('cutout')}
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
                onTriggerCoverUpload={(side) =>
                  (side === 'front' ? coverInputRef : backCoverInputRef).current?.click()
                }
                onAddEmptyCutoutPage={handleAddEmptyCutoutPage}
                onAddSvgTemplatePage={handleAddSvgTemplatePage}
                onAddStoryTextPage={handleAddStoryTextPage}
                onAddTitlePage={handleAddTitlePage}
                onUpdatePage={handleUpdatePage}
                onSetPageRole={handleSetPageRole}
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
                onOpenSpecs={() => setActiveView('specs')}
              />
            </div>
          )}

          {activeView === 'prompts' && activeDraft && (
            <div className="flex-1">
              <PromptStudioView
                config={config}
                metrics={metrics}
                onLoadPromptPack={handleLoadPromptPack}
                onNotify={(kind, text) => setNotice({ kind, text })}
              />
            </div>
          )}

          {activeView === 'specs' && activeDraft && (
            <div className="flex-1">
              {(() => {
                const { frontCover, backCover } = splitBookPages(pages);
                const about = resolveAboutThisBook(config);
                return (
                  <CoverAndSpecsView
                    config={config}
                    metrics={metrics}
                    renderedPageCount={sequence.length}
                    frontImageUrl={
                      config.coverDesigner?.frontImage?.url === ''
                        ? undefined
                        : config.coverDesigner?.frontImage?.url ||
                          frontCover?.imageUrl ||
                          config.coverImageUrl
                    }
                    backImageUrl={
                      config.coverDesigner?.backImage?.url === ''
                        ? undefined
                        : config.coverDesigner?.backImage?.url || backCover?.imageUrl
                    }
                    backHeading={about.text ? about.heading : undefined}
                    backText={about.text || undefined}
                    isExporting={isExporting}
                    onUploadCoverImage={() => coverInputRef.current?.click()}
                    onUploadBackCoverImage={() => backCoverInputRef.current?.click()}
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
