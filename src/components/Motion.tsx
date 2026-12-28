import { useRef, type PointerEvent, type ReactNode } from 'react';
import { motion, type Transition, type Variants } from 'motion/react';

/** Shared easing / spring curves so every micro-interaction speaks the same language. */
export const EASE_OUT: [number, number, number, number] = [0.22, 0.61, 0.36, 1];
export const EASE_SPRING: [number, number, number, number] = [0.34, 1.35, 0.64, 1];
export const springSnappy: Transition = { type: 'spring', stiffness: 400, damping: 28, mass: 0.68 };
export const springSoft: Transition = { type: 'spring', stiffness: 250, damping: 25, mass: 0.88 };
export const springGlass: Transition = { type: 'spring', stiffness: 320, damping: 26, mass: 0.78 };

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
};

export const fadeUpSmall: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE_OUT } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.48, ease: EASE_OUT } },
};

/** Parent variants that cascade its children one after another. */
export function staggerParent(stagger = 0.06, delay = 0): Variants {
  return {
    hidden: {},
    show: { transition: { staggerChildren: stagger, delayChildren: delay } },
  };
}

export const VIEWPORT = { once: true, amount: 0.15 } as const;

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  amount?: number;
};

/** Scroll-triggered fade + rise. MotionConfig(reducedMotion="user") drops the transform for users who ask for less motion. */
export function Reveal({ children, className, delay = 0, y = 18, amount = 0.15 }: RevealProps) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.6, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

type PhaseFadeProps = {
  /** Changing this key replays the entrance (e.g. route step, lobby -> room, tab switch). */
  phaseKey: string;
  children: ReactNode;
  className?: string;
};

/** Lightweight cross-fade when a page swaps between big visual phases. */
export function PhaseFade({ phaseKey, children, className }: PhaseFadeProps) {
  return (
    <motion.div
      key={phaseKey}
      className={className}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

type LiquidGlassCardProps = {
  children: ReactNode;
  className?: string;
  lift?: boolean;
};

/**
 * Tactile macOS Liquid Glass surface with pointer-tracked specular highlight (--gx, --gy)
 * and subtle Framer Motion spring elevation on hover.
 */
export function LiquidGlassCard({ children, className = '', lift = true }: LiquidGlassCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--gx', `${x.toFixed(1)}%`);
    el.style.setProperty('--gy', `${y.toFixed(1)}%`);
  };

  return (
    <motion.div
      ref={ref}
      className={`lg-interactive-card ${className}`.trim()}
      onPointerMove={onPointerMove}
      whileHover={lift ? { y: -3 } : undefined}
      transition={springGlass}
    >
      {children}
    </motion.div>
  );
}
