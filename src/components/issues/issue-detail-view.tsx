'use client';

import Link from 'next/link';
import { IssueMap } from '@/components/map/issue-map';
import { StatusTimeline } from '@/components/issues/status-timeline';
import { VoteButtons } from '@/components/issues/vote-buttons';
import { CitizenVerification } from '@/components/issues/citizen-verification';
import { AIInsights } from '@/components/ai/ai-insights';
import { FollowButton } from '@/components/engage/follow-button';
import { IssueDiscussion } from '@/components/engage/issue-discussion';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS, getSeverityStyle, TIMEFRAME_LABELS } from '@/lib/status';
import type { IssueRanked, StatusHistoryEntry, LatLng } from '@/types';

interface Props {
  issue: IssueRanked;
  history: StatusHistoryEntry[];
  coords: LatLng | null;
  userVote: 1 | -1 | null;
}

export function IssueDetailView({ issue, history, coords, userVote }: Props) {
  const L = useLabels();
  const { t } = useTranslation();
  const sev = getSeverityStyle(issue.severity);
  const timeframe = issue.expected_timeframe ? TIMEFRAME_LABELS[issue.expected_timeframe] : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 w-full">
      <Link href="/feed" className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-500 transition hover:text-teal-600">
        ← {t('issue.back', 'Back to feed')}
      </Link>

      <article className={`space-y-5 rounded-2xl border ${sev.borderColor} bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm relative overflow-hidden`}>
        <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ backgroundColor: sev.color }} />

        <header className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLORS[issue.status] ?? '#a1a1aa' }} />
              <span className="text-xs font-semibold">{L.status(issue.status)}</span>
              {issue.is_overdue && (
                <span className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-full">
                  ⚠️ {t('issues.overdue', 'Overdue SLA')}
                </span>
              )}
            </div>

            {/* Severity Pill */}
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${sev.bgColor} ${sev.textColor}`}>
              Level {issue.severity}: {sev.label}
            </span>
          </div>

          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{L.category(issue.category)}</h1>

          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex gap-1.5">
              <dt>{t('issue.priority', 'Priority Score')}:</dt>
              <dd className="font-bold text-teal-700 dark:text-teal-400">{issue.priority_score || 0}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>{t('issue.reportedOn', 'Reported')}:</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">{L.date(issue.created_at)}</dd>
            </div>
            {timeframe && (
              <div className="flex gap-1.5">
                <dt>Citizen Expectation:</dt>
                <dd className="font-semibold text-zinc-900 dark:text-zinc-100">{timeframe.label}</dd>
              </div>
            )}
          </dl>
        </header>

        {issue.photo_url && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-xl bg-zinc-900 shadow-inner">
            <img src={issue.photo_url} alt={L.category(issue.category)} className="h-full w-full object-cover" />
          </div>
        )}

        <section className="space-y-1.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">{t('issue.description', 'Description')}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{issue.description}</p>
          {issue.address && <p className="pt-1 text-xs text-zinc-500">📍 {issue.address}</p>}
        </section>

        {issue.ai_analysis && <AIInsights analysis={issue.ai_analysis} model={issue.ai_model} />}

        <footer className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <VoteButtons issueId={issue.id} upvotes={issue.upvotes} downvotes={issue.downvotes} userVote={userVote} />
            <FollowButton issueId={issue.id} reportCount={issue.report_count ?? 1} />
          </div>
        </footer>
      </article>

      {issue.status === 'pending_verification' && (
        <CitizenVerification issueId={issue.id} verifyDeadline={issue.verify_deadline} />
      )}

      {coords && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{t('issue.location', 'Location')}</h2>
          <div className="isolate z-0 h-56 overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <IssueMap center={coords} zoom={16} issues={[issue]} />
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 shadow-sm">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{t('issue.timeline', 'Timeline')}</h2>
        <StatusTimeline history={history} />
      </section>

      <IssueDiscussion issueId={issue.id} />
    </div>
  );
}
