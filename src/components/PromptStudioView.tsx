import { useEffect, useMemo, useState } from 'react';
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
  PROMPT_BOOK_MODES,
  PROMPT_THEMES,
  buildBatchPromptText,
  buildTitlesListText,
  clearPromptHistory,
  generateUniquePromptPack,
  loadPromptHistory,
  savePromptHistory,
  type AgeBandId,
  type ArtStyleId,
  type PromptBookMode,
  type PromptPackRecord,
  type PromptPackResult,
  type PromptThemeId,
} from '../lib/promptGenerator';
import {
  LEARNING_DIFFICULTIES,
  formatCombinationCount,
  getLearningCombinationCount,
  type LearningDifficulty,
} from '../lib/learningPrompts';
import { InfoTip } from './InfoTip';

interface PromptStudioViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  onLoadPromptPack: (pack: PromptPackResult) => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

type ActivityFilter = 'all' | 'cover' | 'story' | 'cutout' | 'coloring' | 'cutout_and_color' | 'activity';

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
  const defaultBookMode: PromptBookMode =
    config.formatType === 'kids_story'
      ? 'kids_story'
      : config.formatType === 'regular'
      ? 'regular_story'
      : 'activity_cutout';

  const [bookTitle, setBookTitle] = useState(config.title || 'My Faith & Story Adventure');
  const [bookMode, setBookMode] = useState<PromptBookMode>(defaultBookMode);
  const [learningDifficulty, setLearningDifficulty] = useState<LearningDifficulty>('all');
  const [themeId, setThemeId] = useState<PromptThemeId>('jesus_faith');
  const [artStyle, setArtStyle] = useState<ArtStyleId>('bold_kids');
  const [ageBand, setAgeBand] = useState<AgeBandId>(config.formatType === 'regular' ? 'adults' : '4-7');
  const [interiorCount, setInteriorCount] = useState<number>(100);
  const [mixWeights, setMixWeights] = useState({
    cutout: 0,
    coloring: 35,
    cutAndColor: 50,
    activity: 15,
  });

  const isLearningMode =
    bookMode === 'kids_learning_book' || bookMode === 'adult_learning_book';

  const activeUniverseCount = useMemo(() => {
    if (bookMode === 'kids_learning_book') {
      return getLearningCombinationCount('kids', learningDifficulty);
    }
    if (bookMode === 'adult_learning_book') {
      return getLearningCombinationCount('adults', learningDifficulty);
    }
    return getLearningCombinationCount('everyone', 'all');
  }, [bookMode, learningDifficulty]);

  const handleSelectBookMode = (next: PromptBookMode) => {
    setBookMode(next);
    if (next === 'event_planner') {
      setArtStyle('minimal_planner');
      setAgeBand('adults');
      if (
        themeId === 'jesus_faith' ||
        themeId === 'angels_heaven' ||
        themeId === 'holy_nature' ||
        themeId === 'mixed_all'
      ) {
        setThemeId('event_planner');
      }
    } else if (next === 'adult_learning_book') {
      setArtStyle('minimal_planner');
      setAgeBand('adults');
    } else if (next === 'kids_learning_book') {
      setArtStyle('bold_kids');
      setAgeBand('4-7');
      setThemeId('kids_learning');
    } else if (next === 'regular_story') {
      setAgeBand('adults');
    } else if (artStyle === 'minimal_planner') {
      setArtStyle('bold_kids');
    }
  };

  useEffect(() => {
    setBookTitle(config.title || 'My Cutout & Coloring Adventure');
  }, [config.title]);

  const totalMixWeight =
    mixWeights.cutout + mixWeights.coloring + mixWeights.cutAndColor + mixWeights.activity;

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
      bookMode,
      learningDifficulty,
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
      bookMode: result.bookMode,
      artStyle: result.artStyle,
      ageBand: result.ageBand,
      pageCount: result.interiorCount,
      usedTitles: result.pages.map((p) => p.title),
      usedSubjects: result.pages.map((p) => {
        const themeMatch = PROMPT_THEMES.find((t) => t.label === p.themeLabel);
        return `${themeMatch?.id ?? 'mixed'}:${p.subject}`;
      }),
      usedVerses: result.pages
        .map((p) => p.verseRef)
        .filter((v): v is string => Boolean(v)),
    };
    const nextHistory = [record, ...history].slice(0, 30);
    setHistory(nextHistory);
    savePromptHistory(nextHistory);
    setPack(result);
    setFilter('all');
    const verseNote =
      result.uniqueVerseCount > 0 ? ` · ${result.uniqueVerseCount} unique Bible verses` : '';
    onNotify(
      'success',
      `Generated ${result.interiorCount} unique page prompts + 2 covers${verseNote} (${result.repeatedFromLastBook} repeats vs. last book).`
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
      story: pack.pages.filter((p) => p.activityType === 'story').length,
      cutout: pack.pages.filter((p) => p.activityType === 'cutout').length,
      coloring: pack.pages.filter((p) => p.activityType === 'coloring').length,
      cutAndColor: pack.pages.filter((p) => p.activityType === 'cutout_and_color').length,
      activity: pack.pages.filter((p) => p.activityType === 'activity').length,
    };
  }, [pack]);

  const themeGroups = useMemo(
    () => [
      {
        label: 'Faith & Planners',
        items: PROMPT_THEMES.filter((t) => t.group === 'Faith & Planners'),
      },
      {
        label: 'Illustrated & Kids',
        items: PROMPT_THEMES.filter((t) => t.group === 'Illustrated & Kids'),
      },
      {
        label: 'Lifestyle & Niches',
        items: PROMPT_THEMES.filter((t) => t.group === 'Lifestyle & Niches'),
      },
    ],
    []
  );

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
    const all =
      filter === 'cover'
        ? [pack.coverFront, pack.coverBack]
        : filter === 'all'
        ? [pack.coverFront, pack.coverBack, ...pack.pages]
        : pack.pages;
    return all.filter((p) => {
      if (filter !== 'all' && filter !== 'cover' && p.activityType !== filter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.themeLabel.toLowerCase().includes(q) ||
        (p.verseRef?.toLowerCase().includes(q) ?? false) ||
        (p.verseTheme?.toLowerCase().includes(q) ?? false) ||
        p.prompt.toLowerCase().includes(q)
      );
    });
  }, [pack, filter, search]);

  const badgeStyle = (type: string) => {
    if (type === 'cover') return 'bg-gradient-to-r from-slate-900 to-indigo-950 text-white';
    if (type === 'story') return 'bg-gradient-to-r from-indigo-700 to-pink-600 text-white';
    if (type === 'cutout') return 'bg-gradient-to-r from-blue-700 to-indigo-700 text-white';
    if (type === 'coloring') return 'bg-amber-100 text-amber-900 border border-amber-200';
    if (type === 'cutout_and_color')
      return 'bg-gradient-to-r from-pink-100 to-blue-100 text-indigo-950 border border-pink-300/80';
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
          className="fp-glow-btn inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rounded-md whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          {pack ? 'Generate Different Book Pack' : 'Generate Unique Prompt Pack'}
        </button>
      </div>

      {/* Controls */}
      <section className="fp-3d-card bg-white/90 backdrop-blur-sm border border-indigo-200/70 rounded-xl p-5 space-y-5 shadow-sm">
        {/* Book Prompt Mode Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">Book Prompt Mode</label>
            <span className="text-[11px] text-slate-500">
              {PROMPT_BOOK_MODES[bookMode].summary}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
            {(Object.keys(PROMPT_BOOK_MODES) as PromptBookMode[]).map((mode) => {
              const active = bookMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleSelectBookMode(mode)}
                  className={`px-3 py-2 text-xs font-semibold rounded-md border text-center transition-all whitespace-nowrap truncate ${
                    active
                      ? 'fp-glow-btn text-white border-transparent'
                      : 'bg-white/90 text-slate-700 border-pink-200/80 hover:bg-pink-50/70 hover:border-pink-300'
                  }`}
                >
                  {PROMPT_BOOK_MODES[mode].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Book Title</label>
            <input
              type="text"
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              placeholder="Walk in Grace: 100 Faith Pages"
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
              <option value="mixed_all">All Themes Mixed (Faith + Wholesome Worlds)</option>
              {themeGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.items.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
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

        {/* Activity Mix Sliders (only shown for Color & Cutout mode) */}
        {bookMode === 'activity_cutout' ? (
          <div className="pt-3 border-t border-indigo-100/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Activity Mix (0% strictly means zero pages of that type)
                </p>
                <p className="text-[10.5px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  Mix Total: {totalMixWeight}%
                  {totalMixWeight === 0
                    ? ' · Will default to 100% Cut & Color'
                    : totalMixWeight !== 100
                    ? ' · Auto-normalized proportionally'
                    : ' · Exact'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: '100% Cut & Color',
                    weights: { cutout: 0, coloring: 0, cutAndColor: 100, activity: 0 },
                  },
                  {
                    label: 'Color + Cut & Color',
                    weights: { cutout: 0, coloring: 50, cutAndColor: 50, activity: 0 },
                  },
                  {
                    label: 'No Cutout Mix',
                    weights: { cutout: 0, coloring: 35, cutAndColor: 45, activity: 20 },
                  },
                  {
                    label: 'All 4 Balanced',
                    weights: { cutout: 25, coloring: 25, cutAndColor: 25, activity: 25 },
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMixWeights(preset.weights)}
                    className="px-2.5 py-1 text-[10.5px] font-semibold rounded-md border border-indigo-200/80 bg-indigo-50/50 text-indigo-900 hover:bg-pink-50 hover:border-pink-300 transition-colors whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { key: 'cutout' as const, label: 'Cutout Only', icon: Scissors },
                { key: 'coloring' as const, label: 'Coloring Pages', icon: Palette },
                { key: 'cutAndColor' as const, label: 'Cut & Color', icon: Sparkles },
                { key: 'activity' as const, label: 'Puzzle & Color', icon: Layers },
              ].map(({ key, label, icon: Icon }) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Icon
                        className={`w-3 h-3 ${mixWeights[key] === 0 ? 'text-slate-300' : 'text-pink-600'}`}
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        mixWeights[key] === 0 ? 'text-slate-400' : 'text-blue-700'
                      }`}
                    >
                      {mixWeights[key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={mixWeights[key]}
                    onChange={(e) =>
                      setMixWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className="w-full accent-pink-500"
                  />
                </div>
              ))}
            </div>
          </div>
        ) : isLearningMode ? (
          <div className="pt-3 border-t border-pink-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Learning Skill Tier ({bookMode === 'kids_learning_book' ? 'Kids Shapes, Math, Phonics & STEM' : 'Adults Finance, Literacy, Data & Advanced Mastery'})
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {LEARNING_DIFFICULTIES[learningDifficulty].description}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-gradient-to-r from-blue-50 to-pink-50 border border-pink-200 font-mono text-[11px] font-bold text-indigo-900 tabular-nums whitespace-nowrap">
                {formatCombinationCount(activeUniverseCount)} unique combinations
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {(['all', 'beginner', 'intermediate', 'advanced'] as LearningDifficulty[]).map((lvl) => {
                const active = learningDifficulty === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLearningDifficulty(lvl)}
                    className={`px-3 py-2 text-xs font-semibold rounded-md border transition-all whitespace-nowrap ${
                      active
                        ? 'fp-glow-btn text-white border-transparent'
                        : 'bg-white/90 text-slate-700 border-indigo-200/80 hover:bg-pink-50/70 hover:border-pink-300'
                    }`}
                  >
                    {LEARNING_DIFFICULTIES[lvl].shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="pt-3 border-t border-indigo-100/80 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{PROMPT_BOOK_MODES[bookMode].label}:</span>{' '}
            {PROMPT_BOOK_MODES[bookMode].summary}
            {(themeId === 'jesus_faith' || themeId === 'angels_heaven' || themeId === 'holy_nature') && (
              <span className="ml-1 font-medium text-indigo-700">
                Includes 180 unique Bible verse pairings across Jesus, Angels & Holy Nature with zero duplicates and unique framing per page.
              </span>
            )}
          </div>
        )}
      </section>

      {/* Generated Pack Output */}
      {pack && (
        <section className="space-y-5">
          {/* Action & Uniqueness Bar */}
          <div className="fp-glow-panel text-white rounded-xl p-5 space-y-4 border border-white/10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-blue-100/90">
                  <span>
                    {pack.repeatedFromLastBook === 0
                      ? '0 repeats vs. last book'
                      : `${pack.repeatedFromLastBook} reused from last book`}
                  </span>
                  {pack.uniqueVerseCount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-pink-300/70">·</span>
                      <span className="text-pink-200 font-semibold">
                        {pack.uniqueVerseCount} unique Bible verses
                      </span>
                    </>
                  )}
                  {pack.learningUniverseCount && (
                    <>
                      <span aria-hidden="true" className="text-pink-300/70">·</span>
                      <span className="text-pink-200 font-semibold tabular-nums">
                        {formatCombinationCount(pack.learningUniverseCount)} pool
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-pink-300/70">·</span>
                  <span>Seed #{pack.seed.toString(36).toUpperCase().slice(0, 6)}</span>
                </div>
                <h2 className="font-display text-lg font-bold mt-1.5">
                  {pack.bookTitle} — {pack.interiorCount} Interior Prompts + 2 Covers
                </h2>
                {counts && (
                  <p className="text-[11px] text-pink-100/90 mt-0.5 font-mono tabular-nums">
                    {[
                      counts.story > 0 ? `${counts.story} Story / Devotional` : null,
                      counts.cutout > 0 ? `${counts.cutout} Cutout` : null,
                      counts.coloring > 0 ? `${counts.coloring} Coloring` : null,
                      counts.cutAndColor > 0 ? `${counts.cutAndColor} Cut & Color` : null,
                      counts.activity > 0 ? `${counts.activity} Activity / Planner` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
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
                  counts && counts.story > 0 ? ['story', `Story (${counts.story})`] : null,
                  counts && counts.cutout > 0 ? ['cutout', `Cutout (${counts.cutout})`] : null,
                  counts && counts.coloring > 0 ? ['coloring', `Coloring (${counts.coloring})`] : null,
                  counts && counts.cutAndColor > 0
                    ? ['cutout_and_color', `Cut & Color (${counts.cutAndColor})`]
                    : null,
                  counts && counts.activity > 0 ? ['activity', `Activity / Planner (${counts.activity})`] : null,
                ].filter((x): x is [ActivityFilter, string] => x !== null)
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
                <div key={rowKey} className="p-4 flex flex-col md:flex-row md:items-start gap-3 hover:bg-gradient-to-r hover:from-blue-50/40 hover:to-pink-50/40 transition-colors">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold uppercase tracking-wider ${badgeStyle(item.activityType)}`}
                      >
                        {item.role === 'interior' ? `p.${item.index} · ` : ''}
                        {item.badgeLabel}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.themeLabel}</span>
                      {item.verseRef && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono text-[10px] font-semibold">
                          {item.verseRef}
                        </span>
                      )}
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
