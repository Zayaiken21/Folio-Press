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
  Minus,
  PenLine,
  Plus,
  RemoveFormatting,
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
import {
  applyInlineStyleToRange,
  clearInlineStylesInRange,
  getSelectionStyleState,
  scaleSizesInRange,
  type TextStyleRange,
} from '../lib/inlineText';
import { PageSheet } from './PageSheet';
import {
  RichStoryEditor,
  type RichStoryEditorHandle,
  type SelectionRange,
} from './RichStoryEditor';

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
  const [selection, setSelection] = useState<SelectionRange>({ start: 0, end: 0 });
  const [sizeInputFocused, setSizeInputFocused] = useState(false);
  const [sizeDraft, setSizeDraft] = useState<string>('');
  const editorRef = useRef<RichStoryEditorHandle>(null);

  // Reset active selection cleanly whenever switching pages or closing the editor
  useEffect(() => {
    setSelection({ start: 0, end: 0 });
    setSizeInputFocused(false);
    setSizeDraft('');
  }, [page?.id, open]);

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
  const bodyRanges = page.bodyStyleRanges;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const hasMultipleParagraphs = text.trim().split(/\n{2,}/).filter((p) => p.trim()).length >= 2;
  const editorFontCss = getCssFontFamily(typo.fontFamily);
  const editorBaseSizePx = Math.round(typo.bodySizePt * (96 / 72) * 0.92 * 10) / 10;

  const selStart = Math.max(0, Math.min(text.length, selection.start));
  const selEnd = Math.max(selStart, Math.min(text.length, selection.end));
  const hasSelection = selEnd > selStart;
  const isAllSelected = text.length > 0 && selStart === 0 && selEnd === text.length;
  const selectedText = hasSelection ? text.slice(selStart, selEnd) : '';
  const selectedWordCount = selectedText.trim()
    ? selectedText.trim().split(/\s+/).length
    : 0;

  const activeStyle = getSelectionStyleState(bodyRanges, text.length, selStart, selEnd, {
    isBold: typo.isBold,
    isItalic: typo.isItalic,
    sizePt: typo.bodySizePt,
    color: typo.textColor,
    letterSpacingEm: typo.letterSpacingEm,
  });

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

  const getTargetSelection = () => {
    // Preserve highlighted range while user is typing in the size input box
    if (sizeInputFocused && selEnd > selStart) {
      return { start: selStart, end: selEnd };
    }
    const liveSel = editorRef.current?.getSelection() ?? selection;
    const s = Math.max(0, Math.min(text.length, Math.min(liveSel.start, liveSel.end)));
    const e = Math.max(s, Math.min(text.length, Math.max(liveSel.start, liveSel.end)));
    return { start: s, end: e };
  };

  const applyRangePatch = (
    patch: {
      isBold?: boolean | null;
      isItalic?: boolean | null;
      sizePt?: number | null;
      color?: string | null;
      letterSpacingEm?: number | null;
    },
    restoreFocus = true
  ) => {
    const { start: s, end: e } = getTargetSelection();
    if (e > s) {
      const nextRanges = applyInlineStyleToRange(bodyRanges, text.length, s, e, patch);
      onUpdatePage(page.id, { bodyStyleRanges: nextRanges });
      setSelection({ start: s, end: e });
      if (restoreFocus) {
        window.requestAnimationFrame(() => {
          editorRef.current?.setSelection({ start: s, end: e });
        });
      }
      return;
    }

    // Whole page mode: update base page typography cleanly (preserves individual word overrides)
    const nextTypo: Partial<typeof typo> = {};
    if (patch.isBold !== undefined && patch.isBold !== null) nextTypo.isBold = patch.isBold;
    if (patch.isItalic !== undefined && patch.isItalic !== null) nextTypo.isItalic = patch.isItalic;
    if (patch.sizePt !== undefined && patch.sizePt !== null) nextTypo.bodySizePt = patch.sizePt;
    if (patch.color !== undefined && patch.color !== null) nextTypo.textColor = patch.color;
    if (patch.letterSpacingEm !== undefined && patch.letterSpacingEm !== null) {
      nextTypo.letterSpacingEm = patch.letterSpacingEm;
    }
    patchTypo(nextTypo);
  };

  const handleToggleBold = () => {
    applyRangePatch({ isBold: activeStyle.hasMixedBold ? true : !activeStyle.isBold });
  };

  const handleToggleItalic = () => {
    applyRangePatch({ isItalic: activeStyle.hasMixedItalic ? true : !activeStyle.isItalic });
  };

  const handleSetSize = (nextPt: number, restoreFocus = true) => {
    const clamped = Math.round(Math.min(96, Math.max(1, nextPt)) * 2) / 2;
    applyRangePatch({ sizePt: clamped }, restoreFocus);
  };

  const handleStepSize = (delta: number) => {
    const { start: s, end: e } = getTargetSelection();
    // When multiple different sizes are selected (or Select All has mixed sizes),
    // scale EVERY character relative to its own current size so individual sizes stay preserved!
    if (e > s && activeStyle.hasMixedSize) {
      const nextRanges = scaleSizesInRange(bodyRanges, text.length, s, e, delta, typo.bodySizePt);
      onUpdatePage(page.id, { bodyStyleRanges: nextRanges });
      setSelection({ start: s, end: e });
      window.requestAnimationFrame(() => {
        editorRef.current?.setSelection({ start: s, end: e });
      });
      return;
    }
    // Collapsed cursor on a page that has custom word sizes: scale BOTH base size AND every custom word size together
    if (e <= s && bodyRanges && bodyRanges.some((r) => r.style.sizePt !== undefined)) {
      const nextBase = Math.round(Math.min(96, Math.max(1, typo.bodySizePt + delta)) * 2) / 2;
      const nextRanges = scaleSizesInRange(bodyRanges, text.length, 0, text.length, delta, typo.bodySizePt);
      onUpdatePage(page.id, {
        typography: { ...typo, bodySizePt: nextBase },
        bodyStyleRanges: nextRanges,
      });
      return;
    }
    handleSetSize((activeStyle.sizePt || typo.bodySizePt) + delta, true);
  };

  const handleSetColor = (hex: string) => {
    applyRangePatch({ color: hex });
  };

  const handleSetSpacing = (em: number, restoreFocus = false) => {
    const clamped = Math.round(Math.min(0.15, Math.max(-0.04, em)) * 1000) / 1000;
    applyRangePatch({ letterSpacingEm: clamped }, restoreFocus);
  };

  const handleClearStyles = () => {
    const liveSel = editorRef.current?.getSelection() ?? selection;
    const s = Math.max(0, Math.min(text.length, Math.min(liveSel.start, liveSel.end)));
    const e = Math.max(s, Math.min(text.length, Math.max(liveSel.start, liveSel.end)));
    if (e > s) {
      const nextRanges = clearInlineStylesInRange(bodyRanges, text.length, s, e);
      onUpdatePage(page.id, { bodyStyleRanges: nextRanges });
      window.requestAnimationFrame(() => {
        editorRef.current?.setSelection({ start: s, end: e });
      });
    } else {
      onUpdatePage(page.id, { bodyStyleRanges: [] });
    }
  };

  const handleRichTextChange = (nextText: string, nextRanges: TextStyleRange[]) => {
    onUpdatePage(page.id, { bodyText: nextText, bodyStyleRanges: nextRanges });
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

              {/* Always-Visible Selection & Word Styling Strip (works seamlessly on mobile & desktop) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editorRef.current?.selectAll()}
                    className="h-7 px-2 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300/80 rounded-md whitespace-nowrap transition-colors"
                    title="Select all text in this page (Ctrl+A)"
                  >
                    Select All
                  </button>

                  <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                    <button
                      type="button"
                      aria-label="Bold selection or page"
                      title={activeStyle.hasMixedBold ? 'Mixed bold — click to bold all selected' : 'Bold (Ctrl+B)'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleToggleBold}
                      className={`h-7 w-7 flex items-center justify-center transition-colors ${
                        activeStyle.isBold
                          ? 'bg-slate-900 text-white'
                          : activeStyle.hasMixedBold
                          ? 'bg-blue-100 text-blue-900'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Italic selection or page"
                      title={activeStyle.hasMixedItalic ? 'Mixed italic — click to italicize all selected' : 'Italic (Ctrl+I)'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleToggleItalic}
                      className={`h-7 w-7 flex items-center justify-center border-l border-slate-200 transition-colors ${
                        activeStyle.isItalic
                          ? 'bg-slate-900 text-white'
                          : activeStyle.hasMixedItalic
                          ? 'bg-blue-100 text-blue-900'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick inline Size stepper (- / pt / +) — scales mixed/Select-All proportionally! */}
                  <div className="inline-flex items-center rounded-md border border-slate-300 bg-white overflow-hidden">
                    <button
                      type="button"
                      aria-label={activeStyle.hasMixedSize ? 'Scale all selected sizes down' : 'Decrease font size'}
                      title={activeStyle.hasMixedSize ? 'Scale all selected sizes down (keeps relative sizes)' : 'Smaller'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleStepSize(-0.5)}
                      className="h-7 w-6 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      aria-label={hasSelection ? 'Selected text size (pt)' : 'Body font size (pt)'}
                      title={
                        activeStyle.hasMixedSize
                          ? 'Multiple sizes selected — use − / + to scale everything proportionally, or type a size to unify'
                          : hasSelection
                          ? `Current size for selected text: ${activeStyle.sizePt}pt`
                          : `Base page font size: ${activeStyle.sizePt}pt`
                      }
                      min={1}
                      max={96}
                      step={0.5}
                      value={
                        sizeInputFocused
                          ? sizeDraft
                          : activeStyle.hasMixedSize
                          ? ''
                          : String(activeStyle.sizePt)
                      }
                      placeholder={activeStyle.hasMixedSize ? 'Mix' : '—'}
                      onFocus={() => {
                        setSizeInputFocused(true);
                        setSizeDraft(activeStyle.hasMixedSize ? '' : String(activeStyle.sizePt));
                      }}
                      onBlur={() => {
                        setSizeInputFocused(false);
                        const parsed = Number(sizeDraft);
                        if (sizeDraft.trim() !== '' && Number.isFinite(parsed) && parsed >= 1) {
                          handleSetSize(parsed, false);
                        }
                        setSizeDraft('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setSizeDraft(raw);
                        const v = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(v) && v >= 1) {
                          handleSetSize(v, false);
                        }
                      }}
                      className="w-12 h-7 px-1 font-mono text-[11px] bg-white border-x border-slate-200 text-slate-900 text-center placeholder:text-[10px] placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={activeStyle.hasMixedSize ? 'Scale all selected sizes up' : 'Increase font size'}
                      title={activeStyle.hasMixedSize ? 'Scale all selected sizes up (keeps relative sizes)' : 'Larger'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleStepSize(0.5)}
                      className="h-7 w-6 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {activeStyle.hasInlineOverrides && (
                    <button
                      type="button"
                      aria-label={hasSelection ? 'Clear style on selection' : 'Clear all inline word styles'}
                      title={hasSelection ? 'Clear style on selected words' : 'Reset all custom word styles on this page'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={handleClearStyles}
                      className="h-7 px-2 inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 bg-white border border-slate-300 rounded-md whitespace-nowrap"
                    >
                      <RemoveFormatting className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{hasSelection ? 'Reset words' : 'Reset all'}</span>
                    </button>
                  )}
                </div>

                <span
                  className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                    hasSelection
                      ? 'bg-blue-100 text-blue-800 border border-blue-200/80'
                      : 'text-slate-500'
                  }`}
                >
                  {isAllSelected
                    ? activeStyle.hasMixedSize
                      ? 'All selected · Mixed sizes (use − / + to scale)'
                      : `All selected · ${activeStyle.sizePt}pt`
                    : hasSelection
                    ? activeStyle.hasMixedSize
                      ? `${selectedWordCount} ${selectedWordCount === 1 ? 'word' : 'words'} · Mixed (use − / + to scale)`
                      : `${selectedWordCount} ${selectedWordCount === 1 ? 'word' : 'words'} · ${activeStyle.sizePt}pt`
                    : 'Whole page'}
                </span>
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
                        onMouseDown={(e) => e.preventDefault()}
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
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSetColor(swatch.hex)}
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-4.5 h-4.5 rounded-full border transition-transform ${
                          !activeStyle.hasMixedColor && activeStyle.color.toLowerCase() === swatch.hex.toLowerCase()
                            ? 'ring-2 ring-blue-600 ring-offset-1 scale-110 border-white'
                            : 'border-slate-300 hover:scale-105'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                      <span className="font-medium whitespace-nowrap">Spacing</span>
                      <input
                        type="range"
                        min={-0.04}
                        max={0.15}
                        step={0.01}
                        value={activeStyle.hasMixedSpacing ? typo.letterSpacingEm : activeStyle.letterSpacingEm}
                        onChange={(e) => handleSetSpacing(Number(e.target.value))}
                        className="w-16 accent-blue-700"
                      />
                      <span className="font-mono w-9 text-right text-slate-900 tabular-nums">
                        {activeStyle.hasMixedSpacing
                          ? 'Mix'
                          : `${activeStyle.letterSpacingEm > 0 ? '+' : ''}${activeStyle.letterSpacingEm.toFixed(2)}`}
                      </span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
                      <span className="font-medium whitespace-nowrap">Line</span>
                      <input
                        type="range"
                        min={1.15}
                        max={2.0}
                        step={0.05}
                        value={typo.lineHeight}
                        onChange={(e) => patchTypo({ lineHeight: Number(e.target.value) })}
                        className="w-16 accent-blue-700"
                      />
                      <span className="font-mono w-7 text-right text-slate-900 tabular-nums">
                        {typo.lineHeight.toFixed(2)}
                      </span>
                    </label>
                  </div>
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

            {/* Spacious Dedicated Full-Height Rich-Text Sheet (select all or individual words!) */}
            <div className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-4 lg:p-5 overflow-hidden">
              <div className="flex-1 min-h-0 bg-white border border-slate-300/90 rounded-lg shadow-xs focus-within:ring-2 focus-within:ring-blue-700 focus-within:border-blue-700 flex flex-col overflow-hidden">
                <RichStoryEditor
                  ref={editorRef}
                  value={text}
                  ranges={bodyRanges}
                  fontFamily={editorFontCss}
                  baseSizePx={editorBaseSizePx}
                  baseColor={typo.textColor}
                  baseBold={typo.isBold}
                  baseItalic={typo.isItalic}
                  baseLetterSpacingEm={typo.letterSpacingEm}
                  textAlign={typo.textAlign}
                  lineHeight={typo.lineHeight}
                  placeholder="Write your story paragraphs here... Highlight any word or tap Select All to adjust bold, italic, size, color, and spacing."
                  onChange={handleRichTextChange}
                  onSelectionChange={setSelection}
                  onShortcut={(action) => {
                    if (action === 'bold') handleToggleBold();
                    else handleToggleItalic();
                  }}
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
