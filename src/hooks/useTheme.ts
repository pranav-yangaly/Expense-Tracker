import { useEffect } from 'react';
import type { ThemePref } from '../lib/types';

export function applyTheme(pref: ThemePref) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const dark = pref === 'dark' || (pref === 'system' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#121212');
  try {
    localStorage.setItem('theme', pref);
  } catch {
    /* ignore */
  }
}

export function useTheme(pref: ThemePref) {
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = () => applyTheme('system');
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [pref]);
}
