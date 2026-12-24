import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileCheck2, FileText } from 'lucide-react';

export type StudioView = 'studio' | 'pages' | 'prompts' | 'specs' | 'drafts' | 'checklist';

interface TopBarProps {
  activeView: StudioView;
  onChangeView: (view: StudioView) => void;
  onExportCompleteManuscript: () => void;
  onExportCoverWrap: () => void;
  onExportCurrentPages: () => void;
  onExportProofGuides: () => void;
  isExporting: boolean;
  exportProgress: string | null;
  draftCount: number;
  canExport?: boolean;
  expectedManuscriptPages?: number;
}

export function TopBar({
  activeView,
  onChangeView,
  onExportCompleteManuscript,
  onExportCoverWrap,
  onExportCurrentPages,
  onExportProofGuides,
  isExporting,
  exportProgress,
  draftCount,
  canExport = true,
  expectedManuscriptPages,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const navItems: Array<{ id: StudioView; label: string }> = [
    { id: 'studio', label: 'Proof Studio' },
    { id: 'pages', label: 'Pages' },
    { id: 'prompts', label: 'Prompt Pack' },
    { id: 'specs', label: 'Book Specs' },
    { id: 'drafts', label: `Drafts (${draftCount})` },
    { id: 'checklist', label: 'Checklist' },
  ];

  const runAction = (fn: () => void) => {
    setMenuOpen(false);
    fn();
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-xs border-t-2 border-t-blue-800 border-b border-slate-200 px-3 md:px-6 flex items-center justify-between gap-3 md:gap-8 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-sm"
      >
        <img
          src={`${import.meta.env.BASE_URL}icon-192.png`}
          alt=""
          width={24}
          height={24}
          aria-hidden="true"
          className="h-6 w-6 rounded-md shadow-xs shrink-0"
        />
        <span>FolioPress</span>
      </button>

      <nav aria-label="Primary workspace views" className="hidden md:flex items-center gap-6">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative py-4 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-800 via-blue-600 to-indigo-600"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          disabled={isExporting || !canExport}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 disabled:from-slate-400 disabled:to-slate-400 shadow-sm rounded-md transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isExporting ? exportProgress ?? 'Exporting...' : 'Export PDF'}</span>
          {!isExporting && <ChevronDown className="w-3.5 h-3.5 opacity-85" aria-hidden="true" />}
        </button>

        {menuOpen && !isExporting && (
          <div
            role="menu"
            className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-lg shadow-xl py-1.5 z-50"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(onExportCompleteManuscript)}
              className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 flex items-start gap-2.5 transition-colors"
            >
              <FileCheck2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">
                  Complete KDP Manuscript{expectedManuscriptPages ? ` (${expectedManuscriptPages} pp)` : ''}
                </p>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Upload-ready interior PDF with exact KDP trim &amp; margins.
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(onExportCoverWrap)}
              className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
            >
              <FileCheck2 className="w-4 h-4 text-slate-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">KDP Cover Wrap PDF</p>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Back · Spine · Front spread synced to spine width.
                </p>
              </div>
            </button>

            <div className="my-1 border-t border-slate-100" />

            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(onExportCurrentPages)}
              className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-700">Current Pages Only (no padding)</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => runAction(onExportProofGuides)}
              className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-700">Proof PDF (with Guides)</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
