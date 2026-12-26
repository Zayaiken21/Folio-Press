import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Scissors, Sparkles, X } from 'lucide-react';
import {
  BOOK_FORMAT_PRESETS,
  getTrimPreset,
  type BindingType,
  type BookFormatType,
} from '../lib/kdpSpecs';

interface NewStoryModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (options: {
    title: string;
    author: string;
    formatType: BookFormatType;
    binding: BindingType;
    includeStarterPage: boolean;
  }) => void;
}

const FORMAT_ORDER: BookFormatType[] = ['kids_cutout', 'kids_story', 'regular'];

interface ViewportRect {
  top: number;
  height: number;
}

function readViewportRect(): ViewportRect {
  if (typeof window === 'undefined') return { top: 0, height: 0 };
  const vv = window.visualViewport;
  if (vv) {
    return {
      top: Math.max(0, Math.round(vv.offsetTop)),
      height: Math.max(220, Math.round(vv.height)),
    };
  }
  return {
    top: 0,
    height: Math.max(220, window.innerHeight),
  };
}

export function NewStoryModal({ open, onClose, onCreate }: NewStoryModalProps) {
  const [formatType, setFormatType] = useState<BookFormatType>('kids_cutout');
  const [binding, setBinding] = useState<BindingType>('paperback');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [includeStarterPage, setIncludeStarterPage] = useState(true);
  const [viewport, setViewport] = useState<ViewportRect>(() => readViewportRect());

  useEffect(() => {
    if (!open) return;

    const syncViewport = () => {
      setViewport(readViewportRect());
    };
    syncViewport();

    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', syncViewport);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', syncViewport);
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim() || `My ${BOOK_FORMAT_PRESETS[formatType].label}`,
      author: author.trim(),
      formatType,
      binding,
      includeStarterPage,
    });
    setTitle('');
    setAuthor('');
    onClose();
  };

  // Dynamic visualViewport rect with generous top/bottom breathing room so the
  // card always floats cleanly inside the screen edges on every device.
  const overlayStyle =
    viewport.height > 0
      ? {
          top: `${viewport.top}px`,
          height: `${viewport.height}px`,
          paddingTop: 'max(1.75rem, calc(env(safe-area-inset-top) + 1rem))',
          paddingBottom: 'max(1.75rem, calc(env(safe-area-inset-bottom) + 1rem))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }
      : undefined;

  const maxCardHeight =
    viewport.height > 540
      ? `${Math.round(viewport.height * 0.78)}px`
      : undefined;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start a New Book"
      style={overlayStyle}
      className="fixed left-0 right-0 z-[80] flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] overflow-hidden"
      onClick={onClose}
    >
      <div
        style={maxCardHeight ? { maxHeight: maxCardHeight } : undefined}
        className="w-full max-w-[440px] max-h-full flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold leading-tight text-slate-900">
              New Book
            </h2>
            <p className="text-[10.5px] text-slate-500 truncate">
              Fresh blank book saved privately on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 p-1 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-3.5 sm:px-4 py-2.5 sm:py-3 space-y-2.5 sm:space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-900">
                1. Pick your book style
              </label>
              <p className="text-[10px] text-slate-500 mb-1.5">
                Locked after creation so each book stays focused on its own format.
              </p>
              <div className="space-y-1.5">
                {FORMAT_ORDER.map((key) => {
                  const preset = BOOK_FORMAT_PRESETS[key];
                  const selected = formatType === key;
                  const defaultTrim = getTrimPreset(preset.defaults.trimId ?? '6x9');
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormatType(key)}
                      className={`w-full text-left px-2.5 py-1.5 sm:py-2 rounded-lg border transition-colors flex items-start gap-2 ${
                        selected
                          ? 'border-blue-700 bg-blue-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span
                        className={`mt-0.5 shrink-0 ${
                          selected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      >
                        {key === 'kids_cutout' && <Scissors className="w-3.5 h-3.5" />}
                        {key === 'kids_story' && <Sparkles className="w-3.5 h-3.5" />}
                        {key === 'regular' && <BookOpen className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11.5px] font-semibold text-slate-900 truncate">
                            {preset.label}
                          </p>
                          <span className="font-mono text-[9.5px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1 py-0.5 rounded whitespace-nowrap shrink-0">
                            {defaultTrim.label}
                          </span>
                        </div>
                        <p className="text-[10px] sm:text-[10.5px] text-slate-600 leading-tight line-clamp-1 mt-0.5">
                          {preset.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label
                  htmlFor="new-story-title"
                  className="block text-[11px] font-semibold text-slate-900 mb-1"
                >
                  2. Book Title
                </label>
                <input
                  id="new-story-title"
                  type="text"
                  placeholder={`My ${BOOK_FORMAT_PRESETS[formatType].shortLabel}`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-8 px-2.5 text-[16px] sm:text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="new-story-author"
                  className="block text-[11px] font-semibold text-slate-900 mb-1"
                >
                  Author (opt.)
                </label>
                <input
                  id="new-story-author"
                  type="text"
                  placeholder="Your name"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full h-8 px-2.5 text-[16px] sm:text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <span className="block text-[11px] font-semibold text-slate-900 mb-1">
                  3. Starting Edition
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-100 rounded-md">
                  {(['paperback', 'hardcover'] as BindingType[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBinding(mode)}
                      className={`py-1 text-[11px] font-semibold rounded transition-colors ${
                        binding === mode
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode === 'paperback' ? 'Paperback' : 'Hardcover'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={includeStarterPage}
                  onChange={(e) => setIncludeStarterPage(e.target.checked)}
                  className="w-3.5 h-3.5 shrink-0 accent-blue-700 rounded"
                />
                <span className="leading-tight">
                  <span className="font-medium text-slate-900">Include blank first page</span>
                  <span className="text-[10.5px] text-slate-500 ml-1">(Zero preset images)</span>
                </span>
              </label>
            </div>
          </div>

          <div className="shrink-0 px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 sm:flex-initial px-4 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 rounded-md shadow-sm transition-all whitespace-nowrap"
            >
              Create Fresh Canvas
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
