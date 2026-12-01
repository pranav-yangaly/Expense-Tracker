import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SERVER_TS, type AppUser, type Backend, type DocData, type Op } from '../data/backend';
import type { Budget, Category, Expense, Profile, RecurringRule } from '../lib/types';
import { DEFAULT_CATEGORIES, DEFAULT_PROFILE } from '../lib/defaults';
import { collectDueDates, parseISO, periodForKey, periodKeyForDate, todayISO } from '../lib/dates';
import { crossedThreshold } from '../lib/budget';
import { formatMoney } from '../lib/format';
import { useToast } from './useToast';

export type NewExpense = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

interface DataCtx {
  user: AppUser;
  isLocal: boolean;
  ready: boolean;
  profile: Profile;
  categories: Category[];
  catMap: Map<string, Category>;
  expenses: Expense[];
  budgets: Budget[];
  rules: RecurringRule[];
  currentPeriodKey: string;
  fmt: (n: number, compact?: boolean) => string;
  addExpense: (e: NewExpense) => string;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  importExpenses: (rows: NewExpense[]) => number;
  saveCategory: (c: Omit<Category, 'id'> & { id?: string }) => string;
  deleteCategory: (id: string) => void;
  addKeyword: (categoryId: string, keyword: string) => void;
  setBudget: (categoryId: string, limit: number) => void;
  saveRule: (r: Omit<RecurringRule, 'id'> & { id?: string }) => void;
  deleteRule: (id: string) => void;
  updateProfile: (patch: Partial<Profile>) => void;
}

const Ctx = createContext<DataCtx | null>(null);

function toMillis(v: unknown): number {
  if (typeof v === 'number') return v;
  const t = v as { toMillis?: () => number } | null | undefined;
  return t && typeof t.toMillis === 'function' ? t.toMillis() : 0;
}

/** Firestore rejects `undefined` values; also strip UI-only fields. */
function clean(o: object): DocData {
  const out: DocData = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && k !== '_ts' && k !== 'id') out[k] = v;
  return out;
}

export function DataProvider({ user, backend, children }: { user: AppUser; backend: Backend; children: ReactNode }) {
  const { toast } = useToast();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [rules, setRules] = useState<RecurringRule[] | null>(null);
  const [rulesFromServer, setRulesFromServer] = useState(false);
  const seeded = useRef(false);
  const recurringDone = useRef(false);
  const expensesRef = useRef<Expense[]>([]);

  const fail = useCallback(
    (err: unknown) => {
      console.error(err);
      toast({ kind: 'error', title: 'Could not save', message: err instanceof Error ? err.message : String(err) });
    },
    [toast],
  );

  // Fire-and-forget so the UI stays instant (Firestore resolves only after the server acks).
  const commit = useCallback((ops: Op[]) => {
    if (ops.length) backend.commit(ops).catch(fail);
  }, [backend, fail]);

  // ---- Subscriptions -------------------------------------------------------
  useEffect(() => {
    const unsubs = [
      backend.watch('settings', (docs, fromServer) => {
        const p = docs.find((d) => d.id === 'profile');
        if (p) {
          setProfile({ ...DEFAULT_PROFILE, ...(p.data as Partial<Profile>) });
        } else if (fromServer && !seeded.current) {
          // First sign-in: seed profile + starter categories.
          seeded.current = true;
          commit([
            { kind: 'set', col: 'settings', id: 'profile', data: { ...DEFAULT_PROFILE } },
            ...DEFAULT_CATEGORIES.map(({ id, ...c }): Op => ({ kind: 'set', col: 'categories', id, data: { ...c } })),
          ]);
          setProfile(DEFAULT_PROFILE);
        }
      }, fail),
      backend.watch('categories', (docs) => {
        const list = docs.map((d) => {
          const data = d.data as Omit<Category, 'id'>;
          return { ...data, id: d.id, keywords: data.keywords ?? [] };
        });
        const order = DEFAULT_CATEGORIES.map((c) => c.id);
        const rank = (id: string) => (id === 'other' ? 999 : order.indexOf(id) === -1 ? 500 : order.indexOf(id));
        list.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
        setCategories(list);
      }, fail),
      backend.watch('expenses', (docs) => {
        const list = docs.map((d) => ({ ...d.data, id: d.id, _ts: toMillis(d.data.createdAt) }) as Expense & { _ts: number });
        list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b._ts - a._ts));
        expensesRef.current = list;
        setExpenses(list);
      }, fail),
      backend.watch('budgets', (docs) => {
        setBudgets(docs.map((d) => ({ ...(d.data as Omit<Budget, 'id'>), id: d.id })));
      }, fail),
      backend.watch('recurringRules', (docs, fromServer) => {
        setRules(docs.map((d) => ({ ...(d.data as Omit<RecurringRule, 'id'>), id: d.id })));
        if (fromServer) setRulesFromServer(true);
      }, fail),
    ];
    return () => unsubs.forEach((u) => u());
  }, [backend, commit, fail]);

  const ready = !!profile && !!categories && !!expenses && !!rules;
  const prof = profile ?? DEFAULT_PROFILE;
  const currency = prof.currency;
  const fmt = useCallback((n: number, compact = false) => formatMoney(n, currency, compact), [currency]);
  const catMap = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories]);
  const currentPeriodKey = periodKeyForDate(todayISO(), prof.monthStartDay);

  // ---- Budget alerts --------------------------------------------------------
  const budgetsRef = useRef(budgets);
  budgetsRef.current = budgets;
  const catMapRef = useRef(catMap);
  catMapRef.current = catMap;

  const checkBudgets = useCallback(
    (added: { date: string; amount: number; categoryId: string }[]) => {
      if (!budgetsRef.current.length || !added.length) return;
      const periodKeys = new Set(added.map((a) => periodKeyForDate(a.date, prof.monthStartDay)));
      for (const key of periodKeys) {
        const p = periodForKey(key, prof.monthStartDay);
        const inP = (d: string) => d >= p.start && d <= p.end;
        const existing = expensesRef.current.filter((e) => inP(e.date));
        const newOnes = added.filter((a) => inP(a.date));
        for (const b of budgetsRef.current) {
          const match = (cid: string) => b.categoryId === 'overall' || cid === b.categoryId;
          const before = existing.filter((e) => match(e.categoryId)).reduce((s, e) => s + e.amount, 0);
          const delta = newOnes.filter((e) => match(e.categoryId)).reduce((s, e) => s + e.amount, 0);
          if (!delta) continue;
          const hit = crossedThreshold(before, before + delta, b.monthlyLimit);
          if (!hit) continue;
          const name = b.categoryId === 'overall' ? 'Overall budget' : `${catMapRef.current.get(b.categoryId)?.name ?? 'Category'} budget`;
          toast({
            kind: hit === 100 ? 'error' : 'warn',
            title: hit === 100 ? `${name} exceeded` : `${name} at ${Math.floor(((before + delta) / b.monthlyLimit) * 100)}%`,
            message: `${formatMoney(before + delta, currency)} of ${formatMoney(b.monthlyLimit, currency)} spent · ${p.label}`,
            duration: 6000,
          });
        }
      }
    },
    [currency, prof.monthStartDay, toast],
  );

  // ---- Mutations -------------------------------------------------------------
  const addExpense = useCallback<DataCtx['addExpense']>(
    ({ id, ...e }) => {
      const docId = id ?? backend.newId('expenses');
      checkBudgets([e]);
      commit([{ kind: 'set', col: 'expenses', id: docId, data: { ...clean(e), createdAt: SERVER_TS, updatedAt: SERVER_TS } }]);
      return docId;
    },
    [backend, checkBudgets, commit],
  );

  const updateExpense = useCallback<DataCtx['updateExpense']>(
    (id, patch) => {
      const { createdAt: _c, ...rest } = patch;
      void _c;
      const prev = expensesRef.current.find((x) => x.id === id);
      if (prev && (patch.amount !== undefined || patch.categoryId || patch.date)) {
        const next = { ...prev, ...patch };
        const all = expensesRef.current;
        expensesRef.current = all.filter((x) => x.id !== id);
        checkBudgets([{ date: next.date, amount: next.amount, categoryId: next.categoryId }]);
        expensesRef.current = all;
      }
      commit([{ kind: 'update', col: 'expenses', id, data: { ...clean(rest), updatedAt: SERVER_TS } }]);
    },
    [checkBudgets, commit],
  );

  const deleteExpense = useCallback<DataCtx['deleteExpense']>(
    (id) => {
      const prev = expensesRef.current.find((x) => x.id === id);
      commit([{ kind: 'delete', col: 'expenses', id }]);
      if (prev) {
        toast({
          kind: 'info',
          title: 'Expense deleted',
          message: prev.title,
          action: { label: 'Undo', onClick: () => commit([{ kind: 'set', col: 'expenses', id, data: { ...clean(prev), updatedAt: SERVER_TS } }]) },
          duration: 5000,
        });
      }
    },
    [commit, toast],
  );

  const importExpenses = useCallback<DataCtx['importExpenses']>(
    (rows) => {
      if (!rows.length) return 0;
      checkBudgets(rows);
      commit(
        rows.map(({ id, ...e }) => ({
          kind: 'set',
          col: 'expenses',
          id: id ?? backend.newId('expenses'),
          data: { ...clean(e), createdAt: SERVER_TS, updatedAt: SERVER_TS },
        })),
      );
      return rows.length;
    },
    [backend, checkBudgets, commit],
  );

  const saveCategory = useCallback<DataCtx['saveCategory']>(
    ({ id, ...c }) => {
      const docId = id ?? backend.newId('categories');
      commit([{ kind: 'set', col: 'categories', id: docId, data: clean(c), merge: true }]);
      return docId;
    },
    [backend, commit],
  );

  const deleteCategory = useCallback<DataCtx['deleteCategory']>(
    (id) => {
      if (id === 'other') return;
      commit([
        ...expensesRef.current.filter((e) => e.categoryId === id).map((e): Op => ({ kind: 'update', col: 'expenses', id: e.id, data: { categoryId: 'other' } })),
        ...(rules ?? []).filter((r) => r.categoryId === id).map((r): Op => ({ kind: 'update', col: 'recurringRules', id: r.id, data: { categoryId: 'other' } })),
        ...budgets.filter((b) => b.categoryId === id).map((b): Op => ({ kind: 'delete', col: 'budgets', id: b.id })),
        { kind: 'delete', col: 'categories', id },
      ]);
    },
    [budgets, commit, rules],
  );

  const addKeyword = useCallback<DataCtx['addKeyword']>(
    (categoryId, keyword) => {
      const c = catMapRef.current.get(categoryId);
      const kw = keyword.trim().toLowerCase();
      if (!c || !kw || c.keywords.includes(kw)) return;
      const ops: Op[] = [];
      // Remove from any other category so the new choice wins next time.
      for (const other of catMapRef.current.values()) {
        if (other.id !== categoryId && other.keywords.includes(kw)) {
          ops.push({ kind: 'update', col: 'categories', id: other.id, data: { keywords: other.keywords.filter((k) => k !== kw) } });
        }
      }
      ops.push({ kind: 'update', col: 'categories', id: categoryId, data: { keywords: [...c.keywords, kw] } });
      commit(ops);
    },
    [commit],
  );

  const setBudget = useCallback<DataCtx['setBudget']>(
    (categoryId, limit) => {
      commit([
        !limit || limit <= 0
          ? { kind: 'delete', col: 'budgets', id: categoryId }
          : { kind: 'set', col: 'budgets', id: categoryId, data: { categoryId, monthlyLimit: limit } },
      ]);
    },
    [commit],
  );

  const saveRule = useCallback<DataCtx['saveRule']>(
    ({ id, ...r }) => {
      const anchorDay = r.anchorDay ?? parseISO(r.nextDueDate).d;
      // If the rule is already due, process it right away.
      if (r.isActive && r.nextDueDate <= todayISO()) recurringDone.current = false;
      commit([{ kind: 'set', col: 'recurringRules', id: id ?? backend.newId('recurringRules'), data: clean({ ...r, anchorDay }), merge: true }]);
    },
    [backend, commit],
  );

  const deleteRule = useCallback<DataCtx['deleteRule']>((id) => commit([{ kind: 'delete', col: 'recurringRules', id }]), [commit]);

  const updateProfile = useCallback<DataCtx['updateProfile']>(
    (patch) => {
      setProfile((p) => ({ ...(p ?? DEFAULT_PROFILE), ...patch }));
      commit([{ kind: 'set', col: 'settings', id: 'profile', data: clean(patch), merge: true }]);
    },
    [commit],
  );

  // ---- Recurring processing on launch (idempotent IDs) ----------------------
  const [graceElapsed, setGraceElapsed] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGraceElapsed(true), 4000);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || !rules || recurringDone.current) return;
    if (!rulesFromServer && !graceElapsed) return; // prefer fresh server state, fall back to cache offline
    recurringDone.current = true;
    const today = todayISO();
    const generated: { date: string; amount: number; categoryId: string }[] = [];
    const ops: Op[] = [];
    for (const r of rules) {
      if (!r.isActive || !r.nextDueDate || r.nextDueDate > today) continue;
      const { due, next } = collectDueDates(r.nextDueDate, r.frequency, today, r.anchorDay, 120);
      for (const d of due) {
        const id = `${r.id}_${d}`;
        if (expensesRef.current.some((e) => e.id === id)) continue;
        ops.push({
          kind: 'set',
          col: 'expenses',
          id,
          data: { amount: r.amount, categoryId: r.categoryId, title: r.title, date: d, note: '', source: 'recurring', recurringRuleId: r.id, createdAt: SERVER_TS, updatedAt: SERVER_TS },
        });
        generated.push({ date: d, amount: r.amount, categoryId: r.categoryId });
      }
      ops.push({ kind: 'update', col: 'recurringRules', id: r.id, data: { nextDueDate: next } });
    }
    if (ops.length) {
      checkBudgets(generated);
      commit(ops);
      if (generated.length) toast({ kind: 'success', title: `Added ${generated.length} recurring expense${generated.length > 1 ? 's' : ''}` });
    }
  }, [checkBudgets, commit, graceElapsed, ready, rules, rulesFromServer, toast]);

  const value = useMemo<DataCtx>(
    () => ({
      user,
      isLocal: backend.isLocal,
      ready,
      profile: prof,
      categories: categories ?? [],
      catMap,
      expenses: expenses ?? [],
      budgets,
      rules: rules ?? [],
      currentPeriodKey,
      fmt,
      addExpense,
      updateExpense,
      deleteExpense,
      importExpenses,
      saveCategory,
      deleteCategory,
      addKeyword,
      setBudget,
      saveRule,
      deleteRule,
      updateProfile,
    }),
    [user, backend.isLocal, ready, prof, categories, catMap, expenses, budgets, rules, currentPeriodKey, fmt, addExpense, updateExpense, deleteExpense, importExpenses, saveCategory, deleteCategory, addKeyword, setBudget, saveRule, deleteRule, updateProfile],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData must be used inside DataProvider');
  return c;
}
