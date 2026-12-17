import * as React from 'react';

const DURATION_MS: number = 480;

function prefersReducedMotion(): boolean {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Counts from the previous value to the target once per change; returns the target immediately when motion is reduced or unavailable. */
export function useCountUp(target: number): number {
  const initial: number = prefersReducedMotion() ? target : 0;
  const [value, setValue] = React.useState<number>(initial);
  const from = React.useRef<number>(initial);

  React.useEffect(() => {
    if (prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function' || from.current === target) {
      from.current = target;
      setValue(target);
      return undefined;
    }
    const start: number = from.current;
    const began: number = window.performance.now();
    let frame: number = 0;
    const tick = (now: number): void => {
      const progress: number = Math.min(1, (now - began) / DURATION_MS);
      const eased: number = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        from.current = target;
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target]);

  return value;
}
