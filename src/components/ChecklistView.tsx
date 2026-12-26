import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  FileJson,
  XCircle,
} from 'lucide-react';
import {
  getExpectedManuscriptPageCount,
  type BookConfig,
  type ComplianceCheck,
  type KdpMetrics,
} from '../lib/kdpSpecs';
import { InfoTip } from './InfoTip';

interface ChecklistViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  checks: ComplianceCheck[];
  renderedPageCount: number;
  expectedManuscriptPages?: number;
  isExporting: boolean;
  onUpdateConfig: (patch: Partial<BookConfig>) => void;
  onApplyFix: (action: NonNullable<ComplianceCheck['fixAction']>) => void;
  onExportCompleteManuscript: () => void;
  onExportCoverWrap: () => void;
  onExportClean: () => void;
  onExportWithGuides: () => void;
  onDownloadJson: () => void;
}

export function ChecklistView({
  config,
  metrics,
  checks,
  renderedPageCount,
  expectedManuscriptPages: expectedOverride,
  isExporting,
  onUpdateConfig,
  onApplyFix,
  onExportCompleteManuscript,
  onExportCoverWrap,
  onExportClean,
  onExportWithGuides,
  onDownloadJson,
}: ChecklistViewProps) {
  const errorCount = checks.filter((c) => c.status === 'error').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const expectedManuscriptPages =
    expectedOverride ?? getExpectedManuscriptPageCount(config, Math.max(1, renderedPageCount + 1));

  return (
    <main className="max-w-4xl mx-auto px-3 sm:px-5 md:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
          Preflight &amp; Export Checklist
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          {errorCount === 0 && warningCount === 0
            ? 'All automated KDP checks passed. Ready to download your print-ready PDF.'
            : `${errorCount} blocking ${errorCount === 1 ? 'issue' : 'issues'} · ${warningCount} ${warningCount === 1 ? 'recommendation' : 'recommendations'} before uploading to Amazon KDP.`}
        </p>
      </div>

      {/* Book Title Details */}
      <section className="fp-3d-card bg-white/88 border border-pink-200/70 rounded-xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">
          Book Details
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="book-title-input" className="block text-xs font-medium text-slate-600 mb-1">
              Book Title
            </label>
            <input
              id="book-title-input"
              type="text"
              value={config.title}
              onChange={(e) => onUpdateConfig({ title: e.target.value })}
              className="w-full h-9 px-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div>
            <label htmlFor="book-sub-input" className="block text-xs font-medium text-slate-600 mb-1">
              Subtitle
            </label>
            <input
              id="book-sub-input"
              type="text"
              value={config.subtitle}
              onChange={(e) => onUpdateConfig({ subtitle: e.target.value })}
              className="w-full h-9 px-3 text-xs text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div>
            <label htmlFor="book-author-input" className="block text-xs font-medium text-slate-600 mb-1">
              Author / Imprint
            </label>
            <input
              id="book-author-input"
              type="text"
              value={config.author}
              onChange={(e) => onUpdateConfig({ author: e.target.value })}
              className="w-full h-9 px-3 text-xs text-slate-800 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Auto-fills &ldquo;By [Author]&rdquo; on Title Page &amp; Cover.
            </p>
          </div>
        </div>
      </section>

      {/* Live Automated Checks */}
      <section className="fp-3d-card bg-white/88 border border-pink-200/70 rounded-xl divide-y divide-pink-100/80 shadow-sm overflow-hidden">
        {checks.map((check) => (
          <div
            key={check.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              {check.status === 'pass' && (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {check.status === 'warning' && (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {check.status === 'error' && (
                <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {check.title}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  {check.detail}
                </p>
              </div>
            </div>

            {check.fixLabel && check.fixAction && (
              <button
                type="button"
                onClick={() => onApplyFix(check.fixAction!)}
                className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md whitespace-nowrap shrink-0"
              >
                {check.fixLabel}
              </button>
            )}
          </div>
        ))}
      </section>

      {/* Submission-Ready Amazon KDP Files */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-blue-50/90 via-indigo-50/40 to-white border border-blue-200/90 rounded-md p-5 flex flex-col justify-between gap-4 shadow-xs">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                1. Complete KDP Manuscript PDF ({expectedManuscriptPages} pp)
                <InfoTip
                  title="Submission-Ready Interior Manuscript"
                  description="Your Front Cover and Back Cover export separately in Card 2. This manuscript starts cleanly at Interior PDF p. 1, alternates Front/Back sheets (cutout lines strictly on FRONT cutout pages only), and pins Amazon KDP's manufacturing barcode space to a dedicated final blank leaf."
                />
              </h3>
              <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                Upload to KDP&apos;s <strong>Manuscript</strong> slot. Exact {metrics.pdfWidth.toFixed(3)} × {metrics.pdfHeight.toFixed(3)}&quot; trim, zero crop marks, strict margin containment.
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting || renderedPageCount === 0}
              onClick={onExportCompleteManuscript}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 disabled:from-slate-400 disabled:to-slate-400 shadow-sm rounded-md"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Complete Manuscript PDF
            </button>
          </div>

          <div className="bg-white border border-slate-300 rounded-md p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-slate-700" aria-hidden="true" />
                2. KDP Cover Wrap PDF (Back · Spine · Front)
                <InfoTip
                  title="Separate Cover Upload (Locked Size)"
                  description="Uses your Front Cover (Page 1) and Back Cover (Page 2) extended full-bleed across the exact locked wrap size shown here. 'About This Book' only prints if you enable it and add text in Book Specs."
                />
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Locked size: <span className="font-mono font-semibold text-slate-900 tabular-nums">{metrics.coverWrapWidth.toFixed(3)} × {metrics.coverWrapHeight.toFixed(3)}&quot;</span> ({config.binding}, {config.coverFinish}, {metrics.evenSpinePageCount} pp spine). {config.showAboutThisBook && config.aboutBookText?.trim() ? 'About This Book ON.' : 'About This Book OFF.'}
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportCoverWrap}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-md"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Cover Wrap PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Current Pages Only ({renderedPageCount} pp)
              </h3>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Clean PDF with only the pages currently in your draft (no padding).
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting || renderedPageCount === 0}
              onClick={onExportClean}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-40 rounded-md"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Current PDF
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Proof PDF (with Guides)
              </h3>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Shows light blue gutters, trim lines, and cutout measurements for checking.
              </p>
            </div>
            <button
              type="button"
              disabled={isExporting || renderedPageCount === 0}
              onClick={onExportWithGuides}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-40 rounded-md"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Proof PDF
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <FileJson className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                Save JSON Backup
              </h3>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Portable backup copy of all your settings and imported pages.
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadJson}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-md"
            >
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              Download JSON
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
