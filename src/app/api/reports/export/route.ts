import { loadReportData, parseRange } from '@/lib/reports';

export const dynamic = 'force-dynamic';

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Neutralise spreadsheet formulas and quote everything
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** GET /api/reports/export?range=30 : CSV of all complaints in the period. */
export async function GET(request: Request) {
  const range = parseRange(new URL(request.url).searchParams.get('range'));
  const { issues, departments } = await loadReportData(range);
  const deptName = new Map(departments.map((d) => [d.id, d.name]));

  const header = [
    'id', 'created_at', 'category', 'severity', 'priority_band', 'priority_score', 'status', 'is_pending', 'is_overdue',
    'department', 'report_count', 'upvotes', 'reopened_count', 'due_at', 'resolved_at', 'resolution_hours',
    'address', 'lat', 'lng', 'description', 'ai_title', 'ai_confidence', 'link',
  ];
  const base = process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  const rows = issues.map((i) => {
    const hours = i.resolved_at ? Math.round((new Date(i.resolved_at).getTime() - new Date(i.created_at).getTime()) / 36e5) : '';
    return [
      i.id, i.created_at, i.category, i.severity, i.priority_band, i.priority_score, i.status, i.status !== 'resolved', i.is_overdue,
      deptName.get(i.department_id || '') || '', i.report_count ?? 1, i.upvotes, i.reopened_count, i.due_at, i.resolved_at, hours,
      i.address, i.lat, i.lng, i.description, i.ai_analysis?.title ?? '', i.ai_confidence ?? '', `${base}/issues/${i.id}`,
    ].map(csvCell).join(',');
  });
  const csv = '﻿' + [header.join(','), ...rows].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pradeshta-complaints-${range}-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
