'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { useTranslation } from '@/lib/i18n/context';

interface CitizenVerificationProps {
  issueId: string;
  verifyDeadline?: string | null;
  onVerified?: () => void;
}

export function CitizenVerification({
  issueId,
  verifyDeadline,
  onVerified,
}: CitizenVerificationProps) {
  const { t } = useTranslation();
  const { addToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [votedStatus, setVotedStatus] = useState<'confirmed' | 'disputed' | null>(null);

  const handleConfirm = async (fixed: boolean) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fixed }),
      });

      if (res.ok) {
        setVotedStatus(fixed ? 'confirmed' : 'disputed');
        addToast(
          fixed
            ? 'Thank you! Resolution confirmed. (+5 pts)'
            : 'Dispute submitted. Issue will be re-evaluated.',
          fixed ? 'success' : 'info'
        );
        onVerified?.();
      } else {
        const data = await res.json();
        addToast(data.error || 'Failed to submit confirmation', 'error');
      }
    } catch (err) {
      console.error('Confirmation error:', err);
      addToast('Error submitting verification', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (votedStatus) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 p-4 text-center">
        <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          {votedStatus === 'confirmed'
            ? `✅ ${t('verify.confirmedMsg', 'You confirmed this issue is fixed')}`
            : `⚠️ ${t('verify.disputedMsg', 'You disputed this resolution')}`}
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          {t('verify.thankYou', 'Thank you for verifying civic resolution on the ground.')}
        </p>
      </div>
    );
  }

  const deadlineFormatted = verifyDeadline
    ? new Date(verifyDeadline).toLocaleString()
    : null;

  return (
    <div className="rounded-xl border-2 border-orange-400/40 bg-orange-50/50 dark:bg-orange-950/20 p-4 space-y-3">
      <div>
        <div className="flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-semibold text-sm">
          <span>🔍</span>
          <span>{t('verify.title', 'Pending Citizen Verification')}</span>
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
          {t('verify.desc', 'The assigned department officer has marked this issue as resolved. Please confirm if the problem is fixed on the ground.')}
        </p>
        {deadlineFormatted && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            Verification window closes: <strong>{deadlineFormatted}</strong>
          </p>
        )}
      </div>

      <div className="text-[11px] text-zinc-500 bg-white/70 dark:bg-zinc-900/70 rounded-lg p-2 border border-orange-200 dark:border-orange-900/40">
        ℹ️ {t('verify.rule', 'Rule: 3 citizen confirmations resolve it permanently. 2 disputes reopen the issue for the department.')}
      </div>

      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleConfirm(true)}
          className="flex-1 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold py-2.5 px-3 transition disabled:opacity-50 shadow-sm"
        >
          {submitting ? t('report.submitting', 'Submitting...') : t('verify.confirmBtn', 'Confirm Fixed ✅ (+5 pts)')}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => handleConfirm(false)}
          className="flex-1 rounded-xl border border-red-300 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-semibold py-2.5 px-3 transition disabled:opacity-50"
        >
          {submitting ? t('report.submitting', 'Submitting...') : t('verify.disputeBtn', 'Dispute Resolution ⚠️')}
        </button>
      </div>
    </div>
  );
}
