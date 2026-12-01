import { FileSpreadsheet, Repeat } from 'lucide-react';
import { CategoryBadge } from './CategoryIcon';
import { useData } from '../hooks/useData';
import type { Expense } from '../lib/types';

export function ExpenseRow({ e, onClick, showDate, index }: { e: Expense; onClick: () => void; showDate?: boolean; index?: number }) {
  const { catMap, fmt } = useData();
  const c = catMap.get(e.categoryId);
  const meta = [
    showDate ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(e.date + 'T00:00')) : null,
    e.note || (e.title !== c?.name ? c?.name : null),
  ].filter(Boolean);
  return (
    <button
      onClick={onClick}
      className={`press -mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-2xl px-2 py-3 text-left hover:bg-slate-50 dark:hover:bg-white/5 ${index !== undefined ? "rise" : ""}`}
      style={index !== undefined ? ({ ["--i" as string]: index } as React.CSSProperties) : undefined}
    >
      <CategoryBadge icon={c?.icon} color={c?.color} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{e.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400 dark:text-slate-500">
          {e.source === 'recurring' && <Repeat className="h-3 w-3 shrink-0" />}
          {e.source === 'csv' && <FileSpreadsheet className="h-3 w-3 shrink-0" />}
          <span className="truncate">{meta.length ? meta.join('  •  ') : c?.name ?? 'Uncategorized'}</span>
        </p>
      </div>
      <span className="tabular shrink-0 text-[15px] font-semibold">-{fmt(e.amount)}</span>
    </button>
  );
}
