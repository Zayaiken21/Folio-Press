import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Columns2, FileText, Upload, X } from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  buildBookPagesFromPdf,
  parsePdfFile,
  type PdfImportLayoutMode,
  type PdfImportParseResult,
} from '../lib/pdfImport';
import type { BookPageItem } from '../lib/bookModel';

interface ImportPdfModalProps {
  open: boolean;
  config: BookConfig;
  metrics: KdpMetrics;
  onClose: () => void;
  onImportPages: (pages: BookPageItem[], mode: 'append' | 'replace', fileName: string) => void;
}

export function ImportPdfModal({
  open,
  config,
  metrics,
  onClose,
  onImportPages,
}: ImportPdfModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<PdfImportParseResult | null>(null);
  const [layoutMode, setLayoutMode] = useState<PdfImportLayoutMode>('standard');
  const [destination, setDestination] = useState<'append' | 'replace'>('append');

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

  const previewPages = useMemo(() => {
    if (!parsed) return [];
    return buildBookPagesFromPdf(parsed.blocks, config, metrics, layoutMode);
  }, [parsed, config, metrics, layoutMode]);

  if (!open || typeof document === 'undefined') return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Please choose a valid .pdf file.');
      return;
    }
    setError(null);
    setIsParsing(true);
    try {
      const result = await parsePdfFile(file);
      if (result.totalWords === 0) {
        setError(
          'No selectable text found in this PDF. (Scanned image-only PDFs can be imported as images instead.)'
        );
        setParsed(null);
      } else {
        setParsed(result);
      }
    } catch {
      setError('Could not read that PDF. Try saving/exporting it as a standard PDF and retry.');
      setParsed(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const handleConfirm = () => {
    if (!parsed || previewPages.length === 0) return;
    onImportPages(previewPages, destination, parsed.fileName);
    setParsed(null);
    setError(null);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import PDF Manuscript"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[84dvh] flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 leading-tight">
              Import PDF Manuscript
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Reads words &amp; bold chapters, stops cleanly at sentences, leaves breathing room.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 shrink-0"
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
                ? 'border-blue-600 bg-blue-50'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/40'
            }`}
          >
            <Upload className="w-5 h-5 mx-auto text-blue-700 mb-1.5" aria-hidden="true" />
            <p className="text-xs font-semibold text-slate-900">
              {isParsing
                ? 'Reading PDF words & bold headings…'
                : parsed
                ? parsed.fileName
                : 'Tap or drop a PDF file here'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              100% private — parsed directly inside your browser
            </p>
          </button>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          {parsed && (
            <div className="space-y-3">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {parsed.totalWords.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-500">Words</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                      {parsed.boldHeadings.length}
                    </p>
                    <p className="text-[10px] text-slate-500">Bold Chapters</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {previewPages.length}
                    </p>
                    <p className="text-[10px] text-slate-500">KDP Pages</p>
                  </div>
                </div>

                {parsed.boldHeadings.length > 0 ? (
                  <div className="pt-1.5 border-t border-slate-200/80">
                    <p className="text-[10px] font-semibold text-slate-600 mb-1">
                      Detected bold headings (non-bold overflow stays untitled):
                    </p>
                    <p className="text-[11px] text-slate-700 line-clamp-2">
                      {parsed.boldHeadings.slice(0, 6).join(' · ')}
                      {parsed.boldHeadings.length > 6 ? ` (+${parsed.boldHeadings.length - 6} more)` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10.5px] text-slate-500 pt-1.5 border-t border-slate-200/80">
                    No bold chapter titles found — pages will import with blank titles so you can add chapters anywhere.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-800">
                  Page Layout
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('standard')}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      layoutMode === 'standard'
                        ? 'border-blue-700 bg-blue-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 text-blue-700 mb-1" aria-hidden="true" />
                    <p className="text-[11px] font-semibold text-slate-900">Standard Pages</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Balanced text with sentence breaks
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('words_and_illustration')}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      layoutMode === 'words_and_illustration'
                        ? 'border-blue-700 bg-blue-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <Columns2 className="w-4 h-4 text-blue-700 mb-1" aria-hidden="true" />
                    <p className="text-[11px] font-semibold text-slate-900">Words + Picture</p>
                    <p className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Words page paired with art page
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-800">
                  Where to place pages
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setDestination('append')}
                    className={`py-1.5 text-[11px] font-semibold rounded transition-colors ${
                      destination === 'append'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Add to book
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestination('replace')}
                    className={`py-1.5 text-[11px] font-semibold rounded transition-colors ${
                      destination === 'replace'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Replace body pages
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
            disabled={!parsed || previewPages.length === 0 || isParsing}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 disabled:opacity-40 rounded-md shadow-sm"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            Import {previewPages.length > 0 ? `${previewPages.length} Pages` : 'PDF'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
