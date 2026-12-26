/**
 * Pure-CSS GPU-accelerated ambient Sakura Blossom Petals + soft luminous aurora orbs.
 * Renders strictly behind workspace chrome with pointer-events disabled so print
 * previews and buttons remain 100% crisp, unobstructed, and responsive.
 * Respects `prefers-reduced-motion` via global CSS rule in `src/index.css`.
 */

interface PetalSpec {
  id: number;
  left: string;
  size: number;
  delay: string;
  duration: string;
  drift: 'a' | 'b' | 'c';
  opacity: number;
}

const PETALS: PetalSpec[] = [
  { id: 1, left: '4%', size: 12, delay: '0s', duration: '17s', drift: 'a', opacity: 0.48 },
  { id: 2, left: '11%', size: 9, delay: '-4s', duration: '21s', drift: 'b', opacity: 0.38 },
  { id: 3, left: '19%', size: 14, delay: '-9s', duration: '19s', drift: 'c', opacity: 0.44 },
  { id: 4, left: '27%', size: 10, delay: '-2s', duration: '23s', drift: 'a', opacity: 0.36 },
  { id: 5, left: '35%', size: 13, delay: '-11s', duration: '18s', drift: 'b', opacity: 0.46 },
  { id: 6, left: '44%', size: 9, delay: '-6s', duration: '22s', drift: 'c', opacity: 0.34 },
  { id: 7, left: '53%', size: 15, delay: '-14s', duration: '20s', drift: 'a', opacity: 0.42 },
  { id: 8, left: '61%', size: 10, delay: '-3s', duration: '16s', drift: 'b', opacity: 0.45 },
  { id: 9, left: '69%', size: 13, delay: '-8s', duration: '24s', drift: 'c', opacity: 0.38 },
  { id: 10, left: '77%', size: 11, delay: '-12s', duration: '19s', drift: 'a', opacity: 0.48 },
  { id: 11, left: '85%', size: 14, delay: '-5s', duration: '21s', drift: 'b', opacity: 0.40 },
  { id: 12, left: '93%', size: 10, delay: '-10s', duration: '18s', drift: 'c', opacity: 0.46 },
  { id: 13, left: '23%', size: 8, delay: '-15s', duration: '25s', drift: 'b', opacity: 0.32 },
  { id: 14, left: '58%', size: 12, delay: '-7s', duration: '20s', drift: 'a', opacity: 0.35 },
  { id: 15, left: '73%', size: 9, delay: '-13s', duration: '23s', drift: 'c', opacity: 0.33 },
  { id: 16, left: '88%', size: 12, delay: '-1s', duration: '17s', drift: 'a', opacity: 0.41 },
];

export function SakuraAmbientLayer() {
  return (
    <div
      aria-hidden="true"
      className="fp-sakura-layer fixed inset-0 overflow-hidden pointer-events-none z-0"
    >
      {/* Floating luminous 3D aurora orbs (Sakura Pink × Royal Blue) */}
      <span className="fp-aurora-orb fp-orb-blue" />
      <span className="fp-aurora-orb fp-orb-pink" />
      <span className="fp-aurora-orb fp-orb-violet" />

      {/* Gently tumbling 3D sakura petals */}
      {PETALS.map((p) => (
        <span
          key={p.id}
          className={`fp-sakura-petal fp-petal-drift-${p.drift}`}
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${Math.round(p.size * 0.72)}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
            opacity: p.opacity,
          }}
        />
      ))}
    </div>
  );
}
