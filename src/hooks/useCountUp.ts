import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/motion';

/** Animates a number toward `target` (ease-out), like the balance counters on iOS/Pixel. */
export function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(0); // first render counts up from 0
  const raf = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion() || document.visibilityState !== 'visible') {
      fromRef.current = target;
      setValue(target);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      const v = from + (target - from) * eased;
      setValue(t < 1 ? v : target);
      fromRef.current = v;
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);

  return value;
}
