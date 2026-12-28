import confetti from 'canvas-confetti';

/** Posea's paper palette: rose, sage, champagne, graphite, porcelain. */
const PALETTE = ['#e6d5d5', '#d8e0d8', '#d4c3a3', '#2c3036', '#f7f8fa'];

type BurstOptions = {
  /** Viewport-relative origin (0–1). Defaults to a little below centre. */
  origin?: { x: number; y: number };
  /** Use a stronger volley for a finished session. */
  strong?: boolean;
};

/**
 * A short, paper-coloured burst for successful exports. Skipped entirely when the
 * visitor prefers reduced motion so it never fights the OS setting.
 */
export function celebrate({ origin = { x: 0.5, y: 0.6 }, strong = false }: BurstOptions = {}): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const base = {
    colors: PALETTE,
    disableForReducedMotion: true,
    zIndex: 70,
    ticks: 130,
    gravity: 0.95,
    scalar: 0.85,
    decay: 0.9,
  } as const;

  confetti({
    ...base,
    particleCount: strong ? 52 : 30,
    spread: 62,
    startVelocity: strong ? 34 : 26,
    origin,
  });
  confetti({
    ...base,
    particleCount: strong ? 26 : 14,
    spread: 90,
    startVelocity: 20,
    scalar: 0.6,
    origin: { x: Math.min(0.95, origin.x + 0.09), y: Math.min(0.95, origin.y + 0.05) },
  });
}
