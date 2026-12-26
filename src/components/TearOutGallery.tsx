import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  FileText,
  ImagePlus,
  ListOrdered,
  Palette,
  Pencil,
  Redo2,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  SVG_ACTIVITY_LIBRARY,
  estimateImageDpi,
  isPageOnFrontSide,
  resolveTitlePageArtUrl,
  shouldShowCutoutLine,
  splitBookPages,
  type ActivityTemplateId,
  type ActivityType,
  type BookPageItem,
  type ImageFitMode,
  type RenderedSpreadPage,
} from '../lib/bookModel';
import { InfoTip } from './InfoTip';

interface TearOutGalleryProps {
  pages: BookPageItem[];
  sequence: RenderedSpreadPage[];
  config: BookConfig;
  metrics: KdpMetrics;
  renderedPageCount: number;
  onTriggerBulkUpload: () => void;
  onTriggerPageUpload: (pageId: string) => void;
  onOpenImportPdf?: () => void;
  onAddEmptyCutoutPage: (activityType?: ActivityType) => void;
  onAddSvgTemplatePage: (templateId: ActivityTemplateId) => void;
  onAddStoryTextPage: () => void;
  onAddWordsAndIllustrationPair?: () => void;
  onAddTitlePage: () => void;
  onAddOrOpenIndex?: () => void;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onClearPageImage: (id: string) => void;
  onMovePage: (id: string, dir: -1 | 1) => void;
  onDeletePage: (id: string) => void;
  onClearAllPages: () => void;
  onFillToMinimum: () => void;
  onJumpToPageInStudio: (pageId: string) => void;
  onOpenStoryEditor: (pageId: string) => void;
  onOpenSpecs: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}

export function TearOutGallery({
  pages,
  sequence,
  config,
  metrics,
  renderedPageCount,
  onTriggerBulkUpload,
  onTriggerPageUpload,
  onOpenImportPdf,
  onAddEmptyCutoutPage,
  onAddSvgTemplatePage,
  onAddStoryTextPage,
  onAddWordsAndIllustrationPair,
  onAddTitlePage,
  onAddOrOpenIndex,
  onUpdatePage,
  onClearPageImage,
  onMovePage,
  onDeletePage,
  onClearAllPages,
  onFillToMinimum,
  onJumpToPageInStudio,
  onOpenStoryEditor,
  onOpenSpecs,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
}: TearOutGalleryProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const deficit = metrics.minPages - renderedPageCount;
  const isCutoutMode = config.formatType === 'kids_cutout';
  const activeAreaW = isCutoutMode ? metrics.tearOutFrameWidth : metrics.safeWidth;
  const activeAreaH = isCutoutMode ? metrics.tearOutFrameHeight : metrics.safeHeight;
  const activeGutter = isCutoutMode ? metrics.tearOutGutterEdge : metrics.effectiveInsideMargin;

  const { interior } = splitBookPages(pages);

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-5 md:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            Interior Pages
            <InfoTip
              title="Interior Manuscript Only — Covers Live in Book Specs"
              description="Edit your Front Cover, Back Cover, and optional About This Book blurb inside Book Specs. Every page here starts cleanly at Interior PDF p. 1, so cutout books can cut pages 1 & 2 too."
            />
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-2xl leading-relaxed">
            {isCutoutMode ? 'Cutout safe area' : 'Live safe area'} for your {config.binding} edition:{' '}
            <span className="font-mono font-medium text-blue-700/80 tabular-nums">
              {activeAreaW.toFixed(3)}&quot; W × {activeAreaH.toFixed(3)}&quot; H
            </span>{' '}
            <span className="text-slate-400">
              ({activeGutter.toFixed(3)}&quot; {isCutoutMode ? 'from spine' : 'inside gutter'} · {metrics.outsideMargin.toFixed(3)}&quot; outer/top/bottom).
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(onUndo || onRedo) && (
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-md">
              <button
                type="button"
                aria-label="Undo"
                title="Undo (Ctrl+Z)"
                disabled={!canUndo}
                onClick={onUndo}
                className="p-1.5 rounded text-slate-700 hover:bg-white disabled:opacity-35 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo (Ctrl+Shift+Z)"
                disabled={!canRedo}
                onClick={onRedo}
                className="p-1.5 rounded text-slate-700 hover:bg-white disabled:opacity-35 transition-colors"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onTriggerBulkUpload}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-sm rounded-md whitespace-nowrap transition-all"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Images
          </button>

          {onOpenImportPdf && (
            <button
              type="button"
              onClick={onOpenImportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Import PDF
            </button>
          )}

          {isCutoutMode && (
            <>
              <button
                type="button"
                onClick={() => onAddEmptyCutoutPage('cutout')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                Cutout
              </button>

              <button
                type="button"
                onClick={() => onAddEmptyCutoutPage('coloring')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                Coloring
              </button>

              <button
                type="button"
                onClick={() => onAddEmptyCutoutPage('cutout_and_color')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Cut &amp; Color
              </button>

              <button
                type="button"
                onClick={() => setShowTemplates((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap ${
                  showTemplates
                    ? 'bg-gradient-to-r from-blue-900 to-indigo-900 border-blue-900 text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Templates
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onAddStoryTextPage}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            {config.formatType === 'kids_story' ? 'Story Page' : config.formatType === 'regular' ? 'Chapter / Text' : 'Text'}
          </button>

          {onAddWordsAndIllustrationPair && (
            <button
              type="button"
              onClick={onAddWordsAndIllustrationPair}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
              title="Adds a text page followed by a matching illustration page"
            >
              <ImagePlus className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              Words + Picture
            </button>
          )}

          <button
            type="button"
            onClick={onAddTitlePage}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            Title
          </button>

          {onAddOrOpenIndex && (
            <button
              type="button"
              onClick={onAddOrOpenIndex}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
            >
              <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
              {interior.some((p) => p.kind === 'index') ? 'Index / Glossary' : '+ Index'}
            </button>
          )}
        </div>
      </div>

      {/* Quick SVG Cutout & Coloring Template Drawer */}
      {showTemplates && isCutoutMode && (
        <section className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900">
              Add Ready-to-Print Cutout &amp; Coloring Vector Sheets
            </h2>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
            >
              Hide
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SVG_ACTIVITY_LIBRARY.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onAddSvgTemplatePage(tpl.id)}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-md p-3 transition-colors"
              >
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-blue-700">
                  {tpl.category}
                </span>
                <p className="text-xs font-semibold text-slate-900 mt-0.5">{tpl.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{tpl.caption}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Concise link banner to Cover Designer in Book Specs */}
      <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-700">
          <BookOpen className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
          <span>
            <strong>Front &amp; Back Covers</strong> (plus <em>About This Book</em>) are edited strictly inside <strong>Book Specs</strong> so Interior Page 1 &amp; 2 stay ready for your book content{isCutoutMode ? ' and cutout lines' : ''}.
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenSpecs}
          className="px-3 py-1.5 text-[11px] font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-md whitespace-nowrap"
        >
          Edit Covers in Book Specs →
        </button>
      </div>

      {/* Section 2: Utility Strip for Interior Pages */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Interior Manuscript Pages ({interior.length} {interior.length === 1 ? 'sheet' : 'sheets'} · {renderedPageCount} PDF pp)
            </h2>
            {deficit > 0 && (
              <button
                type="button"
                onClick={onFillToMinimum}
                className="text-xs font-semibold text-blue-700 hover:underline ml-1"
              >
                + Fill remaining {deficit} to reach {metrics.minPages}-page KDP minimum
              </button>
            )}
          </div>

          {interior.length > 0 && (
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
                  Clear Interior Pages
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
                Clear Interior Pages
              </button>
            )
          )}
        </div>

        {/* Interior List or Empty State */}
        {interior.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-lg p-8 sm:p-12 text-center">
            <ImagePlus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">No interior pages added yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {isCutoutMode ? (
                <>
                  Import your PNG, JPG, or WebP artwork — or add Cutout, Coloring, or Cut &amp; Color sheets sized cleanly to{' '}
                  <span className="font-mono">{activeAreaW.toFixed(2)} × {activeAreaH.toFixed(2)}&quot;</span>.
                </>
              ) : (
                <>
                  Import your PNG, JPG, or WebP illustrations — or add a{' '}
                  {config.formatType === 'kids_story' ? 'Story Page' : 'Chapter / Text page'} sized cleanly to{' '}
                  <span className="font-mono">{activeAreaW.toFixed(2)} × {activeAreaH.toFixed(2)}&quot;</span>.
                </>
              )}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onTriggerBulkUpload}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-sm rounded-md"
              >
                <Upload className="w-3.5 h-3.5" />
                Import Images
              </button>
              {onOpenImportPdf && (
                <button
                  type="button"
                  onClick={onOpenImportPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Import PDF
                </button>
              )}
              {isCutoutMode ? (
                <button
                  type="button"
                  onClick={() => onAddEmptyCutoutPage('coloring')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                >
                  <Palette className="w-3.5 h-3.5" />
                  Add Coloring Page
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAddStoryTextPage}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {config.formatType === 'kids_story' ? 'Add Story Page' : 'Add Chapter Page'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white/95 backdrop-blur-sm border border-indigo-100 rounded-xl divide-y divide-indigo-50 shadow-sm overflow-hidden">
            {interior.map((page, index) => {
              const dpi = estimateImageDpi(
                page,
                isCutoutMode && page.isTearOut
                  ? metrics.tearOutFrameWidth
                  : metrics.safeWidth,
                isCutoutMode && page.isTearOut
                  ? metrics.tearOutFrameHeight
                  : metrics.safeHeight
              );

              const renderedEntry = sequence.find(
                (s) => s.item.id === page.id && !s.isAutoInsertedBacking
              );
              const isFront = renderedEntry
                ? isPageOnFrontSide(renderedEntry.side, config.readingDirection)
                : true;
              const nextRendered = renderedEntry ? sequence[renderedEntry.pageNumber] : undefined;
              const hasPairedBack = Boolean(nextRendered?.isAutoInsertedBacking);
              const backIsFront = nextRendered
                ? isPageOnFrontSide(nextRendered.side, config.readingDirection)
                : false;

              const actType: ActivityType =
                page.activityType ??
                (page.kind === 'story_text'
                  ? 'story'
                  : page.kind === 'title'
                  ? 'title'
                  : page.isTearOut
                  ? 'cutout'
                  : 'coloring');

              const showCutBadge = renderedEntry
                ? shouldShowCutoutLine(renderedEntry, config)
                : false;

              return (
                <div key={page.id} className="divide-y divide-slate-100">
                  <div className="p-4 flex flex-col lg:flex-row lg:items-center gap-4">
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
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain bg-white"
                        />
                      ) : page.kind === 'title' && resolveTitlePageArtUrl(page, config) ? (
                        <img
                          src={resolveTitlePageArtUrl(page, config)}
                          alt={config.title || 'Title page artwork'}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain bg-white p-0.5"
                        />
                      ) : (
                        <span className="text-[9px] font-mono text-slate-500 text-center px-1 leading-tight">
                          {page.kind === 'title'
                            ? 'TITLE'
                            : page.kind === 'index'
                            ? page.indexStyle === 'glossary'
                              ? 'GLOSSARY'
                              : page.indexStyle === 'index'
                              ? 'INDEX'
                              : 'CONTENTS'
                            : page.kind === 'story_text'
                            ? 'TEXT'
                            : page.kind === 'svg_activity'
                            ? 'SVG'
                            : !isCutoutMode
                            ? 'IMAGE'
                            : actType === 'coloring'
                            ? 'COLOR'
                            : 'CUTOUT'}
                        </span>
                      )}
                    </button>

                    {/* Title & Caption */}
                    <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500 mb-1">
                          {renderedEntry && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase tracking-wider ${
                                isFront
                                  ? 'bg-gradient-to-r from-blue-800 to-indigo-700 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {isFront ? 'FRONT' : 'BACK'} · PDF p.{renderedEntry.pageNumber}
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${
                              isCutoutMode && actType === 'coloring'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : isCutoutMode && actType === 'cutout_and_color'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : isCutoutMode && showCutBadge
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {page.kind === 'title'
                              ? 'Title'
                              : page.kind === 'index'
                              ? page.indexStyle === 'glossary'
                                ? 'Glossary'
                                : page.indexStyle === 'index'
                                ? 'Index'
                                : 'Contents'
                              : page.kind === 'story_text'
                              ? config.formatType === 'kids_story'
                                ? 'Story Page'
                                : 'Text Page'
                              : !isCutoutMode
                              ? 'Illustration'
                              : actType === 'coloring'
                              ? 'Coloring'
                              : actType === 'cutout_and_color'
                              ? 'Cut & Color'
                              : actType === 'cutout'
                              ? showCutBadge
                                ? 'Cutout (line)'
                                : 'Cutout (no line on back)'
                              : page.category}
                          </span>
                          {page.isChapterStart && page.kind !== 'title' && page.kind !== 'index' && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200/80">
                              Chapter Start
                            </span>
                          )}
                          {dpi !== null && (
                            <span
                              className={`font-mono tabular-nums ${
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
                      {page.kind === 'story_text' ? (
                        <button
                          type="button"
                          onClick={() => onOpenStoryEditor(page.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          Edit Story
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onJumpToPageInStudio(page.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded whitespace-nowrap"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          Edit
                        </button>
                      )}

                      {page.kind === 'title' && (
                        <button
                          type="button"
                          onClick={() => onTriggerPageUpload(page.id)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded whitespace-nowrap"
                        >
                          {page.imageUrl ? 'Replace Art' : 'Title Art'}
                        </button>
                      )}

                      {(page.kind === 'artwork' || page.kind === 'svg_activity') && (
                        <>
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
                                <option value="cover_frame">{showCutBadge ? 'Fill Cutout' : 'Fill Safe Area'}</option>
                                <option value="cover_bleed">
                                  {config.hasBleed ? 'Full Bleed' : 'Full Bleed (turns on Bleed)'}
                                </option>
                              </select>
                            </>
                          )}

                          {isCutoutMode && (
                            <select
                              aria-label="Activity type"
                              value={actType}
                              onChange={(e) => {
                                const nextType = e.target.value as ActivityType;
                                onUpdatePage(page.id, {
                                  activityType: nextType,
                                  isTearOut: nextType === 'cutout' || nextType === 'cutout_and_color',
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
                              className="h-7 px-2 text-[11px] bg-white border border-slate-200 rounded text-slate-700 font-medium"
                            >
                              <option value="cutout">Cutout</option>
                              <option value="coloring">Coloring</option>
                              <option value="cutout_and_color">Cut &amp; Color</option>
                              <option value="activity">Activity</option>
                            </select>
                          )}
                        </>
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
                          disabled={index === interior.length - 1}
                          onClick={() => onMovePage(page.id, 1)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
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

                  {/* Paired BACK row shown visibly when single-sided mode adds a blank reverse page */}
                  {hasPairedBack && nextRendered && (
                    <div className="px-4 py-2 bg-slate-50/70 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold uppercase tracking-wider bg-slate-200 text-slate-700">
                          {backIsFront ? 'FRONT' : 'BACK'} · PDF p.{nextRendered.pageNumber}
                        </span>
                        <span>
                          {nextRendered.item.bodyText?.trim()
                            ? `Reverse note: "${nextRendered.item.title || 'Message'}" (no cut line)`
                            : nextRendered.item.backImageUrl
                            ? 'Back design: Custom uploaded artwork (no cut line)'
                            : nextRendered.item.backDesign && nextRendered.item.backDesign !== 'blank'
                            ? `Back design: ${nextRendered.item.title || 'Pattern'} (no cut line)`
                            : 'Blank reverse sheet for marker bleed protection (no cut line)'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJumpToPageInStudio(nextRendered.item.id)}
                        className="text-[10.5px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                      >
                        Edit / Preview back
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
