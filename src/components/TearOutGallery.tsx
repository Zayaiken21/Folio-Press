import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileText,
  ImagePlus,
  Plus,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  SVG_ACTIVITY_LIBRARY,
  estimateImageDpi,
  type ActivityTemplateId,
  type BookPageItem,
  type ImageFitMode,
} from '../lib/bookModel';
import { InfoTip } from './InfoTip';

interface TearOutGalleryProps {
  pages: BookPageItem[];
  config: BookConfig;
  metrics: KdpMetrics;
  renderedPageCount: number;
  onTriggerBulkUpload: () => void;
  onTriggerPageUpload: (pageId: string) => void;
  onAddEmptyCutoutPage: () => void;
  onAddStoryTextPage: () => void;
  onAddTitlePage: () => void;
  onAddActivityPage: (templateId: ActivityTemplateId) => void;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onClearPageImage: (id: string) => void;
  onMovePage: (id: string, dir: -1 | 1) => void;
  onDuplicatePage: (id: string) => void;
  onDeletePage: (id: string) => void;
  onClearAllPages: () => void;
  onFillToMinimum: () => void;
  onJumpToPageInStudio: (pageId: string) => void;
}

export function TearOutGallery({
  pages,
  config,
  metrics,
  renderedPageCount,
  onTriggerBulkUpload,
  onTriggerPageUpload,
  onAddEmptyCutoutPage,
  onAddStoryTextPage,
  onAddTitlePage,
  onAddActivityPage,
  onUpdatePage,
  onClearPageImage,
  onMovePage,
  onDuplicatePage,
  onDeletePage,
  onClearAllPages,
  onFillToMinimum,
  onJumpToPageInStudio,
}: TearOutGalleryProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const deficit = metrics.minPages - renderedPageCount;
  const isCutoutMode = config.formatType === 'kids_cutout';
  const activeAreaW = isCutoutMode ? metrics.tearOutFrameWidth : metrics.safeWidth;
  const activeAreaH = isCutoutMode ? metrics.tearOutFrameHeight : metrics.safeHeight;
  const activeGutter = isCutoutMode ? metrics.tearOutGutterEdge : metrics.effectiveInsideMargin;

  return (
    <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            Pages &amp; Image Import
            <InfoTip
              title={isCutoutMode ? 'Every Page Gets Content' : 'Auto-Formatted KDP Pages'}
              description={
                isCutoutMode
                  ? 'Every sheet in this list holds an active page — no forced blank backs unless you enable Blank Reverse Sheets in Book Setup. Import your own images and every page auto-formats to your exact cutout size.'
                  : 'Every imported image or text page automatically snaps to your official Amazon KDP trim size, bleed, and mirrored inside gutter margins.'
              }
            />
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            {isCutoutMode ? 'Cutout safe area' : 'Live safe area'} for your {config.binding} edition:{' '}
            <span className="font-mono font-semibold text-blue-700 tabular-nums">
              {activeAreaW.toFixed(3)}&quot; W × {activeAreaH.toFixed(3)}&quot; H
            </span>{' '}
            ({activeGutter.toFixed(3)}&quot; {isCutoutMode ? 'from spine' : 'inside gutter'} · {metrics.outsideMargin.toFixed(3)}&quot; outer/top/bottom).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTriggerBulkUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Images
          </button>

          <button
            type="button"
            onClick={onAddEmptyCutoutPage}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Blank Sheet
          </button>

          <button
            type="button"
            onClick={onAddStoryTextPage}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Text Page
          </button>

          <button
            type="button"
            onClick={onAddTitlePage}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            Title Page
          </button>
        </div>
      </div>

      {/* Quick Utility Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-900 tabular-nums">
            {pages.length} {pages.length === 1 ? 'page' : 'pages'}
            {config.singleSidedTearOut ? ` (${renderedPageCount} PDF pages with blank backs)` : ''}
          </span>
          {deficit > 0 && (
            <button
              type="button"
              onClick={onFillToMinimum}
              className="text-xs font-semibold text-blue-700 hover:underline ml-2"
            >
              + Fill remaining {deficit} to reach {metrics.minPages}-page minimum
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isCutoutMode && (
            <button
              type="button"
              onClick={() => setShowTemplates((v) => !v)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
            >
              {showTemplates ? 'Hide printable starters' : 'Optional printable activity starters'}
            </button>
          )}

          {pages.length > 0 && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllPages();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 text-xs text-slate-600"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-xs font-medium text-red-700 hover:underline"
              >
                Remove All Pages
              </button>
            )
          )}
        </div>
      </div>

      {/* Collapsible Optional Activity Starters */}
      {isCutoutMode && showTemplates && (
        <section className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900">
              Optional Vector Activity Sheets (nothing added unless you click)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SVG_ACTIVITY_LIBRARY.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onAddActivityPage(tpl.id)}
                className="text-left border border-slate-200 hover:border-blue-600 rounded px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{tpl.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{tpl.category}</p>
                </div>
                <Plus className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Pages List or Empty State */}
      {pages.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-lg p-12 text-center">
          <ImagePlus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No pages in this draft yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Import your own PNG, JPG, or WebP images and each one will automatically become a properly sized{' '}
            <span className="font-mono">{activeAreaW.toFixed(2)} × {activeAreaH.toFixed(2)}&quot;</span>{' '}
            page.
          </p>
          <button
            type="button"
            onClick={onTriggerBulkUpload}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Images
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200">
          {pages.map((page, index) => {
            const dpi = estimateImageDpi(
              page,
              isCutoutMode && page.isTearOut ? metrics.tearOutFrameWidth : metrics.safeWidth,
              isCutoutMode && page.isTearOut ? metrics.tearOutFrameHeight : metrics.safeHeight
            );

            return (
              <div
                key={page.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center gap-4"
              >
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => onJumpToPageInStudio(page.id)}
                  className="w-16 h-[86px] shrink-0 bg-slate-50 border border-slate-200 rounded-xs overflow-hidden flex items-center justify-center hover:border-blue-600 transition-colors"
                  title="Preview in Proof Studio"
                >
                  {page.kind === 'artwork' && page.imageUrl ? (
                    <img
                      src={page.imageUrl}
                      alt={page.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    <span className="text-[9px] font-mono text-slate-500 text-center px-1 leading-tight">
                      {page.kind === 'title'
                        ? 'TITLE'
                        : page.kind === 'story_text'
                        ? 'TEXT'
                        : page.kind === 'svg_activity'
                        ? 'ACTIVITY'
                        : 'EMPTY'}
                    </span>
                  )}
                </button>

                {/* Title & Caption */}
                <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Page {index + 1} · {page.category}
                      {dpi !== null && (
                        <span
                          className={`ml-2 font-mono tabular-nums ${
                            dpi >= 260 ? 'text-emerald-700' : dpi >= 150 ? 'text-amber-700' : 'text-red-700'
                          }`}
                        >
                          ~{dpi} DPI
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={page.title}
                      onChange={(e) => onUpdatePage(page.id, { title: e.target.value })}
                      className="w-full h-8 px-2.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      {page.kind === 'story_text' ? 'Body Text Preview' : 'Caption / Instruction'}
                    </label>
                    <input
                      type="text"
                      value={page.kind === 'story_text' ? page.bodyText || '' : page.caption}
                      onChange={(e) =>
                        onUpdatePage(
                          page.id,
                          page.kind === 'story_text'
                            ? { bodyText: e.target.value }
                            : { caption: e.target.value }
                        )
                      }
                      className="w-full h-8 px-2.5 text-xs text-slate-700 bg-white border border-slate-200 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {page.kind === 'artwork' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTriggerPageUpload(page.id)}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded whitespace-nowrap"
                      >
                        {page.imageUrl ? 'Replace' : 'Import'}
                      </button>
                      {page.imageUrl && (
                        <button
                          type="button"
                          onClick={() => onClearPageImage(page.id)}
                          className="px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded whitespace-nowrap"
                        >
                          Clear
                        </button>
                      )}
                      <select
                        aria-label="Image fit mode"
                        value={page.scaleMode}
                        onChange={(e) =>
                          onUpdatePage(page.id, {
                            scaleMode: e.target.value as ImageFitMode,
                          })
                        }
                        className="h-7 px-2 text-[11px] bg-white border border-slate-200 rounded text-slate-700"
                      >
                        <option value="contain">Fit Safe</option>
                        <option value="cover_frame">{isCutoutMode ? 'Fill Cutout' : 'Fill Safe Area'}</option>
                        <option value="cover_bleed">
                          {config.hasBleed ? 'Full Bleed' : 'Full Bleed (turn on Bleed)'}
                        </option>
                      </select>
                    </>
                  )}

                  {isCutoutMode && (
                    <button
                      type="button"
                      onClick={() => onUpdatePage(page.id, { isTearOut: !page.isTearOut })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                        page.isTearOut
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Scissors className="w-3 h-3" aria-hidden="true" />
                      {page.isTearOut ? 'Cutout' : 'Standard'}
                    </button>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Move up"
                      disabled={index === 0}
                      onClick={() => onMovePage(page.id, -1)}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      disabled={index === pages.length - 1}
                      onClick={() => onMovePage(page.id, 1)}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Duplicate page"
                      onClick={() => onDuplicatePage(page.id)}
                      className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete page"
                      onClick={() => onDeletePage(page.id)}
                      className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-red-700 hover:border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
