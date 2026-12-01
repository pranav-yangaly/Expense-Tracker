import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  /** Called once the open animation has finished (good moment to focus inputs). */
  onOpened?: () => void;
}

const EXIT_MS = 300;
const isDesktop = () => window.matchMedia('(min-width: 640px)').matches;

/**
 * Bottom sheet on phones (iOS-style spring in, swipe down to dismiss),
 * centered dialog on larger screens. Plays an exit animation before unmounting.
 */
export function Sheet({ open, onClose, title, children, footer, wide, onOpened }: Props) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; lastY: number; lastT: number; v: number; dy: number } | null>(null);
  const openedFired = useRef(false);

  // Mount in the same render as the tap (no extra frame before the animation starts).
  if (open && (!mounted || closing)) {
    setMounted(true);
    setClosing(false);
  }

  const fireOpened = useCallback(() => {
    if (openedFired.current) return;
    openedFired.current = true;
    onOpened?.();
  }, [onOpened]);

  // Fallback in case animationend never fires (e.g. background tab).
  useEffect(() => {
    if (!open) {
      openedFired.current = false;
      return;
    }
    const t = window.setTimeout(fireOpened, 600);
    return () => window.clearTimeout(t);
  }, [open, fireOpened]);

  // On close, animate out then unmount.
  useEffect(() => {
    if (open) return;
    if (!mounted) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  // ---- Swipe-to-dismiss (phones) ------------------------------------------
  const setDrag = (dy: number, animate: boolean) => {
    const p = panelRef.current;
    const b = backdropRef.current;
    if (!p) return;
    p.style.transition = animate ? 'transform 0.45s var(--ease-ios)' : 'none';
    p.style.transform = dy ? `translateY(${dy}px)` : '';
    p.style.setProperty('--drag-y', `${dy}px`);
    if (b) {
      b.style.transition = animate ? 'opacity 0.45s var(--ease-ios)' : 'none';
      b.style.opacity = String(Math.max(0, 1 - dy / (p.offsetHeight || 600)));
    }
  };

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (isDesktop() || e.button !== 0) return;
    // Drag from the grab handle / title bar (content keeps native scrolling).
    const t = e.target as HTMLElement;
    if (!t.closest('[data-sheet-grip]') || t.closest('[data-no-drag]')) return;
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0, dy: 0 };
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const raw = e.clientY - d.startY;
    if (raw < 0 && d.dy === 0) return; // upward: let content scroll
    // Rubber-band slightly when pulling up past the top.
    const dy = raw < 0 ? raw / 6 : raw;
    if (Math.abs(raw) > 6) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    d.dy = dy;
    setDrag(Math.max(dy, -20), false);
  }, []);

  const onPointerUp = useCallback(() => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.dy === 0) return;
    const h = panelRef.current?.offsetHeight ?? 600;
    if (d.dy > h * 0.3 || d.v > 0.6) {
      onClose(); // exit animation continues from the current drag offset
    } else {
      setDrag(0, true); // spring back
    }
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        ref={backdropRef}
        className={`absolute inset-0 bg-slate-950/45 will-change-[opacity] ${closing ? "animate-fade-out" : "animate-fade-in [animation-duration:0.46s]!"}`}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && !closing) fireOpened();
        }}
        className={`sheet-panel relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] bg-white shadow-[0_-10px_40px_-12px_rgba(0,0,0,0.35)] will-change-transform sm:rounded-[28px] dark:bg-ink-850 ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        } ${closing ? 'animate-sheet-down sm:animate-pop-out' : 'animate-sheet-up sm:animate-pop'}`}
      >
        <div data-sheet-grip className="touch-none select-none">
        <div className="flex justify-center pb-1 pt-2.5 sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-ink-600" />
        </div>
        {title && (
          <div className="flex items-center justify-between px-5 pb-2 pt-2 sm:pt-5">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            <button aria-label="Close" data-no-drag onClick={onClose} className="press grid h-9 w-9 place-items-center rounded-full btn-ghost">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        )}
        </div>
        <div data-sheet-scroll className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          {children}
        </div>
        {footer && (
          <div className="pb-safe border-t border-slate-100 px-5 pt-3 dark:border-white/5">
            <div className="pb-3">{footer}</div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
