import type { FontFamilyId } from '../lib/kdpSpecs';
import { FONT_FAMILY_GROUPS } from '../lib/bookModel';

interface FontFamilySelectProps {
  id?: string;
  ariaLabel?: string;
  value: FontFamilyId;
  onChange: (next: FontFamilyId) => void;
  className?: string;
}

/**
 * Shared grouped font selector used across the interior inspector, story editor,
 * cover designer, and spine designer so every typography picker stays in sync.
 */
export function FontFamilySelect({
  id,
  ariaLabel,
  value,
  onChange,
  className = 'w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800',
}: FontFamilySelectProps) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value as FontFamilyId)}
      className={className}
    >
      {FONT_FAMILY_GROUPS.map((group) => (
        <optgroup key={group.category} label={group.category}>
          {group.options.map((f) => (
            <option key={f.id} value={f.id} style={{ fontFamily: f.cssStack }}>
              {f.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
