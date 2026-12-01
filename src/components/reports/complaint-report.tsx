'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useLabels } from '@/lib/i18n/labels';
import { PriorityBadge } from '@/components/ui/priority-badge';
import type { Department, IssueRanked } from '@/types';

// Validated (dataviz validator) in light + dark: CVD ΔE ≥ 14, contrast ≥ 3:1
const C_RESOLVED = '#0d9488';
const C_PENDING = '#d97706';

const RANGE_LABELS: Record<string, string> = { '7': '7 days', '30': '30 days', '90': '90 days', all: 'All time' };
const AGE_BUCKETS = [
  { label: '< 1 day', max: 1 },
  { label: '1–3 days', max: 3 },
  { label: '3–7 days', max: 7 },
  { label: '1–4 weeks', max: 30 },
  { label: '> 1 month', max: Infinity },
];

interface Props {
  issues: IssueRanked[];
  departments: Department[];
  range: string;
  generatedAt: string;
}

const days = (from: string, to = Date.now()) => (to - new Date(from).getTime()) / 86400_000;
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function Tile({ value, label, sub }: { value: string | number; label: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <p className="text-2xl font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50">{value}</p>
      <p className="mt-0.5 text-[11px] font-semibold text-zinc-500">{label}</p>
      {sub && <p className="text-[10px] text-zinc-400">{sub}</p>}
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

export function ComplaintReport({ issues, departments, range, generatedAt }: Props) {
  const L = useLabels();
  const [hover, setHover] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  const data = useMemo(() => {
    const pending = issues.filter((i) => i.status !== 'resolved');
    const resolved = issues.filter((i) => i.status === 'resolved');
    const overdue = pending.filter((i) => i.is_overdue);
    const pendingAges = pending.map((i) => days(i.created_at));
    const resHours = resolved
      .filter((i) => i.resolved_at)
      .map((i) => (new Date(i.resolved_at!).getTime() - new Date(i.created_at).getTime()) / 36e5);

    // by category
    const catMap = new Map<string, { pending: number; resolved: number }>();
    for (const i of issues) {
      const k = i.category || 'other';
      const e = catMap.get(k) ?? { pending: 0, resolved: 0 };
      if (i.status === 'resolved') e.resolved++;
      else e.pending++;
      catMap.set(k, e);
    }
    const categories = Array.from(catMap.entries())
      .map(([category, v]) => ({ category, ...v, total: v.pending + v.resolved }))
      .sort((a, b) => b.pending - a.pending || b.total - a.total);
    const catMax = Math.max(1, ...categories.map((c) => c.total));

    // aging of pending
    const aging = AGE_BUCKETS.map((b, idx) => {
      const min = idx === 0 ? 0 : AGE_BUCKETS[idx - 1].max;
      return { label: b.label, count: pendingAges.filter((a) => a >= min && a < b.max).length };
    });
    const agingMax = Math.max(1, ...aging.map((a) => a.count));

    // priority of pending
    const bands = { P1: 0, P2: 0, P3: 0, P4: 0 } as Record<'P1' | 'P2' | 'P3' | 'P4', number>;
    for (const i of pending) if (i.priority_band) bands[i.priority_band]++;

    // departments
    const depts = departments
      .map((d) => {
        const mine = issues.filter((i) => i.department_id === d.id);
        const res = mine.filter((i) => i.status === 'resolved');
        const hrs = res
          .filter((i) => i.resolved_at)
          .map((i) => (new Date(i.resolved_at!).getTime() - new Date(i.created_at).getTime()) / 36e5);
        return {
          id: d.id,
          name: d.name,
          total: mine.length,
          pending: mine.length - res.length,
          resolved: res.length,
          overdue: mine.filter((i) => i.is_overdue && i.status !== 'resolved').length,
          rate: mine.length ? Math.round((res.length / mine.length) * 100) : null,
          avgHours: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
        };
      })
      .filter((d) => d.total > 0)
      .sort((a, b) => b.pending - a.pending || b.total - a.total);
    const unassigned = issues.filter((i) => !i.department_id).length;

    return {
      total: issues.length,
      pending: pending.length,
      resolved: resolved.length,
      overdue: overdue.length,
      rate: issues.length ? Math.round((resolved.length / issues.length) * 100) : 0,
      medianAge: median(pendingAges),
      avgResolution: resHours.length ? Math.round(resHours.reduce((a, b) => a + b, 0) / resHours.length) : null,
      categories,
      catMax,
      aging,
      agingMax,
      bands,
      depts,
      unassigned,
      oldestPending: [...pending].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).slice(0, 5),
    };
  }, [issues, departments]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-3 pb-10 pt-4 sm:px-4 print:max-w-none print:px-0">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Complaint Report</h1>
          <p className="text-xs text-zinc-500">
            Pending vs resolved complaints · {RANGE_LABELS[range]} · generated{' '}
            {new Date(generatedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="flex rounded-full border border-zinc-200 bg-white p-0.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            {Object.keys(RANGE_LABELS).map((r) => (
              <Link
                key={r}
                href={`/reports?range=${r}`}
                className={`rounded-full px-3 py-1 font-semibold ${
                  r === range ? 'bg-teal-600 text-white' : 'text-zinc-600 hover:text-teal-600 dark:text-zinc-300'
                }`}
              >
                {RANGE_LABELS[r]}
              </Link>
            ))}
          </div>
          <a
            href={`/api/reports/export?range=${range}`}
            className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            ⬇ CSV
          </a>
          <button
            onClick={() => window.print()}
            className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:border-teal-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            🖨 Print / PDF
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <Tile value={data.total} label="Complaints" />
        <Tile value={data.pending} label="Pending" sub={`${data.overdue} overdue`} />
        <Tile value={data.resolved} label="Resolved" sub={`${data.rate}% resolution rate`} />
        <Tile value={data.overdue} label="Overdue (pending)" sub="past SLA deadline" />
        <Tile value={data.medianAge !== null ? `${data.medianAge.toFixed(1)}d` : '—'} label="Median wait" sub="age of pending" />
        <Tile value={data.avgResolution !== null ? `${data.avgResolution}h` : '—'} label="Avg time to resolve" />
      </div>

      {data.total === 0 && (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No complaints in this period.
        </p>
      )}

      {data.total > 0 && (
        <>
          {/* Pending vs resolved by category */}
          <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Pending vs resolved by category</h2>
              <div className="flex items-center gap-3">
                <LegendDot color={C_PENDING} label="Pending" />
                <LegendDot color={C_RESOLVED} label="Resolved" />
                <button onClick={() => setShowTable((v) => !v)} className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 print:hidden">
                  {showTable ? 'Chart' : 'Table'}
                </button>
              </div>
            </div>

            {showTable ? (
              <table className="w-full text-xs">
                <thead className="text-left text-zinc-500">
                  <tr>
                    <th className="py-1 font-semibold">Category</th>
                    <th className="py-1 text-right font-semibold">Pending</th>
                    <th className="py-1 text-right font-semibold">Resolved</th>
                    <th className="py-1 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="text-zinc-800 dark:text-zinc-200">
                  {data.categories.map((c) => (
                    <tr key={c.category} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="py-1.5">{L.category(c.category)}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.pending}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.resolved}</td>
                      <td className="py-1.5 text-right tabular-nums">{c.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="space-y-2">
                {data.categories.map((c) => {
                  const key = `cat-${c.category}`;
                  return (
                    <div
                      key={c.category}
                      className="group relative grid grid-cols-[minmax(90px,30%)_1fr] items-center gap-3"
                      onMouseEnter={() => setHover(key)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(key)}
                      onBlur={() => setHover(null)}
                      tabIndex={0}
                    >
                      <span className="truncate text-xs text-zinc-700 dark:text-zinc-300">{L.category(c.category)}</span>
                      <div className="flex h-5 items-center gap-[2px]" style={{ width: `${(c.total / data.catMax) * 100}%`, minWidth: 8 }}>
                        {c.pending > 0 && (
                          <div
                            className="h-full rounded-l-[4px] last:rounded-r-[4px]"
                            style={{ backgroundColor: C_PENDING, flexGrow: c.pending, opacity: hover && hover !== key ? 0.45 : 1 }}
                          />
                        )}
                        {c.resolved > 0 && (
                          <div
                            className="h-full rounded-r-[4px] first:rounded-l-[4px]"
                            style={{ backgroundColor: C_RESOLVED, flexGrow: c.resolved, opacity: hover && hover !== key ? 0.45 : 1 }}
                          />
                        )}
                        <span className="ml-1.5 shrink-0 text-[11px] tabular-nums text-zinc-500">
                          {c.pending}/{c.total}
                        </span>
                      </div>
                      {hover === key && (
                        <div className="pointer-events-none absolute -top-9 left-[30%] z-10 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
                          <strong>{L.category(c.category)}</strong> · {c.pending} pending · {c.resolved} resolved
                        </div>
                      )}
                    </div>
                  );
                })}
                <p className="pt-1 text-[10px] text-zinc-400">Numbers show pending / total. Sorted by most pending.</p>
              </div>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Aging of pending */}
            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">How long pending complaints have waited</h2>
              <div className="flex h-36 items-end gap-3 border-b border-zinc-200 pb-0 dark:border-zinc-800">
                {data.aging.map((a) => {
                  const key = `age-${a.label}`;
                  return (
                    <div
                      key={a.label}
                      className="relative flex h-full flex-1 flex-col items-center justify-end"
                      onMouseEnter={() => setHover(key)}
                      onMouseLeave={() => setHover(null)}
                    >
                      <span className="mb-1 text-[11px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">{a.count}</span>
                      <div
                        className="w-full max-w-[44px] rounded-t-[4px]"
                        style={{
                          height: `${(a.count / data.agingMax) * 80}%`,
                          minHeight: a.count ? 3 : 0,
                          backgroundColor: C_PENDING,
                          opacity: hover && hover.startsWith('age-') && hover !== key ? 0.45 : 1,
                        }}
                      />
                      {hover === key && (
                        <div className="pointer-events-none absolute -top-7 z-10 whitespace-nowrap rounded-lg bg-zinc-900 px-2 py-1 text-[11px] text-white dark:bg-zinc-100 dark:text-zinc-900">
                          {a.count} pending for {a.label}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-3">
                {data.aging.map((a) => (
                  <span key={a.label} className="flex-1 text-center text-[10px] text-zinc-500">
                    {a.label}
                  </span>
                ))}
              </div>
            </section>

            {/* Priority of pending + oldest */}
            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Pending by priority</h2>
              <div className="grid grid-cols-4 gap-2">
                {(['P1', 'P2', 'P3', 'P4'] as const).map((b) => (
                  <div key={b} className="rounded-xl bg-zinc-50 p-2 text-center dark:bg-zinc-800/60">
                    <PriorityBadge band={b} />
                    <p className="mt-1 text-lg font-extrabold tabular-nums text-zinc-900 dark:text-zinc-50">{data.bands[b]}</p>
                  </div>
                ))}
              </div>
              <h3 className="pt-1 text-xs font-bold text-zinc-700 dark:text-zinc-300">Longest-waiting complaints</h3>
              <ul className="space-y-1.5">
                {data.oldestPending.map((i) => (
                  <li key={i.id}>
                    <Link href={`/issues/${i.id}`} className="flex items-center justify-between gap-2 text-xs hover:text-teal-600">
                      <span className="truncate text-zinc-700 dark:text-zinc-300">
                        {L.category(i.category)} · {i.status.replace(/_/g, ' ')}
                      </span>
                      <span className="shrink-0 tabular-nums text-zinc-500">{Math.floor(days(i.created_at))}d</span>
                    </Link>
                  </li>
                ))}
                {data.oldestPending.length === 0 && <li className="text-xs text-zinc-400">Nothing pending 🎉</li>}
              </ul>
            </section>
          </div>

          {/* Departments table */}
          <section className="space-y-3 overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 sm:p-5">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">By department</h2>
            <table className="w-full min-w-[520px] text-xs">
              <thead className="text-left text-zinc-500">
                <tr>
                  <th className="py-1.5 font-semibold">Department</th>
                  <th className="py-1.5 text-right font-semibold">Total</th>
                  <th className="py-1.5 text-right font-semibold">Pending</th>
                  <th className="py-1.5 text-right font-semibold">Resolved</th>
                  <th className="py-1.5 text-right font-semibold">Overdue</th>
                  <th className="py-1.5 text-right font-semibold">Resolution %</th>
                  <th className="py-1.5 text-right font-semibold">Avg hours</th>
                </tr>
              </thead>
              <tbody className="text-zinc-800 dark:text-zinc-200">
                {data.depts.map((d) => (
                  <tr key={d.id} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-2 font-medium">{d.name}</td>
                    <td className="py-2 text-right tabular-nums">{d.total}</td>
                    <td className="py-2 text-right tabular-nums">{d.pending}</td>
                    <td className="py-2 text-right tabular-nums">{d.resolved}</td>
                    <td className={`py-2 text-right tabular-nums ${d.overdue ? 'font-bold text-red-600 dark:text-red-400' : ''}`}>
                      {d.overdue ? `⚠ ${d.overdue}` : 0}
                    </td>
                    <td className="py-2 text-right tabular-nums">{d.rate !== null ? `${d.rate}%` : '—'}</td>
                    <td className="py-2 text-right tabular-nums">{d.avgHours ?? '—'}</td>
                  </tr>
                ))}
                {data.unassigned > 0 && (
                  <tr className="border-t border-zinc-100 text-zinc-500 dark:border-zinc-800">
                    <td className="py-2 italic">Unassigned</td>
                    <td className="py-2 text-right tabular-nums">{data.unassigned}</td>
                    <td colSpan={5} />
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
