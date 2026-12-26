/**
 * GPU-accelerated multi-depth SVG Sakura Blossom Petals + soft luminous aurora orbs.
 * Renders strictly behind workspace UI & pure #FFFFFF book pages with pointer-events disabled
 * so print proofs remain 100% crisp, pure white, unobstructed, and clickable.
 * Respects `prefers-reduced-motion` via global CSS rule in `src/index.css`.
 */

export type SakuraVariant = 'global' | 'studio' | 'fullscreen';

interface PetalSpec {
  id: number;
  left: string;
  size: number;
  delay: string;
  duration: string;
  drift: 'a' | 'b' | 'c' | 'd';
  opacity: number;
  blur?: number;
  depth: 'far' | 'mid' | 'near';
}

const GLOBAL_PETALS: PetalSpec[] = [
  { id: 1, left: '3%', size: 15, delay: '0s', duration: '18s', drift: 'a', opacity: 0.62, depth: 'mid' },
  { id: 2, left: '8%', size: 11, delay: '-5s', duration: '23s', drift: 'b', opacity: 0.44, depth: 'far' },
  { id: 3, left: '14%', size: 19, delay: '-11s', duration: '16s', drift: 'c', opacity: 0.56, blur: 0.6, depth: 'near' },
  { id: 4, left: '19%', size: 13, delay: '-2s', duration: '21s', drift: 'd', opacity: 0.52, depth: 'mid' },
  { id: 5, left: '25%', size: 10, delay: '-14s', duration: '25s', drift: 'a', opacity: 0.38, depth: 'far' },
  { id: 6, left: '31%', size: 16, delay: '-7s', duration: '19s', drift: 'b', opacity: 0.58, depth: 'mid' },
  { id: 7, left: '38%', size: 22, delay: '-16s', duration: '15s', drift: 'd', opacity: 0.46, blur: 1.2, depth: 'near' },
  { id: 8, left: '43%', size: 12, delay: '-3s', duration: '22s', drift: 'c', opacity: 0.46, depth: 'far' },
  { id: 9, left: '49%', size: 17, delay: '-9s', duration: '18s', drift: 'a', opacity: 0.55, depth: 'mid' },
  { id: 10, left: '55%', size: 11, delay: '-13s', duration: '24s', drift: 'b', opacity: 0.42, depth: 'far' },
  { id: 11, left: '61%', size: 18, delay: '-6s', duration: '17s', drift: 'd', opacity: 0.58, depth: 'mid' },
  { id: 12, left: '67%', size: 14, delay: '-12s', duration: '20s', drift: 'c', opacity: 0.52, depth: 'mid' },
  { id: 13, left: '72%', size: 21, delay: '-4s', duration: '16s', drift: 'a', opacity: 0.48, blur: 1.1, depth: 'near' },
  { id: 14, left: '78%', size: 12, delay: '-15s', duration: '23s', drift: 'b', opacity: 0.45, depth: 'far' },
  { id: 15, left: '84%', size: 16, delay: '-8s', duration: '19s', drift: 'c', opacity: 0.60, depth: 'mid' },
  { id: 16, left: '89%', size: 13, delay: '-1s', duration: '21s', drift: 'd', opacity: 0.50, depth: 'mid' },
  { id: 17, left: '94%', size: 19, delay: '-10s', duration: '17s', drift: 'a', opacity: 0.54, blur: 0.6, depth: 'near' },
  { id: 18, left: '22%', size: 14, delay: '-18s', duration: '22s', drift: 'c', opacity: 0.46, depth: 'mid' },
  { id: 19, left: '58%', size: 15, delay: '-17s', duration: '20s', drift: 'b', opacity: 0.50, depth: 'mid' },
  { id: 20, left: '81%', size: 10, delay: '-19s', duration: '26s', drift: 'd', opacity: 0.36, depth: 'far' },
];

const STUDIO_PETALS: PetalSpec[] = [
  { id: 1, left: '3%', size: 18, delay: '-1s', duration: '16s', drift: 'a', opacity: 0.72, depth: 'near' },
  { id: 2, left: '9%', size: 13, delay: '-6s', duration: '21s', drift: 'b', opacity: 0.52, depth: 'mid' },
  { id: 3, left: '15%', size: 22, delay: '-11s', duration: '15s', drift: 'd', opacity: 0.58, blur: 0.9, depth: 'near' },
  { id: 4, left: '21%', size: 11, delay: '-3s', duration: '24s', drift: 'c', opacity: 0.42, depth: 'far' },
  { id: 5, left: '27%', size: 16, delay: '-9s', duration: '19s', drift: 'a', opacity: 0.60, depth: 'mid' },
  { id: 6, left: '33%', size: 12, delay: '-14s', duration: '22s', drift: 'b', opacity: 0.44, depth: 'far' },
  { id: 7, left: '41%', size: 15, delay: '-4s', duration: '18s', drift: 'c', opacity: 0.50, depth: 'mid' },
  { id: 8, left: '52%', size: 11, delay: '-12s', duration: '25s', drift: 'd', opacity: 0.40, depth: 'far' },
  { id: 9, left: '63%', size: 17, delay: '-7s', duration: '17s', drift: 'a', opacity: 0.56, depth: 'mid' },
  { id: 10, left: '70%', size: 21, delay: '-15s', duration: '16s', drift: 'b', opacity: 0.62, blur: 0.8, depth: 'near' },
  { id: 11, left: '76%', size: 13, delay: '-2s', duration: '22s', drift: 'c', opacity: 0.50, depth: 'mid' },
  { id: 12, left: '82%', size: 18, delay: '-10s', duration: '18s', drift: 'd', opacity: 0.68, depth: 'mid' },
  { id: 13, left: '88%', size: 12, delay: '-5s', duration: '23s', drift: 'a', opacity: 0.46, depth: 'far' },
  { id: 14, left: '93%', size: 20, delay: '-13s', duration: '15s', drift: 'b', opacity: 0.66, blur: 0.6, depth: 'near' },
  { id: 15, left: '6%', size: 14, delay: '-16s', duration: '20s', drift: 'c', opacity: 0.55, depth: 'mid' },
  { id: 16, left: '96%', size: 15, delay: '-8s', duration: '19s', drift: 'd', opacity: 0.58, depth: 'mid' },
  { id: 17, left: '18%', size: 10, delay: '-17s', duration: '26s', drift: 'b', opacity: 0.36, depth: 'far' },
  { id: 18, left: '85%', size: 11, delay: '-19s', duration: '25s', drift: 'a', opacity: 0.42, depth: 'far' },
];

const FULLSCREEN_PETALS: PetalSpec[] = STUDIO_PETALS.filter((_, idx) => idx % 3 !== 1).map((p) => ({
  ...p,
  opacity: Number((p.opacity * 0.78).toFixed(2)),
}));

function SakuraPetalSvg({ idSuffix, size, isDark }: { idSuffix: string; size: number; isDark: boolean }) {
  const gradId = `fp-petal-grad-${idSuffix}`;
  return (
    <svg
      width={size}
      height={Math.round(size * 1.12)}
      viewBox="0 0 24 27"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="20" y2="25" gradientUnits="userSpaceOnUse">
          {isDark ? (
            <>
              <stop offset="0%" stopColor="#fff7fa" stopOpacity="0.98" />
              <stop offset="42%" stopColor="#fbcfe8" stopOpacity="0.95" />
              <stop offset="82%" stopColor="#f472b6" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.72" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#fff1f5" stopOpacity="0.98" />
              <stop offset="48%" stopColor="#fbcfe8" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#f472b6" stopOpacity="0.82" />
            </>
          )}
        </linearGradient>
      </defs>
      {/* Classic notched sakura blossom petal silhouette */}
      <path
        d="M12 25.5C5.2 21.6 1.5 15.1 2.2 8.9C2.7 4.7 5.6 1.6 8.8 1.9C10.3 2 11.4 3.4 12 4.8C12.6 3.4 13.7 2 15.2 1.9C18.4 1.6 21.3 4.7 21.8 8.9C22.5 15.1 18.8 21.6 12 25.5Z"
        fill={`url(#${gradId})`}
      />
      {/* Delicate inner translucent petal crease */}
      <path
        d="M12 22.8C12 17.5 11.8 12.1 12 6.8"
        stroke={isDark ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.68)'}
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface SakuraAmbientLayerProps {
  variant?: SakuraVariant;
}

export function SakuraAmbientLayer({ variant = 'global' }: SakuraAmbientLayerProps) {
  const isDark = variant === 'studio' || variant === 'fullscreen';
  const petals =
    variant === 'studio'
      ? STUDIO_PETALS
      : variant === 'fullscreen'
      ? FULLSCREEN_PETALS
      : GLOBAL_PETALS;

  return (
    <div
      aria-hidden="true"
      className={`fp-sakura-layer ${
        variant === 'global' ? 'fixed inset-0 z-0' : 'absolute inset-0 z-0'
      } overflow-hidden pointer-events-none`}
    >
      {/* Floating luminous 3D aurora orbs (global only — studio & fullscreen already paint ambient gradients) */}
      {variant === 'global' && (
        <>
          <span className="fp-aurora-orb fp-orb-blue" />
          <span className="fp-aurora-orb fp-orb-pink" />
          <span className="fp-aurora-orb fp-orb-violet" />
        </>
      )}

      {/* Soft ambient rose × sapphire edge glow inside dark proof canvas so the book shines like a centerpiece */}
      {variant === 'studio' && (
        <>
          <span className="fp-studio-halo fp-studio-halo-left" />
          <span className="fp-studio-halo fp-studio-halo-right" />
        </>
      )}

      {/* Multi-depth tumbling SVG sakura blossom petals */}
      {petals.map((p) => (
        <span
          key={`${variant}-${p.id}`}
          className={`fp-sakura-petal fp-petal-drift-${p.drift} ${
            isDark ? 'fp-petal-luminous' : 'fp-petal-soft'
          }`}
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.duration,
            opacity: p.opacity,
            filter: p.blur ? `blur(${p.blur}px)` : undefined,
          }}
        >
          <SakuraPetalSvg idSuffix={`${variant}-${p.id}`} size={p.size} isDark={isDark} />
        </span>
      ))}
    </div>
  );
}
