import { ComplaintReport } from '@/components/reports/complaint-report';
import { loadReportData, parseRange } from '@/lib/reports';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Complaint Report · Pradeshta' };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range);
  const { issues, departments } = await loadReportData(range);
  return <ComplaintReport issues={issues} departments={departments} range={range} generatedAt={new Date().toISOString()} />;
}
