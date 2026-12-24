import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  History,
  Layers,
  Palette,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  AGE_BANDS,
  ART_STYLES,
  PROMPT_THEMES,
  buildBatchPromptText,
  buildTitlesListText,
  clearPromptHistory,
  generateUniquePromptPack,
  loadPromptHistory,
  savePromptHistory,
  type AgeBandId,
  type ArtStyleId,
  type PromptPackRecord,
  type PromptPackResult,
  type PromptThemeId,
} from '../lib/promptGenerator';
import { InfoTip } from './InfoTip';

interface PromptStudioViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  onLoadPromptPack: (pack: PromptPackResult) => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

type ActivityFilter = 'all' | 'cover' | 'cutout' | 'coloring' | 'cutout_and_color' | 'activity';

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function PromptStudioView({
  config,
  metrics,
  onLoadPromptPack,
  onNotify,
}: PromptStudioViewProps) {
  const [bookTitle, setBookTitle] = useState(config.title || 'My Cutout & Coloring Adventure');
  const [themeId, setThemeId] = useState<PromptThemeId>('mixed_all');
  const [artStyle, setArtStyle] = useState<ArtStyleId>('bold_kids');
  const [ageBand, setAgeBand] = useState<AgeBandId>('4-7');
  const [interiorCount, setInteriorCount] = useState<number>(104);
  const [mixWeights, setMixWeights] = useState({
    cutout: 30,
    coloring: 30,
    cutAndColor: 25,
    activity: 15,
  });

  const [history, setHistory] = useState<PromptPackRecord[]>(() => loadPromptHistory());
  const [pack, setPack] = useState<PromptPackResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [search, setSearch] = useState('');

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('success', `Copied ${label}.`);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      onNotify('error', 'Clipboard copy was blocked. Try downloading the .txt file.');
    }
  };

  const handleGenerate = () => {
    const result = generateUniquePromptPack({
      bookTitle,
      themeId,
      artStyle,
      ageBand,
      interiorCount,
      mixWeights,
      config,
      metrics,
      history,
    });
    const record: PromptPackRecord = {
      id: result.id,
      createdAt: result.createdAt,
      bookTitle: result.bookTitle,
      themeId: result.themeId,
      artStyle: result.artStyle,
      ageBand: result.ageBand,
      pageCount: result.interiorCount,
      usedTitles: result.pages.map((p) => p.title),
      usedSubjects: result.pages.map((p) => {
        const themeMatch = PROMPT_THEMES.find((t) => t.label === p.themeLabel);
        return `${themeMatch?.id ?? 'mixed'}:${p.subject}`;
      }),
    };
    const nextHistory = [record, ...history].slice(0, 30);
    setHistory(nextHistory);
    savePromptHistory(nextHistory);
    setPack(result);
    setFilter('all');
    onNotify(
      'success',
      `Generated ${result.interiorCount} unique page prompts + 2 covers (${result.repeatedFromLastBook} repeats vs. last book).`
    );
  };

  const handleClearHistory = () => {
    clearPromptHistory();
    setHistory([]);
    onNotify('success', 'Cleared previous book prompt history.');
  };

  const counts = useMemo(() => {
    if (!pack) return null;
    return {
      cutout: pack.pages.filter((p) => p.activityType === 'cutout').length,
      coloring: pack.pages.filter((p) => p.activityType === 'coloring').length,
      cutAndColor: pack.pages.filter((p) => p.activityType === 'cutout_and_color').length,
      activity: pack.pages.filter((p) => p.activityType === 'activity').length,
    };
  }, [pack]);

  const batchRanges = useMemo(() => {
    if (!pack) return [];
    const ranges: Array<{ start: number; end: number }> = [];
    for (let i = 0; i < pack.pages.length; i += 25) {
      ranges.push({ start: i, end: Math.min(pack.pages.length, i + 25) });
    }
    return ranges;
  }, [pack]);

  const filteredPages = useMemo(() => {
    if (!pack) return [];
    const q = search.trim().toLowerCase();
    const all = filter === 'cover' ? [pack.coverFront, pack.coverBack] : filter === 'all' ? [pack.coverFront, pack.coverBack, ...pack.pages] : pack.pages;
    return all.filter((p) => {
      if (filter !== 'all' && filter !== 'cover' && p.activityType !== filter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.themeLabel.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q)
      );
    });
  }, [pack, filter, search]);

  const badgeStyle = (type: string) => {
    if (type === 'cover') return 'bg-slate-900 text-white';
    if (type === 'cutout') return 'bg-blue-700 text-white';
    if (type === 'coloring') return 'bg-amber-100 text-amber-900 border border-amber-200';
    if (type === 'cutout_and_color') return 'bg-emerald-100 text-emerald-900 border border-emerald-200';
    return 'bg-slate-200 text-slate-800';
  };

  return (
    <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            100+ Page Unique Prompt Pack
            <InfoTip
              title="Every Book Is Different From the Last"
              description="Generates a complete Front Cover, Back Cover, and 100+ mixed interior prompts (Cutouts, Coloring, Cut & Color, and Activity pages) with unique titles. Titles and subjects from your previous generated books are saved in this browser so each new book stays fresh."
            />
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Built for your {metrics.trimWidth}×{metrics.trimHeight}&quot; {config.binding} book. Includes anti-repeat tracking against your previous {history.length} generated {history.length === 1 ? 'book' : 'books'}.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          {pack ? 'Generate Different Book Pack' : 'Generate Unique Prompt Pack'}
        </button>
      </div>

      {/* Controls */}
      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Book Title</label>
            <input
              type="text"
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Big Book of Cutouts & Coloring"
              className="w-full h-9 px-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Theme Variety</label>
            <select
              value={themeId}
              onChange={(e) => setThemeId(e.target.value as PromptThemeId)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              <option value="mixed_all">All 12 Themes Mixed (Best for 100+ pp)</option>
              {PROMPT_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Art Style</label>
            <select
              value={artStyle}
              onChange={(e) => setArtStyle(e.target.value as ArtStyleId)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              {(Object.keys(ART_STYLES) as ArtStyleId[]).map((key) => (
                <option key={key} value={key}>
                  {ART_STYLES[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Age Band</label>
            <select
              value={ageBand}
              onChange={(e) => setAgeBand(e.target.value as AgeBandId)}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              {(Object.keys(AGE_BANDS) as AgeBandId[]).map((key) => (
                <option key={key} value={key}>
                  {AGE_BANDS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Interior Pages (+ 2 Covers)
              </label>
              <span className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                {interiorCount} interior ({interiorCount + 2} total)
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={24}
                max={160}
                step={2}
                value={interiorCount}
                onChange={(e) => setInteriorCount(Number(e.target.value))}
                className="flex-1 accent-blue-700"
              />
              <input
                type="number"
                min={12}
                max={180}
                value={interiorCount}
                onChange={(e) =>
                  setInteriorCount(Math.max(12, Math.min(180, Number(e.target.value) || 104)))
                }
                className="w-16 h-8 px-2 font-mono text-xs border border-slate-300 rounded text-center"
              />
            </div>
          </div>
        </div>

        {/* Activity Mix Sliders */}
        <div className="pt-3 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-900 mb-3">
            Activity Mix (Cutouts + Coloring + Cut &amp; Color + Puzzles)
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { key: 'cutout' as const, label: 'Cutout Sheets', icon: Scissors },
              { key: 'coloring' as const, label: 'Coloring Pages', icon: Palette },
              { key: 'cutAndColor' as const, label: 'Cut & Color', icon: Sparkles },
              { key: 'activity' as const, label: 'Puzzle & Color', icon: Layers },
            ].map(({ key, label, icon: Icon }) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Icon className="w-3 h-3 text-slate-500" aria-hidden="true" />
                    {label}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {mixWeights[key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={mixWeights[key]}
                  onChange={(e) =>
                    setMixWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-blue-700"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Generated Pack Output */}
      {pack && (
        <section className="space-y-5">
          {/* Action & Uniqueness Bar */}
          <div className="bg-slate-900 text-white rounded-md p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-mono text-[10.5px] font-semibold">
                    {pack.repeatedFromLastBook === 0
                      ? '0 repeats vs. last book'
                      : `${pack.repeatedFromLastBook} reused from last book`}
                  </span>
                  <span className="text-[11px] text-slate-300 font-mono">
                    Seed #{pack.seed.toString(36).toUpperCase().slice(0, 6)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold mt-1.5">
                  {pack.bookTitle} — {pack.interiorCount} Interior Prompts + 2 Covers
                </h2>
                {counts && (
                  <p className="text-[11px] text-slate-300 mt-0.5 font-mono">
                    {counts.cutout} Cutout · {counts.coloring} Coloring · {counts.cutAndColor} Cut &amp; Color · {counts.activity} Activity
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('master', pack.masterPrompt, `all ${pack.interiorCount + 2} prompts`)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-md"
                >
                  {copiedKey === 'master' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Full Master Prompt
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('titles', buildTitlesListText(pack), 'titles list')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md"
                >
                  {copiedKey === 'titles' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Titles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const slug = pack.bookTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'book';
                    downloadTextFile(`${slug}-${pack.interiorCount}pp-prompts.txt`, pack.masterPrompt);
                    onNotify('success', 'Downloaded prompt pack .txt file.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .txt
                </button>
                <button
                  type="button"
                  onClick={() => onLoadPromptPack(pack)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Load All Slots into Book
                </button>
              </div>
            </div>

            {/* 25-Page Batch Copy Buttons */}
            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Copy 25-page batches:</span>
              {batchRanges.map(({ start, end }) => {
                const key = `batch-${start}`;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      handleCopy(
                        key,
                        buildBatchPromptText(pack, start, end),
                        `Pages ${start + 1}–${end}`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded"
                  >
                    {copiedKey === key ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    pp. {start + 1}–{end}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', `All (${pack.interiorCount + 2})`],
                  ['cover', 'Covers (2)'],
                  ['cutout', 'Cutout'],
                  ['coloring', 'Coloring'],
                  ['cutout_and_color', 'Cut & Color'],
                  ['activity', 'Activity'],
                ] as Array<[ActivityFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded border ${
                    filter === id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search titles or themes..."
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          {/* Prompt Rows */}
          <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
            {filteredPages.map((item) => {
              const rowKey = `${item.role}-${item.index}-${item.title}`;
              return (
                <div key={rowKey} className="p-4 flex flex-col md:flex-row md:items-start gap-3">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold uppercase tracking-wider ${badgeStyle(item.activityType)}`}
                      >
                        {item.role === 'interior' ? `p.${item.index} · ` : ''}
                        {item.badgeLabel}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.themeLabel}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{item.prompt}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(rowKey, item.prompt, `"${item.title}"`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded shrink-0"
                  >
                    {copiedKey === rowKey ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* History Panel */}
      <section className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            Previous Books Tracked for Uniqueness ({history.length})
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:underline"
            >
              <Trash2 className="w-3 h-3" />
              Clear History
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">
            No prompt packs generated yet. Click <strong>Generate Unique Prompt Pack</strong> to create your first 100+ page mixed book blueprint.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {history.slice(0, 6).map((rec) => (
              <div key={rec.id} className="border border-slate-200 rounded p-3 bg-slate-50/70">
                <p className="text-xs font-semibold text-slate-900 truncate">{rec.bookTitle}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  {rec.pageCount} pp · {new Date(rec.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
