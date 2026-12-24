import {
  GUTTER_TABLE,
  computeKdpMetrics,
  getAvailablePapers,
  getAvailableTrims,
  getMaxPages,
  getMinPages,
  getTrimPreset,
  type BookConfig,
  type KdpMetrics,
} from '../lib/kdpSpecs';
import { InfoTip } from './InfoTip';

interface CoverAndSpecsViewProps {
  config: BookConfig;
  metrics: KdpMetrics;
  renderedPageCount: number;
  onUpdateConfig: (patch: Partial<BookConfig>) => void;
}

export function CoverAndSpecsView({
  config,
  metrics,
  renderedPageCount,
  onUpdateConfig,
}: CoverAndSpecsViewProps) {
  const isCutoutMode = config.formatType === 'kids_cutout';

  const pbTrims = getAvailableTrims('paperback');
  const pbTrimId = pbTrims.some((t) => t.id === config.trimId) ? config.trimId : '8.5x11';
  const pbPapers = getAvailablePapers('paperback', pbTrimId);
  const pbPaper = pbPapers.includes(config.paperType) ? config.paperType : pbPapers[0];
  const pbMin = getMinPages('paperback', pbPaper);
  const pbMax = getMaxPages('paperback', pbPaper, pbTrimId, config.customTrimWidth, config.customTrimHeight);
  const pbMetrics = computeKdpMetrics(
    {
      ...config,
      binding: 'paperback',
      trimId: pbTrimId,
      paperType: pbPaper,
      targetPageCount: Math.min(pbMax, Math.max(pbMin, config.targetPageCount)),
    },
    renderedPageCount
  );

  const hcTrims = getAvailableTrims('hardcover');
  const hcTrimId = hcTrims.some((t) => t.id === config.trimId)
    ? config.trimId
    : config.trimId === '8.5x11' || config.trimId === '8x10' || config.trimId === '8.27x11.69' || config.trimId === 'custom'
    ? '8.25x11'
    : config.trimId === '8.5x8.5' || config.trimId === '8.25x8.25' || config.trimId === '7.5x9.25' || config.trimId === '7.44x9.69'
    ? '7x10'
    : config.trimId === '5x8' || config.trimId === '5.06x7.81' || config.trimId === '5.25x8'
    ? '5.5x8.5'
    : '6x9';
  const hcPapers = getAvailablePapers('hardcover', hcTrimId);
  const hcPaper = hcPapers.includes(config.paperType)
    ? config.paperType
    : config.paperType === 'standard_color'
    ? 'premium_color'
    : 'white_bw';
  const hcMin = getMinPages('hardcover', hcPaper);
  const hcMax = getMaxPages('hardcover', hcPaper, hcTrimId);
  const hcMetrics = computeKdpMetrics(
    {
      ...config,
      binding: 'hardcover',
      trimId: hcTrimId,
      paperType: hcPaper,
      targetPageCount: Math.min(hcMax, Math.max(hcMin, config.targetPageCount)),
    },
    renderedPageCount
  );

  const handleSwitchBinding = (mode: 'paperback' | 'hardcover') => {
    if (mode === config.binding) return;
    if (mode === 'hardcover') {
      onUpdateConfig({
        binding: 'hardcover',
        trimId: hcTrimId,
        paperType: hcPaper,
        targetPageCount: Math.min(hcMax, Math.max(hcMin, config.targetPageCount)),
      });
    } else {
      onUpdateConfig({
        binding: 'paperback',
        trimId: pbTrimId,
        paperType: pbPaper,
        targetPageCount: Math.min(pbMax, Math.max(pbMin, config.targetPageCount)),
      });
    }
  };

  const totalW = metrics.coverWrapWidth;
  const wrapPct = (metrics.coverBleedOrWrap / totalW) * 100;
  const hingePct = (metrics.hingeWidth / totalW) * 100;
  const overhangPct = (metrics.boardOverhang / totalW) * 100;
  const panelPct = ((metrics.trimWidth + metrics.boardOverhang) / totalW) * 100;
  const spinePct = (metrics.spineWidth / totalW) * 100;
  const heightWrapPct = (metrics.coverBleedOrWrap / metrics.coverWrapHeight) * 100;

  return (
    <main className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-10">
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center">
            Cover Wrap &amp; KDP Spec Sheet
            <InfoTip
              title="What is a Cover Wrap?"
              description="Amazon KDP prints your back cover, spine, and front cover as one flat image wrapped around the book. Hardcover adds extra folding flap space (0.591 in) and hinge creases."
            />
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl leading-relaxed">
            Auto-calculated for your{' '}
            <strong className="font-semibold text-slate-900">{metrics.pageCount}-page</strong>{' '}
            {config.binding === 'hardcover' ? 'Hardcover Case Laminate' : 'Paperback'} ·{' '}
            <span className="capitalize">{config.coverFinish}</span> finish ·{' '}
            {config.readingDirection === 'ltr' ? 'Left-to-Right' : 'Right-to-Left'}.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md shrink-0">
          {(['paperback', 'hardcover'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => handleSwitchBinding(mode)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                config.binding === mode
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode === 'paperback' ? 'Paperback' : 'Hardcover'}
            </button>
          ))}
        </div>
      </div>

      {/* Live Cover Wrap Blueprint */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 flex items-center">
            Full Cover Wrap Dimensions
            <InfoTip
              title="Exact Cover Canvas Size"
              description="Make your cover artwork exactly this total width and height in inches so KDP accepts it without stretching or cutting off titles."
            />
          </h2>
          <p className="font-mono text-xs text-slate-700 tabular-nums">
            {metrics.coverWrapWidth.toFixed(3)} × {metrics.coverWrapHeight.toFixed(3)} in
            {' · '}
            Spine: {metrics.spineWidth.toFixed(3)} in
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-6 md:p-8 overflow-x-auto">
          <div
            style={{
              aspectRatio: `${metrics.coverWrapWidth} / ${metrics.coverWrapHeight}`,
            }}
            className="w-full max-w-4xl mx-auto relative bleed-hatch border border-red-400 overflow-hidden"
          >
            <div
              style={{
                top: `${heightWrapPct}%`,
                bottom: `${heightWrapPct}%`,
                left: `${wrapPct}%`,
                right: `${wrapPct}%`,
              }}
              className="absolute flex"
            >
              <div
                style={{ width: `${(panelPct / (100 - wrapPct * 2)) * 100}%` }}
                className="min-w-0 bg-white border border-dashed border-sky-600 flex flex-col items-center justify-center p-2 md:p-3 text-center overflow-hidden"
              >
                <span className="text-[11px] md:text-xs font-semibold text-slate-800 truncate max-w-full">
                  Back Cover
                </span>
                <span className="font-mono text-[9px] md:text-[10px] text-slate-500 tabular-nums mt-1">
                  {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
                </span>
                {overhangPct > 0 && (
                  <span className="font-mono text-[8px] md:text-[9px] text-slate-400 mt-1">
                    +0.125&quot; overhang
                  </span>
                )}
              </div>

              {hingePct > 0 && (
                <div
                  style={{ width: `${(hingePct / (100 - wrapPct * 2)) * 100}%` }}
                  className="bg-amber-50 border-y border-dashed border-amber-500 shrink-0"
                />
              )}

              <div
                style={{ width: `${(spinePct / (100 - wrapPct * 2)) * 100}%` }}
                className="min-w-[4px] bg-blue-50 border-y border-x border-blue-700/60 flex items-center justify-center overflow-hidden shrink-0"
              >
                <span className="-rotate-90 font-mono text-[9px] font-semibold text-blue-800 whitespace-nowrap tabular-nums">
                  {metrics.spineWidth >= 0.45 ? `${metrics.spineWidth.toFixed(3)}"` : ''}
                </span>
              </div>

              {hingePct > 0 && (
                <div
                  style={{ width: `${(hingePct / (100 - wrapPct * 2)) * 100}%` }}
                  className="bg-amber-50 border-y border-dashed border-amber-500 shrink-0"
                />
              )}

              <div
                style={{ width: `${(panelPct / (100 - wrapPct * 2)) * 100}%` }}
                className="min-w-0 bg-white border border-dashed border-sky-600 flex flex-col items-center justify-center p-2 md:p-3 text-center overflow-hidden"
              >
                <span className="text-[11px] md:text-xs font-semibold text-slate-800 truncate max-w-full">
                  Front Cover
                </span>
                <span className="font-mono text-[9px] md:text-[10px] text-slate-500 tabular-nums mt-1">
                  {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
                </span>
                <span className="text-[9px] md:text-[10px] text-slate-400 mt-1 truncate max-w-full">
                  {config.title}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bleed-hatch border border-red-400 inline-block" />
              {config.binding === 'hardcover' ? 'Case wrap (0.591")' : 'Cover bleed (0.125")'}
              <InfoTip
                title={config.binding === 'hardcover' ? 'Case Laminate Wrap' : 'Cover Bleed'}
                description={
                  config.binding === 'hardcover'
                    ? 'Hardcover art folds 0.591 inches around the thick cardboard edges and is glued inside.'
                    : 'Paperback covers extend 0.125 inches past the edges so trimming leaves zero white slivers.'
                }
              />
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 bg-blue-50 border border-blue-700/60 inline-block" />
              Spine ({metrics.spineWidth.toFixed(3)}&quot;)
              <InfoTip
                title="Spine Width"
                description="Calculated by multiplying your page count by your paper's exact thickness per sheet. Hardcover adds 0.189 in for board thickness."
              />
            </span>
            {config.binding === 'hardcover' && (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 bg-amber-50 border border-amber-500 inline-block" />
                Hinge crease (0.394&quot;)
                <InfoTip
                  title="Hardcover Hinge Crease"
                  description="The flexible bend between the spine and cover boards. Keep text out of this strip so letters don't warp when opened."
                />
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Side-by-Side Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Paperback vs Hardcover Comparison
          </h2>
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left py-2.5 px-4 font-semibold">Spec</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Paperback</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Hardcover</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Trim Compared</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{getTrimPreset(pbTrimId).width} × {getTrimPreset(pbTrimId).height}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{getTrimPreset(hcTrimId).width} × {getTrimPreset(hcTrimId).height}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Min / Max Pages</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMin} – {pbMax}</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMin} – {hcMax}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Spine Text Rule</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">80+ pp</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">80+ pp</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">{isCutoutMode ? 'Cutout Area' : 'Live Safe Area'}</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">
                    {(isCutoutMode ? pbMetrics.tearOutFrameWidth : pbMetrics.safeWidth).toFixed(2)} × {(isCutoutMode ? pbMetrics.tearOutFrameHeight : pbMetrics.safeHeight).toFixed(2)}&quot;
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-900">
                    {(isCutoutMode ? hcMetrics.tearOutFrameWidth : hcMetrics.safeWidth).toFixed(2)} × {(isCutoutMode ? hcMetrics.tearOutFrameHeight : hcMetrics.safeHeight).toFixed(2)}&quot;
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Interior PDF</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.pdfWidth.toFixed(3)} × {pbMetrics.pdfHeight.toFixed(3)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.pdfWidth.toFixed(3)} × {hcMetrics.pdfHeight.toFixed(3)}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Spine Width</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.spineWidth.toFixed(3)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.spineWidth.toFixed(3)}&quot;</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Cover Wrap</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.coverWrapWidth.toFixed(2)} × {pbMetrics.coverWrapHeight.toFixed(2)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.coverWrapWidth.toFixed(2)} × {hcMetrics.coverWrapHeight.toFixed(2)}&quot;</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5 leading-relaxed">
            Paperback offers 16 standard trims (including A4) plus custom sizes (4–8.5&quot; × 6–11.69&quot;); Standard Color requires 72–600 pages (unavailable on A4). Hardcover Case Laminate is strictly limited to 5 trims (5.5×8.5, 6×9, 6.14×9.21, 7×10, 8.25×11) with White, Cream, or Premium Color paper.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center">
            Official KDP Inside Gutter Table
            <InfoTip
              title="Inside Gutter Rule"
              description="Amazon KDP sets the minimum space along the glued spine edge based strictly on your total page count so thick books stay readable when opened flat."
            />
          </h2>
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left py-2.5 px-4 font-semibold">Page Count</th>
                  <th className="text-right py-2.5 px-4 font-semibold">Min Gutter</th>
                  {isCutoutMode && (
                    <th className="text-right py-2.5 px-4 font-semibold">With +{config.tearOutClearance.toFixed(2)}&quot; Cut</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
                {GUTTER_TABLE.map((row) => {
                  const active = metrics.pageCount >= row.min && metrics.pageCount <= row.max;
                  return (
                    <tr
                      key={row.label}
                      className={active ? 'bg-blue-50 text-blue-900 font-semibold' : 'text-slate-800'}
                    >
                      <td className="py-2.5 px-4 font-sans">
                        {row.label}
                        {active ? ' (active)' : ''}
                      </td>
                      <td className="py-2.5 px-4 text-right">{row.gutter.toFixed(3)}&quot;</td>
                      {isCutoutMode && (
                        <td className="py-2.5 px-4 text-right">
                          {(row.gutter + config.tearOutClearance).toFixed(3)}&quot;
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
