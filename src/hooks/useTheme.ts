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

export function applyNavTransparency(pct = 50) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  // 0% transparency -> 0.94 opacity (frosted solid), 50% -> 0.52 (liquid glass), 100% -> 0.10 (ultra clear)
  const opacity = +(0.94 - (clamped / 100) * 0.84).toFixed(3);
  document.documentElement.style.setProperty('--nav-opacity', String(opacity));
}

export function useTheme(pref: ThemePref, navTransparency = 50) {
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = () => applyTheme('system');
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [pref]);

  useEffect(() => {
    applyNavTransparency(navTransparency);
  }, [navTransparency]);
}
