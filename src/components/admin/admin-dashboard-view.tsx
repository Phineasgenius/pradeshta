'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Department, Issue } from '@/types';
import { getSeverityStyle, TIMEFRAME_LABELS, STATUS_COLORS } from '@/lib/status';

interface OfficerItem {
  id: string;
  name: string | null;
  role: string;
  approval_status?: 'pending' | 'approved' | 'rejected';
  badge_id?: string | null;
  designation?: string | null;
  department_id: string | null;
  created_at: string;
  departments?: { id: string; name: string } | null;
}

interface AdminDashboardViewProps {
  issues: Issue[];
  departments: Department[];
  officers: OfficerItem[];
  totalCitizens: number;
  totalPoints: number;
}

export function AdminDashboardView({
  issues,
  departments,
  officers: initialOfficers,
  totalCitizens,
  totalPoints,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<'overview' | 'officers' | 'multidept' | 'tokens'>('overview');
  const [officers, setOfficers] = useState<OfficerItem[]>(initialOfficers);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const pendingOfficers = officers.filter((o) => o.approval_status === 'pending');
  const approvedOfficers = officers.filter((o) => o.approval_status !== 'pending');

  const multiDeptIssues = issues.filter(
    (i) => i.secondary_department_ids && i.secondary_department_ids.length > 0
  );

  const openIssues = issues.filter((i) => ['reported', 'assigned'].includes(i.status)).length;
  const inProgressIssues = issues.filter((i) => ['in_progress', 'pending_verification'].includes(i.status)).length;
  const resolvedIssues = issues.filter((i) => i.status === 'resolved');

  let avgResolutionHours = 0;
  if (resolvedIssues.length > 0) {
    const totalMs = resolvedIssues.reduce((acc, curr) => {
      if (curr.resolved_at && curr.created_at) {
        return acc + (new Date(curr.resolved_at).getTime() - new Date(curr.created_at).getTime());
      }
      return acc;
    }, 0);
    avgResolutionHours = Math.round(totalMs / resolvedIssues.length / (1000 * 60 * 60));
  }

  const deptMap = new Map(departments.map((d) => [d.id, d.name]));

  const handleOfficerAction = async (officerId: string, action: 'approve' | 'reject' | 'revoke') => {
    setActionLoading(officerId);
    try {
      const res = await fetch('/api/admin/officers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, officerId }),
      });
      const data = await res.json();
      if (res.ok) {
        setToastMsg(`Action completed: ${data.message || action}`);
        setOfficers((prev) =>
          prev
            .map((o) => {
              if (o.id === officerId) {
                if (action === 'approve') return { ...o, approval_status: 'approved' as const };
                if (action === 'reject') return { ...o, approval_status: 'rejected' as const, role: 'citizen' };
                if (action === 'revoke') return { ...o, approval_status: 'rejected' as const, role: 'citizen' };
              }
              return o;
            })
            .filter((o) => !(action === 'reject' && o.id === officerId))
        );
      } else {
        alert(data.error || 'Action failed');
      }
    } catch (err: any) {
      alert(err?.message || 'Network error');
    } finally {
      setActionLoading(null);
      setTimeout(() => setToastMsg(null), 4000);
    }
  };

  return (
    <div className="p-4 space-y-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🏛️</span>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Municipal Admin Operations
            </h1>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Platform-wide governance, officer approvals, SLA metrics & multi-department triage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/stats"
            className="rounded-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-xs font-semibold hover:border-teal-500 transition"
          >
            🏆 Graphs & Leaderboard
          </Link>
          <Link
            href="/admin/departments"
            className="rounded-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-700 transition"
          >
            Manage Departments & SLAs →
          </Link>
          <Link
            href="/officer"
            className="rounded-full bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-semibold shadow-sm transition"
          >
            Open Officer Queue
          </Link>
        </div>
      </div>

      {toastMsg && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300 animate-in fade-in">
          {toastMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2 overflow-x-auto text-xs font-semibold">
        <button
          onClick={() => setTab('overview')}
          className={`px-3.5 py-1.5 rounded-full transition ${
            tab === 'overview'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          📊 Overview & Backlog
        </button>

        <button
          onClick={() => setTab('officers')}
          className={`relative px-3.5 py-1.5 rounded-full transition ${
            tab === 'officers'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          👮‍♂️ Officer Approvals
          {pendingOfficers.length > 0 && (
            <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[10px] font-bold">
              {pendingOfficers.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setTab('multidept')}
          className={`px-3.5 py-1.5 rounded-full transition ${
            tab === 'multidept'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          🤝 Multi-Agency Issues ({multiDeptIssues.length})
        </button>

        <button
          onClick={() => setTab('tokens')}
          className={`px-3.5 py-1.5 rounded-full transition ${
            tab === 'tokens'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          🔑 Security Tokens
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
              <p className="text-3xl font-extrabold text-teal-600 dark:text-teal-400">{issues.length}</p>
              <p className="text-xs font-semibold text-zinc-500 mt-1">Total Reported</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
              <p className="text-3xl font-extrabold text-amber-500">{openIssues + inProgressIssues}</p>
              <p className="text-xs font-semibold text-zinc-500 mt-1">Active Backlog</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
              <p className="text-3xl font-extrabold text-emerald-600">{resolvedIssues.length}</p>
              <p className="text-xs font-semibold text-zinc-500 mt-1">Resolved</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 text-center shadow-sm">
              <p className="text-3xl font-extrabold text-purple-600">
                {avgResolutionHours > 0 ? `${avgResolutionHours}h` : '72h (SLA)'}
              </p>
              <p className="text-xs font-semibold text-zinc-500 mt-1">Avg Resolution Time</p>
            </div>
          </div>

          {/* Department Performance Table */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Department Operations & Queues
            </h2>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="p-3 font-semibold">Department</th>
                      <th className="p-3 font-semibold">Contact Email</th>
                      <th className="p-3 font-semibold text-center">Active Backlog</th>
                      <th className="p-3 font-semibold text-center">Resolved</th>
                      <th className="p-3 font-semibold text-center">Total Handled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {departments.map((dept) => {
                      const deptIssues = issues.filter(
                        (i) => i.department_id === dept.id || i.secondary_department_ids?.includes(dept.id)
                      );
                      const activeCount = deptIssues.filter((i) => i.status !== 'resolved').length;
                      const resolvedCount = deptIssues.filter((i) => i.status === 'resolved').length;

                      return (
                        <tr key={dept.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                          <td className="p-3 font-semibold text-zinc-900 dark:text-zinc-100">
                            {dept.name}
                          </td>
                          <td className="p-3 text-zinc-500">
                            {dept.contact_email || 'pradeshta.demo@gmail.com'}
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full font-bold ${
                                activeCount > 0
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                                  : 'text-zinc-400'
                              }`}
                            >
                              {activeCount}
                            </span>
                          </td>
                          <td className="p-3 text-center text-emerald-600 font-bold">
                            {resolvedCount}
                          </td>
                          <td className="p-3 text-center font-medium text-zinc-600 dark:text-zinc-400">
                            {deptIssues.length}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Citizen Community Metrics */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">Community Engagement</p>
              <p className="text-zinc-500 mt-0.5">Gamified civic participation rewards</p>
            </div>
            <div className="flex items-center gap-6 text-zinc-700 dark:text-zinc-300">
              <span>👥 Registered Citizens: <strong>{totalCitizens}</strong></span>
              <span>⭐ Karma Points Awarded: <strong>{totalPoints}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OFFICER APPROVALS */}
      {tab === 'officers' && (
        <div className="space-y-6">
          {/* Pending Requests */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <span>Pending Officer Verification Requests</span>
                {pendingOfficers.length > 0 && (
                  <span className="rounded-full bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5">
                    {pendingOfficers.length} Action Needed
                  </span>
                )}
              </h2>
            </div>

            {pendingOfficers.length > 0 ? (
              <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/30 dark:bg-amber-950/20 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-amber-100/50 dark:bg-amber-900/30 text-zinc-700 dark:text-zinc-300 border-b border-amber-200 dark:border-amber-800">
                      <tr>
                        <th className="p-3 font-semibold">Officer Name</th>
                        <th className="p-3 font-semibold">Department</th>
                        <th className="p-3 font-semibold">Designation / Badge ID</th>
                        <th className="p-3 font-semibold">Requested At</th>
                        <th className="p-3 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 dark:divide-amber-900/40">
                      {pendingOfficers.map((officer) => (
                        <tr key={officer.id} className="hover:bg-amber-100/30">
                          <td className="p-3 font-bold text-zinc-900 dark:text-zinc-100">
                            {officer.name || 'Unnamed Officer'}
                          </td>
                          <td className="p-3 text-zinc-700 dark:text-zinc-300 font-medium">
                            {officer.departments?.name || deptMap.get(officer.department_id || '') || 'Unassigned'}
                          </td>
                          <td className="p-3 text-zinc-600 dark:text-zinc-400">
                            <span className="font-medium">{officer.designation || 'Staff'}</span>
                            {officer.badge_id && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-[10px] font-mono">
                                ID: {officer.badge_id}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-zinc-400">
                            {new Date(officer.created_at).toLocaleDateString()}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => handleOfficerAction(officer.id, 'approve')}
                                disabled={actionLoading === officer.id}
                                className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-[11px] font-bold shadow-sm transition disabled:opacity-50"
                              >
                                Approve ✓
                              </button>
                              <button
                                onClick={() => handleOfficerAction(officer.id, 'reject')}
                                disabled={actionLoading === officer.id}
                                className="rounded-full border border-red-300 dark:border-red-800 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 px-3 py-1 text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Reject ✕
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center text-xs text-zinc-400">
                ✅ No pending officer requests. All government personnel requests have been reviewed.
              </div>
            )}
          </div>

          {/* Active Officers List */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Active Authorized Officers ({approvedOfficers.length})
            </h2>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="p-3 font-semibold">Officer</th>
                      <th className="p-3 font-semibold">Department</th>
                      <th className="p-3 font-semibold">Role & Status</th>
                      <th className="p-3 font-semibold">Badge ID</th>
                      <th className="p-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {approvedOfficers.map((o) => (
                      <tr key={o.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                        <td className="p-3 font-semibold text-zinc-900 dark:text-zinc-100">
                          {o.name || 'Officer'}
                        </td>
                        <td className="p-3 text-zinc-600 dark:text-zinc-400 font-medium">
                          {o.departments?.name || deptMap.get(o.department_id || '') || 'All Departments'}
                        </td>
                        <td className="p-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold px-2 py-0.5 text-[10px]">
                            ● Active {o.role}
                          </span>
                        </td>
                        <td className="p-3 text-zinc-500 font-mono text-[11px]">
                          {o.badge_id || 'GOVT-TOKEN'}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => handleOfficerAction(o.id, 'revoke')}
                            disabled={actionLoading === o.id}
                            className="text-zinc-400 hover:text-red-500 font-medium text-[11px] transition"
                          >
                            Revoke Access
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-DEPARTMENT ISSUES */}
      {tab === 'multidept' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Cross-Agency & Multi-Department Issues
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Civic problems where more than one municipal body is collaborating (e.g. Road repair + Electrical lines)
            </p>
          </div>

          {multiDeptIssues.length > 0 ? (
            <div className="space-y-3">
              {multiDeptIssues.map((issue) => {
                const sev = getSeverityStyle(issue.severity);
                const timeframe = issue.expected_timeframe ? TIMEFRAME_LABELS[issue.expected_timeframe] : null;
                const primaryName = deptMap.get(issue.department_id || '') || 'Primary Department';
                const secondaryNames = (issue.secondary_department_ids || [])
                  .map((id) => deptMap.get(id) || 'Co-department')
                  .join(', ');

                return (
                  <div
                    key={issue.id}
                    className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold capitalize text-zinc-900 dark:text-zinc-50">
                            {issue.category?.replace('_', ' ')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sev.bgColor} ${sev.textColor}`}
                          >
                            Sev {issue.severity}: {sev.label}
                          </span>
                          {timeframe && (
                            <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-600 dark:text-zinc-300">
                              ⏱️ {timeframe.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                          {issue.description}
                        </p>
                      </div>

                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                        style={{
                          backgroundColor: `${STATUS_COLORS[issue.status]}20`,
                          color: STATUS_COLORS[issue.status],
                        }}
                      >
                        {issue.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-4">
                        <span>
                          Primary: <strong className="text-teal-700 dark:text-teal-400">{primaryName}</strong>
                        </span>
                        <span>
                          Co-Responsible: <strong className="text-purple-700 dark:text-purple-400">{secondaryNames}</strong>
                        </span>
                      </div>
                      <Link
                        href={`/officer/issues/${issue.id}`}
                        className="text-teal-600 dark:text-teal-400 font-semibold hover:underline"
                      >
                        Inspect Issue Ticket →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 p-12 text-center text-xs text-zinc-400">
              No cross-department issues reported yet. When citizens or triage officers flag secondary departments, they will appear here.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SECURITY TOKENS */}
      {tab === 'tokens' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Official Department Security Passcodes
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              These tokens are used by staff to instantly verify their officer credentials during registration
            </p>
          </div>

          <div className="rounded-2xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/30 dark:bg-teal-950/20 p-4 space-y-2">
            <p className="text-xs font-bold text-teal-800 dark:text-teal-300">
              🔑 Master Government Token
            </p>
            <div className="flex items-center gap-2">
              <code className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-teal-300 dark:border-teal-700 font-mono text-sm font-bold text-zinc-900 dark:text-zinc-50">
                GOVT-OFFICER-2025
              </code>
              <span className="text-xs text-zinc-500">
                (Valid across all municipal departments for instant verification)
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="p-3 font-semibold">Department</th>
                    <th className="p-3 font-semibold">Dedicated Security Passcode</th>
                    <th className="p-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {departments.map((dept) => {
                    const token = `${dept.name.toUpperCase().replace(/\s+/g, '')}-SECURE`;
                    return (
                      <tr key={dept.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30">
                        <td className="p-3 font-semibold text-zinc-900 dark:text-zinc-100">
                          {dept.name}
                        </td>
                        <td className="p-3">
                          <code className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                            {token}
                          </code>
                        </td>
                        <td className="p-3 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
                            Active
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
