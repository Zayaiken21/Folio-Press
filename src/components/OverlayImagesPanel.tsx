import { ArrowDown, ArrowUp, Copy, ImagePlus, Trash2 } from 'lucide-react';
import type { OverlayImageItem } from '../lib/kdpSpecs';
import { InfoTip } from './InfoTip';

interface OverlayImagesPanelProps {
  title: string;
  tipTitle: string;
  tipDescription: string;
  items: OverlayImageItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<OverlayImageItem>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onReorder: (id: string, dir: 'up' | 'down') => void;
  compact?: boolean;
}

const BORDER_OPTIONS: Array<{ id: NonNullable<OverlayImageItem['borderStyle']>; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'white', label: 'White' },
  { id: 'gold', label: 'Gold' },
  { id: 'ink', label: 'Ink' },
];

export function OverlayImagesPanel({
  title,
  tipTitle,
  tipDescription,
  items,
  selectedId,
  onSelect,
  onAdd,
  onUpdate,
  onRemove,
  onDuplicate,
  onReorder,
  compact = false,
}: OverlayImagesPanelProps) {
  const selected = items.find((i) => i.id === selectedId) ?? items[items.length - 1] ?? null;

  return (
    <div className={`space-y-2 ${compact ? '' : 'bg-slate-50/90 border border-slate-200 rounded-md p-2.5'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold text-slate-800 truncate">{title}</span>
          <InfoTip title={tipTitle} description={tipDescription} />
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded whitespace-nowrap shrink-0"
        >
          <ImagePlus className="w-3 h-3" aria-hidden="true" />
          Add Image
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-[10.5px] text-slate-500 leading-snug">
          Add logos, badges, stamps, stickers, or companion photos. Every photo is automatically upgraded for crisp print quality.
        </p>
      ) : (
        <>
          {/* Thumbnail Layer Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {items.map((item, idx) => {
              const active = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={`Layer ${idx + 1} — click to edit`}
                  className={`relative w-10 h-10 rounded overflow-hidden shrink-0 border-2 transition-all bg-white ${
                    active
                      ? 'border-indigo-700 ring-2 ring-indigo-200'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={item.url}
                    alt={item.alt || `Accent image ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 px-1 text-[8px] font-mono font-bold bg-slate-900/75 text-white leading-tight">
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Overlay Controls */}
          {selected && (
            <div className="bg-white border border-slate-200 rounded-md p-2.5 space-y-2 text-[10.5px]">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                <span className="font-semibold text-slate-700 truncate">
                  {selected.alt || `Extra Image #${items.indexOf(selected) + 1}`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Send backward"
                    onClick={() => onReorder(selected.id, 'down')}
                    className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                  >
                    <ArrowDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Bring forward"
                    onClick={() => onReorder(selected.id, 'up')}
                    className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                  >
                    <ArrowUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate image"
                    onClick={() => onDuplicate(selected.id)}
                    className="p-1 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    title="Remove image"
                    onClick={() => onRemove(selected.id)}
                    className="p-1 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                <label className="block">
                  <span className="flex justify-between text-slate-600 mb-0.5">
                    <span>Size</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.widthPct)}%</span>
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={85}
                    value={selected.widthPct}
                    onChange={(e) => onUpdate(selected.id, { widthPct: Number(e.target.value) })}
                    className="w-full accent-indigo-700"
                  />
                </label>

                <label className="block">
                  <span className="flex justify-between text-slate-600 mb-0.5">
                    <span>Tilt</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.rotation)}°</span>
                  </span>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={selected.rotation}
                    onChange={(e) => onUpdate(selected.id, { rotation: Number(e.target.value) })}
                    className="w-full accent-indigo-700"
                  />
                </label>

                <label className="block">
                  <span className="flex justify-between text-slate-600 mb-0.5">
                    <span>Opacity</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.opacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={Math.round(selected.opacity * 100)}
                    onChange={(e) =>
                      onUpdate(selected.id, { opacity: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-indigo-700"
                  />
                </label>

                <label className="block">
                  <span className="flex justify-between text-slate-600 mb-0.5">
                    <span>Roundness</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.radiusPct)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={selected.radiusPct}
                    onChange={(e) => onUpdate(selected.id, { radiusPct: Number(e.target.value) })}
                    className="w-full accent-indigo-700"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="inline-flex items-center rounded border border-slate-200 overflow-hidden">
                  {BORDER_OPTIONS.map((b) => {
                    const isActive = (selected.borderStyle ?? 'none') === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onUpdate(selected.id, { borderStyle: b.id })}
                        className={`px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          isActive
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-1.5 text-[10.5px] text-slate-700 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(selected.shadow)}
                    onChange={(e) => onUpdate(selected.id, { shadow: e.target.checked })}
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                  />
                  Soft shadow
                </label>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 text-[10px] text-slate-500">
                <label className="block">
                  <span className="flex justify-between mb-0.5">
                    <span>Left / Right</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.x)}%</span>
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={selected.x}
                    onChange={(e) => onUpdate(selected.id, { x: Number(e.target.value) })}
                    className="w-full accent-sky-600"
                  />
                </label>
                <label className="block">
                  <span className="flex justify-between mb-0.5">
                    <span>Top / Bottom</span>
                    <span className="font-mono tabular-nums">{Math.round(selected.y)}%</span>
                  </span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={selected.y}
                    onChange={(e) => onUpdate(selected.id, { y: Number(e.target.value) })}
                    className="w-full accent-sky-600"
                  />
                </label>
              </div>
              <p className="text-[9.5px] text-slate-400">
                Tip: Drag directly on the canvas to place it anywhere.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
