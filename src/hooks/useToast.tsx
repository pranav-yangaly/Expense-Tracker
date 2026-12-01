import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, X } from 'lucide-react';

export type ToastKind = 'success' | 'info' | 'warn' | 'error';
interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void };
}

interface ToastCtx {
  toast: (t: Omit<Toast, 'id'> & { duration?: number }) => void;
}

const Ctx = createContext<ToastCtx>({ toast: () => {} });

const STYLES: Record<ToastKind, { icon: typeof Info; ring: string; iconCls: string }> = {
  success: { icon: CheckCircle2, ring: 'ring-emerald-500/30', iconCls: 'text-emerald-500' },
  info: { icon: Info, ring: 'ring-brand-500/30', iconCls: 'text-brand-500' },
  warn: { icon: AlertTriangle, ring: 'ring-amber-500/40', iconCls: 'text-amber-500' },
  error: { icon: OctagonAlert, ring: 'ring-rose-500/40', iconCls: 'text-rose-500' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback<ToastCtx['toast']>(
    ({ duration = 3500, ...t }) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-2), { ...t, id }]);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)]">
        {toasts.map((t) => {
          const S = STYLES[t.kind];
          const Icon = S.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`toast-in pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl bg-white/95 p-3.5 shadow-xl ring-1 ${S.ring} backdrop-blur dark:bg-ink-800/95`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${S.iconCls}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.message && <p className="mt-0.5 text-[13px] text-muted">{t.message}</p>}
                {t.action && (
                  <button
                    className="mt-1.5 text-[13px] font-semibold text-brand-600 dark:text-brand-400"
                    onClick={() => {
                      t.action!.onClick();
                      dismiss(t.id);
                    }}
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-muted hover:text-current">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
