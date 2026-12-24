import {
  GUTTER_TABLE,
  PAPER_SPECS,
  computeKdpMetrics,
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
  const pbMetrics = computeKdpMetrics(
    { ...config, binding: 'paperback' },
    renderedPageCount
  );
  const hcMetrics = computeKdpMetrics(
    {
      ...config,
      binding: 'hardcover',
      targetPageCount: Math.max(config.targetPageCount, 75),
      paperType:
        config.paperType === 'standard_color' ? 'premium_color' : config.paperType,
    },
    renderedPageCount
  );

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
              onClick={() =>
                onUpdateConfig({
                  binding: mode,
                  targetPageCount:
                    mode === 'hardcover'
                      ? Math.max(config.targetPageCount, 75)
                      : config.targetPageCount,
                  paperType:
                    mode === 'hardcover' && config.paperType === 'standard_color'
                      ? 'premium_color'
                      : config.paperType,
                })
              }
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

        <div className="bg-white border border-slate-200 rounded-md p-6 md:p-8">
          <div
            style={{
              aspectRatio: `${metrics.coverWrapWidth} / ${metrics.coverWrapHeight}`,
            }}
            className="w-full max-w-4xl mx-auto relative bleed-hatch border border-red-400 flex"
          >
            <div style={{ width: `${wrapPct}%` }} className="shrink-0" />

            <div
              style={{
                width: `${panelPct}%`,
                marginTop: `${heightWrapPct}%`,
                marginBottom: `${heightWrapPct}%`,
              }}
              className="bg-white border border-dashed border-sky-600 flex flex-col items-center justify-center p-3 text-center"
            >
              <span className="text-xs font-semibold text-slate-800">Back Cover</span>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums mt-1">
                {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
              </span>
              {overhangPct > 0 && (
                <span className="font-mono text-[9px] text-slate-400 mt-1">
                  +0.125&quot; overhang
                </span>
              )}
            </div>

            {hingePct > 0 && (
              <div
                style={{
                  width: `${hingePct}%`,
                  marginTop: `${heightWrapPct}%`,
                  marginBottom: `${heightWrapPct}%`,
                }}
                className="bg-amber-50 border-y border-dashed border-amber-500"
              />
            )}

            <div
              style={{
                width: `${Math.max(spinePct, 2)}%`,
                marginTop: `${heightWrapPct}%`,
                marginBottom: `${heightWrapPct}%`,
              }}
              className="bg-blue-50 border-y border-x border-blue-700/60 flex items-center justify-center overflow-hidden"
            >
              <span className="-rotate-90 font-mono text-[9px] font-semibold text-blue-800 whitespace-nowrap tabular-nums">
                {metrics.spineWidth >= 0.35 ? `${metrics.spineWidth.toFixed(3)}"` : ''}
              </span>
            </div>

            {hingePct > 0 && (
              <div
                style={{
                  width: `${hingePct}%`,
                  marginTop: `${heightWrapPct}%`,
                  marginBottom: `${heightWrapPct}%`,
                }}
                className="bg-amber-50 border-y border-dashed border-amber-500"
              />
            )}

            <div
              style={{
                width: `${panelPct}%`,
                marginTop: `${heightWrapPct}%`,
                marginBottom: `${heightWrapPct}%`,
              }}
              className="bg-white border border-dashed border-sky-600 flex flex-col items-center justify-center p-3 text-center"
            >
              <span className="text-xs font-semibold text-slate-800">Front Cover</span>
              <span className="font-mono text-[10px] text-slate-500 tabular-nums mt-1">
                {metrics.trimWidth.toFixed(2)} × {metrics.trimHeight.toFixed(2)}&quot;
              </span>
              <span className="text-[10px] text-slate-400 mt-1 truncate max-w-full">
                {config.title}
              </span>
            </div>

            <div style={{ width: `${wrapPct}%` }} className="shrink-0" />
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
                  <td className="py-2.5 px-4 font-sans text-slate-700">Min / Max Pages</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">24 – {PAPER_SPECS[config.paperType].maxPaperbackPages}</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">75 – 550</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-sans text-slate-700">Cutout Area</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{pbMetrics.tearOutFrameWidth.toFixed(2)} × {pbMetrics.tearOutFrameHeight.toFixed(2)}&quot;</td>
                  <td className="py-2.5 px-4 text-right text-slate-900">{hcMetrics.tearOutFrameWidth.toFixed(2)} × {hcMetrics.tearOutFrameHeight.toFixed(2)}&quot;</td>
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
                  <th className="text-right py-2.5 px-4 font-semibold">With +{config.tearOutClearance.toFixed(2)}&quot; Cut</th>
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
                      <td className="py-2.5 px-4 text-right">
                        {(row.gutter + (config.formatType === 'kids_cutout' ? config.tearOutClearance : 0)).toFixed(3)}&quot;
                      </td>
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
