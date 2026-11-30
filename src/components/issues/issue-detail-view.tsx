'use client';

import Link from 'next/link';
import { IssueMap } from '@/components/map/issue-map';
import { StatusTimeline } from '@/components/issues/status-timeline';
import { VoteButtons } from '@/components/issues/vote-buttons';
import { CitizenVerification } from '@/components/issues/citizen-verification';
import { useLabels } from '@/lib/i18n/labels';
import { useTranslation } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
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

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <Link href="/feed" className="inline-flex items-center gap-1 text-sm text-zinc-500 transition hover:text-zinc-900 dark:hover:text-zinc-100">
        ← {t('issue.back', 'Back to feed')}
      </Link>

      <article className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLORS[issue.status] ?? '#a1a1aa' }} />
            {L.status(issue.status)}
            {issue.is_overdue && <span className="text-red-600 dark:text-red-400">· {t('issues.overdue', 'Overdue')}</span>}
          </div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">{L.category(issue.category)}</h1>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex gap-1.5">
              <dt>{t('issue.severity', 'Severity')}</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">{L.severity(issue.severity)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>{t('issue.priority', 'Priority')}</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">{issue.priority_score || 0}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>{t('issue.reportedOn', 'Reported')}</dt>
              <dd className="font-medium text-zinc-900 dark:text-zinc-100">{L.date(issue.created_at)}</dd>
            </div>
          </dl>
        </header>

        {issue.photo_url && (
          <div className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
            <img src={issue.photo_url} alt={L.category(issue.category)} className="h-full w-full object-cover" />
          </div>
        )}

        <section className="space-y-1.5">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t('issue.description', 'Description')}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{issue.description}</p>
          {issue.address && <p className="pt-1 text-xs text-zinc-500">{issue.address}</p>}
        </section>

        <footer className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <VoteButtons issueId={issue.id} upvotes={issue.upvotes} downvotes={issue.downvotes} userVote={userVote} />
        </footer>
      </article>

      {issue.status === 'pending_verification' && (
        <CitizenVerification issueId={issue.id} verifyDeadline={issue.verify_deadline} />
      )}

      {coords && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t('issue.location', 'Location')}</h2>
          <div className="isolate z-0 h-56 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
            <IssueMap center={coords} zoom={16} issues={[issue]} />
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t('issue.timeline', 'Timeline')}</h2>
        <StatusTimeline history={history} />
      </section>
    </div>
  );
}
