import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { useData } from '../hooks/useData';
import { Sheet } from '../components/Sheet';
import { CategoryBadge, CategoryIcon } from '../components/CategoryIcon';
import { EmptyState, Field, PageHeader, Segmented, Toggle } from '../components/ui';
import { addDays, collectDueDates, friendlyDate, parseISO, todayISO } from '../lib/dates';
import { currencySymbol } from '../lib/format';
import type { Frequency, RecurringRule } from '../lib/types';

const FREQ_LABEL: Record<Frequency, string> = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };
const MONTHLY_FACTOR: Record<Frequency, number> = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 };

function RuleEditor({ open, onClose, rule }: { open: boolean; onClose: () => void; rule: RecurringRule | null }) {
  const { categories, saveRule, deleteRule, profile } = useData();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('bills');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [nextDueDate, setNext] = useState(todayISO());
  const [isActive, setActive] = useState(true);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(rule?.title ?? '');
    setAmount(rule ? String(rule.amount) : '');
    setCategoryId(rule?.categoryId ?? (categories.some((c) => c.id === 'bills') ? 'bills' : categories[0]?.id ?? 'other'));
    setFrequency(rule?.frequency ?? 'monthly');
    setNext(rule?.nextDueDate ?? todayISO());
    setActive(rule?.isActive ?? true);
    setConfirm(false);
  }, [open, rule, categories]);

  const value = parseFloat(amount);
  const valid = title.trim() && value > 0 && nextDueDate;

  const save = () => {
    if (!valid) return;
    const dateChanged = !rule || rule.nextDueDate !== nextDueDate;
    saveRule({
      id: rule?.id,
      title: title.trim(),
      amount: Math.round(value * 100) / 100,
      categoryId,
      frequency,
      nextDueDate,
      isActive,
      anchorDay: dateChanged ? parseISO(nextDueDate).d : rule?.anchorDay,
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={rule ? 'Edit recurring' : 'New recurring expense'}
      footer={
        <div className="flex gap-2">
          {rule && (
            <button
              className={`btn ${confirm ? 'bg-rose-500 text-white' : 'btn-ghost text-rose-500'}`}
              onClick={() => {
                if (!confirm) return setConfirm(true);
                deleteRule(rule.id);
                onClose();
              }}
            >
              <Trash2 className="h-4 w-4" /> {confirm ? 'Confirm' : ''}
            </button>
          )}
          <button className="btn btn-primary flex-1" disabled={!valid} onClick={save}>
            <Check className="h-4 w-4" /> Save
          </button>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        <Field label="Title">
          <input className="input" placeholder="Rent, Netflix, Gym…" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!rule} />
        </Field>
        <Field label="Amount">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted">{currencySymbol(profile.currency)}</span>
            <input className="input tabular pl-10 text-lg font-bold" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
          </div>
        </Field>
        <Field label="Repeats">
          <Segmented value={frequency} onChange={setFrequency} options={(['weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => ({ value: f, label: FREQ_LABEL[f] }))} />
        </Field>
        <Field label="Next due date" hint="Expenses are created automatically on this date when you open the app.">
          <input type="date" className="input" value={nextDueDate} onChange={(e) => e.target.value && setNext(e.target.value)} />
        </Field>
        <Field label="Category">
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className="chip"
                style={categoryId === c.id ? { backgroundColor: c.color, color: '#fff' } : undefined}
              >
                <CategoryIcon name={c.icon} className="h-3.5 w-3.5" /> {c.name}
              </button>
            ))}
          </div>
        </Field>
        <div className="flex items-center justify-between rounded-2xl bg-slate-100 px-4 py-3 dark:bg-ink-700">
          <span className="text-sm font-medium">Active</span>
          <Toggle checked={isActive} onChange={setActive} label="Active" />
        </div>
      </div>
    </Sheet>
  );
}

/** When resuming a paused rule, skip cycles missed while paused (don't backfill). */
function resumeDate(r: RecurringRule): string {
  return collectDueDates(r.nextDueDate, r.frequency, addDays(todayISO(), -1), r.anchorDay).next;
}

export function Recurring() {
  const { rules, catMap, fmt, saveRule } = useData();
  const [editing, setEditing] = useState<{ open: boolean; rule: RecurringRule | null }>({ open: false, rule: null });

  const sorted = useMemo(
    () => [...rules].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.nextDueDate.localeCompare(b.nextDueDate)),
    [rules],
  );
  const monthly = rules.filter((r) => r.isActive).reduce((s, r) => s + r.amount * MONTHLY_FACTOR[r.frequency], 0);

  return (
    <div>
      <PageHeader
        title="Recurring"
        subtitle={rules.length ? `≈ ${fmt(monthly)} per month in active rules` : 'Rent, subscriptions & bills on autopilot'}
        right={
          <button onClick={() => setEditing({ open: true, rule: null })} className="btn btn-primary px-3.5 py-2.5 text-sm">
            <Plus className="h-4 w-4" /> New
          </button>
        }
      />

      {sorted.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Repeat className="h-7 w-7" />}
            title="No recurring expenses"
            text="Add rent, subscriptions or EMIs once — they'll be logged automatically every cycle."
            action={<button onClick={() => setEditing({ open: true, rule: null })} className="btn btn-primary"><Plus className="h-4 w-4" /> Add recurring</button>}
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((r) => {
            const c = catMap.get(r.categoryId);
            return (
              <div key={r.id} className={`card flex items-center gap-3 p-3.5 transition ${r.isActive ? '' : 'opacity-60'}`}>
                <CategoryBadge icon={c?.icon} color={c?.color} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setEditing({ open: true, rule: r })}>
                  <p className="truncate font-semibold">{r.title}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold dark:bg-ink-700">{FREQ_LABEL[r.frequency]}</span>
                    {r.isActive ? (
                      <>
                        <CalendarClock className="ml-1 h-3 w-3" /> {friendlyDate(r.nextDueDate)}
                      </>
                    ) : (
                      <span className="ml-1">Paused</span>
                    )}
                  </p>
                </button>
                <span className="tabular text-right font-bold">{fmt(r.amount)}</span>
                <button aria-label="Edit" onClick={() => setEditing({ open: true, rule: r })} className="hidden h-9 w-9 place-items-center rounded-xl btn-ghost sm:grid">
                  <Pencil className="h-4 w-4" />
                </button>
                <Toggle checked={r.isActive} label={r.isActive ? 'Pause' : 'Resume'} onChange={(v) => saveRule({ ...r, isActive: v, nextDueDate: v ? resumeDate(r) : r.nextDueDate })} />
              </div>
            );
          })}
        </div>
      )}

      <RuleEditor open={editing.open} rule={editing.rule} onClose={() => setEditing((s) => ({ ...s, open: false }))} />
    </div>
  );
}
