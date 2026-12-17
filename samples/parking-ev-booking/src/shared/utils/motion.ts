/** Shared keyframes for makeStyles. Every caller pairs them with a prefers-reduced-motion guard. */
export const fadeIn = {
  from: { opacity: 0 },
  to: { opacity: 1 }
} as const;

export const fadeInUp = {
  from: { opacity: 0, transform: 'translateY(10px)' },
  to: { opacity: 1, transform: 'translateY(0)' }
} as const;

export const ringSweep = {
  from: { opacity: 0, transform: 'rotate(-90deg) scale(0.92)' },
  to: { opacity: 1, transform: 'rotate(0deg) scale(1)' }
} as const;

export const slideIn = {
  from: { opacity: 0, transform: 'translateX(16px)' },
  to: { opacity: 1, transform: 'translateX(0)' }
} as const;

/** One-shot emphasis for a newly selected bay. */
export const selectPop = {
  '0%': { transform: 'scale(1)' },
  '40%': { transform: 'scale(1.08)' },
  '100%': { transform: 'scale(1)' }
} as const;

export const drawCheck = {
  from: { strokeDashoffset: 32 },
  to: { strokeDashoffset: 0 }
} as const;

export const pulse = {
  '0%': { opacity: 0.55 },
  '50%': { opacity: 1 },
  '100%': { opacity: 0.55 }
} as const;

export const REDUCED_MOTION: string = '@media (prefers-reduced-motion: reduce)';
