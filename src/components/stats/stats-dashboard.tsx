'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { STATUS_COLORS } from '@/lib/status';
import type { Department, IssueRanked, IssueStatus } from '@/types';

const STATUS_LABELS: Record<IssueStatus, string> = {
  reported: 'Reported',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  pending_verification: 'Needs Verification',
  resolved: 'Resolved',
  reopened: 'Reopened',
};

interface StatsDashboardProps {
  issues: IssueRanked[];
  departments: Department[];
}

interface DeptStat {
  id: string;
  name: string;
  total: number;
  resolved: number;
  active: number;
  overdue: number;
  completionRate: number;
  slaRate: number;
  avgHours: number | null;
  score: number;
}

const STATUS_ORDER: IssueStatus[] = [
  'reported',
  'assigned',
  'in_progress',
  'pending_verification',
  'resolved',
  'reopened',
];

export function StatsDashboard({ issues, departments }: StatsDashboardProps) {
  const [rangeDays, setRangeDays] = useState<7 | 14>(14);

  const summary = useMemo(() => {
    const total = issues.length;
    const resolvedList = issues.filter((i) => i.status === 'resolved');
    const resolved = resolvedList.length;
    const overdue = issues.filter((i) => i.is_overdue && i.status !== 'resolved').length;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const slaHealth = total > 0 ? Math.round(((total - overdue) / total) * 100) : 100;

    let avgHours: number | null = null;
    const durations = resolvedList
      .filter((i) => i.resolved_at && i.created_at)
      .map((i) => (new Date(i.resolved_at!).getTime() - new Date(i.created_at).getTime()) / 3600000)
      .filter((h) => h >= 0);

    if (durations.length > 0) {
      avgHours = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
    }

    return { total, resolved, overdue, resolutionRate, slaHealth, avgHours };
  }, [issues]);

  // Department Leaderboard
  const leaderboard = useMemo<DeptStat[]>(() => {
    const stats = departments.map((dept) => {
      const deptIssues = issues.filter(
        (i) => i.department_id === dept.id || i.secondary_department_ids?.includes(dept.id)
      );
      const total = deptIssues.length;
      const resolvedList = deptIssues.filter((i) => i.status === 'resolved');
      const resolved = resolvedList.length;
      const active = total - resolved;
      const overdue = deptIssues.filter((i) => i.is_overdue && i.status !== 'resolved').length;
      const completionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
      const slaRate = total > 0 ? Math.round(((total - overdue) / total) * 100) : 100;

      const durations = resolvedList
        .filter((i) => i.resolved_at && i.created_at)
        .map((i) => (new Date(i.resolved_at!).getTime() - new Date(i.created_at).getTime()) / 3600000)
        .filter((h) => h >= 0);

      const avgHours =
        durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : null;

      // Performance score rewards high completion rate, SLA compliance, and volume resolved
      const score =
        total === 0
          ? 0
          : Math.round(completionRate * 0.6 + slaRate * 0.3 + Math.min(resolved, 20) * 0.5);

      return {
        id: dept.id,
        name: dept.name,
        total,
        resolved,
        active,
        overdue,
        completionRate,
        slaRate,
        avgHours,
        score,
      };
    });

    return stats.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.resolved !== a.resolved) return b.resolved - a.resolved;
      return b.total - a.total;
    });
  }, [departments, issues]);

  // Daily trend (last N days)
  const trendData = useMemo(() => {
    const days: { label: string; key: string; reported: number; resolved: number }[] = [];
    const now = new Date();

    for (let offset = rangeDays - 1; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      days.push({ label, key, reported: 0, resolved: 0 });
    }

    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const issue of issues) {
      const cKey = issue.created_at?.slice(0, 10);
      if (cKey && dayMap.has(cKey)) {
        dayMap.get(cKey)!.reported += 1;
      }
      if (issue.resolved_at) {
        const rKey = issue.resolved_at.slice(0, 10);
        if (dayMap.has(rKey)) {
          dayMap.get(rKey)!.resolved += 1;
        }
      }
    }

    const maxVal = Math.max(1, ...days.map((d) => Math.max(d.reported, d.resolved)));
    return { days, maxVal };
  }, [issues, rangeDays]);

  // Status distribution for SVG Donut
  const statusSlices = useMemo(() => {
    const counts = STATUS_ORDER.map((status) => ({
      status,
      label: STATUS_LABELS[status] || status,
      color: STATUS_COLORS[status] || '#94a3b8',
      count: issues.filter((i) => i.status === status).length,
    })).filter((s) => s.count > 0);

    const total = counts.reduce((acc, s) => acc + s.count, 0) || 1;
    let cumulative = 0;
    const radius = 52;
    const circumference = 2 * Math.PI * radius;

    return counts.map((s) => {
      const fraction = s.count / total;
      const dashArray = `${fraction * circumference} ${circumference}`;
      const dashOffset = -cumulative * circumference;
      cumulative += fraction;
      return { ...s, pct: Math.round(fraction * 100), dashArray, dashOffset };
    });
  }, [issues]);

  // Top Categories
  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of issues) {
      const cat = i.category || 'other';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    const entries = Array.from(map.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const max = Math.max(1, ...entries.map((e) => e.count));
    return { entries, max };
  }, [issues]);

  const leader = leaderboard[0];

  return (
    <div className="px-3 sm:px-4 pt-3 sm:pt-5 pb-8 space-y-5 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <span>🏆</span>
            <span>Performance & Department Leaderboard</span>
          </h1>
          <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Transparent civic resolution metrics motivating faster department action
          </p>
        </div>

        <Link
          href="/reports"
          className="inline-flex items-center rounded-full bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition"
        >
          📊 Complaint Report
        </Link>
        <Link
          href="/feed"
          className="inline-flex items-center rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-teal-500 transition"
        >
          View Issue Feed →
        </Link>
      </div>

      {/* Motivational Leader Banner */}
      {leader && leader.total > 0 && (
        <div className="rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-gradient-to-r from-teal-50 to-cyan-50/70 dark:from-teal-950/40 dark:to-cyan-950/30 p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white text-lg shadow-sm">
              🥇
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-teal-900 dark:text-teal-200 truncate">
                {leader.name} leads the leaderboard!
              </p>
              <p className="text-[11px] text-teal-700 dark:text-teal-400">
                {leader.completionRate}% completion rate · {leader.resolved} of {leader.total} issues resolved · {leader.slaRate}% SLA compliance
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex shrink-0 rounded-full bg-white/80 dark:bg-zinc-900/80 px-3 py-1 text-xs font-extrabold text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
            Score {leader.score}
          </span>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 text-center shadow-sm">
          <p className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">{summary.total}</p>
          <p className="text-[11px] font-semibold text-zinc-500 mt-1">Total Issues</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 text-center shadow-sm">
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {summary.resolutionRate}%
          </p>
          <p className="text-[11px] font-semibold text-zinc-500 mt-1">
            Resolved ({summary.resolved})
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 text-center shadow-sm">
          <p className="text-2xl sm:text-3xl font-extrabold text-teal-600 dark:text-teal-400">
            {summary.avgHours !== null ? `${summary.avgHours}h` : '—'}
          </p>
          <p className="text-[11px] font-semibold text-zinc-500 mt-1">Avg Resolution Time</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 text-center shadow-sm">
          <p className="text-2xl sm:text-3xl font-extrabold text-cyan-600 dark:text-cyan-400">
            {summary.slaHealth}%
          </p>
          <p className="text-[11px] font-semibold text-zinc-500 mt-1">
            On-Time SLA ({summary.overdue} overdue)
          </p>
        </div>
      </div>

      {/* Department Leaderboard */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
              Department Completion Leaderboard
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Ranked by resolution rate, SLA adherence & completed tickets
            </p>
          </div>
          <span className="text-[11px] font-medium text-zinc-400">
            {departments.length} departments
          </span>
        </div>

        <div className="space-y-2.5">
          {leaderboard.map((dept, index) => {
            const rank = index + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
            return (
              <div
                key={dept.id}
                className={`rounded-xl border p-3 transition ${
                  rank === 1 && dept.total > 0
                    ? 'border-teal-300 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20'
                    : 'border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold">
                      {medal}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {dept.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>
                          <strong className="text-emerald-600 dark:text-emerald-400">{dept.resolved}</strong>/{dept.total} fixed
                        </span>
                        <span>· {dept.active} active</span>
                        {dept.avgHours !== null && <span>· ~{dept.avgHours}h avg</span>}
                        {dept.overdue > 0 && (
                          <span className="text-red-600 dark:text-red-400 font-semibold">
                            · {dept.overdue} overdue
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-extrabold text-teal-600 dark:text-teal-400">
                      {dept.completionRate}%
                    </p>
                    <p className="text-[10px] font-medium text-zinc-400">
                      Score {dept.score}
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      dept.completionRate >= 75
                        ? 'bg-emerald-500'
                        : dept.completionRate >= 40
                          ? 'bg-teal-500'
                          : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.max(dept.completionRate, dept.total > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Graphs Grid: 14-Day Trend + Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Reported vs Resolved Trend Chart */}
        <section className="lg:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Reported vs. Resolved Trend
              </h2>
              <p className="text-[11px] text-zinc-500">Daily civic issue intake and completion</p>
            </div>

            <div className="flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-zinc-800 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRangeDays(7)}
                className={`rounded-full px-2.5 py-1 transition ${
                  rangeDays === 7 ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs' : 'text-zinc-500'
                }`}
              >
                7d
              </button>
              <button
                type="button"
                onClick={() => setRangeDays(14)}
                className={`rounded-full px-2.5 py-1 transition ${
                  rangeDays === 14 ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-xs' : 'text-zinc-500'
                }`}
              >
                14d
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-medium text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" />
              Reported
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              Resolved
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 560 175" className="w-full min-w-[320px] h-44 select-none">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                const y = 140 - t * 115;
                return (
                  <g key={idx}>
                    <line
                      x1={28}
                      y1={y}
                      x2={550}
                      y2={y}
                      stroke="currentColor"
                      className="text-zinc-200 dark:text-zinc-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={22}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-zinc-400 text-[9px]"
                    >
                      {Math.round(t * trendData.maxVal)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {trendData.days.map((d, i) => {
                const slotWidth = 516 / trendData.days.length;
                const barWidth = Math.max(4, Math.min(12, slotWidth * 0.34));
                const xCenter = 32 + i * slotWidth + slotWidth / 2;
                const repH = (d.reported / trendData.maxVal) * 115;
                const resH = (d.resolved / trendData.maxVal) * 115;

                const showLabel =
                  trendData.days.length <= 7 || i % 2 === 0 || i === trendData.days.length - 1;

                return (
                  <g key={d.key}>
                    <rect
                      x={xCenter - barWidth - 1}
                      y={140 - repH}
                      width={barWidth}
                      height={Math.max(repH, d.reported > 0 ? 3 : 0)}
                      rx={2}
                      className="fill-cyan-500"
                    >
                      <title>{`${d.label}: ${d.reported} reported`}</title>
                    </rect>
                    <rect
                      x={xCenter + 1}
                      y={140 - resH}
                      width={barWidth}
                      height={Math.max(resH, d.resolved > 0 ? 3 : 0)}
                      rx={2}
                      className="fill-emerald-500"
                    >
                      <title>{`${d.label}: ${d.resolved} resolved`}</title>
                    </rect>
                    {showLabel && (
                      <text
                        x={xCenter}
                        y={160}
                        textAnchor="middle"
                        className="fill-zinc-400 text-[8.5px]"
                      >
                        {d.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Status Distribution Donut */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 sm:p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
              Status Breakdown
            </h2>
            <p className="text-[11px] text-zinc-500">Current pipeline distribution</p>
          </div>

          <div className="flex items-center justify-center py-2">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
                <circle
                  cx="65"
                  cy="65"
                  r="52"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  className="text-zinc-100 dark:text-zinc-800"
                />
                {statusSlices.map((s) => (
                  <circle
                    key={s.status}
                    cx="65"
                    cy="65"
                    r="52"
                    fill="none"
                    stroke={s.color}
                    strokeWidth="16"
                    strokeDasharray={s.dashArray}
                    strokeDashoffset={s.dashOffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-extrabold text-zinc-900 dark:text-zinc-50">
                  {summary.total}
                </span>
                <span className="text-[10px] font-medium text-zinc-500">Issues</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            {statusSlices.length > 0 ? (
              statusSlices.map((s) => (
                <div key={s.status} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {s.count} <span className="text-zinc-400 font-normal">({s.pct}%)</span>
                  </span>
                </div>
              ))
            ) : (
              <p className="text-center text-xs text-zinc-400 py-2">No issue data yet</p>
            )}
          </div>
        </section>
      </div>

      {/* Top Categories Horizontal Bar Chart */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 sm:p-5 shadow-sm space-y-3">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
            Top Reported Categories
          </h2>
          <p className="text-[11px] text-zinc-500">Most frequent civic issues across the city</p>
        </div>

        {topCategories.entries.length > 0 ? (
          <div className="space-y-2.5">
            {topCategories.entries.map((item) => {
              const widthPct = Math.round((item.count / topCategories.max) * 100);
              return (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-zinc-700 dark:text-zinc-300">
                      {item.category.replace(/_/g, ' ')}
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">{item.count}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-500"
                      style={{ width: `${Math.max(widthPct, 5)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-zinc-400 text-center py-4">No categories recorded yet.</p>
        )}
      </section>
    </div>
  );
}
