import { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Crosshair,
  Eye,
  EyeOff,
  ImagePlus,
  Italic,
  ListOrdered,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  BOOK_FORMAT_PRESETS,
  PAPER_SPECS,
  TRIM_GROUP_LABELS,
  getAvailablePapers,
  getAvailableTrims,
  getTrimPreset,
  resolveCompatibleBookConfig,
  type BackDesignId,
  type BindingType,
  type BookConfig,
  type CoverFinish,
  type CutLineMode,
  type CutLineStyle,
  type CutLineWeight,
  type FontFamilyId,
  type IndexStyle,
  type KdpMetrics,
  type OverlayImageItem,
  type PaperType,
  type ReadingDirection,
  type TextAlignMode,
  type TrimCategoryGroup,
} from '../lib/kdpSpecs';
import {
  BACK_DESIGN_OPTIONS,
  FONT_FAMILY_OPTIONS,
  INDEX_STYLE_OPTIONS,
  TEXT_COLOR_SWATCHES,
  computeIndexEntries,
  estimateImageDpi,
  getDefaultIndexHeading,
  getEligibleChapterPages,
  resolvePageTypography,
  resolveTitlePageArtUrl,
  type ActivityType,
  type BookPageItem,
  type ImageFitMode,
  type RenderedSpreadPage,
} from '../lib/bookModel';
import { shiftRangesForTextEdit } from '../lib/inlineText';
import { InfoTip } from './InfoTip';
import { OverlayImagesPanel } from './OverlayImagesPanel';

interface InspectorSidebarProps {
  config: BookConfig;
  metrics: KdpMetrics;
  activePage: BookPageItem | null;
  onUpdateConfig: (patch: Partial<BookConfig>) => void;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onUploadForPage: (pageId: string) => void;
  onUploadBackPageImage?: (pageId: string) => void;
  onClearBackPageImage?: (pageId: string) => void;
  onUploadStoryImage?: (pageId: string) => void;
  onClearStoryImage?: (pageId: string) => void;
  onUploadExtraPageImage?: (pageId: string) => void;
  onAddMatchingIllustration?: (pageId: string) => void;
  onOpenStoryEditor?: (pageId: string) => void;
  onOpenImportPdf?: () => void;
  onBulkUpload: () => void;
  onClearPageImage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onNewStory: () => void;
  onApplyFullBleedAll?: () => void;
  totalMasterPages: number;
  tabOverride?: { tab: 'book' | 'page'; seq: number } | null;
  sequence?: RenderedSpreadPage[];
  onToggleIndexPage?: (style: IndexStyle | null) => void;
  onSelectPageIndex?: (index: number) => void;
}

export function InspectorSidebar({
  config,
  metrics,
  activePage,
  onUpdateConfig,
  onUpdatePage,
  onUploadForPage,
  onUploadBackPageImage,
  onClearBackPageImage,
  onUploadStoryImage,
  onClearStoryImage,
  onUploadExtraPageImage,
  onAddMatchingIllustration,
  onOpenStoryEditor,
  onOpenImportPdf,
  onBulkUpload,
  onClearPageImage,
  onDeletePage,
  onNewStory,
  onApplyFullBleedAll,
  totalMasterPages,
  tabOverride,
  sequence = [],
  onToggleIndexPage,
  onSelectPageIndex,
}: InspectorSidebarProps) {
  const [tab, setTab] = useState<'book' | 'page'>('book');
  const [editingBookTitle, setEditingBookTitle] = useState(false);
  const [selectedExtraImgId, setSelectedExtraImgId] = useState<string | null>(null);
  const isCutoutFormat = config.formatType === 'kids_cutout';

  const indexPageInBook = sequence.find((s) => s.item.kind === 'index')?.item ?? null;
  const computedIndexEntries = computeIndexEntries(sequence);
  const eligibleChapterPages = getEligibleChapterPages(sequence);

  const handleJumpToPage = (pageId: string) => {
    const idx = sequence.findIndex((s) => s.item.id === pageId && !s.isAutoInsertedBacking);
    if (idx >= 0) {
      onSelectPageIndex?.(idx);
    }
  };

  // Original simple chapter changer (single dropdown + clean active list showing start page)
  const renderChapterPicker = () => (
    <div className="space-y-2">
      <div>
        <label className="block text-[10.5px] font-medium text-slate-600 mb-1">
          Start a New Chapter on Page
        </label>
        <select
          aria-label="Pick next chapter start page"
          value=""
          onChange={(e) => {
            const pageId = e.target.value;
            if (!pageId) return;
            const target = eligibleChapterPages.find((p) => p.pageId === pageId);
            if (!target) return;
            onUpdatePage(pageId, { isChapterStart: !target.isChapterStart });
          }}
          className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
        >
          <option value="">Choose a page to start / remove chapter…</option>
          {eligibleChapterPages.map((ep) => (
            <option key={ep.pageId} value={ep.pageId}>
              {ep.isChapterStart ? '✓ ' : ''}pg {ep.pageNumber} — {ep.title}
            </option>
          ))}
        </select>
      </div>

      {computedIndexEntries.length > 0 && (
        <ul className="space-y-1">
          {computedIndexEntries.map((entry) => (
            <li
              key={entry.pageId}
              className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white border border-slate-200/90 text-[11px]"
            >
              <button
                type="button"
                onClick={() => handleJumpToPage(entry.pageId)}
                className="truncate text-slate-800 font-medium hover:text-blue-700 text-left min-w-0 flex-1"
              >
                {entry.title}
              </button>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-[10px] text-blue-700/85 tabular-nums">
                  pg {entry.startPage}
                </span>
                {entry.isExplicit && (
                  <button
                    type="button"
                    aria-label={`Remove ${entry.title} as chapter start`}
                    title="Remove chapter marker"
                    onClick={() => onUpdatePage(entry.pageId, { isChapterStart: false })}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  useEffect(() => {
    if (tabOverride) {
      setTab(tabOverride.tab);
    }
  }, [tabOverride?.seq]);

  // Strictly show ONLY real Amazon KDP options valid for the current binding/trim
  const availableTrims = getAvailableTrims(config.binding);
  const availablePapers = getAvailablePapers(config.binding, config.trimId);

  const selectedTrim = getTrimPreset(config.trimId);
  const trimGroupOrder: TrimCategoryGroup[] = [
    'regular_stories',
    'kids_illustrated',
    'workbooks_large',
    'custom',
  ];

  const handleBindingSwitch = (binding: BindingType) => {
    onUpdateConfig(resolveCompatibleBookConfig(config, { binding }));
  };

  const handleTrimChange = (nextTrimId: string) => {
    onUpdateConfig(resolveCompatibleBookConfig(config, { trimId: nextTrimId }));
  };

  const handlePaperChange = (nextPaper: PaperType) => {
    onUpdateConfig(resolveCompatibleBookConfig(config, { paperType: nextPaper }));
  };

  const activeDpi = activePage
    ? estimateImageDpi(
        activePage,
        activePage.isTearOut && isCutoutFormat ? metrics.tearOutFrameWidth : metrics.safeWidth,
        activePage.isTearOut && isCutoutFormat ? metrics.tearOutFrameHeight : metrics.safeHeight
      )
    : null;

  return (
    <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-[calc(100vh-3.5rem)]">
      {/* Top Quick Bar */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-200 bg-gradient-to-b from-slate-50/95 via-white to-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {editingBookTitle ? (
              <input
                type="text"
                autoFocus
                aria-label="Book title"
                value={config.title}
                onChange={(e) => onUpdateConfig({ title: e.target.value })}
                onBlur={() => setEditingBookTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    setEditingBookTitle(false);
                  }
                }}
                className="w-full h-7 px-2 text-xs font-semibold text-slate-900 bg-white border border-blue-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingBookTitle(true)}
                title="Click to rename book"
                className="group flex items-center gap-1.5 min-w-0 max-w-full text-left"
              >
                <span className="text-xs font-semibold text-slate-900 truncate group-hover:text-blue-700">
                  {config.title || 'Untitled Book'}
                </span>
                <Pencil className="w-3 h-3 text-slate-400 group-hover:text-blue-700 shrink-0" aria-hidden="true" />
              </button>
            )}
            <p className="text-[11px] text-slate-500 mt-0.5">
              {BOOK_FORMAT_PRESETS[config.formatType].label}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewStory}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Story
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setTab('book')}
            className={`py-1.5 text-xs font-semibold rounded transition-colors ${
              tab === 'book'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Book Setup
          </button>
          <button
            type="button"
            onClick={() => setTab('page')}
            className={`py-1.5 text-xs font-semibold rounded transition-colors ${
              tab === 'page'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Selected Page
          </button>
        </div>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {tab === 'book' ? (
          <>
            {/* Quick Book Details */}
            <section className="space-y-2">
              <div className="flex items-center">
                <span className="text-xs font-semibold text-slate-900">Book Name &amp; Author</span>
                <InfoTip
                  title="Rename Anytime"
                  description="Updates your book title on the title page, saved draft list, cover preview, and exported PDF filename."
                />
              </div>
              <input
                type="text"
                aria-label="Book name"
                placeholder="Book title"
                value={config.title}
                onChange={(e) => onUpdateConfig({ title: e.target.value })}
                className="w-full h-8 px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
              <input
                type="text"
                aria-label="Author name"
                placeholder="Author or imprint (optional)"
                value={config.author}
                onChange={(e) => onUpdateConfig({ author: e.target.value })}
                className="w-full h-8 px-2.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </section>

            <hr className="border-slate-100" />

            {/* Locked Book Format — chosen once at creation so each book stays focused */}
            <section>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center">
                  <span className="text-xs font-semibold text-slate-900">Book Format</span>
                  <InfoTip
                    title="Locked Book Format"
                    description="Each book's format is locked when you create it so margins, bleed, cut lines, and page layout never get mixed up. To work in a different format, start a new book."
                    example="Manage a Cutout Book and a Story Book as separate drafts for individual care."
                  />
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Locked
                </span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-md">
                <span className="shrink-0 text-blue-700">
                  {config.formatType === 'kids_cutout' && <Scissors className="w-3.5 h-3.5" aria-hidden="true" />}
                  {config.formatType === 'kids_story' && <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
                  {config.formatType === 'regular' && <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
                <span className="text-xs font-semibold text-slate-800 truncate flex-1">
                  {BOOK_FORMAT_PRESETS[config.formatType].label}
                </span>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-snug text-slate-500">
                Set when created to keep this book focused.{' '}
                <button
                  type="button"
                  onClick={onNewStory}
                  className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2"
                >
                  Start a new book
                </button>{' '}
                for another format.
              </p>
            </section>

            {/* Real KDP Binding Type */}
            <section>
              <div className="flex items-center mb-2">
                <span className="text-xs font-semibold text-slate-900">KDP Binding</span>
                <InfoTip
                  title="Paperback vs. Hardcover (Case Laminate)"
                  description="Paperback offers 16 standard trim sizes plus custom sizes, 24–828 pages (72–600 for Standard Color). Hardcover only offers 5 fixed trim sizes up to 8.25×11 in, 75–550 pages, and excludes Standard Color and Groundwood paper."
                />
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                {(['paperback', 'hardcover'] as BindingType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleBindingSwitch(mode)}
                    className={`py-1.5 px-3 text-xs font-semibold rounded transition-colors ${
                      config.binding === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'paperback' ? 'Paperback' : 'Hardcover'}
                  </button>
                ))}
              </div>
            </section>

            <hr className="border-slate-100" />

            {/* ONLY real available KDP trim sizes for selected binding */}
            <section className="space-y-3.5">
              <div>
                <div className="flex items-center mb-1.5">
                  <label htmlFor="trim-select" className="text-xs font-semibold text-slate-900">
                    Trim Size ({availableTrims.length} KDP options)
                  </label>
                  <InfoTip
                    title="Official KDP Trim Size"
                    description="Only real trim sizes offered by Amazon KDP for your selected binding are listed here. Regular trims (≤6.12×9 in) print cheaper than Large trims."
                    example={`Currently: ${metrics.trimWidth} × ${metrics.trimHeight} in (${metrics.trimTier}).`}
                  />
                </div>
                <select
                  id="trim-select"
                  value={config.trimId}
                  onChange={(e) => handleTrimChange(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {trimGroupOrder.map((group) => {
                    const groupItems = availableTrims.filter((t) => t.categoryGroup === group);
                    if (groupItems.length === 0) return null;
                    return (
                      <optgroup key={group} label={TRIM_GROUP_LABELS[group]}>
                        {groupItems.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label} — {preset.note}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  {selectedTrim.bestFor}
                </p>

                {config.trimId === 'custom' && config.binding === 'paperback' && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                        Width (4.00–8.50&quot;)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min={4}
                        max={8.5}
                        value={config.customTrimWidth}
                        onChange={(e) =>
                          onUpdateConfig({ customTrimWidth: Number(e.target.value) })
                        }
                        className="w-full h-8 px-2 font-mono text-xs border border-slate-300 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                        Height (6.00–11.69&quot;)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min={6}
                        max={11.69}
                        value={config.customTrimHeight}
                        onChange={(e) =>
                          onUpdateConfig({ customTrimHeight: Number(e.target.value) })
                        }
                        className="w-full h-8 px-2 font-mono text-xs border border-slate-300 rounded"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ONLY real available KDP ink & paper options */}
              <div>
                <div className="flex items-center mb-1.5">
                  <label htmlFor="paper-select" className="text-xs font-semibold text-slate-900">
                    Ink &amp; Paper Type
                  </label>
                  <InfoTip
                    title="Official KDP Ink & Paper"
                    description="Only ink and paper options valid for your chosen binding and trim size appear here. Standard Color requires 72–600 pages (Paperback only, not on A4). Hardcover supports White, Cream, and Premium Color only."
                  />
                </div>
                <select
                  id="paper-select"
                  value={config.paperType}
                  onChange={(e) => handlePaperChange(e.target.value as PaperType)}
                  className="w-full h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {availablePapers.map((key) => (
                    <option key={key} value={key}>
                      {PAPER_SPECS[key].label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {PAPER_SPECS[config.paperType].note}
                </p>
              </div>

              {/* Bleed */}
              <div>
                <div className="flex items-center mb-1.5">
                  <span className="text-xs font-semibold text-slate-900">Bleed</span>
                  <InfoTip
                    title="Bleed (+0.125 in)"
                    description="Turn ON when artwork touches the edge of the page. Adds 0.125 in to the top, bottom, and outer edge only (never the inside spine) and raises minimum outer/top/bottom margins to 0.375 in."
                    example={`Export PDF: ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in.`}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ hasBleed: false })}
                    className={`py-1.5 text-xs font-semibold rounded transition-colors ${
                      !config.hasBleed
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    No Bleed
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ hasBleed: true })}
                    className={`py-1.5 text-xs font-semibold rounded transition-colors ${
                      config.hasBleed
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bleed (+0.125&quot;)
                  </button>
                </div>
                {config.hasBleed && (
                  <div className="mt-2 rounded-md bg-blue-50/75 border border-blue-200/80 p-2.5 space-y-1.5">
                    <p className="text-[10.5px] text-slate-700 leading-snug">
                      PDF size is now{' '}
                      <span className="font-mono font-semibold text-blue-800 tabular-nums">
                        {metrics.pdfWidth.toFixed(3)}×{metrics.pdfHeight.toFixed(3)}&quot;
                      </span>{' '}
                      (+0.125&quot; top, bottom &amp; outer edge; safe text margin ≥ {metrics.minOuterMargin.toFixed(3)}&quot;).
                    </p>
                    {onApplyFullBleedAll && (
                      <button
                        type="button"
                        onClick={onApplyFullBleedAll}
                        className="w-full py-1 px-2 text-[11px] font-semibold text-blue-800 bg-white hover:bg-blue-50 border border-blue-200 rounded transition-colors"
                      >
                        Fit all artwork pages edge-to-edge
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Cover Finish & Reading Direction */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center mb-1">
                    <span className="text-[11px] font-semibold text-slate-900">Cover Finish</span>
                    <InfoTip
                      title="KDP Cover Finish"
                      description="Matte is soft and glare-free; Glossy is shiny and vibrant. Both are official KDP options for paperback and hardcover."
                    />
                  </div>
                  <select
                    value={config.coverFinish}
                    onChange={(e) =>
                      onUpdateConfig({ coverFinish: e.target.value as CoverFinish })
                    }
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value="matte">Matte</option>
                    <option value="glossy">Glossy</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center mb-1">
                    <span className="text-[11px] font-semibold text-slate-900">Direction</span>
                    <InfoTip
                      title="Reading Direction"
                      description="Left-to-Right is standard English order (odd pages on right). Right-to-Left mirrors the gutter edge for manga, Arabic, or Hebrew books."
                    />
                  </div>
                  <select
                    value={config.readingDirection}
                    onChange={(e) =>
                      onUpdateConfig({ readingDirection: e.target.value as ReadingDirection })
                    }
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value="ltr">Left → Right</option>
                    <option value="rtl">Right → Left</option>
                  </select>
                </div>
              </div>

              {/* Page Count (clamped strictly to real KDP min/max for this trim & ink!) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="inline-flex items-center text-xs font-semibold text-slate-900">
                    Page Count
                    <InfoTip
                      title="KDP Page Count & Gutter"
                      description={`For ${metrics.trimWidth}×${metrics.trimHeight} in ${config.binding} with ${PAPER_SPECS[config.paperType].label}, KDP allows ${metrics.minPages}–${metrics.maxPages} pages. Spine text requires at least 80 pages.`}
                      example={`Current KDP gutter: ${metrics.minInsideGutter.toFixed(3)} in · Even spine count: ${metrics.evenSpinePageCount} pp.`}
                    />
                  </span>
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    {metrics.evenSpinePageCount} pp synced
                  </span>
                </div>
                <input
                  type="range"
                  min={metrics.minPages}
                  max={metrics.maxPages}
                  step={2}
                  value={Math.min(Math.max(config.targetPageCount, metrics.minPages), metrics.maxPages)}
                  onChange={(e) =>
                    onUpdateConfig({
                      targetPageCount: Number(e.target.value),
                      autoPageCountFromContent: false,
                    })
                  }
                  className="w-full accent-blue-700"
                />
                <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                  <span>{metrics.minPages} min</span>
                  <span>{metrics.maxPages} max</span>
                </div>
              </div>
            </section>

            <hr className="border-slate-100" />

            {/* Format-specific Margin Rules */}
            <section className="space-y-3">
              <div className="flex items-center">
                <span className="text-xs font-semibold text-slate-900">
                  {isCutoutFormat ? 'Cutout & Margin Controls' : 'Page Margins & Layout'}
                </span>
                <InfoTip
                  title={isCutoutFormat ? 'Cutout Margin Rules' : 'Book Margin Rules'}
                  description={
                    isCutoutFormat
                      ? 'Adds optional extra clearance past KDP’s inside gutter so kids cutting or tearing pages stay clear of the glued binding.'
                      : 'Controls top, bottom, and outside margins. KDP enforces a minimum of 0.25 in (no bleed) or 0.375 in (with bleed).'
                  }
                />
              </div>

              {isCutoutFormat && (
                <div className="space-y-3">
                  <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                    <span className="flex items-center">
                      <span className="font-medium text-slate-900">Print cut guide</span>
                      <InfoTip
                        title="Precision Cut Guide"
                        description="Prints a vector perforation line right on your PDF. Switch between a single vertical edge line (recommended), a 4-side frame, or Off."
                      />
                    </span>
                    <input
                      type="checkbox"
                      checked={config.showCutLine}
                      onChange={(e) => onUpdateConfig({ showCutLine: e.target.checked })}
                      className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>

                  {config.showCutLine && (
                    <>
                      <div>
                        <span className="block text-[11px] font-medium text-slate-600 mb-1">
                          Cut Line Layout
                        </span>
                        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                          {([
                            ['single_edge', '1-Side'],
                            ['frame', '4-Side'],
                            ['none', 'Off'],
                          ] as Array<[CutLineMode, string]>).map(([mode, label]) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => onUpdateConfig({ cutLineMode: mode })}
                              className={`py-1 text-[11px] font-semibold rounded transition-colors ${
                                (config.cutLineMode ?? 'single_edge') === mode
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 mb-1">
                            Line Pattern
                          </label>
                          <select
                            value={config.cutLineStyle ?? 'perforated'}
                            onChange={(e) =>
                              onUpdateConfig({ cutLineStyle: e.target.value as CutLineStyle })
                            }
                            className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="perforated">Perforated</option>
                            <option value="dashed">Dashed</option>
                            <option value="dotted">Dotted</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 mb-1">
                            Line Weight
                          </label>
                          <select
                            value={config.cutLineWeight ?? 'standard'}
                            onChange={(e) =>
                              onUpdateConfig({ cutLineWeight: e.target.value as CutLineWeight })
                            }
                            className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="fine">Fine</option>
                            <option value="standard">Standard</option>
                            <option value="bold">Bold (Kids)</option>
                          </select>
                        </div>
                      </div>

                      <label className="flex items-center justify-between text-xs text-slate-700">
                        <span className="font-medium text-slate-900">Vector scissor icon &amp; arrows</span>
                        <input
                          type="checkbox"
                          checked={config.showScissorIcon ?? true}
                          onChange={(e) => onUpdateConfig({ showScissorIcon: e.target.checked })}
                          className="w-4 h-4 accent-blue-700 rounded"
                        />
                      </label>

                      <label className="flex items-center justify-between text-xs text-slate-700">
                        <span className="flex items-center">
                          <span className="font-medium text-slate-900">Corner ticks (Proof PDF only)</span>
                          <InfoTip
                            title="Proof Registration Marks"
                            description="Shown in the live preview and Proof PDF only — automatically stripped from your Clean KDP Upload PDF because Amazon KDP rejects crop and registration marks."
                          />
                        </span>
                        <input
                          type="checkbox"
                          checked={config.showCornerMarks ?? false}
                          onChange={(e) => onUpdateConfig({ showCornerMarks: e.target.checked })}
                          className="w-4 h-4 accent-blue-700 rounded"
                        />
                      </label>

                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                          <span className="flex items-center">
                            <span className="font-medium text-slate-900">Inner hang-frame cutout</span>
                            <InfoTip
                              title="Dual-Layer Cutout & Hang Frame"
                              description="Adds a second dashed frame around the picture inside the outer tear-out sheet so kids can first cut the page out of the book, then trim the artwork to hang on the wall with measured inch dimensions."
                            />
                          </span>
                          <input
                            type="checkbox"
                            checked={config.showHangFrame ?? true}
                            onChange={(e) => onUpdateConfig({ showHangFrame: e.target.checked })}
                            className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                          />
                        </label>

                        {(config.showHangFrame ?? true) && (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[11px] font-medium text-slate-600">
                                Hang-frame clearance
                              </span>
                              <span className="font-mono text-[11px] font-semibold text-blue-700 tabular-nums">
                                {(config.hangFrameMargin ?? 0.22).toFixed(2)}&quot;
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.14}
                              max={0.45}
                              step={0.02}
                              value={config.hangFrameMargin ?? 0.22}
                              onChange={(e) =>
                                onUpdateConfig({ hangFrameMargin: Number(e.target.value) })
                              }
                              className="w-full accent-blue-700"
                            />
                            <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                              Gives scissor clearance around the inner picture before hanging.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <label className="flex items-center justify-between text-xs text-slate-700">
                    <span className="flex items-center">
                      <span className="font-medium text-slate-900">Print page title &amp; caption</span>
                      <InfoTip
                        title="Clean Artwork Mode"
                        description="Leave OFF so generic labels like Page 1 stay off your exported PDF. Turn ON when you want clean hairline-ruled titles and instructions printed above/below artwork."
                      />
                    </span>
                    <input
                      type="checkbox"
                      checked={config.showHeaderLabels ?? false}
                      onChange={(e) => onUpdateConfig({ showHeaderLabels: e.target.checked })}
                      className="w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center text-xs font-medium text-slate-800">
                        Extra Spine Clearance
                        <InfoTip
                          title="Extra Cutout Clearance"
                          description="Extra room beyond KDP’s inside binding gutter so tearing or cutting does not rip the glue."
                          example={`Total from spine edge: ${metrics.tearOutGutterEdge.toFixed(3)} in.`}
                        />
                      </span>
                      <span className="font-mono text-xs text-slate-900 tabular-nums">
                        +{config.tearOutClearance.toFixed(2)}&quot;
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.5}
                      step={0.05}
                      value={config.tearOutClearance}
                      onChange={(e) =>
                        onUpdateConfig({ tearOutClearance: Number(e.target.value) })
                      }
                      className="w-full accent-blue-700"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="inline-flex items-center text-xs font-medium text-slate-800">
                    Outer / Top / Bottom
                    <InfoTip
                      title="Safe Margin"
                      description="Keeps text and important details safely inside KDP's minimum margin (0.25 in without bleed, 0.375 in with bleed)."
                    />
                  </span>
                  <span className="font-mono text-xs text-slate-900 tabular-nums">
                    {metrics.outsideMargin.toFixed(3)}&quot;
                  </span>
                </div>
                <input
                  type="range"
                  min={metrics.minOuterMargin}
                  max={1.0}
                  step={0.025}
                  value={metrics.outsideMargin}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onUpdateConfig({
                      customOutsideMargin: v,
                      customTopMargin: v,
                      customBottomMargin: v,
                    });
                  }}
                  className="w-full accent-blue-700"
                />
              </div>

              {isCutoutFormat && (
                <div className="space-y-2.5">
                  <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                    <span className="flex items-center">
                      <span className="font-medium text-slate-900">1-sided cutout sheets (front + back)</span>
                      <InfoTip
                        title="One Physical Cutout Sheet = Front + Back"
                        description="Puts your coloring or cutout art strictly on the FRONT side so cutting never ruins the next page, and prints your chosen Back Side Design (or blank white) on the reverse."
                      />
                    </span>
                    <input
                      type="checkbox"
                      checked={config.singleSidedTearOut}
                      onChange={(e) => onUpdateConfig({ singleSidedTearOut: e.target.checked })}
                      className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>

                  {config.singleSidedTearOut && (
                    <div>
                      <div className="flex items-center mb-1">
                        <label htmlFor="default-back-design" className="text-[11px] font-medium text-slate-700">
                          Default Back Side Design
                        </label>
                        <InfoTip
                          title="Decorative Back for Cut-Out Sheets"
                          description="Prints a gentle, marker-friendly design on the back of every cutout/coloring sheet so cut-outs look finished on both sides. Override any single page or upload custom back artwork under Selected Page."
                        />
                      </div>
                      <select
                        id="default-back-design"
                        value={config.defaultBackDesign ?? 'frame_note'}
                        onChange={(e) =>
                          onUpdateConfig({ defaultBackDesign: e.target.value as BackDesignId })
                        }
                        className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                      >
                        {BACK_DESIGN_OPTIONS.filter((o) => o.id !== 'custom_image').map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10.5px] text-slate-500 mt-1">
                        Front = coloring/cutout art · Back = chosen design (no cut line).
                      </p>
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                <span className="flex items-center">
                  <span className="font-medium text-slate-900">Printed page numbers</span>
                  <InfoTip
                    title="Page Numbers & Running Chapter Headers"
                    description="Amazon KDP does not add page numbers to printed books automatically—keep this on so every content page across all book types is numbered inside the bottom margin (automatically skips Title, Index, and blank backing sheets)."
                  />
                </span>
                <input
                  type="checkbox"
                  checked={config.showPageNumbers}
                  onChange={(e) => onUpdateConfig({ showPageNumbers: e.target.checked })}
                  className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                />
              </label>

              <div>
                <div className="flex items-center mb-1">
                  <label htmlFor="default-book-font" className="text-[11px] font-medium text-slate-700">
                    Default Interior Font
                  </label>
                  <InfoTip
                    title="Book-Wide Interior Font"
                    description="Sets the default font for titles, story text, and captions. Override any single page under Selected Page."
                  />
                </div>
                <select
                  id="default-book-font"
                  value={config.defaultFontFamily ?? (config.formatType === 'regular' ? 'serif' : 'sans')}
                  onChange={(e) =>
                    onUpdateConfig({ defaultFontFamily: e.target.value as FontFamilyId })
                  }
                  className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                >
                  {FONT_FAMILY_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {onToggleIndexPage && (
                <div className="pt-2.5 border-t border-slate-100 space-y-2">
                  <div className="flex items-center">
                    <ListOrdered className="w-3.5 h-3.5 text-slate-500 mr-1.5" aria-hidden="true" />
                    <label htmlFor="book-index-style" className="text-[11px] font-medium text-slate-700">
                      Index / Glossary (Page 2)
                    </label>
                    <InfoTip
                      title="Auto Chapter Index, Contents & Glossary"
                      description="Placed automatically right after your Title Page (Page 2). Lists exact start page numbers like pg 3 whenever chapters move, using one dropdown to pick chapter starts."
                    />
                  </div>
                  <select
                    id="book-index-style"
                    value={indexPageInBook ? indexPageInBook.indexStyle ?? 'contents' : 'none'}
                    onChange={(e) => {
                      const val = e.target.value;
                      onToggleIndexPage(val === 'none' ? null : (val as IndexStyle));
                    }}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                  >
                    <option value="none">No Index Page</option>
                    {INDEX_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {indexPageInBook && renderChapterPicker()}
                </div>
              )}

              {onOpenImportPdf && (
                <button
                  type="button"
                  onClick={onOpenImportPdf}
                  className="w-full mt-2 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Import PDF Manuscript
                </button>
              )}
            </section>

            <hr className="border-slate-100" />

            {/* Live KDP Measurement Readout (exact same spot, softened visual weight) */}
            <section className="bg-slate-50/50 border border-slate-200/60 rounded-md p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-slate-600">KDP Dimensions</span>
                <InfoTip
                  title="Official KDP Calculations"
                  description="Exact inch measurements generated from Amazon KDP’s official G202145060 (print specs) and GVBQ3CMEQW3W2VL6 (trim size, bleed, and margin) rules."
                />
              </div>
              <dl className="space-y-1 text-[10.5px] font-mono tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-500">
                    {isCutoutFormat ? 'Cutout Box' : 'Live Safe Area'}
                  </dt>
                  <dd className="font-medium text-blue-700/80">
                    {(isCutoutFormat ? metrics.tearOutFrameWidth : metrics.safeWidth).toFixed(3)} ×{' '}
                    {(isCutoutFormat ? metrics.tearOutFrameHeight : metrics.safeHeight).toFixed(3)}&quot;
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-500">PDF Page Size</dt>
                  <dd className="text-slate-600">
                    {metrics.pdfWidth.toFixed(3)} × {metrics.pdfHeight.toFixed(3)}&quot;
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-500">Inside Gutter</dt>
                  <dd className="text-slate-600">{metrics.effectiveInsideMargin.toFixed(3)}&quot;</dd>
                </div>
                {isCutoutFormat && (
                  <div className="flex justify-between gap-2">
                    <dt className="font-sans text-slate-500">Cutout from Spine</dt>
                    <dd className="text-slate-600">{metrics.tearOutGutterEdge.toFixed(3)}&quot;</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-500">Spine Width</dt>
                  <dd className="text-slate-600">{metrics.spineWidth.toFixed(3)}&quot;</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-500">Full Cover Wrap</dt>
                  <dd className="text-slate-600">
                    {metrics.coverWrapWidth.toFixed(3)} × {metrics.coverWrapHeight.toFixed(3)}&quot;
                  </dd>
                </div>
              </dl>
            </section>
          </>
        ) : activePage ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-slate-900">Editing Active Page</h2>
                <p className="text-[11px] text-slate-500">{activePage.category}</p>
              </div>
              <button
                type="button"
                disabled={totalMasterPages <= 1}
                onClick={() => onDeletePage(activePage.id)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded disabled:opacity-35"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            </div>

            {/* Title Page Full Editor (synced Book Title/Subtitle/Author + Cover/Title Art) */}
            {activePage.kind === 'title' && (() => {
              const resolvedArt = resolveTitlePageArtUrl(activePage, config);
              const coverArtUrl =
                config.coverDesigner?.frontImage?.url === ''
                  ? undefined
                  : config.coverDesigner?.frontImage?.url || config.coverImageUrl || undefined;
              const isOverridden = Boolean(activePage.imageUrl);
              return (
                <div className="space-y-3 bg-slate-50/70 border border-slate-200 rounded-md p-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">Title Page Text</span>
                      <span className="text-[10px] text-slate-500">Synced with cover</span>
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                        Book Title
                      </label>
                      <input
                        type="text"
                        value={config.title}
                        onChange={(e) => onUpdateConfig({ title: e.target.value })}
                        placeholder="My Book"
                        className="w-full h-8 px-2.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                        Subtitle (optional)
                      </label>
                      <input
                        type="text"
                        value={config.subtitle}
                        onChange={(e) => onUpdateConfig({ subtitle: e.target.value })}
                        placeholder="An illustrated adventure..."
                        className="w-full h-8 px-2.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                        Author / Imprint
                      </label>
                      <input
                        type="text"
                        value={config.author}
                        onChange={(e) => onUpdateConfig({ author: e.target.value })}
                        placeholder="Your name (auto-fills 'By ...')"
                        className="w-full h-8 px-2.5 text-xs text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">Title / Cover Photo</span>
                      <span className="text-[10px] text-slate-500">
                        {activePage.hideTitleArt
                          ? 'Hidden'
                          : isOverridden
                          ? 'Custom art'
                          : coverArtUrl
                          ? 'Mirrors front cover'
                          : 'No art yet'}
                      </span>
                    </div>

                    {resolvedArt && (
                      <div className="w-full h-28 bg-white border border-slate-200 rounded-md flex items-center justify-center overflow-hidden p-1.5">
                        <img
                          src={resolvedArt}
                          alt="Title page preview"
                          className="max-w-full max-h-full object-contain rounded-[2px]"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUploadForPage(activePage.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-[11px] font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-sm rounded-md whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        {isOverridden ? 'Replace Title Art' : coverArtUrl ? 'Override Cover Art' : 'Upload Title Art'}
                      </button>

                      {(coverArtUrl || isOverridden) && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePage(activePage.id, { hideTitleArt: !activePage.hideTitleArt })
                          }
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                        >
                          {activePage.hideTitleArt ? (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              Show
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              Hide
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {isOverridden && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePage(activePage.id, {
                            imageUrl: undefined,
                            imageNaturalWidth: undefined,
                            imageNaturalHeight: undefined,
                            hideTitleArt: false,
                          })
                        }
                        className="w-full py-1.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50 border border-blue-200 bg-white rounded-md"
                      >
                        {coverArtUrl ? 'Use Front Cover Photo Instead' : 'Remove Custom Title Art'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Index / Contents / Glossary Full Editor */}
            {activePage.kind === 'index' && (
              <div className="space-y-3 bg-slate-50/70 border border-slate-200 rounded-md p-3">
                <div>
                  <label className="block text-[10.5px] font-medium text-slate-600 mb-1">
                    Page Type
                  </label>
                  <select
                    aria-label="Index page type"
                    value={activePage.indexStyle ?? 'contents'}
                    onChange={(e) => {
                      const nextStyle = e.target.value as IndexStyle;
                      onUpdatePage(activePage.id, {
                        indexStyle: nextStyle,
                        title: getDefaultIndexHeading(nextStyle),
                      });
                    }}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
                  >
                    {INDEX_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {renderChapterPicker()}
              </div>
            )}

            {activePage.kind === 'artwork' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUploadForPage(activePage.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-sm rounded-md"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {activePage.imageUrl ? 'Replace Image' : 'Import Image'}
                  </button>
                  {activePage.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onClearPageImage(activePage.id)}
                      className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onBulkUpload}
                  className="w-full py-1.5 text-[11px] font-semibold text-slate-700 border border-dashed border-slate-300 hover:border-blue-600 hover:text-blue-700 rounded-md"
                >
                  + Import Multiple Images as Pages
                </button>

                {activePage.imageUrl && (
                  <>
                    {activeDpi !== null && (
                      <div
                        className={`text-[11px] rounded-md px-3 py-2 border flex items-center justify-between gap-2 ${
                          activeDpi >= 260
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : activeDpi >= 150
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-red-50 border-red-200 text-red-900'
                        }`}
                      >
                        <span className="font-mono font-semibold tabular-nums">
                          ~{activeDpi} DPI
                        </span>
                        <span className="truncate">
                          {activeDpi >= 260
                            ? 'Sharp print quality (300 DPI standard)'
                            : activeDpi >= 150
                            ? 'Okay — 300 DPI recommended'
                            : 'Low res — may print blurry'}
                        </span>
                      </div>
                    )}
                    <p className="text-[10.5px] text-emerald-700/90 flex items-center gap-1 font-medium">
                      <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                      Auto-enhanced on upload for crisp print quality
                    </p>

                    <div>
                      <div className="flex items-center mb-1.5">
                        <span className="text-xs font-semibold text-slate-900">Image Fit</span>
                        <InfoTip
                          title="Fit Mode"
                          description="Fit Inside shows the full image with zero cropping. Fill Area crops smoothly to fill the safe box. Full Bleed extends edge-to-edge (automatically requires Bleed ON)."
                        />
                      </div>
                      <select
                        value={activePage.scaleMode}
                        onChange={(e) =>
                          onUpdatePage(activePage.id, {
                            scaleMode: e.target.value as ImageFitMode,
                          })
                        }
                        className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                      >
                        <option value="contain">Fit inside safe area (no crop)</option>
                        <option value="blend_trim">Blended full margin (no bleed)</option>
                        <option value="cover_frame">Fill safe area</option>
                        <option value="cover_bleed">
                          Full bleed edge-to-edge {!config.hasBleed ? '(turns on Bleed)' : ''}
                        </option>
                      </select>
                    </div>

                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="font-medium text-slate-700">Zoom Scale</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {Math.round((activePage.imageScale || 1) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={2}
                          step={0.05}
                          value={activePage.imageScale || 1}
                          onChange={(e) =>
                            onUpdatePage(activePage.id, {
                              imageScale: Number(e.target.value),
                            })
                          }
                          className="w-full accent-blue-700"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="font-medium text-slate-700">Horizontal Position</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {activePage.imageOffsetX || 0}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-40}
                          max={40}
                          step={1}
                          value={activePage.imageOffsetX || 0}
                          onChange={(e) =>
                            onUpdatePage(activePage.id, {
                              imageOffsetX: Number(e.target.value),
                            })
                          }
                          className="w-full accent-blue-700"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="font-medium text-slate-700">Vertical Position</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            {activePage.imageOffsetY || 0}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-40}
                          max={40}
                          step={1}
                          value={activePage.imageOffsetY || 0}
                          onChange={(e) =>
                            onUpdatePage(activePage.id, {
                              imageOffsetY: Number(e.target.value),
                            })
                          }
                          className="w-full accent-blue-700"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePage(activePage.id, {
                                imageRotation: ((activePage.imageRotation || 0) + 90) % 360,
                              })
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            Rotate 90° ({activePage.imageRotation || 0}°)
                          </button>
                          <button
                            type="button"
                            title="Reset zoom, position & rotation"
                            onClick={() =>
                              onUpdatePage(activePage.id, {
                                imageScale: 1,
                                imageOffsetX: 0,
                                imageOffsetY: 0,
                                imageRotation: 0,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            title="Horizontal align (center left to right)"
                            onClick={() =>
                              onUpdatePage(activePage.id, { imageOffsetX: 0 })
                            }
                            className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                          >
                            <AlignCenterHorizontal className="w-3 h-3" />
                            Horizontal
                          </button>
                          <button
                            type="button"
                            title="Vertical align (center top to bottom)"
                            onClick={() =>
                              onUpdatePage(activePage.id, { imageOffsetY: 0 })
                            }
                            className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                          >
                            <AlignCenterVertical className="w-3 h-3" />
                            Vertical
                          </button>
                          <button
                            type="button"
                            title="Center on both axes"
                            onClick={() =>
                              onUpdatePage(activePage.id, { imageOffsetX: 0, imageOffsetY: 0 })
                            }
                            className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                          >
                            <Crosshair className="w-3 h-3" />
                            Center
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <hr className="border-slate-100" />

            <div className="space-y-3">
              {(activePage.kind === 'artwork' || activePage.kind === 'svg_activity') && (
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-1">
                    Activity Type
                  </label>
                  <select
                    value={activePage.activityType ?? (activePage.isTearOut ? 'cutout' : 'coloring')}
                    onChange={(e) => {
                      const nextType = e.target.value as ActivityType;
                      onUpdatePage(activePage.id, {
                        activityType: nextType,
                        isTearOut:
                          nextType === 'cutout' ||
                          nextType === 'cutout_and_color' ||
                          (isCutoutFormat && nextType === 'coloring'),
                        isFrontPage: false,
                        category:
                          nextType === 'coloring'
                            ? 'Coloring Sheet'
                            : nextType === 'cutout_and_color'
                            ? 'Cut & Color'
                            : nextType === 'activity'
                            ? 'Activity Sheet'
                            : 'Cutout Sheet',
                      });
                    }}
                    className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value="cutout">Cutout</option>
                    <option value="coloring">Coloring</option>
                    <option value="cutout_and_color">Cut &amp; Color</option>
                    <option value="activity">Activity</option>
                  </select>
                </div>
              )}

              {isCutoutFormat && (
                <div className="space-y-2">
                  <label className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                      Clean Page (no cut line)
                      <InfoTip
                        title="Clean Opening / Feature Page"
                        description="Hides cutout perforation lines on this specific interior page while keeping the rest of your cutout book active."
                      />
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activePage.isFrontPage)}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, {
                          isFrontPage: e.target.checked,
                          ...(e.target.checked ? { isTearOut: false } : {}),
                        })
                      }
                      className="w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                      <Scissors className="w-3.5 h-3.5 text-slate-500" />
                      Cutout line (FRONT pages only)
                    </span>
                    <input
                      type="checkbox"
                      disabled={Boolean(activePage.isFrontPage)}
                      checked={!activePage.isFrontPage && activePage.isTearOut}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { isTearOut: e.target.checked })
                      }
                      className="w-4 h-4 accent-blue-700 rounded disabled:opacity-40"
                    />
                  </label>
                  <p className="text-[10.5px] text-slate-500 leading-snug">
                    Covers live in Book Specs. Cutout lines appear on FRONT pages (including interior p.1–2 and coloring sheets) when enabled — never on BACK pages.
                  </p>
                </div>
              )}

              {activePage.kind !== 'title' && activePage.kind !== 'index' && activePage.kind !== 'backing' && (
                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">
                      Starts a new chapter in Index
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(activePage.isChapterStart)}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { isChapterStart: e.target.checked })
                      }
                      className="w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>
                  {indexPageInBook?.indexStyle === 'glossary' && activePage.isChapterStart && (
                    <input
                      type="text"
                      aria-label="Glossary note for chapter"
                      placeholder="Short glossary description..."
                      value={activePage.glossaryNote || ''}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { glossaryNote: e.target.value })
                      }
                      className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Page Title
                </label>
                <input
                  type="text"
                  value={activePage.title}
                  onChange={(e) =>
                    onUpdatePage(activePage.id, { title: e.target.value })
                  }
                  className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md"
                />
              </div>

              {activePage.kind === 'story_text' ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenStoryEditor?.(activePage.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Full Story Editor
                  </button>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Chapter / Story Text
                    </label>
                    <textarea
                      rows={6}
                      value={activePage.bodyText || ''}
                      onChange={(e) => {
                        const nextText = e.target.value;
                        const nextRanges = shiftRangesForTextEdit(
                          activePage.bodyText || '',
                          nextText,
                          activePage.bodyStyleRanges
                        );
                        onUpdatePage(activePage.id, {
                          bodyText: nextText,
                          bodyStyleRanges: nextRanges,
                        });
                      }}
                      className="w-full p-2.5 text-xs border border-slate-300 rounded-md leading-relaxed"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUploadStoryImage?.(activePage.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
                    >
                      <ImagePlus className="w-3 h-3" aria-hidden="true" />
                      {activePage.storyImageUrl ? 'Replace Image' : 'Add Image to Page'}
                    </button>
                    {activePage.storyImageUrl && onClearStoryImage && (
                      <button
                        type="button"
                        onClick={() => onClearStoryImage(activePage.id)}
                        className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 bg-white border border-slate-300 hover:bg-red-50 hover:text-red-700 hover:border-red-200 rounded-md"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {activePage.storyImageUrl && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-md p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-medium text-slate-600">
                          Image Position
                        </span>
                        <div className="inline-flex rounded border border-slate-300 overflow-hidden">
                          {(['top', 'middle', 'bottom'] as const).map((pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() =>
                                onUpdatePage(activePage.id, { storyImagePosition: pos })
                              }
                              className={`px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                (activePage.storyImagePosition ?? 'top') === pos
                                  ? 'bg-blue-700 text-white'
                                  : 'bg-white text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {pos}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block">
                        <span className="flex justify-between text-[10.5px] text-slate-600 mb-0.5">
                          <span>Image Width</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(activePage.storyImageWidthPct ?? 85)}%
                          </span>
                        </span>
                        <input
                          type="range"
                          min={40}
                          max={100}
                          value={activePage.storyImageWidthPct ?? 85}
                          onChange={(e) =>
                            onUpdatePage(activePage.id, {
                              storyImageWidthPct: Number(e.target.value),
                            })
                          }
                          className="w-full accent-blue-700"
                        />
                      </label>
                      <input
                        type="text"
                        placeholder="Optional image caption..."
                        value={activePage.storyImageCaption || ''}
                        onChange={(e) =>
                          onUpdatePage(activePage.id, { storyImageCaption: e.target.value })
                        }
                        className="w-full h-7 px-2 text-[11px] bg-white border border-slate-300 rounded"
                      />
                    </div>
                  )}

                  {onAddMatchingIllustration && (
                    <button
                      type="button"
                      onClick={() => onAddMatchingIllustration(activePage.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-dashed border-slate-300 hover:border-blue-500 hover:text-blue-700 rounded-md"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Add Matching Illustration Page Next
                    </button>
                  )}
                </div>
              ) : activePage.kind === 'practice' ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Bottom Caption / Prompt Note
                    </label>
                    <input
                      type="text"
                      value={activePage.caption}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { caption: e.target.value })
                      }
                      placeholder="Optional writing or drawing instruction..."
                      className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePage(activePage.id, {
                          kind: 'artwork',
                          category: isCutoutFormat ? 'Cutout Sheet' : 'Artwork Page',
                        })
                      }
                      className="py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                    >
                      Convert to Image Page
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePage(activePage.id, {
                          kind: 'story_text',
                          activityType: 'story',
                          category: 'Text Page',
                          isTearOut: false,
                          showHeaderText: true,
                        })
                      }
                      className="py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                    >
                      Convert to Story Page
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {activePage.kind === 'title' ? 'Internal Note (optional)' : 'Bottom Caption / Story Line'}
                  </label>
                  <input
                    type="text"
                    value={activePage.caption}
                    onChange={(e) =>
                      onUpdatePage(activePage.id, { caption: e.target.value })
                    }
                    placeholder={
                      activePage.kind === 'title'
                        ? 'Label for your page list...'
                        : isCutoutFormat
                        ? 'Color & cut along the dashed line.'
                        : 'Story caption...'
                    }
                    className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              )}

              {/* Per-Page Font & Text Style Editor (Every Page!) */}
              {(() => {
                const typo = resolvePageTypography(activePage, config);
                const patchTypo = (patch: Partial<typeof typo>) => {
                  onUpdatePage(activePage.id, {
                    typography: { ...typo, ...patch },
                  });
                };
                return (
                  <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span className="text-xs font-semibold text-slate-900">Font &amp; Text Style</span>
                    </div>

                    <select
                      aria-label="Page font family"
                      value={typo.fontFamily}
                      onChange={(e) => patchTypo({ fontFamily: e.target.value as FontFamilyId })}
                      className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      {FONT_FAMILY_OPTIONS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10.5px] text-slate-600">
                        <span className="block mb-0.5">Heading (pt)</span>
                        <input
                          type="number"
                          min={8}
                          max={40}
                          value={typo.titleSizePt}
                          onChange={(e) =>
                            patchTypo({ titleSizePt: Math.min(40, Math.max(8, Number(e.target.value) || 18)) })
                          }
                          className="w-full h-8 px-2 font-mono text-xs border border-slate-300 rounded-md"
                        />
                      </label>
                      <label className="text-[10.5px] text-slate-600">
                        <span className="block mb-0.5">Body / Caption (pt)</span>
                        <input
                          type="number"
                          min={7.5}
                          max={24}
                          step={0.5}
                          value={typo.bodySizePt}
                          onChange={(e) =>
                            patchTypo({ bodySizePt: Math.min(24, Math.max(7.5, Number(e.target.value) || 11.5)) })
                          }
                          className="w-full h-8 px-2 font-mono text-xs border border-slate-300 rounded-md"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
                        <button
                          type="button"
                          aria-label="Bold"
                          onClick={() => patchTypo({ isBold: !typo.isBold })}
                          className={`p-1.5 ${typo.isBold ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Italic"
                          onClick={() => patchTypo({ isItalic: !typo.isItalic })}
                          className={`p-1.5 border-l border-slate-200 ${typo.isItalic ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
                        {([
                          ['left', AlignLeft],
                          ['center', AlignCenter],
                          ['right', AlignRight],
                        ] as Array<[TextAlignMode, typeof AlignLeft]>).map(([mode, Icon]) => (
                          <button
                            key={mode}
                            type="button"
                            aria-label={`Align ${mode}`}
                            onClick={() => patchTypo({ textAlign: mode })}
                            className={`p-1.5 ${mode !== 'left' ? 'border-l border-slate-200' : ''} ${
                              typo.textAlign === mode ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] text-slate-500 mr-1">Ink</span>
                      {TEXT_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.label}
                          onClick={() => patchTypo({ textColor: sw.hex })}
                          style={{ backgroundColor: sw.hex }}
                          className={`w-4 h-4 rounded-full border ${
                            typo.textColor.toLowerCase() === sw.hex.toLowerCase()
                              ? 'ring-2 ring-blue-600 ring-offset-1 border-white'
                              : 'border-slate-300'
                          }`}
                        />
                      ))}
                    </div>

                    {activePage.kind === 'story_text' && (
                      <div>
                        <div className="flex justify-between text-[10.5px] text-slate-600 mb-0.5">
                          <span>Line Spacing</span>
                          <span className="font-mono text-slate-900 tabular-nums">
                            {typo.lineHeight.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1.15}
                          max={2.0}
                          step={0.05}
                          value={typo.lineHeight}
                          onChange={(e) => patchTypo({ lineHeight: Number(e.target.value) })}
                          className="w-full accent-blue-700"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}
              {isCutoutFormat &&
                config.singleSidedTearOut &&
                activePage.role !== 'front_cover' &&
                activePage.role !== 'back_cover' &&
                activePage.kind !== 'story_text' &&
                activePage.kind !== 'title' && (
                  <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center">
                      <span className="text-xs font-semibold text-slate-900">Back Side Design &amp; Note</span>
                      <InfoTip
                        title="Finished Reverse Side for This Cut-Out"
                        description="Choose a gentle keepsake pattern, upload custom back-side artwork (like a card back or pattern), or add centered words printed on the back of this exact sheet. No cut line prints on the back."
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-1">
                        Design on Reverse Side
                      </label>
                      <select
                        aria-label="Back side design"
                        value={
                          activePage.backImageUrl
                            ? 'custom_image'
                            : activePage.backDesign ?? ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            onUpdatePage(activePage.id, { backDesign: undefined });
                          } else {
                            onUpdatePage(activePage.id, { backDesign: val as BackDesignId });
                          }
                        }}
                        className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                      >
                        <option value="">Use Book Default ({BACK_DESIGN_OPTIONS.find((o) => o.id === (config.defaultBackDesign ?? 'frame_note'))?.label})</option>
                        {BACK_DESIGN_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(activePage.backDesign === 'custom_image' || activePage.backImageUrl) && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUploadBackPageImage?.(activePage.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
                        >
                          <Upload className="w-3 h-3" />
                          {activePage.backImageUrl ? 'Replace Back Art' : 'Upload Back Art'}
                        </button>
                        {activePage.backImageUrl && (
                          <button
                            type="button"
                            onClick={() => onClearBackPageImage?.(activePage.id)}
                            className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}

                    <input
                      type="text"
                      aria-label="Back side heading"
                      placeholder="Optional heading (e.g., Created With Love)"
                      value={activePage.backHeading || ''}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { backHeading: e.target.value })
                      }
                      className="w-full h-8 px-2.5 text-xs font-medium border border-slate-300 rounded-md"
                    />
                    <textarea
                      rows={4}
                      aria-label="Back side message"
                      placeholder="Optional dedication, Bible verse, or craft instructions printed on the back..."
                      value={activePage.backText || ''}
                      onChange={(e) =>
                        onUpdatePage(activePage.id, { backText: e.target.value })
                      }
                      className="w-full p-2.5 text-xs border border-slate-300 rounded-md leading-relaxed"
                    />
                  </div>
                )}

                {activePage.kind !== 'backing' && onUploadExtraPageImage && (
                  <div className="pt-3 border-t border-slate-200/80">
                    <OverlayImagesPanel
                      title="Extra Images & Accents"
                      tipTitle="Multiple Images on This Page"
                      tipDescription="Add logos, badges, stamps, stickers, or smaller companion photos on top of any page. Every photo is automatically upgraded for crisp print quality and can be dragged right on the canvas."
                      items={activePage.extraImages ?? []}
                      selectedId={selectedExtraImgId}
                      onSelect={setSelectedExtraImgId}
                      onAdd={() => onUploadExtraPageImage(activePage.id)}
                      onUpdate={(id, patch) => {
                        onUpdatePage(activePage.id, {
                          extraImages: (activePage.extraImages ?? []).map((img) =>
                            img.id === id ? { ...img, ...patch } : img
                          ),
                        });
                      }}
                      onRemove={(id) => {
                        onUpdatePage(activePage.id, {
                          extraImages: (activePage.extraImages ?? []).filter((img) => img.id !== id),
                        });
                        if (selectedExtraImgId === id) setSelectedExtraImgId(null);
                      }}
                      onDuplicate={(id) => {
                        const list = activePage.extraImages ?? [];
                        const orig = list.find((i) => i.id === id);
                        if (!orig) return;
                        const clone: OverlayImageItem = {
                          ...orig,
                          id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          x: Math.min(90, orig.x + 6),
                          y: Math.min(90, orig.y + 6),
                        };
                        onUpdatePage(activePage.id, { extraImages: [...list, clone] });
                        setSelectedExtraImgId(clone.id);
                      }}
                      onReorder={(id, dir) => {
                        const list = [...(activePage.extraImages ?? [])];
                        const idx = list.findIndex((i) => i.id === id);
                        if (idx < 0) return;
                        const target = dir === 'up' ? idx + 1 : idx - 1;
                        if (target < 0 || target >= list.length) return;
                        const [moved] = list.splice(idx, 1);
                        list.splice(target, 0, moved);
                        onUpdatePage(activePage.id, { extraImages: list });
                      }}
                    />
                  </div>
                )}
            </div>
          </div>
        ) : (
          <div className="text-center py-8 space-y-3">
            <p className="text-xs text-slate-500">No page selected yet.</p>
            <button
              type="button"
              onClick={onBulkUpload}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Import Images
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
