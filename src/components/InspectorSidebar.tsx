import { useState } from 'react';
import {
  AlertTriangle,
  Plus,
  RotateCw,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BOOK_FORMAT_PRESETS,
  PAPER_SPECS,
  TRIM_PRESETS,
  type BindingType,
  type BookConfig,
  type BookFormatType,
  type CoverFinish,
  type KdpMetrics,
  type PaperType,
  type ReadingDirection,
} from '../lib/kdpSpecs';
import {
  estimateImageDpi,
  type BookPageItem,
  type ImageFitMode,
} from '../lib/bookModel';
import { InfoTip } from './InfoTip';

interface InspectorSidebarProps {
  config: BookConfig;
  metrics: KdpMetrics;
  activePage: BookPageItem | null;
  onUpdateConfig: (patch: Partial<BookConfig>) => void;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onUploadForPage: (pageId: string) => void;
  onBulkUpload: () => void;
  onClearPageImage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onNewStory: () => void;
  totalMasterPages: number;
}

export function InspectorSidebar({
  config,
  metrics,
  activePage,
  onUpdateConfig,
  onUpdatePage,
  onUploadForPage,
  onBulkUpload,
  onClearPageImage,
  onDeletePage,
  onNewStory,
  totalMasterPages,
}: InspectorSidebarProps) {
  const [tab, setTab] = useState<'book' | 'page'>('book');

  const handleFormatSwitch = (formatType: BookFormatType) => {
    const preset = BOOK_FORMAT_PRESETS[formatType].defaults;
    const nextPatch: Partial<BookConfig> = { ...preset, formatType };
    if (config.binding === 'hardcover') {
      if (nextPatch.trimId === '8.5x11' || nextPatch.trimId === '8.5x8.5') {
        nextPatch.trimId = '8.25x11';
      }
      if (nextPatch.paperType === 'standard_color') {
        nextPatch.paperType = 'premium_color';
      }
    }
    onUpdateConfig(nextPatch);
  };

  const handleBindingSwitch = (binding: BindingType) => {
    const patch: Partial<BookConfig> = { binding };
    if (binding === 'hardcover' && config.targetPageCount < 75) {
      patch.targetPageCount = 75;
    }
    const currentTrim = TRIM_PRESETS.find((t) => t.id === config.trimId);
    if (binding === 'hardcover' && (!currentTrim || !currentTrim.hardcoverSupported || config.trimId === 'custom')) {
      if (config.trimId === '8.5x11' || config.trimId === '8x10' || config.trimId === 'custom') {
        patch.trimId = '8.25x11';
      } else if (config.trimId === '8.5x8.5' || config.trimId === '8.25x8.25') {
        patch.trimId = '7x10';
      } else {
        patch.trimId = '6x9';
      }
    }
    if (binding === 'hardcover' && config.paperType === 'standard_color') {
      patch.paperType = 'premium_color';
    }
    onUpdateConfig(patch);
  };

  const activeDpi = activePage
    ? estimateImageDpi(
        activePage,
        activePage.isTearOut ? metrics.tearOutFrameWidth : metrics.safeWidth,
        activePage.isTearOut ? metrics.tearOutFrameHeight : metrics.safeHeight
      )
    : null;

  return (
    <aside className="w-full lg:w-[320px] xl:w-[340px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-[calc(100vh-3.5rem)]">
      {/* Top Quick Bar: New Story + Book/Page Tabs */}
      <div className="px-4 pt-4 pb-3 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {config.title || 'Untitled Book'}
            </p>
            <p className="text-[11px] text-slate-500">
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

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {tab === 'book' ? (
          <>
            {/* Book Style Preset */}
            <section>
              <div className="flex items-center mb-2">
                <span className="text-xs font-semibold text-slate-900">Book Format</span>
                <InfoTip
                  title="Book Format Presets"
                  description="Quickly switches margins, bleed, and cut lines for the kind of book you are making. You can still tweak any setting right below."
                  example="Kids Cutout adds safe scissor space; Kids Story turns bleed ON; Regular uses classic 6×9 trade margins."
                />
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                {(['kids_cutout', 'kids_story', 'regular'] as BookFormatType[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleFormatSwitch(key)}
                    className={`py-1.5 px-1.5 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                      config.formatType === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {BOOK_FORMAT_PRESETS[key].shortLabel}
                  </button>
                ))}
              </div>
            </section>

            {/* Paperback vs Hardcover */}
            <section>
              <div className="flex items-center mb-2">
                <span className="text-xs font-semibold text-slate-900">Edition</span>
                <InfoTip
                  title="Paperback vs. Hardcover"
                  description="Amazon KDP Paperback supports 24–828 pages and custom trim sizes. Hardcover (Case Laminate) requires 75–550 pages, only offers 5 fixed trim sizes up to 8.25×11 in, and adds wrap/hinge space on the cover."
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

            {/* Trim Size */}
            <section className="space-y-3.5">
              <div>
                <div className="flex items-center mb-1.5">
                  <label htmlFor="trim-select" className="text-xs font-semibold text-slate-900">
                    Trim Size
                  </label>
                  <InfoTip
                    title="Trim Size"
                    description="The final physical width and height of your printed book after the printer cuts the pages down to size."
                    example={`Currently: ${metrics.trimWidth} × ${metrics.trimHeight} inches.`}
                  />
                </div>
                <select
                  id="trim-select"
                  value={config.trimId}
                  onChange={(e) => onUpdateConfig({ trimId: e.target.value })}
                  className="w-full h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {TRIM_PRESETS.map((preset) => {
                    const ok =
                      config.binding === 'paperback'
                        ? preset.paperbackSupported
                        : preset.hardcoverSupported;
                    return (
                      <option key={preset.id} value={preset.id}>
                        {preset.label} — {preset.category}
                        {!ok ? ' (Paperback only)' : ''}
                      </option>
                    );
                  })}
                </select>

                {config.trimId === 'custom' && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-0.5">
                        Width (4–8.5&quot;)
                      </label>
                      <input
                        type="number"
                        step="0.1"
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
                        Height (6–11.69&quot;)
                      </label>
                      <input
                        type="number"
                        step="0.1"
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

                {!metrics.isTrimValidForBinding && (
                  <div className="mt-2 flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                    <div>
                      Not valid for {config.binding}.{' '}
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({
                            trimId: metrics.recommendedFallbackTrimId ?? '8.25x11',
                          })
                        }
                        className="font-semibold underline"
                      >
                        Fix automatically
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Paper & Ink */}
              <div>
                <div className="flex items-center mb-1.5">
                  <label htmlFor="paper-select" className="text-xs font-semibold text-slate-900">
                    Ink &amp; Paper Type
                  </label>
                  <InfoTip
                    title="Ink & Paper Type"
                    description="Controls how thick each sheet is (which changes your spine width) and what color inks KDP prints. Standard Color is paperback-only; Cream is thicker and warm for reading books; Premium Color resists marker bleed best."
                  />
                </div>
                <select
                  id="paper-select"
                  value={config.paperType}
                  onChange={(e) =>
                    onUpdateConfig({ paperType: e.target.value as PaperType })
                  }
                  className="w-full h-9 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  {(Object.keys(PAPER_SPECS) as PaperType[]).map((key) => (
                    <option key={key} value={key}>
                      {PAPER_SPECS[key].label}
                      {config.binding === 'hardcover' && !PAPER_SPECS[key].hardcoverSupported
                        ? ' (Paperback only)'
                        : ''}
                    </option>
                  ))}
                </select>
                {!metrics.isPaperValidForBinding && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Switch to Premium Color or B&amp;W for Hardcover.
                  </p>
                )}
              </div>

              {/* Bleed */}
              <div>
                <div className="flex items-center mb-1.5">
                  <span className="text-xs font-semibold text-slate-900">Bleed</span>
                  <InfoTip
                    title="Bleed (+0.125 inches)"
                    description="Turn Bleed ON if you want pictures or backgrounds to reach all the way to the paper edge with zero white border. Amazon prints an extra 0.125 inch past the top, bottom, and outer edge, then trims it clean. Never add bleed to the inside spine edge."
                    example={`PDF size becomes ${metrics.pdfWidth.toFixed(3)} × ${metrics.pdfHeight.toFixed(3)} in.`}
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
                    With Bleed
                  </button>
                </div>
              </div>

              {/* Cover Finish & Reading Direction */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center mb-1">
                    <span className="text-[11px] font-semibold text-slate-900">Cover Finish</span>
                    <InfoTip
                      title="Cover Finish"
                      description="Matte feels velvety and soft without glare (great for vintage or coloring books). Glossy is shiny and makes bright kids colors pop."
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
                      description="Left-to-Right is standard English publishing (odd pages on the right). Right-to-Left mirrors the spine gutter for manga, Hebrew, or Arabic books."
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

              {/* Page Count */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="inline-flex items-center text-xs font-semibold text-slate-900">
                    Planned Pages
                    <InfoTip
                      title="Planned Page Count & Gutter"
                      description="As a book gets thicker, the glue holds more of the middle edge. Amazon KDP automatically increases the minimum inside gutter margin at 151, 301, 501, and 701 pages so artwork isn't swallowed by the spine."
                      example={`At ${metrics.pageCount} pages, minimum gutter is ${metrics.minInsideGutter.toFixed(3)} in.`}
                    />
                  </span>
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    {metrics.pageCount} pp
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
              </div>
            </section>

            <hr className="border-slate-100" />

            {/* Cutout & Margin Options */}
            <section className="space-y-3">
              <div className="flex items-center">
                <span className="text-xs font-semibold text-slate-900">Margins &amp; Cutout Rules</span>
                <InfoTip
                  title="Margins & Cutout Area"
                  description="Your cutout box stays safely away from the binding glue AND inside KDP's outer trim zone. Adjust the sliders to widen or tighten the exact inches shown on the canvas."
                />
              </div>

              {config.formatType === 'kids_cutout' && (
                <>
                  <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                    <span className="flex items-center">
                      <span className="font-medium text-slate-900">Dashed scissor cut line</span>
                      <InfoTip
                        title="Printable Cut Line"
                        description="Prints a gentle dashed rectangle around every cutout page so kids know exactly where to cut or tear without ripping the binding."
                      />
                    </span>
                    <input
                      type="checkbox"
                      checked={config.showCutLine}
                      onChange={(e) => onUpdateConfig({ showCutLine: e.target.checked })}
                      className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                    />
                  </label>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center text-xs font-medium text-slate-800">
                        Extra Spine Clearance
                        <InfoTip
                          title="Extra Cutout Spine Clearance"
                          description="Extra breathing room added on top of KDP's inside gutter so scissors stay comfortably clear of the glued spine."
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
                </>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="inline-flex items-center text-xs font-medium text-slate-800">
                    Outer / Top / Bottom Margin
                    <InfoTip
                      title="Safe Outer Margin"
                      description="Keeps text, borders, and important details away from the cutting blades on the top, bottom, and outer edges. Cannot go lower than KDP's safe minimum (0.25 in without bleed, 0.375 in with bleed)."
                    />
                  </span>
                  <span className="font-mono text-xs text-slate-900 tabular-nums">
                    {metrics.outsideMargin.toFixed(3)}&quot;
                  </span>
                </div>
                <input
                  type="range"
                  min={metrics.minOuterMargin}
                  max={0.85}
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

              <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                <span className="flex items-center">
                  <span className="font-medium text-slate-900">Blank reverse sheets</span>
                  <InfoTip
                    title="Optional Blank Reverse Pages"
                    description="Leave OFF when you want something printable on every single page. Turn ON if kids will use wet markers and you want an empty backing sheet behind each cutout page (doubles your PDF page count)."
                  />
                </span>
                <input
                  type="checkbox"
                  checked={config.singleSidedTearOut}
                  onChange={(e) => onUpdateConfig({ singleSidedTearOut: e.target.checked })}
                  className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                />
              </label>

              <label className="flex items-start justify-between gap-3 text-xs text-slate-700">
                <span className="flex items-center">
                  <span className="font-medium text-slate-900">Running page numbers</span>
                  <InfoTip
                    title="Running Page Numbers"
                    description="Prints the page number neatly centered inside the bottom margin on every interior page (skips the Title page and blank backing sheets)."
                  />
                </span>
                <input
                  type="checkbox"
                  checked={config.showPageNumbers}
                  onChange={(e) => onUpdateConfig({ showPageNumbers: e.target.checked })}
                  className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                />
              </label>
            </section>

            <hr className="border-slate-100" />

            {/* Exact Cutout & KDP Readout */}
            <section className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-900">Exact Dimensions</span>
                <InfoTip
                  title="Live Print Measurements"
                  description="Use these numbers to double-check your artwork dimensions before printing or uploading to Amazon KDP."
                />
              </div>
              <dl className="space-y-1.5 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-600">Cutout Box</dt>
                  <dd className="font-semibold text-blue-700">
                    {metrics.tearOutFrameWidth.toFixed(3)} × {metrics.tearOutFrameHeight.toFixed(3)}&quot;
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-600">Full PDF Page</dt>
                  <dd className="text-slate-900">
                    {metrics.pdfWidth.toFixed(3)} × {metrics.pdfHeight.toFixed(3)}&quot;
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-600">Inside Gutter</dt>
                  <dd className="text-slate-900">{metrics.effectiveInsideMargin.toFixed(3)}&quot;</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-600">Cutout from Spine</dt>
                  <dd className="text-slate-900">{metrics.tearOutGutterEdge.toFixed(3)}&quot;</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-sans text-slate-600">Spine Width</dt>
                  <dd className="text-slate-900">{metrics.spineWidth.toFixed(3)}&quot;</dd>
                </div>
              </dl>
            </section>
          </>
        ) : activePage ? (
          /* Selected Page Full Controls */
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-slate-900">
                  Editing Active Page
                </h2>
                <p className="text-[11px] text-slate-500">
                  {activePage.category}
                </p>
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

            {activePage.kind === 'artwork' && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUploadForPage(activePage.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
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
                  + Import Multiple Images as New Pages
                </button>

                {activePage.imageUrl && (
                  <>
                    {/* DPI Quality Check */}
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
                            ? 'Sharp print quality'
                            : activeDpi >= 150
                            ? 'Okay — 300 DPI ideal'
                            : 'Low res — may print blurry'}
                        </span>
                      </div>
                    )}

                    {/* Image Fit Mode */}
                    <div>
                      <div className="flex items-center mb-1.5">
                        <span className="text-xs font-semibold text-slate-900">Image Fit</span>
                        <InfoTip
                          title="Fit vs. Fill vs. Full Bleed"
                          description="Fit Inside shows your entire image with zero cropping inside the cutout box. Fill Frame zooms smoothly to fill the cutout rectangle. Full Bleed stretches to the very paper edges (requires Bleed ON)."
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
                        <option value="contain">Fit inside cutout (no crop)</option>
                        <option value="cover_frame">Fill cutout frame</option>
                        <option value="cover_bleed">
                          Full bleed edge-to-edge {!config.hasBleed ? '(enable Bleed first)' : ''}
                        </option>
                      </select>
                    </div>

                    {/* Zoom / Pan / Rotate */}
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

                      <div className="flex items-center gap-2">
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
                          onClick={() =>
                            onUpdatePage(activePage.id, {
                              imageScale: 1,
                              imageOffsetX: 0,
                              imageOffsetY: 0,
                              imageRotation: 0,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md"
                        >
                          Center
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <hr className="border-slate-100" />

            {/* Cutout Toggle & Text Fields */}
            <div className="space-y-3">
              <label className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                  <Scissors className="w-3.5 h-3.5 text-slate-500" />
                  Cutout / Rip-Out Frame
                </span>
                <input
                  type="checkbox"
                  checked={activePage.isTearOut}
                  onChange={(e) =>
                    onUpdatePage(activePage.id, { isTearOut: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-700 rounded"
                />
              </label>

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
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Chapter / Story Text
                  </label>
                  <textarea
                    rows={8}
                    value={activePage.bodyText || ''}
                    onChange={(e) =>
                      onUpdatePage(activePage.id, { bodyText: e.target.value })
                    }
                    className="w-full p-2.5 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Bottom Caption / Story Line
                  </label>
                  <input
                    type="text"
                    value={activePage.caption}
                    onChange={(e) =>
                      onUpdatePage(activePage.id, { caption: e.target.value })
                    }
                    placeholder="Short instruction or story text..."
                    className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md"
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
