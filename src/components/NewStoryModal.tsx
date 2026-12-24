import { useEffect, useState, type FormEvent } from 'react';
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

export function NewStoryModal({ open, onClose, onCreate }: NewStoryModalProps) {
  const [formatType, setFormatType] = useState<BookFormatType>('kids_cutout');
  const [binding, setBinding] = useState<BindingType>('paperback');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [includeStarterPage, setIncludeStarterPage] = useState(true);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start a New Book"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/45 p-3 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              New Book
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Start a fresh blank book saved privately on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-900 mb-2">
                1. Pick your book style
              </label>
              <div className="space-y-2">
                {FORMAT_ORDER.map((key) => {
                  const preset = BOOK_FORMAT_PRESETS[key];
                  const selected = formatType === key;
                  const defaultTrim = getTrimPreset(preset.defaults.trimId ?? '6x9');
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormatType(key)}
                      className={`w-full text-left p-3 sm:p-3.5 rounded-md border transition-colors flex items-start gap-3 ${
                        selected
                          ? 'border-blue-700 bg-blue-50/60'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span
                        className={`mt-0.5 shrink-0 ${
                          selected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      >
                        {key === 'kids_cutout' && <Scissors className="w-4 h-4" />}
                        {key === 'kids_story' && <Sparkles className="w-4 h-4" />}
                        {key === 'regular' && <BookOpen className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">
                            {preset.label}
                          </p>
                          <span className="font-mono text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                            {defaultTrim.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          {preset.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label htmlFor="new-story-title" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  2. Book Title
                </label>
                <input
                  id="new-story-title"
                  type="text"
                  placeholder={`My ${BOOK_FORMAT_PRESETS[formatType].shortLabel} Book`}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 px-3 text-sm sm:text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label htmlFor="new-story-author" className="block text-xs font-semibold text-slate-900 mb-1.5">
                  Author (optional)
                </label>
                <input
                  id="new-story-author"
                  type="text"
                  placeholder="Your name or press"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full h-9 px-3 text-sm sm:text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-center">
              <div>
                <span className="block text-xs font-semibold text-slate-900 mb-1.5">
                  3. Starting Edition
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                  {(['paperback', 'hardcover'] as BindingType[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBinding(mode)}
                      className={`py-1.5 text-xs font-semibold rounded transition-colors ${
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

              <label className="flex items-start gap-2.5 text-xs text-slate-700 pt-1 sm:pt-5">
                <input
                  type="checkbox"
                  checked={includeStarterPage}
                  onChange={(e) => setIncludeStarterPage(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-blue-700 rounded"
                />
                <span>
                  <span className="font-medium text-slate-900 block">Include blank first page</span>
                  <span className="text-[11px] text-slate-500">Zero preset images</span>
                </span>
              </label>
            </div>
          </div>

          <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 hover:from-blue-900 hover:to-indigo-800 rounded-md shadow-sm transition-all"
            >
              Create Fresh Canvas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
