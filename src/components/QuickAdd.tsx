import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CalendarDays, Check, NotebookPen, Plus, Repeat, Trash2 } from 'lucide-react';
import { Sheet } from './Sheet';
import { CategoryIcon } from './CategoryIcon';
import { CategoryEditor } from './CategoryEditor';
import { useData } from '../hooks/useData';
import { addDays, todayISO } from '../lib/dates';
import { currencySymbol } from '../lib/format';
import { categorize } from '../lib/categorize';
import { haptic } from '../lib/motion';
import type { Expense } from '../lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  expense?: Expense | null;
}

function sanitizeAmount(v: string): string {
  let s = v.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const i = s.indexOf('.');
  if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, 2);
  if (s.startsWith('0') && s.length > 1 && s[1] !== '.') s = s.replace(/^0+/, '') || '0';
  return s.slice(0, 12);
}

export function QuickAdd({ open, onClose, expense }: Props) {
  const { categories, catMap, profile, addExpense, updateExpense, deleteExpense, fmt, expenses } = useData();
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [manualCat, setManualCat] = useState(false);
  const [catEditor, setCatEditor] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const today = todayISO();
  const yesterday = addDays(today, -1);

  // Most-used categories first so the common taps are closest.
  const sortedCats = useMemo(() => {
    const counts = new Map<string, number>();
    expenses.slice(0, 300).forEach((e) => counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1));
    return [...categories].sort((a, b) => {
      if (a.id === 'other') return 1;
      if (b.id === 'other') return -1;
      return (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0);
    });
  }, [categories, expenses]);

  // Recent distinct titles for quick suggestions
  const suggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: { title: string; categoryId: string }[] = [];
    for (const e of expenses) {
      const k = e.title.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({ title: e.title, categoryId: e.categoryId });
      if (out.length > 60) break;
    }
    return out;
  }, [expenses]);

  const matching = useMemo(() => {
    const q = title.trim().toLowerCase();
    if (q.length < 2) return [];
    return suggestions.filter((s) => s.title.toLowerCase().includes(q) && s.title.toLowerCase() !== q).slice(0, 4);
  }, [title, suggestions]);

  // Reset the form in the same render the sheet opens, so nothing stale flashes in.
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevExpense, setPrevExpense] = useState(expense);
  if (open !== prevOpen || (open && expense !== prevExpense)) {
    setPrevOpen(open);
    setPrevExpense(expense);
    if (open) {
      setAmount(expense ? String(expense.amount) : '');
      setCategoryId(expense?.categoryId ?? '');
      setTitle(expense?.title ?? '');
      setDate(expense?.date ?? todayISO());
      setNote(expense?.note ?? '');
      setShowNote(!!expense?.note);
      setManualCat(!!expense);
    }
  }

  // Open the numeric keypad only after the sheet has settled; doing it mid-slide
  // resizes the viewport during the animation and makes it stutter.
  const onOpened = useCallback(() => {
    if (!expense) amountRef.current?.focus({ preventScroll: true });
  }, [expense]);

  // Auto-suggest category from the title unless the user picked one.
  useEffect(() => {
    if (manualCat || title.trim().length < 3) return;
    const prior = suggestions.find((s) => s.title.toLowerCase() === title.trim().toLowerCase());
    if (prior) return setCategoryId(prior.categoryId);
    const guess = categorize(title, categories, '');
    if (guess) setCategoryId(guess);
  }, [title, manualCat, categories, suggestions]);

  const value = parseFloat(amount);
  const valid = Number.isFinite(value) && value > 0 && !!categoryId;
  const cat = catMap.get(categoryId);

  const save = () => {
    if (!valid) {
      if (!(value > 0)) amountRef.current?.focus();
      return;
    }
    const data = {
      amount: Math.round(value * 100) / 100,
      categoryId,
      title: title.trim() || cat?.name || 'Expense',
      date,
      note: note.trim(),
    };
    if (expense) updateExpense(expense.id, data);
    else addExpense({ ...data, source: 'manual' });
    haptic(14);
    onClose();
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        onOpened={onOpened}
        title={expense ? 'Edit expense' : 'Add expense'}
        footer={
          <div className="flex gap-2">
            {expense && (
              <button
                aria-label="Delete expense"
                className="btn btn-ghost text-rose-500"
                onClick={() => {
                  deleteExpense(expense.id);
                  onClose();
                }}
              >
                <Trash2 className="h-4.5 w-4.5" />
              </button>
            )}
            <button className="btn btn-primary h-13 flex-1 text-base" disabled={!valid} onClick={save}>
              <Check className="h-5 w-5" />
              {valid ? `Save ${fmt(value)}` : !(value > 0) ? 'Enter an amount' : 'Pick a category'}
            </button>
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="space-y-5"
        >
          {/* Amount */}
          <div style={{ ["--i" as string]: 0 } as CSSProperties} className="sheet-rise rounded-3xl bg-gradient-to-br from-brand-500/10 via-transparent to-fuchsia-500/10 px-4 py-5 text-center ring-1 ring-brand-500/15">
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-3xl font-semibold text-muted">{currencySymbol(profile.currency)}</span>
              <input
                ref={amountRef}
                aria-label="Amount"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(sanitizeAmount(e.target.value))}
                className="tabular w-full max-w-[260px] bg-transparent text-center text-5xl font-extrabold tracking-tight outline-none placeholder:text-slate-300 dark:placeholder:text-ink-500"
                style={{ width: `${Math.max(2, amount.length + 0.5)}ch` }}
              />
            </div>
            {expense?.source === 'recurring' && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                <Repeat className="h-3 w-3" /> Generated by a recurring rule
              </p>
            )}
          </div>

          {/* Categories */}
          <div className="sheet-rise" style={{ ["--i" as string]: 1 } as CSSProperties}>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">Category</span>
              {cat && <span className="text-xs font-semibold" style={{ color: cat.color }}>{cat.name}</span>}
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {sortedCats.map((c, i) => {
                const active = c.id === categoryId;
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => {
                      setCategoryId(c.id);
                      setManualCat(true);
                      haptic(5);
                    }}
                    className={`press flex flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2.5 transition-colors ${
                      active ? 'bg-slate-100 dark:bg-white/5' : 'hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <span
                      style={{ ['--i' as string]: i } as CSSProperties}
                      className="tile-pop"
                    >
                    <span
                      className={`grid h-11 w-11 place-items-center rounded-full text-white transition-transform duration-300 ease-[var(--ease-spring)] ${active ? "scale-110 ring-[3px] ring-offset-2 ring-offset-white dark:ring-offset-ink-850" : "opacity-90"}`}
                      style={{ backgroundColor: c.color, ['--tw-ring-color' as string]: c.color }}
                    >
                      <CategoryIcon name={c.icon} className="h-5 w-5" />
                    </span>
                    </span>
                    <span className="line-clamp-1 w-full text-center text-[10.5px] font-semibold leading-tight tracking-tight">{c.name.split(' ')[0]}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setCatEditor(true)}
                className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 transition hover:bg-slate-100 active:scale-95 dark:hover:bg-ink-700"
              >
                <span className="grid h-11 w-11 place-items-center rounded-full border-2 border-dashed border-slate-300 text-muted dark:border-ink-500">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-semibold text-muted">New</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <div className="sheet-rise relative" style={{ ["--i" as string]: 2 } as CSSProperties}>
            <input
              className="input"
              placeholder={cat ? `What for? (default: ${cat.name})` : 'What was it for?'}
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
              enterKeyHint="done"
            />
            {matching.length > 0 && (
              <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
                {matching.map((s) => (
                  <button
                    type="button"
                    key={s.title}
                    className="chip shrink-0"
                    onClick={() => {
                      setTitle(s.title);
                      setCategoryId(s.categoryId);
                    }}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date */}
          <div className="sheet-rise flex flex-wrap items-center gap-2" style={{ ["--i" as string]: 3 } as CSSProperties}>
            {[
              { v: today, l: 'Today' },
              { v: yesterday, l: 'Yesterday' },
            ].map((d) => (
              <button
                type="button"
                key={d.l}
                onClick={() => setDate(d.v)}
                className={`chip ${date === d.v ? '!bg-brand-500 text-white' : ''}`}
              >
                {d.l}
              </button>
            ))}
            <label className={`chip relative cursor-pointer ${date !== today && date !== yesterday ? '!bg-brand-500 text-white' : ''}`}>
              <CalendarDays className="h-3.5 w-3.5" />
              {date !== today && date !== yesterday
                ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date + 'T00:00'))
                : 'Pick date'}
              <input
                ref={dateRef}
                type="date"
                aria-label="Date"
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
                onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
              />
            </label>
            {!showNote && (
              <button type="button" className="chip ml-auto" onClick={() => setShowNote(true)}>
                <NotebookPen className="h-3.5 w-3.5" /> Note
              </button>
            )}
          </div>

          {showNote && (
            <textarea
              className="input min-h-[70px] resize-none"
              placeholder="Add a note (optional)"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              autoFocus={!expense}
            />
          )}

          {expense?.rawDescription && (
            <p className="break-all rounded-2xl bg-slate-100 p-3 font-mono text-[11px] text-muted dark:bg-ink-700">{expense.rawDescription}</p>
          )}
          <button type="submit" hidden />
        </form>
      </Sheet>

      <CategoryEditor
        open={catEditor}
        onClose={() => setCatEditor(false)}
        onSaved={(id) => {
          setCategoryId(id);
          setManualCat(true);
        }}
      />
    </>
  );
}
