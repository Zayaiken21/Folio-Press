import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  CheckCircle2,
  Columns2,
  FileText,
  Filter,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  analyzeDuplicatePages,
  applyChapterModeToBlocks,
  buildBookPagesFromPdf,
  getPdfContentKindLabel,
  parsePdfFile,
  type PdfChapterMode,
  type PdfImportLayoutMode,
  type PdfImportParseResult,
} from '../lib/pdfImport';
import type { BookPageItem } from '../lib/bookModel';
import { InfoTip } from './InfoTip';

export type PdfImportDestination = 'resume' | 'append' | 'replace';

interface ImportPdfModalProps {
  open: boolean;
  config: BookConfig;
  metrics: KdpMetrics;
  existingPages: BookPageItem[];
  onClose: () => void;
  onImportPages: (
    pages: BookPageItem[],
    mode: PdfImportDestination,
    fileName: string,
    meta?: { resumeAfterPageId?: string | null; skippedDuplicates?: number; blendedCount?: number }
  ) => void;
}

export function ImportPdfModal({
  open,
  config,
  metrics,
  existingPages,
  onClose,
  onImportPages,
}: ImportPdfModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<PdfImportParseResult | null>(null);
  const [layoutMode, setLayoutMode] = useState<PdfImportLayoutMode>(
    config.formatType === 'kids_story' ? 'words_and_illustration' : 'standard'
  );
  const [chapterMode, setChapterMode] = useState<PdfChapterMode>('single_chapter');
  const [chapterTitle, setChapterTitle] = useState('');
  const [destination, setDestination] = useState<PdfImportDestination>('append');
  const [stripTemplates, setStripTemplates] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const chapterPreview = useMemo(() => {
    if (!parsed) return null;
    return applyChapterModeToBlocks(parsed.blocks, chapterMode, {
      chapterTitleOverride: chapterTitle,
    });
  }, [parsed, chapterMode, chapterTitle]);

  const rawPreviewPages = useMemo(() => {
    if (!parsed) return [];
    return buildBookPagesFromPdf(parsed.blocks, config, metrics, layoutMode, {
      chapterMode,
      chapterTitleOverride: chapterTitle,
      contentKind: parsed.detectedContentKind,
      sourceBodyFontSize: parsed.sourceBodyFontSize,
    });
  }, [parsed, config, metrics, layoutMode, chapterMode, chapterTitle]);

  const dupAnalysis = useMemo(() => {
    if (!parsed || rawPreviewPages.length === 0) {
      return {
        uniquePages: [],
        duplicateCount: 0,
        partialBlendCount: 0,
        duplicatePreviews: [],
        resumeAfterPageId: null,
        resumeAfterPageIndex: -1,
        resumeAfterPageLabel: null,
      };
    }
    return analyzeDuplicatePages(rawPreviewPages, existingPages);
  }, [parsed, rawPreviewPages, existingPages]);

  const pagesToImport =
    destination !== 'replace' && skipDuplicates && dupAnalysis.duplicateCount > 0
      ? dupAnalysis.uniquePages
      : rawPreviewPages;

  if (!open || typeof document === 'undefined') return null;

  const runParse = async (file: File, nextStripTemplates: boolean) => {
    setError(null);
    setIsParsing(true);
    try {
      const result = await parsePdfFile(file, { stripTemplates: nextStripTemplates });
      if (result.totalWords === 0) {
        setError(
          'No selectable real text found in this PDF. (If it is a scanned image PDF or blank notes template, upload artwork as images instead.)'
        );
        setParsed(null);
      } else {
        const nextLayoutMode: PdfImportLayoutMode =
          config.formatType === 'kids_story' ? 'words_and_illustration' : 'standard';
        const nextChapterMode: PdfChapterMode = 'single_chapter';
        const nextChapterTitle = result.suggestedChapterTitle || '';
        setParsed(result);
        setLayoutMode(nextLayoutMode);
        setChapterMode(nextChapterMode);
        setChapterTitle(nextChapterTitle);
        const testPages = buildBookPagesFromPdf(result.blocks, config, metrics, nextLayoutMode, {
          chapterMode: nextChapterMode,
          chapterTitleOverride: nextChapterTitle,
          contentKind: result.detectedContentKind,
          sourceBodyFontSize: result.sourceBodyFontSize,
        });
        const analysis = analyzeDuplicatePages(testPages, existingPages);
        if (analysis.duplicateCount > 0 && analysis.uniquePages.length > 0) {
          setSkipDuplicates(true);
          setDestination('resume');
        } else {
          setDestination('append');
        }
      }
    } catch {
      setError('Could not read that PDF. Try saving/exporting it as a standard PDF and retry.');
      setParsed(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Please choose a valid .pdf file.');
      return;
    }
    lastFileRef.current = file;
    await runParse(file, stripTemplates);
  };

  const handleToggleStripTemplates = (next: boolean) => {
    setStripTemplates(next);
    if (lastFileRef.current) {
      void runParse(lastFileRef.current, next);
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleConfirm = () => {
    if (!parsed || pagesToImport.length === 0) return;
    const skippedFull = Math.max(0, dupAnalysis.duplicateCount - dupAnalysis.partialBlendCount);
    onImportPages(pagesToImport, destination, parsed.fileName, {
      resumeAfterPageId: destination === 'resume' ? dupAnalysis.resumeAfterPageId : null,
      skippedDuplicates: destination !== 'replace' && skipDuplicates ? skippedFull : 0,
      blendedCount: destination !== 'replace' && skipDuplicates ? dupAnalysis.partialBlendCount : 0,
    });
    setParsed(null);
    setChapterMode('single_chapter');
    setChapterTitle('');
    lastFileRef.current = null;
    setError(null);
    onClose();
  };

  const cleanedNoiseTotal =
    (parsed?.templatePagesRemoved ?? 0) + (parsed?.runningHeadersRemoved ?? 0);
  const bookFormatLabel =
    config.formatType === 'kids_cutout'
      ? 'Kids Cutout'
      : config.formatType === 'kids_story'
      ? 'Kids Story'
      : 'Regular Book';
  const chapterCount = chapterPreview?.chapterHeadings.length ?? 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import PDF Manuscript"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86dvh] flex flex-col bg-white rounded-xl shadow-2xl border border-indigo-200/70 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 border-b border-slate-200/90 fp-header-blend flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-base font-bold text-slate-900 leading-tight">
                Smart PDF Import
              </h2>
              <InfoTip
                title="How Smart PDF Import Works"
                description="Treats each uploaded PDF as 1 chapter by default so bold headings and sentence starts stay cleanly on-page instead of creating extra chapters. Automatically adapts fonts, spacing, and cutout safe areas to your book format and detected PDF type."
                example="Upload a guide, workbook, craft sheet, or story one chapter at a time and switch to Multi-Chapter only when a single PDF contains multiple real chapters."
              />
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Imports 1 chapter at a time by default &amp; auto-formats stories, guides, workbooks, and activities.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-white/70 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`w-full rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-indigo-600 bg-indigo-50/80'
                : 'border-indigo-200 bg-gradient-to-br from-sky-50/60 via-white to-pink-50/50 hover:border-indigo-400'
            }`}
          >
            <Upload className="w-5 h-5 mx-auto text-indigo-700 mb-1.5" aria-hidden="true" />
            <p className="text-xs font-semibold text-slate-900">
              {isParsing
                ? 'Scanning PDF for chapters, duplicates & templates…'
                : parsed
                ? parsed.fileName
                : 'Tap or drop a PDF file here'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              100% private — smart analysis runs right inside your browser
            </p>
          </button>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          {parsed && chapterPreview && (
            <div className="space-y-3">
              {/* Auto-Format Detection Banner */}
              <div className="rounded-lg bg-indigo-50/75 border border-indigo-200/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 text-indigo-950 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>
                    Auto-formatted for <strong className="font-semibold">{bookFormatLabel}</strong>
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-800 font-semibold text-[10.5px]">
                  {getPdfContentKindLabel(parsed.detectedContentKind)}
                </span>
              </div>

              {/* Summary Metrics */}
              <div className="rounded-lg bg-gradient-to-br from-slate-50 via-white to-sky-50/60 border border-slate-200 p-3 space-y-2.5">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {parsed.totalWords.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-500">Words</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-indigo-700 tabular-nums">
                      {chapterCount}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {chapterCount === 1 ? 'Chapter' : 'Chapters'}
                    </p>
                  </div>
                  <div>
                    <p
                      className={`font-mono text-sm font-bold tabular-nums ${
                        dupAnalysis.duplicateCount > 0 ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    >
                      {dupAnalysis.duplicateCount}
                    </p>
                    <p className="text-[10px] text-slate-500">Duplicates</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                      {pagesToImport.length}
                    </p>
                    <p className="text-[10px] text-slate-500">To Import</p>
                  </div>
                </div>

                {/* Smart Cleanup Insights */}
                {(cleanedNoiseTotal > 0 ||
                  parsed.inlineBoldLeadInsKept > 0 ||
                  parsed.coloredSpansKept > 0 ||
                  parsed.italicSpansKept > 0 ||
                  parsed.subheadings.length > 0 ||
                  chapterPreview.demotedToSubheading > 0) && (
                  <div className="pt-2 border-t border-slate-200/80 flex flex-wrap gap-1.5 text-[10.5px]">
                    {parsed.templatePagesRemoved > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                        <Filter className="w-3 h-3" aria-hidden="true" />
                        {parsed.templatePagesRemoved} template/blank {parsed.templatePagesRemoved === 1 ? 'page' : 'pages'} removed
                      </span>
                    )}
                    {parsed.runningHeadersRemoved > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-medium">
                        {parsed.runningHeadersRemoved} repeated headers cleaned
                      </span>
                    )}
                    {parsed.inlineBoldLeadInsKept > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-medium">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        {parsed.inlineBoldLeadInsKept} bold sentence {parsed.inlineBoldLeadInsKept === 1 ? 'start' : 'starts'} kept inline
                      </span>
                    )}
                    {parsed.coloredSpansKept > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-medium">
                        {parsed.coloredSpansKept} colored {parsed.coloredSpansKept === 1 ? 'style' : 'styles'} preserved
                      </span>
                    )}
                    {parsed.italicSpansKept > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                        {parsed.italicSpansKept} italic {parsed.italicSpansKept === 1 ? 'span' : 'spans'} kept
                      </span>
                    )}
                    {chapterPreview.demotedToSubheading > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-50 border border-violet-200 text-violet-800 font-medium">
                        {chapterPreview.demotedToSubheading} bold section {chapterPreview.demotedToSubheading === 1 ? 'heading' : 'headings'} kept on-page
                      </span>
                    )}
                    {parsed.subheadings.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                        {parsed.subheadings.length} subheadings kept on-page
                      </span>
                    )}
                  </div>
                )}

                {chapterPreview.chapterHeadings.length > 0 ? (
                  <div className="pt-1.5 border-t border-slate-200/80">
                    <p className="text-[10px] font-semibold text-slate-600 mb-0.5">
                      {chapterMode === 'single_chapter'
                        ? 'Single chapter opener (updates Contents once):'
                        : 'Chapters detected (each starts a new page & updates Contents):'}
                    </p>
                    <p className="text-[11px] text-slate-800 line-clamp-2">
                      {chapterPreview.chapterHeadings.slice(0, 6).join(' · ')}
                      {chapterPreview.chapterHeadings.length > 6
                        ? ` (+${chapterPreview.chapterHeadings.length - 6} more)`
                        : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10.5px] text-slate-500 pt-1.5 border-t border-slate-200/80">
                    No new chapter heading added — bold text and subheadings stay neatly inside the page flow without forcing blank page breaks.
                  </p>
                )}
              </div>

              {/* Chapter Mode Control */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="block text-[11px] font-semibold text-slate-800">
                    Chapter Mode
                  </span>
                  <InfoTip
                    title="1 Chapter vs. Multiple Chapters"
                    description="Keep 1 Chapter (default) when uploading one chapter PDF at a time so bold section titles never split your upload into fake chapters. Switch to Split multiple chapters only for full multi-chapter manuscripts."
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setChapterMode('single_chapter')}
                    className={`py-1.5 px-2 text-[10.5px] font-semibold rounded transition-colors ${
                      chapterMode === 'single_chapter'
                        ? 'bg-white text-indigo-800 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    1 Chapter (default)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChapterMode('multi_chapter')}
                    className={`py-1.5 px-2 text-[10.5px] font-semibold rounded transition-colors ${
                      chapterMode === 'multi_chapter'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Split multiple chapters
                  </button>
                </div>
                {chapterMode === 'single_chapter' && (
                  <div className="pt-0.5">
                    <label
                      htmlFor="pdf-chapter-title"
                      className="block text-[10.5px] font-medium text-slate-600 mb-1"
                    >
                      Chapter Title
                    </label>
                    <input
                      id="pdf-chapter-title"
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      placeholder="Leave blank to continue without a new chapter header"
                      className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* Duplicate & Partial Blend Banner */}
              {dupAnalysis.duplicateCount > 0 && (
                <div className="rounded-lg bg-amber-50/90 border border-amber-200 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <p className="text-[11.5px] font-semibold text-amber-950">
                        {dupAnalysis.partialBlendCount > 0
                          ? `Matched ${dupAnalysis.duplicateCount - dupAnalysis.partialBlendCount} duplicate · blended ${dupAnalysis.partialBlendCount} partial ${dupAnalysis.partialBlendCount === 1 ? 'page' : 'pages'}`
                          : `Matched ${dupAnalysis.duplicateCount} ${dupAnalysis.duplicateCount === 1 ? 'page' : 'pages'} already in your book`}
                      </p>
                    </div>
                    <InfoTip
                      title="Smart Duplicate & Blend Detection"
                      description="Matches sentences and 5-word phrases against each page of your book. Full duplicates are skipped, partial pages are trimmed to keep only missing continuation text, and all previous work stays intact."
                    />
                  </div>
                  {dupAnalysis.resumeAfterPageLabel && (
                    <p className="text-[10.5px] font-medium text-indigo-900">
                      Resuming right after: <span className="font-mono font-semibold">{dupAnalysis.resumeAfterPageLabel}</span>
                    </p>
                  )}
                  {dupAnalysis.duplicatePreviews.length > 0 && (
                    <p className="text-[10.5px] text-amber-900/80 leading-snug">
                      Matched: {dupAnalysis.duplicatePreviews.map((s) => `“${s}…”`).join(' · ')}
                    </p>
                  )}
                  {pagesToImport.length === 0 && skipDuplicates && destination !== 'replace' && (
                    <p className="text-[10.5px] font-semibold text-amber-900">
                      Every real page in this PDF is already in your book! Uncheck &ldquo;Skip duplicate pages&rdquo; below if you want to import another copy, or keep your existing pages as-is.
                    </p>
                  )}
                </div>
              )}

              {/* Smart Switches */}
              <div className="flex flex-wrap gap-3 text-[11px] font-medium text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                  />
                  Skip duplicate pages
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={stripTemplates}
                    onChange={(e) => handleToggleStripTemplates(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                  />
                  Strip template &amp; NOTES pages
                </label>
              </div>

              {/* Layout Mode */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="block text-[11px] font-semibold text-slate-800">
                    Page Layout
                  </span>
                  <InfoTip
                    title="Page Layout"
                    description="Standard Pages flows prose smoothly across full KDP text pages. Words + Picture leaves a paired blank illustration page after every text page."
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('standard')}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      layoutMode === 'standard'
                        ? 'border-indigo-700 bg-indigo-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 text-indigo-700 mb-1" aria-hidden="true" />
                    <p className="text-[11px] font-semibold text-slate-900">Standard Pages</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Balanced prose with clean sentence breaks
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('words_and_illustration')}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      layoutMode === 'words_and_illustration'
                        ? 'border-indigo-700 bg-indigo-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <Columns2 className="w-4 h-4 text-indigo-700 mb-1" aria-hidden="true" />
                    <p className="text-[11px] font-semibold text-slate-900">Words + Picture</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Words page paired with art page
                    </p>
                  </button>
                </div>
              </div>

              {/* Placement Mode */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="block text-[11px] font-semibold text-slate-800">
                    Where to place pages
                  </span>
                  <InfoTip
                    title="Import Placement"
                    description="Resume inserts only new pages right after the last page that matched your book. Add to end appends everything after your current last page. Replace swaps out body pages while keeping your Title & Contents pages."
                  />
                </div>
                <div className={`grid ${dupAnalysis.duplicateCount > 0 ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 p-1 bg-slate-100 rounded-md`}>
                  {dupAnalysis.duplicateCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setDestination('resume')}
                      className={`py-1.5 px-1 text-[10.5px] font-semibold rounded transition-colors ${
                        destination === 'resume'
                          ? 'bg-white text-indigo-800 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Resume &amp; Blend
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDestination('append')}
                    className={`py-1.5 px-1 text-[10.5px] font-semibold rounded transition-colors ${
                      destination === 'append'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Add to end
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('replace')}
                    className={`py-1.5 px-1 text-[10.5px] font-semibold rounded transition-colors ${
                      destination === 'replace'
                        ? 'bg-white text-red-700 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Replace body
                  </button>
                </div>
                {destination === 'replace' && (
                  <p className="text-[10.5px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5 leading-snug">
                    Warning: Replacing removes your existing body pages (except Title &amp; Contents). Use <strong>Resume &amp; Blend</strong> or <strong>Add to end</strong> to keep all previous work.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-slate-200 bg-slate-50/80 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed || pagesToImport.length === 0 || isParsing}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 hover:from-sky-800 hover:to-indigo-800 disabled:opacity-40 rounded-md shadow-sm"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            {destination === 'replace'
              ? `Replace Body (${pagesToImport.length} pp)`
              : destination === 'resume' && dupAnalysis.duplicateCount > 0
              ? `Resume & Blend (+${pagesToImport.length})`
              : `Import ${pagesToImport.length > 0 ? `${pagesToImport.length} Pages` : 'PDF'}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
