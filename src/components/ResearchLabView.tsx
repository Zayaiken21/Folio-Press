import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Pin,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import type { BookConfig, KdpMetrics } from '../lib/kdpSpecs';
import {
  RESEARCH_NICHES,
  calculateKdpRoyalties,
  deriveIsLargeTrim,
  fetchOpenLibraryWorkDetails,
  fetchPublicCatalogResearch,
  generateKeywordOpportunities,
  generateSevenKdpKeywordBoxes,
  type OpenLibraryBookSample,
  type OpenLibraryWorkDetails,
  type PublicCatalogResearchResult,
  type ResearchNicheId,
} from '../lib/kdpResearch';

interface ResearchLabViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  pageCount: number;
  onNotify: (kind: 'success' | 'error', text: string) => void;
  onOpenPromptsForNiche: () => void;
}

function downloadTxt(filename: string, content: string) {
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

const fmtMoney = (n: number) => `$${n.toFixed(2)}`;

export function ResearchLabView({
  config,
  metrics,
  pageCount,
  onNotify,
  onOpenPromptsForNiche,
}: ResearchLabViewProps) {
  const defaultNiche: ResearchNicheId =
    config.formatType === 'kids_story'
      ? 'kids_story'
      : config.formatType === 'regular'
      ? 'jesus_faith'
      : 'cutout_color';

  const [nicheId, setNicheId] = useState<ResearchNicheId>(defaultNiche);
  const [topicSeed, setTopicSeed] = useState('');
  const [titleInput, setTitleInput] = useState(config.title || '');
  const [subtitleInput, setSubtitleInput] = useState(config.subtitle || '');
  const [pinnedPhrases, setPinnedPhrases] = useState<string[]>([]);
  const [kwSearch, setKwSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'Strong Opportunity' | 'Solid Niche'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Royalty simulator inputs (synced initially to active book metrics)
  const [simPages, setSimPages] = useState<number>(Math.max(24, pageCount || config.targetPageCount || 100));
  const [paperbackPrice, setPaperbackPrice] = useState<number>(12.99);
  const [hardcoverPrice, setHardcoverPrice] = useState<number>(19.99);
  const [ebookPrice, setEbookPrice] = useState<number>(3.99);
  const [ebookSizeMb, setEbookSizeMb] = useState<number>(4);
  const [incomeGoal, setIncomeGoal] = useState<number>(1000);

  // Free live Open Library catalog lookup
  const [liveQuery, setLiveQuery] = useState('jesus devotional journal');
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveData, setLiveData] = useState<PublicCatalogResearchResult | null>(null);

  // Selected competitor book detail modal
  const [selectedBook, setSelectedBook] = useState<OpenLibraryBookSample | null>(null);
  const [workDetails, setWorkDetails] = useState<OpenLibraryWorkDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [modalCoverFailed, setModalCoverFailed] = useState(false);

  useEffect(() => {
    if (!selectedBook) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBook(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedBook]);

  const activeNiche = RESEARCH_NICHES.find((n) => n.id === nicheId) ?? RESEARCH_NICHES[0];
  const isLargeTrim = deriveIsLargeTrim(config);

  const opportunities = useMemo(
    () => generateKeywordOpportunities(nicheId, topicSeed),
    [nicheId, topicSeed]
  );

  const filteredOpportunities = useMemo(() => {
    const q = kwSearch.trim().toLowerCase();
    return opportunities.filter((item) => {
      if (verdictFilter !== 'all' && item.verdict !== verdictFilter) return false;
      if (!q) return true;
      return item.phrase.toLowerCase().includes(q);
    });
  }, [opportunities, kwSearch, verdictFilter]);

  const backendBoxes = useMemo(
    () =>
      generateSevenKdpKeywordBoxes({
        title: titleInput || config.title,
        subtitle: subtitleInput || config.subtitle,
        nicheId,
        customTopic: topicSeed,
        pinnedPhrases,
      }),
    [titleInput, subtitleInput, config.title, config.subtitle, nicheId, topicSeed, pinnedPhrases]
  );

  const royalties = useMemo(
    () =>
      calculateKdpRoyalties({
        pageCount: simPages,
        isLargeTrim,
        paperType: config.paperType,
        paperbackPrice,
        hardcoverPrice,
        ebookPrice,
        ebookSizeMb,
        binding: config.binding,
      }),
    [simPages, isLargeTrim, config.paperType, config.binding, paperbackPrice, hardcoverPrice, ebookPrice, ebookSizeMb]
  );

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('success', `Copied ${label}.`);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      onNotify('error', 'Clipboard copy was blocked. Try downloading the report.');
    }
  };

  const togglePinPhrase = (phrase: string) => {
    setPinnedPhrases((prev) =>
      prev.includes(phrase) ? prev.filter((p) => p !== phrase) : [phrase, ...prev].slice(0, 12)
    );
  };

  const runLiveLookup = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? liveQuery).trim();
    if (!q) return;
    if (overrideQuery !== undefined) setLiveQuery(overrideQuery);
    setLiveLoading(true);
    setLiveError(null);
    try {
      const result = await fetchPublicCatalogResearch(q);
      setLiveData(result);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Public catalog lookup failed.');
    } finally {
      setLiveLoading(false);
    }
  };

  const openBookInspector = async (book: OpenLibraryBookSample) => {
    setSelectedBook(book);
    setModalCoverFailed(false);
    setWorkDetails(null);
    setDetailsError(null);
    if (!book.key) return;
    setDetailsLoading(true);
    try {
      const details = await fetchOpenLibraryWorkDetails(book.key);
      setWorkDetails(details);
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : 'Unable to load extended book synopsis.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const selectedBookRoyalties = useMemo(() => {
    if (!selectedBook) return null;
    const estPages = Math.max(24, Math.min(828, selectedBook.numberOfPagesMedian ?? simPages));
    return calculateKdpRoyalties({
      pageCount: estPages,
      isLargeTrim,
      paperType: config.paperType,
      paperbackPrice,
      hardcoverPrice,
      ebookPrice,
      ebookSizeMb,
      binding: config.binding,
    });
  }, [selectedBook, simPages, isLargeTrim, config.paperType, config.binding, paperbackPrice, hardcoverPrice, ebookPrice, ebookSizeMb]);

  const exportFullReport = () => {
    const lines = [
      `FOLIOPRESS KDP RESEARCH & ROYALTY REPORT`,
      `Niche: ${activeNiche.label}`,
      `Topic Seed: ${topicSeed || '(none)'}`,
      `Book Title Checked: ${titleInput || config.title}`,
      `Trim: ${metrics.trimWidth}×${metrics.trimHeight}" (${isLargeTrim ? 'Large' : 'Regular'}) · ${simPages} pp · Paper: ${config.paperType}`,
      ``,
      `== 7 AMAZON KDP BACKEND KEYWORD BOXES (<= 50 CHARS EACH) ==`,
      ...backendBoxes.map((b) => `Box ${b.boxNumber} (${b.charCount}/50): ${b.text}`),
      ``,
      `== TOP LONG-TAIL KEYWORD OPPORTUNITIES ==`,
      ...opportunities.map(
        (o) =>
          `${o.phrase} | Opp: ${o.opportunity} | Demand: ${o.demand} | Comp: ${o.competition} | ${o.verdict}`
      ),
      ``,
      `== ROYALTY BREAKDOWN (US MARKETPLACE) ==`,
      `Paperback @ ${fmtMoney(paperbackPrice)}: Print ${fmtMoney(royalties.paperbackPrintCost)} · Net ${fmtMoney(royalties.paperbackNetRoyalty)}/sale (${Math.round(royalties.paperbackRoyaltyRate * 100)}%)`,
      `Hardcover @ ${fmtMoney(hardcoverPrice)}: Print ${fmtMoney(royalties.hardcoverPrintCost)} · Net ${fmtMoney(royalties.hardcoverNetRoyalty)}/sale (60%)`,
      `Kindle eBook @ ${fmtMoney(ebookPrice)}: 70% Plan Net ${fmtMoney(royalties.ebook70NetRoyalty)} · 35% Plan Net ${fmtMoney(royalties.ebook35NetRoyalty)} (Best: ${royalties.recommendedEbookPlan})`,
      ``,
      `== WHAT SELLS ==`,
      ...activeNiche.whatSells.map((s) => `- ${s}`),
      ``,
      `== WHAT TO AVOID ==`,
      ...activeNiche.whatToAvoid.map((s) => `- ${s}`),
    ];
    downloadTxt(`kdp-research-${nicheId}.txt`, lines.join('\n'));
    onNotify('success', 'Downloaded KDP Research & Royalty Report (.txt).');
  };

  const dailyCopies = (net: number) =>
    net > 0 ? (incomeGoal / net / 30).toFixed(1) : '—';

  const verdictStyle = (verdict: string) => {
    if (verdict === 'Strong Opportunity')
      return 'bg-gradient-to-r from-blue-100 to-pink-100 text-indigo-950 border border-pink-300/80';
    if (verdict === 'Solid Niche') return 'bg-blue-50 text-blue-800 border border-blue-200';
    if (verdict === 'Too Broad') return 'bg-amber-50 text-amber-800 border border-amber-200';
    return 'bg-slate-100 text-slate-700 border border-slate-200';
  };

  return (
    <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-indigo-100 pb-6">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
            KDP Deep Research &amp; Royalty Lab
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            100% free, unlimited, zero-API-key market analyzer. Generate 7-box Amazon KDP backend keywords, inspect real Open Library catalog demand, and calculate Paperback, Hardcover &amp; Kindle eBook royalties.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPromptsForNiche}
            className="px-3.5 py-2 text-xs font-semibold text-indigo-900 bg-white border border-indigo-200 hover:border-pink-300 hover:bg-pink-50/40 rounded-md transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 inline mr-1.5 text-pink-600" aria-hidden="true" />
            Open Prompt Pack
          </button>
          <button
            type="button"
            onClick={exportFullReport}
            className="fp-glow-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-md whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Report .txt
          </button>
        </div>
      </div>

      {/* Niche Intelligence Selector */}
      <section className="fp-3d-card bg-white/95 backdrop-blur-sm border border-indigo-100 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">1. Choose Niche &amp; Topic Focus</h2>
            <p className="text-xs text-slate-500">
              Modeled buyer-intent profiles paired with your live book setup ({metrics.trimWidth}×{metrics.trimHeight}&quot; · {config.binding}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={nicheId}
              onChange={(e) => {
                const next = e.target.value as ResearchNicheId;
                setNicheId(next);
                const found = RESEARCH_NICHES.find((n) => n.id === next);
                if (found) setLiveQuery(found.seedKeywords[0]);
              }}
              aria-label="Research niche"
              className="h-9 px-3 text-xs font-semibold text-slate-900 bg-white border border-indigo-200 rounded-md focus:outline-none focus:ring-2 focus:ring-pink-400"
            >
              {RESEARCH_NICHES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={topicSeed}
              onChange={(e) => setTopicSeed(e.target.value)}
              placeholder="Optional sub-topic (e.g. psalms, church retreat)"
              className="h-9 w-64 max-w-full px-3 text-xs text-slate-900 bg-white border border-indigo-200 rounded-md focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>
        </div>

        {/* Niche Snapshot Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {[
            { label: 'Demand', value: activeNiche.demandLevel },
            { label: 'Competition', value: activeNiche.competitionLevel },
            { label: 'Best Trim & Length', value: `${activeNiche.recommendedTrim} · ${activeNiche.recommendedPages}` },
            { label: 'Sweet-Spot Price', value: `${activeNiche.sweetSpotPrintPrice} print · ${activeNiche.sweetSpotEbookPrice} eBook` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg bg-gradient-to-br from-indigo-50/70 to-pink-50/50 border border-indigo-100 px-3.5 py-2.5">
              <p className="text-[10.5px] font-medium text-slate-500">{stat.label}</p>
              <p className="text-xs font-bold text-slate-900 mt-0.5 tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* What Sells vs What to Avoid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3.5 space-y-2">
            <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              What Sells in {activeNiche.label}
            </p>
            <ul className="space-y-1 text-xs text-emerald-950/90 leading-relaxed">
              {activeNiche.whatSells.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-3.5 space-y-2">
            <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              What to Avoid (Low Sales / Bad Reviews)
            </p>
            <ul className="space-y-1 text-xs text-amber-950/90 leading-relaxed">
              {activeNiche.whatToAvoid.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Paperback + Hardcover + Kindle eBook Royalty Calculator */}
      <section className="fp-glow-panel text-white rounded-xl p-5 md:p-6 space-y-5 border border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-pink-300" aria-hidden="true" />
              2. Amazon KDP Royalty &amp; Profit Calculator (Print + eBook)
            </h2>
            <p className="text-xs text-blue-100/80 mt-0.5">
              Exact US KDP print cost formulas · {metrics.trimWidth}×{metrics.trimHeight}&quot; ({isLargeTrim ? 'Large Trim' : 'Regular Trim'}) · Paper: {config.paperType.replace('_', ' ')}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-blue-100/80">Monthly Goal:</span>
            <select
              value={incomeGoal}
              onChange={(e) => setIncomeGoal(Number(e.target.value))}
              className="h-8 px-2 rounded bg-white/15 border border-white/25 text-white font-mono text-xs"
            >
              {[500, 1000, 2500, 5000, 10000].map((val) => (
                <option key={val} value={val} className="text-slate-900">
                  ${val.toLocaleString()}/mo
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="space-y-1 text-[11px] text-blue-100">
            <span className="font-medium">Interior Pages</span>
            <input
              type="number"
              min={24}
              max={828}
              value={simPages}
              onChange={(e) => setSimPages(Math.max(24, Math.min(828, Number(e.target.value) || 24)))}
              className="w-full h-9 px-2.5 rounded bg-white/12 border border-white/25 text-white font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-blue-100">
            <span className="font-medium">Paperback Price ($)</span>
            <input
              type="number"
              min={1}
              max={250}
              step={0.5}
              value={paperbackPrice}
              onChange={(e) => setPaperbackPrice(Math.max(0.99, Number(e.target.value) || 9.99))}
              className="w-full h-9 px-2.5 rounded bg-white/12 border border-white/25 text-white font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-blue-100">
            <span className="font-medium">Hardcover Price ($)</span>
            <input
              type="number"
              min={1}
              max={250}
              step={0.5}
              value={hardcoverPrice}
              onChange={(e) => setHardcoverPrice(Math.max(0.99, Number(e.target.value) || 19.99))}
              className="w-full h-9 px-2.5 rounded bg-white/12 border border-white/25 text-white font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-blue-100">
            <span className="font-medium">Kindle eBook Price ($)</span>
            <input
              type="number"
              min={0.99}
              max={200}
              step={0.5}
              value={ebookPrice}
              onChange={(e) => setEbookPrice(Math.max(0.99, Number(e.target.value) || 2.99))}
              className="w-full h-9 px-2.5 rounded bg-white/12 border border-white/25 text-white font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-blue-100">
            <span className="font-medium">eBook File Size (MB)</span>
            <input
              type="number"
              min={0.1}
              max={200}
              step={0.5}
              value={ebookSizeMb}
              onChange={(e) => setEbookSizeMb(Math.max(0.1, Number(e.target.value) || 1))}
              className="w-full h-9 px-2.5 rounded bg-white/12 border border-white/25 text-white font-mono tabular-nums"
            />
          </label>
        </div>

        {/* Live Royalty Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-lg bg-white/10 border border-white/15 p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-blue-200">
              Paperback ({Math.round(royalties.paperbackRoyaltyRate * 100)}% US Royalty)
            </p>
            <p className={`font-display text-2xl font-bold tabular-nums ${royalties.paperbackNetRoyalty >= 0 ? 'text-white' : 'text-rose-300'}`}>
              {fmtMoney(royalties.paperbackNetRoyalty)} <span className="text-xs font-normal text-blue-200">/ sale</span>
            </p>
            <p className="text-[11px] font-mono text-blue-100/80 tabular-nums">
              Print: {fmtMoney(royalties.paperbackPrintCost)} · Min price: {fmtMoney(royalties.paperbackMinPrice)}
            </p>
            <p className="text-[11px] text-pink-200 tabular-nums">
              Need {dailyCopies(royalties.paperbackNetRoyalty)} sales/day for ${incomeGoal.toLocaleString()}/mo
            </p>
          </div>

          <div className="rounded-lg bg-white/10 border border-white/15 p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-blue-200">Hardcover (60% Royalty)</p>
            <p className={`font-display text-2xl font-bold tabular-nums ${royalties.hardcoverNetRoyalty >= 0 ? 'text-white' : 'text-rose-300'}`}>
              {fmtMoney(royalties.hardcoverNetRoyalty)} <span className="text-xs font-normal text-blue-200">/ sale</span>
            </p>
            <p className="text-[11px] font-mono text-blue-100/80 tabular-nums">
              Print: {fmtMoney(royalties.hardcoverPrintCost)} · Min price: {fmtMoney(royalties.hardcoverMinPrice)}
            </p>
            <p className="text-[11px] text-pink-200 tabular-nums">
              Need {dailyCopies(royalties.hardcoverNetRoyalty)} sales/day for ${incomeGoal.toLocaleString()}/mo
            </p>
          </div>

          <div className="rounded-lg bg-white/10 border border-pink-300/35 p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-pink-200">
              Kindle eBook (Best: {royalties.recommendedEbookPlan} Plan)
            </p>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              {fmtMoney(royalties.bestEbookNetRoyalty)} <span className="text-xs font-normal text-blue-200">/ sale</span>
            </p>
            <p className="text-[11px] font-mono text-blue-100/80 tabular-nums">
              70% net: {royalties.ebook70Eligible ? fmtMoney(royalties.ebook70NetRoyalty) : 'Needs $2.99–$9.99'} · 35% net: {fmtMoney(royalties.ebook35NetRoyalty)}
            </p>
            <p className="text-[11px] text-pink-200 tabular-nums">
              Delivery fee: {fmtMoney(royalties.ebook70DeliveryFee)} · Need {dailyCopies(royalties.bestEbookNetRoyalty)} sales/day
            </p>
          </div>
        </div>
      </section>

      {/* 7-Box Amazon KDP Backend Keyword Generator */}
      <section className="fp-3d-card bg-white/95 backdrop-blur-sm border border-indigo-100 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              3. Exact 7-Box Amazon KDP Backend Keywords (≤ 50 chars each)
            </h2>
            <p className="text-xs text-slate-500">
              Zero repeated words, strips words already in your title/subtitle, zero fluff or banned terms.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                'all-boxes',
                backendBoxes.map((b) => `Box ${b.boxNumber}: ${b.text}`).join('\n'),
                'all 7 KDP keyword boxes'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-md whitespace-nowrap shrink-0"
          >
            {copiedKey === 'all-boxes' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            Copy All 7 Boxes
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Your book title (deduplicated automatically)"
            className="h-9 px-3 text-xs bg-white border border-indigo-200 rounded-md"
          />
          <input
            type="text"
            value={subtitleInput}
            onChange={(e) => setSubtitleInput(e.target.value)}
            placeholder="Optional subtitle (deduplicated automatically)"
            className="h-9 px-3 text-xs bg-white border border-indigo-200 rounded-md"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {backendBoxes.map((box) => (
            <div
              key={box.boxNumber}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-indigo-100 bg-indigo-50/35"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>Box {box.boxNumber}</span>
                  <span className={box.charCount <= 50 ? 'text-emerald-700 font-semibold tabular-nums' : 'text-rose-700 font-semibold tabular-nums'}>
                    {box.charCount}/50
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-900 truncate mt-0.5">{box.text}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(`box-${box.boxNumber}`, box.text, `Keyword Box ${box.boxNumber}`)}
                className="p-1.5 rounded border border-slate-200 bg-white hover:bg-pink-50 text-slate-600 shrink-0"
                aria-label={`Copy Box ${box.boxNumber}`}
              >
                {copiedKey === `box-${box.boxNumber}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Long-Tail Keyword Explorer */}
      <section className="fp-3d-card bg-white/95 backdrop-blur-sm border border-indigo-100 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-700" aria-hidden="true" />
              4. Long-Tail Buyer Keyword Explorer ({filteredOpportunities.length})
            </h2>
            <p className="text-xs text-slate-500">
              Modeled opportunity scores based on specificity &amp; niche competition. Pin phrases to prioritize them in your 7 KDP boxes above.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'Strong Opportunity', 'Solid Niche'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVerdictFilter(v)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded border whitespace-nowrap ${
                  verdictFilter === v
                    ? 'bg-indigo-900 border-indigo-900 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {v === 'all' ? 'All' : v}
              </button>
            ))}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={kwSearch}
                onChange={(e) => setKwSearch(e.target.value)}
                placeholder="Filter phrases..."
                className="h-8 pl-8 pr-2.5 text-xs bg-white border border-slate-200 rounded-md w-44"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-indigo-50 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-indigo-50/95 text-slate-600 font-semibold border-b border-indigo-100">
              <tr>
                <th className="py-2 px-3">Keyword Phrase</th>
                <th className="py-2 px-2 text-right tabular-nums">Opp</th>
                <th className="py-2 px-2 text-right tabular-nums">Demand</th>
                <th className="py-2 px-2 text-right tabular-nums">Comp</th>
                <th className="py-2 px-3">Verdict</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {filteredOpportunities.map((item) => {
                const pinned = pinnedPhrases.includes(item.phrase);
                return (
                  <tr key={item.phrase} className="hover:bg-pink-50/35 transition-colors">
                    <td className="py-2 px-3 font-medium text-slate-900">{item.phrase}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-blue-700 tabular-nums">{item.opportunity}</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-600 tabular-nums">{item.demand}</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-600 tabular-nums">{item.competition}</td>
                    <td className="py-2 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${verdictStyle(item.verdict)}`}>
                        {item.verdict}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => togglePinPhrase(item.phrase)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-semibold border mr-1 ${
                          pinned
                            ? 'bg-pink-600 border-pink-600 text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-pink-300'
                        }`}
                      >
                        <Pin className="w-3 h-3" aria-hidden="true" />
                        {pinned ? 'Pinned' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(`kw-${item.phrase}`, item.phrase, `"${item.phrase}"`)}
                        className="inline-flex items-center p-1 rounded border border-slate-200 bg-white hover:bg-indigo-50 text-slate-600"
                        aria-label={`Copy ${item.phrase}`}
                      >
                        {copiedKey === `kw-${item.phrase}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Free Live Public Catalog Analyzer (Open Library — Zero API Key) */}
      <section className="fp-3d-card bg-white/95 backdrop-blur-sm border border-indigo-100 rounded-xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-pink-600" aria-hidden="true" />
              5. Free Live Public Catalog Research (Open Library)
            </h2>
            <p className="text-xs text-slate-500">
              Queries Open Library&apos;s free public catalog (no API key, no paywall) to see real published titles, recent releases, and recurring reader subjects.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={liveQuery}
              onChange={(e) => setLiveQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runLiveLookup()}
              placeholder="Search topic (e.g. prayer journal)"
              className="h-9 w-56 max-w-full px-3 text-xs bg-white border border-indigo-200 rounded-md"
            />
            <button
              type="button"
              onClick={() => runLiveLookup()}
              disabled={liveLoading}
              className="fp-glow-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md whitespace-nowrap shrink-0"
            >
              {liveLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              Analyze Live
            </button>
          </div>
        </div>

        {liveError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
            {liveError}
          </div>
        )}

        {liveData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2.5">
                <p className="text-[10.5px] text-slate-500">Published Matches</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{liveData.numFound.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2.5">
                <p className="text-[10.5px] text-slate-500">Recent Releases (Top 24)</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{liveData.recentCount}</p>
              </div>
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 px-3 py-2.5">
                <p className="text-[10.5px] text-slate-500">Avg Editions (Top 12)</p>
                <p className="text-base font-bold text-slate-900 tabular-nums">{liveData.avgEditions.toFixed(1)}</p>
              </div>
              <div className="rounded-lg border border-pink-200 bg-pink-50/40 px-3 py-2.5">
                <p className="text-[10.5px] text-slate-500">Catalog Signal</p>
                <p className="text-base font-bold text-indigo-950">{liveData.competitionSignal}</p>
              </div>
            </div>

            {liveData.topSubjects.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-slate-700 mb-1.5">
                  Trending Reader Subjects (click any tag to search it in Keyword Explorer):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {liveData.topSubjects.map((s) => (
                    <button
                      key={s.tag}
                      type="button"
                      onClick={() => setTopicSeed(s.tag)}
                      className="px-2 py-0.5 text-[11px] rounded border border-indigo-200 bg-white hover:bg-pink-50 text-slate-700 transition-colors"
                    >
                      {s.tag} ({s.count})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {liveData.samples.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-600">
                  Click any book title below to view full book data, cover, description, royalties &amp; direct links.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {liveData.samples.map((b, i) => (
                    <div
                      key={`${b.key ?? b.title}-${i}`}
                      className="rounded-lg border border-indigo-100 bg-white hover:border-pink-300 hover:shadow-md transition-all p-3 flex items-start gap-3"
                    >
                      {/* Cover thumbnail (with clean styled fallback) */}
                      <button
                        type="button"
                        onClick={() => openBookInspector(b)}
                        aria-label={`Inspect ${b.title}`}
                        className="w-12 h-16 rounded overflow-hidden border border-slate-200 bg-gradient-to-br from-indigo-900 via-blue-900 to-pink-800 shrink-0 flex items-center justify-center shadow-xs hover:scale-[1.03] transition-transform"
                      >
                        {b.coverId ? (
                          <img
                            src={`https://covers.openlibrary.org/b/id/${b.coverId}-S.jpg`}
                            alt={`Cover of ${b.title}`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <BookOpen className="w-4 h-4 text-pink-100" aria-hidden="true" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => openBookInspector(b)}
                          className="text-left text-xs font-bold text-indigo-950 hover:text-pink-700 hover:underline line-clamp-2 leading-snug transition-colors"
                        >
                          {b.title}
                        </button>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                          <button
                            type="button"
                            onClick={() => runLiveLookup(b.author)}
                            title={`Search more books by ${b.author}`}
                            className="hover:text-blue-700 hover:underline truncate max-w-[140px]"
                          >
                            {b.author}
                          </button>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{b.firstPublishYear ?? '—'}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono text-slate-500 tabular-nums">
                          <span>{b.editionCount} ed.</span>
                          {b.numberOfPagesMedian && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{b.numberOfPagesMedian} pp</span>
                            </>
                          )}
                          {b.ratingsAverage && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                                {b.ratingsAverage.toFixed(1)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Book Data & Competitor Intelligence Popup Modal */}
      {selectedBook &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedBook.title} book data`}
            onClick={() => setSelectedBook(null)}
            className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-white rounded-xl border border-indigo-200/80 shadow-2xl overflow-hidden my-auto max-h-[90dvh] flex flex-col"
            >
              {/* Header */}
              <div className="fp-glow-panel text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-[10.5px] font-mono text-pink-200 uppercase tracking-wider">
                    Live Book Data Inspector
                  </p>
                  <h3 className="font-display text-base sm:text-lg font-bold truncate">
                    {selectedBook.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  aria-label="Close book data popup"
                  className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
                <div className="flex flex-col sm:flex-row gap-5">
                  {/* Large Book Cover Preview */}
                  <div className="w-32 sm:w-40 aspect-[2/3] rounded-lg overflow-hidden border border-slate-200 bg-gradient-to-br from-indigo-950 via-blue-900 to-pink-800 shrink-0 mx-auto sm:mx-0 shadow-lg flex items-center justify-center">
                    {selectedBook.coverId && !modalCoverFailed ? (
                      <img
                        src={`https://covers.openlibrary.org/b/id/${selectedBook.coverId}-L.jpg`}
                        alt={`Cover of ${selectedBook.title}`}
                        referrerPolicy="no-referrer"
                        onError={() => setModalCoverFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="p-4 text-center text-white space-y-2">
                        <BookOpen className="w-8 h-8 text-pink-200 mx-auto" aria-hidden="true" />
                        <p className="text-[11px] font-semibold leading-tight line-clamp-4">
                          {selectedBook.title}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Metadata & Direct Links */}
                  <div className="flex-1 min-w-0 space-y-3.5">
                    <div>
                      <h4 className="font-display text-xl font-bold text-slate-900 leading-snug">
                        {selectedBook.title}
                      </h4>
                      <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>by</span>
                        {selectedBook.authors.map((a, idx) => (
                          <button
                            key={`${a}-${idx}`}
                            type="button"
                            onClick={() => {
                              setSelectedBook(null);
                              runLiveLookup(a);
                            }}
                            className="font-semibold text-blue-700 hover:text-pink-700 hover:underline"
                          >
                            {a}
                          </button>
                        ))}
                      </p>
                    </div>

                    {/* Key Book Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/45 px-3 py-2">
                        <p className="text-[10px] text-slate-500">First Published</p>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          {selectedBook.firstPublishYear ?? '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/45 px-3 py-2">
                        <p className="text-[10px] text-slate-500">Page Count (Median)</p>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          {selectedBook.numberOfPagesMedian ? `${selectedBook.numberOfPagesMedian} pp` : '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/45 px-3 py-2">
                        <p className="text-[10px] text-slate-500">Editions</p>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          {selectedBook.editionCount}
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2">
                        <p className="text-[10px] text-slate-500">Reader Rating</p>
                        <p className="text-sm font-bold text-amber-900 tabular-nums inline-flex items-center gap-1">
                          {selectedBook.ratingsAverage ? (
                            <>
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                              {selectedBook.ratingsAverage.toFixed(2)}
                              <span className="text-[10.5px] font-normal text-slate-500">
                                ({selectedBook.ratingsCount ?? 0})
                              </span>
                            </>
                          ) : (
                            'Unrated'
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-100 bg-slate-50 px-3 py-2">
                        <p className="text-[10px] text-slate-500">ISBN</p>
                        <p className="text-xs font-mono font-semibold text-slate-900 tabular-nums truncate">
                          {selectedBook.isbn ?? '—'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-100 bg-slate-50 px-3 py-2">
                        <p className="text-[10px] text-slate-500">Language</p>
                        <p className="text-xs font-semibold text-slate-900 uppercase">
                          {selectedBook.languages.length > 0 ? selectedBook.languages.join(', ') : '—'}
                        </p>
                      </div>
                    </div>

                    {selectedBook.publishers.length > 0 && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Publisher(s):</span>{' '}
                        {selectedBook.publishers.join(' · ')}
                      </p>
                    )}

                    {/* Direct Links to Open the Book */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={selectedBook.openLibraryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fp-glow-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Open Book on Open Library
                      </a>
                      <a
                        href={selectedBook.amazonSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-900 bg-indigo-50 hover:bg-pink-50 border border-indigo-200 rounded-md whitespace-nowrap transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Check on Amazon
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            'selected-book',
                            [
                              `Title: ${selectedBook.title}`,
                              `Author: ${selectedBook.authors.join(', ')}`,
                              `First Published: ${selectedBook.firstPublishYear ?? '—'}`,
                              `Pages: ${selectedBook.numberOfPagesMedian ?? '—'}`,
                              `Editions: ${selectedBook.editionCount}`,
                              `Rating: ${selectedBook.ratingsAverage ? `${selectedBook.ratingsAverage.toFixed(2)} (${selectedBook.ratingsCount ?? 0} ratings)` : 'Unrated'}`,
                              `ISBN: ${selectedBook.isbn ?? '—'}`,
                              `Open Library: ${selectedBook.openLibraryUrl}`,
                              `Subjects: ${(workDetails?.subjects.length ? workDetails.subjects : selectedBook.subjects).join(', ')}`,
                              workDetails?.description ? `\nSynopsis:\n${workDetails.description}` : '',
                            ].join('\n'),
                            `"${selectedBook.title}" data`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md whitespace-nowrap"
                      >
                        {copiedKey === 'selected-book' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        Copy Data
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Estimated Royalty Benchmark for this Book's Length */}
                {selectedBookRoyalties && (
                  <div className="rounded-lg border border-pink-200/80 bg-gradient-to-r from-indigo-50/70 to-pink-50/70 p-3.5">
                    <p className="text-[11px] font-bold text-indigo-950 mb-1.5">
                      Estimated KDP Royalty Benchmark ({selectedBook.numberOfPagesMedian ?? simPages} pp · using your prices)
                    </p>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-800">
                      <span>
                        Paperback @ {fmtMoney(paperbackPrice)}:{' '}
                        <strong className="text-indigo-900">{fmtMoney(selectedBookRoyalties.paperbackNetRoyalty)}/sale</strong>{' '}
                        <span className="text-slate-500">(print {fmtMoney(selectedBookRoyalties.paperbackPrintCost)})</span>
                      </span>
                      <span>
                        Kindle eBook @ {fmtMoney(ebookPrice)}:{' '}
                        <strong className="text-pink-700">{fmtMoney(selectedBookRoyalties.bestEbookNetRoyalty)}/sale</strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Synopsis / Description */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-900">Book Description / Synopsis</p>
                  {detailsLoading ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-pink-600" />
                      Loading full book synopsis from Open Library...
                    </div>
                  ) : detailsError ? (
                    <p className="text-xs text-rose-700">{detailsError}</p>
                  ) : workDetails?.description ? (
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {workDetails.description}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      No public synopsis is stored for this edition on Open Library yet. Click &ldquo;Check on Amazon&rdquo; or &ldquo;Open Book on Open Library&rdquo; above to read more.
                    </p>
                  )}
                  {workDetails?.firstSentence && (
                    <p className="text-xs text-slate-600 pt-1 italic">
                      <span className="font-semibold not-italic text-slate-800">Opening line:</span>{' '}
                      &ldquo;{workDetails.firstSentence}&rdquo;
                    </p>
                  )}
                </div>

                {/* Clickable Subjects / Reader Keywords */}
                {(workDetails?.subjects.length || selectedBook.subjects.length) > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-900">
                      Subjects &amp; Reader Keywords (click any tag to explore it)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(workDetails?.subjects.length ? workDetails.subjects : selectedBook.subjects).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setTopicSeed(tag.toLowerCase());
                            setSelectedBook(null);
                            onNotify('success', `Loaded "${tag}" into Keyword Explorer.`);
                          }}
                          className="px-2.5 py-1 text-[11px] rounded border border-indigo-200 bg-white hover:bg-pink-50 text-slate-700 transition-colors"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {workDetails && workDetails.links.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-900">Reference Links</p>
                    <div className="flex flex-wrap gap-2">
                      {workDetails.links.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-700 hover:text-pink-700 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          {link.title}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
