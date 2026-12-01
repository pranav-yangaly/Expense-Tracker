import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, CheckCircle2, CopyCheck, FileSpreadsheet, Info, Settings2, Upload } from 'lucide-react';
import { Sheet } from './Sheet';
import { CategoryIcon } from './CategoryIcon';
import { Field, Toggle } from './ui';
import { useData, type NewExpense } from '../hooks/useData';
import { useToast } from '../hooks/useToast';
import { detectColumns, detectHeaderRow, isMappingUsable, parseCsvText, rowsToTransactions, type ColumnMapping, type ParsedTxn } from '../lib/csv';
import { importHashes } from '../lib/hash';
import { categorize, merchantKeyword } from '../lib/categorize';
import type { Expense } from '../lib/types';

type Status = 'new' | 'existing' | 'possibleDup';
interface Row {
  key: string;
  txn: ParsedTxn;
  hash: string;
  title: string;
  categoryId: string;
  include: boolean;
  status: Status;
  dupOf?: Expense;
  touched: boolean;
}

const FIELDS: { key: keyof ColumnMapping; label: string; required?: boolean }[] = [
  { key: 'date', label: 'Date', required: true },
  { key: 'description', label: 'Description / Narration', required: true },
  { key: 'debit', label: 'Debit / Withdrawal' },
  { key: 'credit', label: 'Credit / Deposit' },
  { key: 'amount', label: 'Amount (single column)' },
  { key: 'drcr', label: 'Dr / Cr indicator' },
  { key: 'reference', label: 'Reference / UTR' },
];

export default function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { expenses, categories, catMap, fmt, importExpenses, addKeyword } = useData();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<'pick' | 'map' | 'preview' | 'done'>('pick');
  const [fileName, setFileName] = useState('');
  const [raw, setRaw] = useState<unknown[][]>([]);
  const [headerIdx, setHeaderIdx] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [includeCredits, setIncludeCredits] = useState(false);
  const [suggest, setSuggest] = useState<{ keyword: string; title: string; categoryId: string } | null>(null);
  const [error, setError] = useState('');
  const [imported, setImported] = useState(0);
  const [dragging, setDragging] = useState(false);

  const existingHashes = useMemo(() => new Set(expenses.map((e) => e.importHash).filter(Boolean) as string[]), [expenses]);

  const buildRows = (data: unknown[][], h: number, m: ColumnMapping) => {
    const txns = rowsToTransactions(data, h, m);
    if (!txns.length) {
      setError('No transactions found with this column mapping.');
      return false;
    }
    const hashes = importHashes(txns.map((t) => ({ date: t.date, amount: t.amount, narration: t.narration, reference: t.reference, isCredit: t.isCredit })));
    const manual = expenses.filter((e) => e.source === 'manual');
    const next: Row[] = txns.map((t, i) => {
      const hash = hashes[i];
      const existing = existingHashes.has(hash);
      const dupOf = !existing && !t.isCredit ? manual.find((e) => e.date === t.date && Math.abs(e.amount - t.amount) < 0.005) : undefined;
      const status: Status = existing ? 'existing' : dupOf ? 'possibleDup' : 'new';
      return {
        key: `${i}_${hash}`,
        txn: t,
        hash,
        title: t.title,
        categoryId: categorize(`${t.title} ${t.narration}`, categories),
        include: status === 'new' && !t.isCredit,
        status,
        dupOf,
        touched: false,
      };
    });
    setRows(next);
    setError('');
    return true;
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    setFileName(f.name);
    const text = await f.text();
    const data = parseCsvText(text);
    if (!data.length) return setError('This file appears to be empty.');
    setRaw(data);
    const h = detectHeaderRow(data);
    const hi = h >= 0 ? h : 0;
    const m = detectColumns(data[hi] ?? []);
    setHeaderIdx(hi);
    setMapping(m);
    if (h >= 0 && isMappingUsable(m) && buildRows(data, hi, m)) setStep('preview');
    else setStep('map');
  };

  const visible = rows.filter((r) => includeCredits || !r.txn.isCredit);
  const toImport = visible.filter((r) => r.include && r.status !== 'existing');
  const counts = {
    existing: visible.filter((r) => r.status === 'existing').length,
    dup: visible.filter((r) => r.status === 'possibleDup').length,
    credits: rows.filter((r) => r.txn.isCredit).length,
  };

  const setRow = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const changeCategory = (row: Row, categoryId: string) => {
    setRows((rs) =>
      rs.map((r) => {
        if (r.key === row.key) return { ...r, categoryId, touched: true };
        // Apply the same choice to other untouched rows from the same merchant
        if (!r.touched && r.title.toLowerCase() === row.title.toLowerCase()) return { ...r, categoryId };
        return r;
      }),
    );
    const keyword = merchantKeyword(row.title);
    const cat = catMap.get(categoryId);
    if (keyword.length >= 3 && cat && !cat.keywords.includes(keyword)) setSuggest({ keyword, title: row.title, categoryId });
  };

  const doImport = () => {
    const payload: NewExpense[] = toImport.map((r) => ({
      id: `csv_${r.hash}`,
      amount: r.txn.amount,
      categoryId: r.categoryId,
      title: r.title.trim() || r.txn.title,
      date: r.txn.date,
      note: r.txn.isCredit ? 'Credit' : '',
      rawDescription: r.txn.narration,
      source: 'csv',
      importHash: r.hash,
    }));
    const n = importExpenses(payload);
    setImported(n);
    setStep('done');
    toast({ kind: 'success', title: `Imported ${n} expense${n === 1 ? '' : 's'}` });
  };

  const reset = () => {
    setStep('pick');
    setRows([]);
    setRaw([]);
    setSuggest(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  // Reopening after a finished import starts fresh.
  useEffect(() => {
    if (open && step === 'done') reset();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = raw[headerIdx] ?? [];
  const colOptions = header.map((h, i) => ({ i, label: `${String.fromCharCode(65 + (i % 26))} · ${String(h ?? '').trim() || '(blank)'}` }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title={
        <span className="flex items-center gap-2">
          {(step === 'map' || step === 'preview') && (
            <button aria-label="Back" onClick={step === 'preview' ? () => setStep('map') : reset} className="grid h-8 w-8 place-items-center rounded-full btn-ghost">
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          Import bank statement
        </span>
      }
      footer={
        step === 'preview' ? (
          <button className="btn btn-primary w-full" disabled={!toImport.length} onClick={doImport}>
            Import {toImport.length} transaction{toImport.length === 1 ? '' : 's'} · {fmt(toImport.reduce((s, r) => s + r.txn.amount, 0))}
          </button>
        ) : step === 'map' ? (
          <button
            className="btn btn-primary w-full"
            disabled={!mapping || !isMappingUsable(mapping)}
            onClick={() => mapping && buildRows(raw, headerIdx, mapping) && setStep('preview')}
          >
            Continue to preview
          </button>
        ) : step === 'done' ? (
          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={reset}>Import another</button>
            <button className="btn btn-primary flex-1" onClick={onClose}>Done</button>
          </div>
        ) : undefined
      }
    >
      {step === 'pick' && (
        <div className="space-y-4 pt-1">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              onFile(e.dataTransfer.files[0]);
            }}
            className={`flex cursor-pointer flex-col items-center rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging ? 'border-brand-500 bg-brand-500/5' : 'border-slate-300 hover:border-brand-400 dark:border-ink-500'
            }`}
          >
            <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-brand-500/10 text-brand-500">
              <Upload className="h-6 w-6" />
            </span>
            <span className="font-semibold">Choose a CSV file</span>
            <span className="mt-1 text-sm text-muted">or drag & drop it here</span>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error && <p className="rounded-2xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
          <div className="rounded-2xl bg-slate-100 p-4 text-sm dark:bg-ink-700">
            <p className="flex items-center gap-2 font-semibold"><Info className="h-4 w-4 text-brand-500" /> Works with most bank exports</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>HDFC, SBI, ICICI, Axis, Kotak and other bank CSV statements</li>
              <li>Header/summary rows are skipped automatically</li>
              <li>UPI narrations are cleaned into merchant names</li>
              <li>Re-importing the same file never creates duplicates</li>
              <li>Everything is processed on your device</li>
            </ul>
          </div>
        </div>
      )}

      {step === 'map' && mapping && (
        <div className="space-y-4 pt-1">
          <p className="flex items-center gap-2 rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
            <Settings2 className="h-4 w-4 shrink-0" /> Tell us which columns hold what. We pre-filled our best guess.
          </p>
          <Field label="Header row" hint={`Row ${headerIdx + 1} of ${raw.length} in ${fileName}`}>
            <select
              className="input"
              value={headerIdx}
              onChange={(e) => {
                const h = Number(e.target.value);
                setHeaderIdx(h);
                setMapping(detectColumns(raw[h] ?? []));
              }}
            >
              {raw.slice(0, 60).map((r, i) => (
                <option key={i} value={i}>
                  Row {i + 1}: {r.map((c) => String(c ?? '').trim()).filter(Boolean).join(' | ').slice(0, 80)}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <Field key={f.key} label={f.label + (f.required ? ' *' : '')}>
                <select className="input" value={mapping[f.key]} onChange={(e) => setMapping({ ...mapping, [f.key]: Number(e.target.value) })}>
                  <option value={-1}>— Not in file —</option>
                  {colOptions.map((o) => (
                    <option key={o.i} value={o.i}>{o.label}</option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          <p className="text-xs text-muted">Pick either separate Debit/Credit columns, or a single Amount column (optionally with a Dr/Cr column).</p>
          {error && <p className="rounded-2xl bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="chip !bg-brand-500/10 text-brand-600 dark:text-brand-300"><FileSpreadsheet className="h-3.5 w-3.5" /> {fileName}</span>
            {counts.existing > 0 && <span className="chip"><CopyCheck className="h-3.5 w-3.5" /> {counts.existing} already imported</span>}
            {counts.dup > 0 && <span className="chip !bg-amber-500/15 text-amber-700 dark:text-amber-300">{counts.dup} possible duplicate{counts.dup > 1 ? 's' : ''}</span>}
          </div>

          {counts.credits > 0 && (
            <div className="flex items-center justify-between rounded-2xl bg-slate-100 px-4 py-3 dark:bg-ink-700">
              <span className="text-sm">
                Include credits / deposits <span className="text-muted">({counts.credits})</span>
              </span>
              <Toggle
                checked={includeCredits}
                label="Include credits"
                onChange={(v) => {
                  setIncludeCredits(v);
                  setRows((rs) => rs.map((r) => (r.txn.isCredit && r.status === 'new' ? { ...r, include: v } : r)));
                }}
              />
            </div>
          )}

          {suggest && (
            <div className="animate-pop flex items-center gap-3 rounded-2xl bg-brand-500/10 p-3">
              <Bookmark className="h-5 w-5 shrink-0 text-brand-500" />
              <p className="flex-1 text-sm">
                Always put <b>{suggest.title}</b> in <b>{catMap.get(suggest.categoryId)?.name}</b> for future imports?
              </p>
              <button className="btn btn-ghost px-3 py-2 text-sm" onClick={() => setSuggest(null)}>No</button>
              <button
                className="btn btn-primary px-3 py-2 text-sm"
                onClick={() => {
                  addKeyword(suggest.categoryId, suggest.keyword);
                  toast({ kind: 'success', title: `Saved “${suggest.keyword}” keyword` });
                  setSuggest(null);
                }}
              >
                Save
              </button>
            </div>
          )}

          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl ring-1 ring-slate-200 dark:divide-white/5 dark:ring-white/5">
            {visible.slice(0, 500).map((r) => {
              const c = catMap.get(r.categoryId);
              const disabled = r.status === 'existing';
              return (
                <div key={r.key} className={`flex gap-3 p-3 ${disabled ? 'opacity-50' : ''} ${r.status === 'possibleDup' ? 'bg-amber-500/5' : ''}`}>
                  <input
                    type="checkbox"
                    aria-label="Include"
                    className="mt-1 h-5 w-5 shrink-0 accent-brand-500"
                    checked={r.include && !disabled}
                    disabled={disabled}
                    onChange={(e) => setRow(r.key, { include: e.target.checked })}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <input
                        className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none focus:underline"
                        value={r.title}
                        disabled={disabled}
                        onChange={(e) => setRow(r.key, { title: e.target.value })}
                      />
                      <span className={`tabular shrink-0 text-[15px] font-bold ${r.txn.isCredit ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {r.txn.isCredit ? '+' : '−'}{fmt(r.txn.amount)}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[11px] text-muted" title={r.txn.narration}>{r.txn.date} · {r.txn.narration}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="relative inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-xs font-semibold" style={{ backgroundColor: `${c?.color}1f`, color: c?.color }}>
                        <CategoryIcon name={c?.icon} className="h-3.5 w-3.5" />
                        {c?.name}
                        <select
                          aria-label="Category"
                          className="absolute inset-0 cursor-pointer opacity-0"
                          value={r.categoryId}
                          disabled={disabled}
                          onChange={(e) => changeCategory(r, e.target.value)}
                        >
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                          ))}
                        </select>
                      </label>
                      {disabled && <span className="text-xs font-semibold text-muted">Already imported — skipped</span>}
                      {r.status === 'possibleDup' && r.dupOf && (
                        <span className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold text-amber-700 dark:text-amber-300">Matches “{r.dupOf.title}”</span>
                          <button
                            className={`rounded-full px-2.5 py-1 font-semibold ${!r.include ? 'bg-amber-500 text-white' : 'bg-slate-200 dark:bg-ink-600'}`}
                            onClick={() => setRow(r.key, { include: false })}
                          >
                            Skip
                          </button>
                          <button
                            className={`rounded-full px-2.5 py-1 font-semibold ${r.include ? 'bg-brand-500 text-white' : 'bg-slate-200 dark:bg-ink-600'}`}
                            onClick={() => setRow(r.key, { include: true })}
                          >
                            Import
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {visible.length > 500 && <p className="text-center text-xs text-muted">Previewing first 500 of {visible.length}. All selected rows will be imported.</p>}
        </div>
      )}

      {step === 'done' && (
        <div className="flex flex-col items-center py-10 text-center">
          <CheckCircle2 className="mb-3 h-14 w-14 text-emerald-500" />
          <p className="text-lg font-bold">Imported {imported} transaction{imported === 1 ? '' : 's'}</p>
          <p className="mt-1 text-sm text-muted">They’ll sync to your other devices automatically.</p>
        </div>
      )}
    </Sheet>
  );
}
