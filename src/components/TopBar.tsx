import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileCheck2, FileText, Redo2, Undo2 } from 'lucide-react';

export type StudioView =
  | 'studio'
  | 'pages'
  | 'journal'
  | 'prompts'
  | 'research'
  | 'specs'
  | 'drafts'
  | 'checklist';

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
  canUndo?: boolean;
  canRedo?: boolean;
  undoCount?: number;
  redoCount?: number;
  onUndo?: () => void;
  onRedo?: () => void;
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
  canUndo = false,
  canRedo = false,
  undoCount = 0,
  redoCount = 0,
  onUndo,
  onRedo,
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
    { id: 'journal', label: 'Journal' },
    { id: 'prompts', label: 'Prompt Pack' },
    { id: 'research', label: 'Research' },
    { id: 'specs', label: 'Book Specs' },
    { id: 'drafts', label: `Drafts (${draftCount})` },
    { id: 'checklist', label: 'Checklist' },
  ];

  const showHistoryControls = Boolean((canUndo || canRedo) && (onUndo || onRedo));

  const runAction = (fn: () => void) => {
    setMenuOpen(false);
    fn();
  };

  return (
    <header className="relative sticky top-0 z-30 h-14 bg-white/82 backdrop-blur-lg border-b border-pink-200/70 px-3 md:px-5 flex items-center justify-between gap-2 md:gap-4 shadow-[0_6px_28px_rgba(236,72,153,0.10),0_4px_18px_rgba(30,58,138,0.08)]">
      <div aria-hidden="true" className="fp-aurora-border absolute top-0 left-0 right-0 h-[3px]" />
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

      <nav aria-label="Primary workspace views" className="hidden md:flex items-center gap-3 lg:gap-5 overflow-x-auto">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative py-4 text-xs lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="fp-aurora-border absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 shrink-0">
        {showHistoryControls && (
          <div
            role="group"
            aria-label="Undo and redo book changes"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100/95 border border-slate-200/90 rounded-md shadow-xs"
          >
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Undo last change"
              title={`Undo last change (Ctrl+Z)${undoCount > 0 ? ` · ${undoCount} step${undoCount === 1 ? '' : 's'}` : ''}`}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent rounded transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Undo</span>
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label="Redo last change"
              title={`Redo last change (Ctrl+Shift+Z)${redoCount > 0 ? ` · ${redoCount} step${redoCount === 1 ? '' : 's'}` : ''}`}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-white hover:text-slate-900 disabled:opacity-35 disabled:hover:bg-transparent rounded transition-colors whitespace-nowrap"
            >
              <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Redo</span>
            </button>
          </div>
        )}

        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            disabled={isExporting || !canExport}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="fp-glow-btn inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white rounded-md whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-pink-400"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isExporting ? (
                exportProgress ?? 'Exporting...'
              ) : (
                <>
                  Export<span className="hidden sm:inline"> PDF</span>
                </>
              )}
            </span>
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
                className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-700">Current Pages Only (no padding)</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => runAction(onExportProofGuides)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-700">Proof PDF (with Guides)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
