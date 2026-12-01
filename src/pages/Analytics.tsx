import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarRange, PieChart as PieIcon, Target, Wallet } from 'lucide-react';
import { useData } from '../hooks/useData';
import { CategoryBadge } from '../components/CategoryIcon';
import { EmptyState, MonthSwitcher, PageHeader } from '../components/ui';
import { periodForKey } from '../lib/dates';
import { byCategory, dailySeries, elapsedDays, inPeriod, sum, trend } from '../lib/stats';
import { budgetLevel, LEVEL_COLORS } from '../lib/budget';

function ChartTip({ active, payload, label, fmt, labelFmt }: {
  active?: boolean;
  payload?: { value: number; name?: string; payload?: Record<string, unknown> }[];
  label?: string | number;
  fmt: (n: number) => string;
  labelFmt?: (l: string | number | undefined, p?: Record<string, unknown>) => string;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-xl bg-white px-3 py-2 text-sm shadow-lg ring-1 ring-slate-900/5 dark:bg-ink-700 dark:ring-white/10">
      <p className="text-xs text-muted">{labelFmt ? labelFmt(label, p.payload) : label ?? p.name}</p>
      <p className="tabular font-bold">{fmt(p.value)}</p>
    </div>
  );
}

export default function Analytics() {
  const { expenses, catMap, fmt, profile, currentPeriodKey, budgets } = useData();
  const [key, setKey] = useState(currentPeriodKey);
  const period = periodForKey(key, profile.monthStartDay);
  const isDark = document.documentElement.classList.contains('dark');
  const surface = isDark ? '#151922' : '#ffffff';
  const compact = (n: number) => fmt(n, true);

  const data = useMemo(() => {
    const list = expenses.filter((e) => inPeriod(e, period));
    const total = sum(list);
    const cats = [...byCategory(list).entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, value]) => {
        const c = catMap.get(id);
        return { id, name: c?.name ?? 'Other', color: c?.color ?? '#64748b', icon: c?.icon, value: Math.round(value * 100) / 100 };
      });
    return {
      total,
      count: list.length,
      cats,
      daily: dailySeries(list, period),
      trend: trend(expenses, key, profile.monthStartDay, 6),
      avg: total / elapsedDays(period),
      biggest: [...list].sort((a, b) => b.amount - a.amount)[0],
    };
  }, [expenses, period.start, period.end, catMap, key, profile.monthStartDay]); // eslint-disable-line react-hooks/exhaustive-deps

  const overall = budgets.find((b) => b.categoryId === 'overall');
  const remaining = overall ? overall.monthlyLimit - data.total : null;
  const lvl = overall ? budgetLevel(data.total, overall.monthlyLimit) : 'ok';

  const kpis = [
    { label: 'Total spent', value: fmt(data.total), sub: `${data.count} transactions`, icon: Wallet, tone: 'text-brand-500 bg-brand-500/10' },
    {
      label: 'Remaining budget',
      value: remaining === null ? '—' : remaining >= 0 ? fmt(remaining) : `−${fmt(-remaining)}`,
      sub: overall ? `of ${fmt(overall.monthlyLimit)}` : 'No budget set',
      icon: Target,
      tone: overall ? `${LEVEL_COLORS[lvl].text} ${LEVEL_COLORS[lvl].soft}` : 'text-slate-500 bg-slate-500/10',
    },
    { label: 'Daily average', value: fmt(Math.round(data.avg)), sub: data.biggest ? `Biggest: ${fmt(data.biggest.amount)}` : '—', icon: CalendarRange, tone: 'text-sky-500 bg-sky-500/10' },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Analytics" right={<MonthSwitcher value={key} onChange={setKey} monthStartDay={profile.monthStartDay} maxKey={currentPeriodKey} />} />

      <section className="grid gap-3 sm:grid-cols-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card flex items-center gap-3 p-4 sm:block">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl sm:mb-3 ${k.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{k.label}</p>
                <p className="tabular truncate text-xl font-extrabold">{k.value}</p>
                <p className="truncate text-xs text-muted">{k.sub}</p>
              </div>
            </div>
          );
        })}
      </section>

      {data.count === 0 ? (
        <div className="card">
          <EmptyState icon={<PieIcon className="h-7 w-7" />} title="No spending this month" text="Charts will appear once you add expenses for this period." />
        </div>
      ) : (
        <>
          <section className="card p-4">
            <h2 className="font-bold">By category</h2>
            <div className="mt-2 grid items-center gap-4 sm:grid-cols-[220px_1fr]">
              <div className="relative mx-auto h-[220px] w-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.cats}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={70}
                      outerRadius={104}
                      paddingAngle={data.cats.length > 1 ? 1.5 : 0}
                      cornerRadius={4}
                      stroke={surface}
                      strokeWidth={2}
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive
                    >
                      {data.cats.map((c) => (
                        <Cell key={c.id} fill={c.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTip fmt={fmt} labelFmt={(_, p) => String(p?.name ?? '')} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xs text-muted">Total</span>
                  <span className="tabular text-lg font-extrabold">{compact(data.total)}</span>
                </div>
              </div>
              <ul className="space-y-1">
                {data.cats.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-xl px-1 py-1.5">
                    <CategoryBadge icon={c.icon} color={c.color} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                    <span className="w-12 text-right text-xs font-semibold text-muted">{((c.value / data.total) * 100).toFixed(1)}%</span>
                    <span className="tabular w-24 text-right text-sm font-bold">{fmt(c.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="card p-4">
            <h2 className="font-bold">Daily spending</h2>
            <p className="text-xs text-muted">{period.label}</p>
            <div className="mt-3 h-52 text-slate-400 dark:text-slate-500">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.daily} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barCategoryGap={2}>
                  <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'currentColor', fontSize: 11 }} interval="preserveStartEnd" minTickGap={12} />
                  <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: 'currentColor', fontSize: 11 }} tickFormatter={compact} />
                  <Tooltip
                    cursor={{ fill: 'currentColor', fillOpacity: 0.08 }}
                    content={<ChartTip fmt={fmt} labelFmt={(_, p) => new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(String(p?.date) + 'T00:00'))} />}
                  />
                  <Bar dataKey="amount" fill="#1f6bff" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}

      <section className="card p-4">
        <h2 className="font-bold">6-month trend</h2>
        <p className="text-xs text-muted">Total spent per month</p>
        <div className="mt-3 h-52 text-slate-400 dark:text-slate-500">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.trend} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'currentColor', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: 'currentColor', fontSize: 11 }} tickFormatter={compact} />
              <Tooltip cursor={{ fill: 'currentColor', fillOpacity: 0.08 }} content={<ChartTip fmt={fmt} />} />
              <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={40}>
                {data.trend.map((t) => (
                  <Cell key={t.key} fill={t.key === key ? '#1f6bff' : isDark ? '#1e335f' : '#bcd3ff'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
