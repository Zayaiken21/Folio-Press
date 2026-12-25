import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  ImagePlus,
  Italic,
  PenLine,
  Scissors,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { BookConfig, FontFamilyId, KdpMetrics, TextAlignMode } from '../lib/kdpSpecs';
import {
  FONT_FAMILY_OPTIONS,
  TEXT_COLOR_SWATCHES,
  getCssFontFamily,
  resolvePageTypography,
  type BookPageItem,
  type RenderedSpreadPage,
} from '../lib/bookModel';
import { PageSheet } from './PageSheet';

interface StoryEditorModalProps {
  open: boolean;
  page: BookPageItem | null;
  pageNumber: number;
  config: BookConfig;
  metrics: KdpMetrics;
  sequence?: RenderedSpreadPage[];
  onClose: () => void;
  onUpdatePage: (id: string, patch: Partial<BookPageItem>) => void;
  onUploadStoryImage: (pageId: string) => void;
  onClearStoryImage: (pageId: string) => void;
  onSplitPage: (pageId: string) => void;
}

export function StoryEditorModal({
  open,
  page,
  pageNumber,
  config,
  metrics,
  sequence = [],
  onClose,
  onUpdatePage,
  onUploadStoryImage,
  onClearStoryImage,
  onSplitPage,
}: StoryEditorModalProps) {
  const [mobileTab, setMobileTab] = useState<'write' | 'preview'>('write');
  const [showFormatPanel, setShowFormatPanel] = useState(true);
  const [showImageDrawer, setShowImageDrawer] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const typo = useMemo(
    () => (page ? resolvePageTypography(page, config) : null),
    [page, config]
  );

  // Close cleanly with Escape and default to collapsed formatting drawer on small phones so typing has max room
  useEffect(() => {
    if (!open) return;
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setShowFormatPanel(false);
      setMobileTab('write');
    } else {
      setShowFormatPanel(true);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  // Keep body scroll locked behind the full-screen editor
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !page || !typo) return null;

  const text = page.bodyText || '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const hasMultipleParagraphs = text.trim().split(/\n{2,}/).filter((p) => p.trim()).length >= 2;
  const editorFontCss = getCssFontFamily(typo.fontFamily);

  const previewPage: RenderedSpreadPage = {
    item: page,
    pageNumber: pageNumber || 1,
    side: (pageNumber || 1) % 2 === 1 ? 'recto' : 'verso',
  };

  const patchTypo = (patch: Partial<typeof typo>) => {
    onUpdatePage(page.id, {
      typography: {
        ...typo,
        ...patch,
      },
    });
  };

  // Approximate visual preview sizing inside right pane or mobile Preview tab
  const aspect = metrics.pdfWidth / metrics.pdfHeight;
  const previewW = aspect >= 1 ? 300 : Math.min(310, Math.round(430 * aspect));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-stretch sm:items-center justify-center p-0 sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Full Story Editor"
    >
      <div className="bg-white sm:rounded-xl border-0 sm:border border-slate-200 shadow-2xl w-full max-w-7xl h-dvh sm:h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Sticky Header */}
        <header className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 bg-gradient-to-b from-slate-50 to-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-md bg-gradient-to-br from-blue-800 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate leading-tight">
                Full Story Editor
              </h2>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500 truncate">
                Page {pageNumber} · {metrics.trimWidth}×{metrics.trimHeight}&quot; {config.binding}
                {config.hasBleed ? ' · Bleed ON' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile / Tablet Write vs Preview switch */}
            <div className="flex lg:hidden items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
              <button
                type="button"
                onClick={() => setMobileTab('write')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                  mobileTab === 'write'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PenLine className="w-3 h-3" aria-hidden="true" />
                Write
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                  mobileTab === 'preview'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3 h-3" aria-hidden="true" />
                Preview
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 shadow-xs rounded-md"
            >
              Done
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Main Workspace — strict min-h-0 flex children so textarea NEVER collapses or clips */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Dedicated Full-Height Writing Studio */}
          <section
            className={`flex-1 min-w-0 min-h-0 flex-col bg-slate-50/45 ${
              mobileTab === 'write' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Compact Pinned Controls: Heading + Toggle Row */}
            <div className="px-3 sm:px-5 pt-3 pb-2.5 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  aria-label="Chapter or page heading"
                  value={page.title}
                  onChange={(e) => onUpdatePage(page.id, { title: e.target.value })}
                  placeholder="Chapter or page heading (e.g., Chapter 1: The Whispering Pines)"
                  className="flex-1 h-9 sm:h-10 px-3 text-sm sm:text-base font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFormatPanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      showFormatPanel
                        ? 'bg-blue-50 border-blue-200 text-blue-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    Style
                    {showFormatPanel ? (
                      <ChevronUp className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3 h-3" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowImageDrawer((v) => !v)}
                    className={`inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      showImageDrawer || page.storyImageUrl
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {page.storyImageUrl ? 'Image ✓' : 'Image'}
                  </button>
                </div>
              </div>

              {/* Collapsible Style Toolbar */}
              {showFormatPanel && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <select
                    aria-label="Font family"
                    value={typo.fontFamily}
                    onChange={(e) => patchTypo({ fontFamily: e.target.value as FontFamilyId })}
                    className="h-8 px-2 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800"
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    <span>Title</span>
                    <input
                      type="number"
                      min={12}
                      max={40}
                      value={typo.titleSizePt}
                      onChange={(e) =>
                        patchTypo({ titleSizePt: Math.min(40, Math.max(12, Number(e.target.value) || 20)) })
                      }
                      className="w-12 h-8 px-1.5 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900 text-center"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    <span>Body</span>
                    <input
                      type="number"
                      min={8}
                      max={24}
                      step={0.5}
                      value={typo.bodySizePt}
                      onChange={(e) =>
                        patchTypo({ bodySizePt: Math.min(24, Math.max(8, Number(e.target.value) || 11.5)) })
                      }
                      className="w-13 h-8 px-1.5 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900 text-center"
                    />
                  </label>

                  <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                    <button
                      type="button"
                      aria-label="Bold body text"
                      onClick={() => patchTypo({ isBold: !typo.isBold })}
                      className={`p-1.5 ${typo.isBold ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Italic body text"
                      onClick={() => patchTypo({ isItalic: !typo.isItalic })}
                      className={`p-1.5 border-l border-slate-200 ${
                        typo.isItalic ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                    {([
                      ['left', AlignLeft, 'Align left'],
                      ['center', AlignCenter, 'Align center'],
                      ['right', AlignRight, 'Align right'],
                    ] as Array<[TextAlignMode, typeof AlignLeft, string]>).map(([mode, Icon, label]) => (
                      <button
                        key={mode}
                        type="button"
                        aria-label={label}
                        onClick={() => patchTypo({ textAlign: mode })}
                        className={`p-1.5 ${mode !== 'left' ? 'border-l border-slate-200' : ''} ${
                          typo.textAlign === mode ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {TEXT_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.label}
                        aria-label={`Ink color ${swatch.label}`}
                        onClick={() => patchTypo({ textColor: swatch.hex })}
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-4.5 h-4.5 rounded-full border transition-transform ${
                          typo.textColor.toLowerCase() === swatch.hex.toLowerCase()
                            ? 'ring-2 ring-blue-600 ring-offset-1 scale-110 border-white'
                            : 'border-slate-300 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 sm:ml-auto">
                    <span className="font-medium whitespace-nowrap">Line</span>
                    <input
                      type="range"
                      min={1.15}
                      max={2.0}
                      step={0.05}
                      value={typo.lineHeight}
                      onChange={(e) => patchTypo({ lineHeight: Number(e.target.value) })}
                      className="w-20 accent-blue-700"
                    />
                    <span className="font-mono w-7 text-right text-slate-900 tabular-nums">
                      {typo.lineHeight.toFixed(2)}
                    </span>
                  </label>
                </div>
              )}

              {/* Collapsible Inline Illustration Drawer */}
              {showImageDrawer && (
                <div className="bg-indigo-50/55 border border-indigo-200/80 rounded-lg p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-700">
                      <strong className="text-slate-900">Inline Story Image</strong> — kept strictly inside KDP safe margins.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUploadStoryImage(page.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-blue-800 bg-white hover:bg-blue-50 border border-blue-200 rounded-md"
                      >
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        {page.storyImageUrl ? 'Replace' : 'Upload Image'}
                      </button>
                      {page.storyImageUrl && (
                        <button
                          type="button"
                          onClick={() => onClearStoryImage(page.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-md"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {page.storyImageUrl && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-indigo-200/60">
                      <div>
                        <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                          Placement
                        </label>
                        <select
                          value={page.storyImagePosition ?? 'top'}
                          onChange={(e) =>
                            onUpdatePage(page.id, {
                              storyImagePosition: e.target.value as 'top' | 'middle' | 'bottom',
                            })
                          }
                          className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                        >
                          <option value="top">Top (above text)</option>
                          <option value="middle">Middle (between paragraphs)</option>
                          <option value="bottom">Bottom (below text)</option>
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between text-[10.5px] font-medium text-slate-600 mb-0.5">
                          <span>Width</span>
                          <span className="font-mono text-slate-900 tabular-nums">
                            {page.storyImageWidthPct ?? 85}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={40}
                          max={100}
                          step={5}
                          value={page.storyImageWidthPct ?? 85}
                          onChange={(e) =>
                            onUpdatePage(page.id, { storyImageWidthPct: Number(e.target.value) })
                          }
                          className="w-full accent-blue-700 mt-1.5"
                        />
                      </div>

                      <div>
                        <label className="block text-[10.5px] font-medium text-slate-600 mb-0.5">
                          Caption (optional)
                        </label>
                        <input
                          type="text"
                          value={page.storyImageCaption ?? ''}
                          onChange={(e) =>
                            onUpdatePage(page.id, { storyImageCaption: e.target.value })
                          }
                          placeholder="Short caption..."
                          className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Spacious Dedicated Full-Height Textarea Sheet (zero clipping, generous bottom scroll padding!) */}
            <div className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-4 lg:p-5 overflow-hidden">
              <div className="flex-1 min-h-0 bg-white border border-slate-300/90 rounded-lg shadow-xs focus-within:ring-2 focus-within:ring-blue-700 focus-within:border-blue-700 flex flex-col overflow-hidden">
                <textarea
                  ref={textareaRef}
                  aria-label="Story text"
                  value={text}
                  onChange={(e) => onUpdatePage(page.id, { bodyText: e.target.value })}
                  placeholder="Write your story paragraphs here... Leave a blank line between paragraphs for clean spacing and easy splitting onto the next page."
                  style={{
                    fontFamily: editorFontCss,
                    color: typo.textColor,
                    textAlign: typo.textAlign,
                    fontWeight: typo.isBold ? 700 : 400,
                    fontStyle: typo.isItalic ? 'italic' : 'normal',
                    lineHeight: typo.lineHeight,
                  }}
                  className="flex-1 min-h-0 w-full h-full px-4 sm:px-7 pt-4 sm:pt-6 pb-28 text-[15px] sm:text-base bg-white border-0 outline-none resize-none overflow-y-auto scroll-pt-6 scroll-pb-28 placeholder:font-sans placeholder:font-normal placeholder:not-italic placeholder:text-slate-400 selection:bg-blue-100"
                />
              </div>
            </div>
          </section>

          {/* Right: Crisp Live KDP Print Preview */}
          <aside
            className={`w-full lg:w-[360px] xl:w-[390px] shrink-0 bg-slate-100/90 border-t lg:border-t-0 lg:border-l border-slate-200 p-4 sm:p-5 overflow-y-auto flex-col items-center justify-center gap-3 ${
              mobileTab === 'preview' ? 'flex flex-1 min-h-0' : 'hidden lg:flex'
            }`}
          >
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Live KDP Print Preview
            </span>
            <PageSheet
              page={previewPage}
              config={config}
              metrics={metrics}
              guides={{
                bleed: config.hasBleed,
                trim: true,
                safeMargin: true,
                gutter: true,
                tearOut: false,
                dimensions: false,
              }}
              sequence={sequence}
              widthPx={previewW}
            />
            <div className="text-center space-y-1 max-w-[280px]">
              <p className="text-[11px] font-mono text-slate-700 tabular-nums">
                Safe Area: {metrics.safeWidth.toFixed(2)}×{metrics.safeHeight.toFixed(2)}&quot;
                {config.hasBleed ? ' · +0.125" bleed' : ''}
              </p>
              <p className="text-[11px] text-slate-500 leading-snug">
                Text exports at 300 DPI inside exact KDP margins with zero font-embedding warnings.
              </p>
            </div>
          </aside>
        </div>

        {/* Sticky Bottom Status & Quick Action Bar */}
        <footer className="px-3 sm:px-5 py-2 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 text-[11px] font-mono text-slate-600 tabular-nums">
            <span>{words} words</span>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>{chars} chars</span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">|</span>
            <span className="hidden sm:inline text-slate-500">
              PDF: {metrics.pdfWidth.toFixed(3)}×{metrics.pdfHeight.toFixed(3)}&quot;
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasMultipleParagraphs && (
              <button
                type="button"
                onClick={() => onSplitPage(page.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap"
              >
                <Scissors className="w-3 h-3" aria-hidden="true" />
                Split onto next page
              </button>
            )}
            <span className="hidden md:inline text-[11px] text-slate-400">
              Auto-saved · Esc to close
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
