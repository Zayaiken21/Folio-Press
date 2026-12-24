import { useEffect, useRef, useState } from 'react';
import { HelpCircle, X } from 'lucide-react';

interface InfoTipProps {
  title: string;
  description: string;
  example?: string;
}

/**
 * Plain-English clickable "?" explanation popover placed next to printing terms
 * and controls so anyone can understand Amazon KDP formatting without guesswork.
 */
export function InfoTip({ title, description, example }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popoverW = 280;
      const margin = 12;
      let left = rect.left + rect.width / 2 - popoverW / 2;
      if (left < margin) left = margin;
      if (left + popoverW > window.innerWidth - margin) {
        left = window.innerWidth - popoverW - margin;
      }
      const preferBelow = rect.bottom + 140 < window.innerHeight;
      const top = preferBelow ? rect.bottom + 8 : Math.max(margin, rect.top - 8);
      setCoords({ top, left });
    };

    updatePosition();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOutside = (e: MouseEvent) => {
      if (
        popRef.current &&
        !popRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  return (
    <span className="inline-flex items-center align-middle">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`What does ${title} mean?`}
        aria-expanded={open}
        className="ml-1 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label={title}
          style={{ top: coords.top, left: coords.left, width: 280 }}
          className="fixed z-50 bg-slate-900 text-white rounded-lg shadow-xl p-3.5 text-left border border-slate-700"
        >
          <div className="flex items-start justify-between gap-2 mb-1">
            <p className="text-xs font-semibold text-white leading-snug">{title}</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help"
              className="text-slate-400 hover:text-white shrink-0 -mt-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed font-normal">
            {description}
          </p>
          {example && (
            <p className="mt-2 pt-2 border-t border-slate-700/80 text-[11px] font-mono text-sky-300 leading-snug">
              {example}
            </p>
          )}
        </div>
      )}
    </span>
  );
}
