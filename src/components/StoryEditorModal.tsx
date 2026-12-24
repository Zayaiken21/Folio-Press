import { useMemo } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  ImagePlus,
  Italic,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import type { BookConfig, FontFamilyId, KdpMetrics, TextAlignMode } from '../lib/kdpSpecs';
import {
  FONT_FAMILY_OPTIONS,
  TEXT_COLOR_SWATCHES,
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
  onClose,
  onUpdatePage,
  onUploadStoryImage,
  onClearStoryImage,
  onSplitPage,
}: StoryEditorModalProps) {
  const typo = useMemo(
    () => (page ? resolvePageTypography(page, config) : null),
    [page, config]
  );

  if (!open || !page || !typo) return null;

  const text = page.bodyText || '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const hasMultipleParagraphs = text.trim().split(/\n{2,}/).filter((p) => p.trim()).length >= 2;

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

  const aspect = metrics.pdfWidth / metrics.pdfHeight;
  const previewW = aspect >= 1 ? 300 : Math.min(290, Math.round(410 * aspect));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Story Editor"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-md bg-blue-700 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 truncate">
                Full Story Editor
              </h2>
              <p className="text-[11px] text-slate-500">
                Page {pageNumber} · {metrics.trimWidth}×{metrics.trimHeight}&quot; {config.binding} · Matches your exported KDP PDF 1:1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block font-mono text-[11px] text-slate-500 tabular-nums px-2 py-1 bg-white border border-slate-200 rounded">
              {words} words · {chars} chars
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              Done
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Writing & Formatting Controls */}
          <div className="flex-1 min-w-0 flex flex-col overflow-y-auto p-5 space-y-4">
            {/* Title */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Chapter or Page Heading
              </label>
              <input
                type="text"
                value={page.title}
                onChange={(e) => onUpdatePage(page.id, { title: e.target.value })}
                placeholder="e.g., Chapter 1: The Whispering Pines"
                className="w-full h-10 px-3 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            {/* Font & Text Style Toolbar */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Font family"
                  value={typo.fontFamily}
                  onChange={(e) => patchTypo({ fontFamily: e.target.value as FontFamilyId })}
                  className="h-8 px-2.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800"
                >
                  {FONT_FAMILY_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                  <span>Heading</span>
                  <input
                    type="number"
                    min={12}
                    max={40}
                    value={typo.titleSizePt}
                    onChange={(e) =>
                      patchTypo({ titleSizePt: Math.min(40, Math.max(12, Number(e.target.value) || 20)) })
                    }
                    className="w-14 h-8 px-2 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900"
                  />
                  <span>pt</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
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
                    className="w-14 h-8 px-2 font-mono text-xs bg-white border border-slate-300 rounded-md text-slate-900"
                  />
                  <span>pt</span>
                </label>

                <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                  <button
                    type="button"
                    aria-label="Bold body text"
                    onClick={() => patchTypo({ isBold: !typo.isBold })}
                    className={`p-2 ${typo.isBold ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Italic body text"
                    onClick={() => patchTypo({ isItalic: !typo.isItalic })}
                    className={`p-2 border-l border-slate-200 ${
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
                      className={`p-2 ${mode !== 'left' ? 'border-l border-slate-200' : ''} ${
                        typo.textAlign === mode ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-600 mr-1">Ink Color</span>
                  {TEXT_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.label}
                      onClick={() => patchTypo({ textColor: swatch.hex })}
                      style={{ backgroundColor: swatch.hex }}
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        typo.textColor.toLowerCase() === swatch.hex.toLowerCase()
                          ? 'ring-2 ring-blue-600 ring-offset-1 scale-110 border-white'
                          : 'border-slate-300 hover:scale-105'
                      }`}
                    />
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 ml-auto">
                  <span className="font-medium">Line Spacing</span>
                  <input
                    type="range"
                    min={1.15}
                    max={2.0}
                    step={0.05}
                    value={typo.lineHeight}
                    onChange={(e) => patchTypo({ lineHeight: Number(e.target.value) })}
                    className="w-24 accent-blue-700"
                  />
                  <span className="font-mono w-8 text-right text-slate-900 tabular-nums">
                    {typo.lineHeight.toFixed(2)}
                  </span>
                </label>
              </div>
            </div>

            {/* Main Writing Area */}
            <div className="flex-1 flex flex-col min-h-[200px]">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Story Text
                </label>
                {hasMultipleParagraphs && (
                  <button
                    type="button"
                    onClick={() => onSplitPage(page.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    <Scissors className="w-3 h-3" aria-hidden="true" />
                    Split paragraphs onto next page
                  </button>
                )}
              </div>
              <textarea
                value={text}
                onChange={(e) => onUpdatePage(page.id, { bodyText: e.target.value })}
                placeholder="Write your story paragraphs here. Leave a blank line between paragraphs for clean spacing and easy splitting across pages."
                className="flex-1 min-h-[200px] w-full p-3.5 text-sm text-slate-800 bg-white border border-slate-300 rounded-md leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-700 resize-y"
              />
            </div>

            {/* Inline Story Image Section */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    Story Illustration / Inline Image
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Inserted strictly inside your KDP safe margins on both preview and exported PDF.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUploadStoryImage(page.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded-md"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    {page.storyImageUrl ? 'Replace Image' : 'Add Image to Story'}
                  </button>
                  {page.storyImageUrl && (
                    <button
                      type="button"
                      onClick={() => onClearStoryImage(page.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {page.storyImageUrl && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-[10.5px] font-medium text-slate-600 mb-1">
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
                    <div className="flex justify-between text-[10.5px] font-medium text-slate-600 mb-1">
                      <span>Image Width</span>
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
                      className="w-full accent-blue-700 mt-1"
                    />
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-medium text-slate-600 mb-1">
                      Image Caption (optional)
                    </label>
                    <input
                      type="text"
                      value={page.storyImageCaption ?? ''}
                      onChange={(e) =>
                        onUpdatePage(page.id, { storyImageCaption: e.target.value })
                      }
                      placeholder="Short illustration caption..."
                      className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Miniature KDP Page Preview */}
          <div className="w-full lg:w-[340px] shrink-0 bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200 p-5 flex flex-col items-center justify-center gap-3">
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
                barcode: false,
              }}
              widthPx={previewW}
            />
            <p className="text-[11px] text-slate-500 text-center max-w-[260px] leading-snug">
              Live preview uses exact KDP margins ({metrics.safeWidth.toFixed(2)}×{metrics.safeHeight.toFixed(2)}&quot;) and font scale.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
