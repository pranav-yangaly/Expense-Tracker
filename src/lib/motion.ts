import { flushSync } from 'react-dom';

type DocWithVT = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> };
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Short vibration tick on Android (no-op elsewhere), like the Pixel's tactile feedback. */
export function haptic(ms = 8) {
  try {
    // Browsers only allow vibration after a real user gesture.
    const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (!prefersReducedMotion() && (!activation || activation.isActive)) navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
}

/**
 * Run a React state update inside a View Transition so the browser animates
 * between the old and new screens. Falls back to an instant update.
 */
export function viewTransition(update: () => void, opts: { dir?: 'forward' | 'back'; kind?: 'page' | 'theme' } = {}) {
  const doc = document as DocWithVT;
  if (!doc.startViewTransition || prefersReducedMotion() || document.visibilityState !== 'visible') {
    update();
    return;
  }
  const root = document.documentElement;
  root.dataset.navDir = opts.dir ?? 'forward';
  if (opts.kind === 'theme') root.dataset.vt = 'theme';
  // The browser may skip a transition (tab hidden, another transition starting, …);
  // make sure the state update itself always happens exactly once.
  let ran = false;
  const run = () => {
    if (ran) return;
    ran = true;
    flushSync(update);
  };
  try {
    const t = doc.startViewTransition(run) as ReturnType<NonNullable<DocWithVT['startViewTransition']>> & { updateCallbackDone?: Promise<void> };
    // A skipped transition (e.g. rapid taps) rejects these promises; that's expected.
    t.ready.catch(() => {});
    t.updateCallbackDone?.catch(() => {});
    t.finished.catch(() => {}).finally(() => {
      run();
      delete root.dataset.vt;
    });
    window.setTimeout(run, 250);
  } catch {
    run();
  }
}

// Remember where the user last tapped so reveals can start from that point.
let lastPointer: { x: number; y: number } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => (lastPointer = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
}

/** Circular theme reveal that starts at the tapped point. */
export function themeTransition(update: () => void) {
  const root = document.documentElement;
  const x = lastPointer?.x ?? window.innerWidth / 2;
  const y = lastPointer?.y ?? 0;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty('--vt-x', `${x}px`);
  root.style.setProperty('--vt-y', `${y}px`);
  root.style.setProperty('--vt-r', `${r}px`);
  viewTransition(update, { kind: 'theme' });
}
