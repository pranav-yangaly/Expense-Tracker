import { lazy, Suspense, useDeferredValue, useMemo, useRef, useState } from 'react';
import { Download, Plus, Search, SearchX, Upload, X } from 'lucide-react';
import { useData } from '../hooks/useData';
import { ExpenseRow } from '../components/ExpenseRow';
import { CategoryIcon } from '../components/CategoryIcon';
import { EmptyState, MonthSwitcher, PageHeader } from '../components/ui';
import { friendlyDate, periodForKey, todayISO } from '../lib/dates';
import { DailyBars } from '../components/DailyBars';
import { inPeriod, sum } from '../lib/stats';
import { downloadText, expensesToCsv } from '../lib/export';
import type { Expense } from '../lib/types';

const ImportSheet = lazy(() => import('../components/ImportSheet'));

/** "01 – 26 Nov 2026" style range, capped at today for the current period. */
function rangeLabel(start: string, end: string): string {
  const today = todayISO();
  const last = today >= start && today < end ? today : end;
  const d = (iso: string) => new Date(iso + 'T00:00');
  const sameMonth = start.slice(0, 7) === last.slice(0, 7);
  const f = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  const s = new Intl.DateTimeFormat(undefined, sameMonth ? { day: '2-digit' } : { day: '2-digit', month: 'short' });
  return `${s.format(d(start))} – ${f.format(d(last))}`;
}

export function Expenses({ onEdit, onAdd }: { onEdit: (e: Expense) => void; onAdd: () => void }) {
  const { expenses, categories, catMap, fmt, profile, currentPeriodKey } = useData();
  const [monthKey, setMonthKey] = useState(currentPeriodKey);
  const [allTime, setAllTime] = useState(false);
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  // Stay mounted after first open so the sheet can animate out.
  const importSeen = useRef(false);
  if (importOpen) importSeen.current = true;
  const query = useDeferredValue(q.trim().toLowerCase());

  const period = periodForKey(monthKey, profile.monthStartDay);

  const filtered = useMemo(
    () =>
      expenses.filter(
        (e) =>
          (allTime || inPeriod(e, period)) &&
          (cat === 'all' || e.categoryId === cat) &&
          (!query ||
            e.title.toLowerCase().includes(query) ||
            e.note?.toLowerCase().includes(query) ||
            e.rawDescription?.toLowerCase().includes(query) ||
            String(e.amount).includes(query)),
      ),
    [expenses, allTime, period.start, period.end, cat, query], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const groups = useMemo(() => {
    const g: { date: string; items: Expense[]; total: number }[] = [];
    for (const e of filtered) {
      const last = g[g.length - 1];
      if (last && last.date === e.date) {
        last.items.push(e);
        last.total += e.amount;
      } else g.push({ date: e.date, items: [e], total: e.amount });
    }
    return g;
  }, [filtered]);

  const exportCsv = () => {
    const name = allTime ? 'all' : monthKey;
    downloadText(`expenses-${name}${cat !== 'all' ? '-' + (catMap.get(cat)?.name ?? cat).replace(/\W+/g, '-').toLowerCase() : ''}.csv`, expensesToCsv(filtered, catMap, profile.currency));
  };

  const shown = groups.slice(0, 120);
  // Stagger only the first screenful of rows
  const rowIndex = new Map(shown.flatMap((g) => g.items).slice(0, 14).map((e, i) => [e.id, i]));

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle={
          allTime
            ? `All time · ${filtered.length} items · ${fmt(sum(filtered))}`
            : `${rangeLabel(period.start, period.end)} · ${fmt(sum(filtered))}`
        }
        right={
          <div className="flex gap-2">
            <button aria-label="Import CSV" title="Import bank CSV" onClick={() => setImportOpen(true)} className="grid h-10 w-10 place-items-center rounded-full btn-ghost">
              <Upload className="h-4.5 w-4.5" />
            </button>
            <button aria-label="Export CSV" title="Export CSV" disabled={!filtered.length} onClick={exportCsv} className="grid h-10 w-10 place-items-center rounded-full btn-ghost disabled:opacity-40">
              <Download className="h-4.5 w-4.5" />
            </button>
          </div>
        }
      />

      {!allTime && (
        <div className="mb-6">
          <DailyBars expenses={filtered} period={period} className="h-20" />
        </div>
      )}

      <div className="sticky top-0 z-20 -mx-5 space-y-3 bg-white/90 px-5 pb-3 pt-2 backdrop-blur-lg md:-mx-10 md:px-10 dark:bg-ink-900/90">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10 pr-10" placeholder="Search title, note, amount…" value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button aria-label="Clear search" onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {!allTime && <MonthSwitcher value={monthKey} onChange={setMonthKey} monthStartDay={profile.monthStartDay} />}
          <button onClick={() => setAllTime((v) => !v)} className={`chip h-10 px-4 ${allTime ? '!bg-brand-500 text-white' : ''}`}>
            All time
          </button>
        </div>
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
          <button onClick={() => setCat('all')} className={`chip shrink-0 ${cat === 'all' ? '!bg-slate-900 text-white dark:!bg-white dark:text-slate-900' : ''}`}>
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(cat === c.id ? 'all' : c.id)}
              className="chip shrink-0"
              style={cat === c.id ? { backgroundColor: c.color, color: '#fff' } : undefined}
            >
              <CategoryIcon name={c.icon} className="h-3.5 w-3.5" />
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="card mt-2">
          {expenses.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-7 w-7" />}
              title="Start tracking"
              text="Add an expense manually or import your bank statement CSV."
              action={
                <div className="flex gap-2">
                  <button onClick={onAdd} className="btn btn-primary">Add expense</button>
                  <button onClick={() => setImportOpen(true)} className="btn btn-ghost">Import CSV</button>
                </div>
              }
            />
          ) : (
            <EmptyState icon={<SearchX className="h-7 w-7" />} title="Nothing matches" text="Try a different month, category or search." />
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-7">
          {shown.map((g) => (
            <section key={g.date}>
              <div className="mb-1 flex items-baseline justify-between border-b border-slate-100 pb-3 dark:border-white/5">
                <h3 className="text-[15px] font-semibold">{friendlyDate(g.date)}</h3>
                <span className="tabular text-xs font-medium text-muted">{fmt(g.total)}</span>
              </div>
              <div>
                {g.items.map((e) => (
                  <ExpenseRow key={e.id} e={e} index={rowIndex.get(e.id)} onClick={() => onEdit(e)} />
                ))}
              </div>
            </section>
          ))}
          {groups.length > shown.length && <p className="py-4 text-center text-sm text-muted">Showing the latest {shown.length} days — narrow with filters to see more.</p>}
        </div>
      )}

      {(importOpen || importSeen.current) && (
        <Suspense fallback={null}>
          <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
