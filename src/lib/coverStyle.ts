import type { CSSProperties } from 'react';
import type { BookConfig, CoverSpineState, CoverTextBackdropStyle, FontFamilyId } from './kdpSpecs';

export interface CoverBackdropOption {
  id: CoverTextBackdropStyle;
  label: string;
  shortLabel: string;
  description: string;
  textColor: string;
  subtitleColor: string;
}

export const COVER_BACKDROP_OPTIONS: CoverBackdropOption[] = [
  {
    id: 'editorial',
    label: 'Editorial Plaque',
    shortLabel: 'Editorial',
    description: 'Warm ivory dust-jacket plate with delicate double-rule hairline & soft studio lift.',
    textColor: '#0f172a',
    subtitleColor: '#334155',
  },
  {
    id: 'glass',
    label: 'Frosted Glass',
    shortLabel: 'Glass',
    description: 'Luminous translucent white veil with crisp border sheen letting artwork glow through.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
  {
    id: 'scrim',
    label: 'Soft Halo Scrim',
    shortLabel: 'Halo',
    description: 'Feathered invisible glow behind letters — zero box edges, pure bestseller look.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Luxe',
    shortLabel: 'Obsidian',
    description: 'Deep velvet charcoal plate with crisp ivory lettering for bright covers.',
    textColor: '#f8fafc',
    subtitleColor: '#e2e8f0',
  },
  {
    id: 'none',
    label: 'Direct Ink',
    shortLabel: 'None',
    description: 'Pure lettering floating straight over artwork with a delicate contrast shadow.',
    textColor: '#0f172a',
    subtitleColor: '#1e293b',
  },
];

export const DEFAULT_COVER_BACKDROP: CoverTextBackdropStyle = 'editorial';

export function resolveCoverBackdrop(style?: CoverTextBackdropStyle): CoverTextBackdropStyle {
  if (
    style === 'editorial' ||
    style === 'glass' ||
    style === 'scrim' ||
    style === 'obsidian' ||
    style === 'none'
  ) {
    return style;
  }
  return DEFAULT_COVER_BACKDROP;
}

export function getCoverBackdropMeta(style?: CoverTextBackdropStyle): CoverBackdropOption {
  const id = resolveCoverBackdrop(style);
  return COVER_BACKDROP_OPTIONS.find((o) => o.id === id) ?? COVER_BACKDROP_OPTIONS[0];
}

/**
 * Returns refined CSS properties for a cover text plate (shared 1:1 between Cover Wrap & Title Page 1).
 */
export function getCoverTextPlateCss(
  style: CoverTextBackdropStyle | undefined,
  hasImage: boolean,
  scaleFactor = 1,
  isBodyText = false
): CSSProperties {
  const id = resolveCoverBackdrop(style);
  const padX = Math.max(4, (isBodyText ? 18 : 16) * scaleFactor);
  const padY = Math.max(2, (isBodyText ? 12 : 8) * scaleFactor);

  if (!hasImage) {
    return {
      color: '#0f172a',
      padding: `${Math.max(1, 2 * scaleFactor)}px ${Math.max(2, 4 * scaleFactor)}px`,
      background: 'transparent',
    };
  }

  switch (id) {
    case 'editorial':
      return {
        color: '#0f172a',
        background: 'linear-gradient(180deg, rgba(255, 253, 249, 0.95) 0%, rgba(250, 247, 240, 0.92) 100%)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(180, 155, 108, 0.55)`,
        outline: `${Math.max(0.5, 0.75 * scaleFactor)}px solid rgba(15, 23, 42, 0.14)`,
        outlineOffset: `${Math.max(2, 3 * scaleFactor)}px`,
        borderRadius: `${Math.max(2, 4 * scaleFactor)}px`,
        boxShadow:
          '0 10px 28px rgba(15, 23, 42, 0.18), 0 2px 6px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        padding: `${padY}px ${padX}px`,
      };
    case 'glass':
      return {
        color: '#0f172a',
        background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.84) 0%, rgba(248, 250, 255, 0.74) 100%)',
        backdropFilter: 'blur(10px) saturate(135%)',
        WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(255, 255, 255, 0.88)`,
        borderRadius: `${Math.max(4, 10 * scaleFactor)}px`,
        boxShadow:
          '0 12px 30px rgba(15, 23, 42, 0.16), 0 1px 3px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        padding: `${padY}px ${padX}px`,
      };
    case 'scrim':
      return {
        color: '#0f172a',
        background:
          'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.56) 52%, rgba(255, 255, 255, 0) 100%)',
        borderRadius: `${Math.max(8, 22 * scaleFactor)}px`,
        textShadow: '0 1px 2px rgba(255, 255, 255, 0.65)',
        padding: `${Math.max(6, padY * 1.15)}px ${Math.max(10, padX * 1.35)}px`,
      };
    case 'obsidian':
      return {
        color: '#f8fafc',
        background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.90) 0%, rgba(24, 29, 52, 0.88) 100%)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: `${Math.max(0.75, 1 * scaleFactor)}px solid rgba(226, 200, 145, 0.50)`,
        borderRadius: `${Math.max(2, 5 * scaleFactor)}px`,
        boxShadow: '0 12px 30px rgba(2, 6, 23, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
        padding: `${padY}px ${padX}px`,
      };
    case 'none':
    default:
      return {
        color: '#0f172a',
        background: 'transparent',
        textShadow: '0 1px 10px rgba(255, 255, 255, 0.92), 0 0 2px rgba(255, 255, 255, 0.95)',
        padding: `${Math.max(2, 4 * scaleFactor)}px ${Math.max(3, 6 * scaleFactor)}px`,
      };
  }
}

export const SPINE_BG_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#ffffff', label: 'Pure White' },
  { hex: '#faf7f0', label: 'Warm Ivory' },
  { hex: '#0f172a', label: 'Midnight Navy' },
  { hex: '#1e3a8a', label: 'Royal Blue' },
  { hex: '#7c2d12', label: 'Leather Sepia' },
  { hex: '#064e3b', label: 'Forest Cloth' },
  { hex: '#4c1d95', label: 'Royal Plum' },
  { hex: '#881337', label: 'Burgundy' },
];

export const SPINE_TEXT_SWATCHES: Array<{ hex: string; label: string }> = [
  { hex: '#0f172a', label: 'Ink Black' },
  { hex: '#ffffff', label: 'Crisp White' },
  { hex: '#f5e6c8', label: 'Champagne Gold' },
  { hex: '#e2e8f0', label: 'Silver Mist' },
  { hex: '#7c2d12', label: 'Sepia' },
];

export function resolveSpineConfig(config: BookConfig): Required<CoverSpineState> {
  const s = config.coverDesigner?.spine ?? {};
  const bg = (s.bgColor || '#ffffff').trim();
  const isDarkBg = (() => {
    const clean = bg.replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
    return r * 0.299 + g * 0.587 + b * 0.114 < 145;
  })();
  const defaultInk = isDarkBg ? '#f8fafc' : '#0f172a';
  const font: FontFamilyId = s.fontFamily ?? config.coverFontFamily ?? 'serif';
  return {
    bgColor: bg,
    textColor: (s.textColor || defaultInk).trim(),
    customTitle: s.customTitle ?? '',
    showAuthor: s.showAuthor ?? true,
    fontFamily: font,
    textScale: Math.min(1.35, Math.max(0.6, s.textScale ?? 1)),
  };
}

export function getSpineDisplayLabel(config: BookConfig): string {
  const sp = resolveSpineConfig(config);
  const baseTitle = (sp.customTitle.trim() || config.title || 'My Book').trim();
  const author = (config.author || '').trim();
  if (sp.showAuthor && author) {
    return `${baseTitle}  —  ${author}`;
  }
  return baseTitle;
}

/**
 * Splits a heading like "Chapter 1: Entrepreneurship as a Discipline" into a refined
 * small-caps eyebrow ("CHAPTER 1") and main title ("Entrepreneurship as a Discipline").
 */
export function parseChapterEyebrow(title: string): { eyebrow: string | null; mainTitle: string } {
  const clean = title.trim();
  const m = clean.match(/^(chapter\s+\d+|part\s+\d+|section\s+\d+|lesson\s+\d+|book\s+\d+|appendix\s+[a-z0-9]+)\s*[:—–-]\s*(.+)$/i);
  if (m && m[2].trim().length >= 3) {
    return { eyebrow: m[1].trim().toUpperCase(), mainTitle: m[2].trim() };
  }
  return { eyebrow: null, mainTitle: clean };
}

/**
 * Balanced text wrapper so book titles & headings never leave a lonely orphan word
 * (like "How to Start a Business in\n2027" -> "How to Start a\nBusiness in 2027").
 */
export function wrapBalancedLines(
  measureFn: (s: string) => number,
  text: string,
  maxWidth: number
): string[] {
  const rawParagraphs = text.split('\n');
  const out: string[] = [];

  const greedy = (words: string[], limit: number): string[] => {
    const lines: string[] = [];
    let cur = words[0] ?? '';
    for (let i = 1; i < words.length; i++) {
      const cand = `${cur} ${words[i]}`;
      if (measureFn(cand) <= limit) {
        cur = cand;
      } else {
        lines.push(cur);
        cur = words[i];
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  for (const para of rawParagraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    const initial = greedy(words, maxWidth);
    if (initial.length <= 1 || words.length <= 2) {
      out.push(...initial);
      continue;
    }
    // Binary search for the tightest width that still fits in `initial.length` lines
    const targetCount = initial.length;
    let lo = Math.max(...words.map((w) => measureFn(w)));
    let hi = maxWidth;
    let best = initial;
    for (let step = 0; step < 12; step++) {
      const mid = (lo + hi) / 2;
      const attempt = greedy(words, mid);
      if (attempt.length <= targetCount) {
        best = attempt;
        hi = mid;
      } else {
        lo = mid;
      }
    }
    // Also prevent single tiny orphan word on last line if a 2-line split looks cleaner
    if (best.length >= 2 && best[best.length - 1].split(/\s+/).length === 1) {
      const prevWords = best[best.length - 2].split(/\s+/);
      if (prevWords.length >= 3) {
        const moved = prevWords.pop()!;
        const candPrev = prevWords.join(' ');
        const candLast = `${moved} ${best[best.length - 1]}`;
        if (measureFn(candPrev) <= maxWidth && measureFn(candLast) <= maxWidth) {
          best[best.length - 2] = candPrev;
          best[best.length - 1] = candLast;
        }
      }
    }
    out.push(...best);
  }
  return out;
}

/**
 * Formats a Table of Contents page label cleanly without awkward spacing (e.g. "p. 3" or "3–12").
 */
export function formatTocPageLabel(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  return clean.replace(/^pg\s*/i, '');
}
