import { Download } from 'lucide-react';

export type StudioView = 'studio' | 'pages' | 'prompts' | 'specs' | 'drafts' | 'checklist';

interface TopBarProps {
  activeView: StudioView;
  onChangeView: (view: StudioView) => void;
  onExportPdf: () => void;
  isExporting: boolean;
  exportProgress: string | null;
  draftCount: number;
  canExport?: boolean;
}

export function TopBar({
  activeView,
  onChangeView,
  onExportPdf,
  isExporting,
  exportProgress,
  draftCount,
  canExport = true,
}: TopBarProps) {
  const navItems: Array<{ id: StudioView; label: string }> = [
    { id: 'studio', label: 'Proof Studio' },
    { id: 'pages', label: 'Pages' },
    { id: 'prompts', label: 'Prompt Pack' },
    { id: 'specs', label: 'Book Specs' },
    { id: 'drafts', label: `Drafts (${draftCount})` },
    { id: 'checklist', label: 'Checklist' },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-5 md:px-6 flex items-center justify-between gap-8">
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-sm"
      >
        FolioPress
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
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700"
                />
              )}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onExportPdf}
        disabled={isExporting || !canExport}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-700"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isExporting ? exportProgress ?? 'Exporting...' : 'Export PDF'}</span>
      </button>
    </header>
  );
}
