import { createAdminClient } from '@/lib/supabase/admin';
import type { Department, IssueRanked } from '@/types';

export const REPORT_RANGES = { '7': 7, '30': 30, '90': 90, all: 0 } as const;
export type ReportRange = keyof typeof REPORT_RANGES;

export function parseRange(v: string | undefined | null): ReportRange {
  return v && v in REPORT_RANGES ? (v as ReportRange) : '30';
}

/** Issues created in the period (all time when range = "all"). */
export async function loadReportData(range: ReportRange): Promise<{ issues: IssueRanked[]; departments: Department[] }> {
  const admin = createAdminClient();
  let q = admin.from('issues_ranked').select('*').order('created_at', { ascending: false }).limit(5000);
  const days = REPORT_RANGES[range];
  if (days) q = q.gte('created_at', new Date(Date.now() - days * 86400_000).toISOString());
  const [{ data: issues }, { data: departments }] = await Promise.all([q, admin.from('departments').select('*').order('name')]);
  return { issues: (issues || []) as IssueRanked[], departments: (departments || []) as Department[] };
}
