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
  buildBookPagesFromPdf,
  parsePdfFile,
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
    meta?: { resumeAfterPageId?: string | null; skippedDuplicates?: number }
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
  const [layoutMode, setLayoutMode] = useState<PdfImportLayoutMode>('standard');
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

  const rawPreviewPages = useMemo(() => {
    if (!parsed) return [];
    return buildBookPagesFromPdf(parsed.blocks, config, metrics, layoutMode);
  }, [parsed, config, metrics, layoutMode]);

  const dupAnalysis = useMemo(() => {
    if (!parsed || rawPreviewPages.length === 0) {
      return {
        uniquePages: [],
        duplicateCount: 0,
        duplicatePreviews: [],
        resumeAfterPageId: null,
        resumeAfterPageIndex: -1,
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
        setParsed(result);
        const testPages = buildBookPagesFromPdf(result.blocks, config, metrics, layoutMode);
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
    onImportPages(pagesToImport, destination, parsed.fileName, {
      resumeAfterPageId: destination === 'resume' ? dupAnalysis.resumeAfterPageId : null,
      skippedDuplicates:
        destination !== 'replace' && skipDuplicates ? dupAnalysis.duplicateCount : 0,
    });
    setParsed(null);
    lastFileRef.current = null;
    setError(null);
    onClose();
  };

  const cleanedNoiseTotal =
    (parsed?.templatePagesRemoved ?? 0) + (parsed?.runningHeadersRemoved ?? 0);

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
                description="Automatically skips duplicate pages you already wrote, removes blank or NOTES template pages, strips repeated running headers, and keeps bold sentence starts inside paragraphs instead of creating fake chapters."
                example="If you already finished Chapters 1–2 manually, choose 'Resume where I left off' to bring in only Chapter 3 onward."
              />
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Detects duplicates, strips templates, and spots real chapters vs. bold sentence starts.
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

          {parsed && (
            <div className="space-y-3">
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
                      {parsed.boldHeadings.length}
                    </p>
                    <p className="text-[10px] text-slate-500">Chapters</p>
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
                {(cleanedNoiseTotal > 0 || parsed.inlineBoldLeadInsKept > 0 || parsed.subheadings.length > 0) && (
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
                    {parsed.subheadings.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                        {parsed.subheadings.length} subheadings kept on-page
                      </span>
                    )}
                  </div>
                )}

                {parsed.boldHeadings.length > 0 ? (
                  <div className="pt-1.5 border-t border-slate-200/80">
                    <p className="text-[10px] font-semibold text-slate-600 mb-0.5">
                      True chapters detected (starts a new page &amp; updates Contents):
                    </p>
                    <p className="text-[11px] text-slate-800 line-clamp-2">
                      {parsed.boldHeadings.slice(0, 6).join(' · ')}
                      {parsed.boldHeadings.length > 6 ? ` (+${parsed.boldHeadings.length - 6} more)` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10.5px] text-slate-500 pt-1.5 border-t border-slate-200/80">
                    No separate chapter headings detected — bold lead-ins and subheadings stay neatly inside the story flow without forcing blank page breaks.
                  </p>
                )}
              </div>

              {/* Duplicate Banner */}
              {dupAnalysis.duplicateCount > 0 && (
                <div className="rounded-lg bg-amber-50/90 border border-amber-200 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <p className="text-[11.5px] font-semibold text-amber-950">
                        Matched {dupAnalysis.duplicateCount} {dupAnalysis.duplicateCount === 1 ? 'page' : 'pages'} already in your book
                      </p>
                    </div>
                    <InfoTip
                      title="Duplicate Detection"
                      description="We compare the PDF's sentences against your existing book pages. Skipping duplicates lets you finish importing right where you left off without doubling pages."
                    />
                  </div>
                  {dupAnalysis.duplicatePreviews.length > 0 && (
                    <p className="text-[10.5px] text-amber-900/80 leading-snug">
                      Already in book: {dupAnalysis.duplicatePreviews.map((s) => `“${s}…”`).join(' · ')}
                    </p>
                  )}
                  {pagesToImport.length === 0 && skipDuplicates && destination !== 'replace' && (
                    <p className="text-[10.5px] font-semibold text-amber-900">
                      Every real page in this PDF is already in your book! Uncheck &ldquo;Skip duplicate pages&rdquo; below or choose &ldquo;Replace body pages&rdquo; if you want a fresh import.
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
                      Resume Next Page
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
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Replace body
                  </button>
                </div>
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
            {destination === 'resume' && dupAnalysis.duplicateCount > 0
              ? `Resume (+${pagesToImport.length} New)`
              : `Import ${pagesToImport.length > 0 ? `${pagesToImport.length} Pages` : 'PDF'}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
