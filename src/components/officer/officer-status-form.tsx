'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { compressImage } from '@/lib/image/compress';
import { createClient } from '@/lib/supabase/client';
import type { AIVerification, IssueStatus } from '@/types';

const VALID_TRANSITIONS: Record<string, { label: string; status: IssueStatus; requirePhoto?: boolean }[]> = {
  reported: [{ label: 'Assign to My Queue', status: 'assigned' }],
  assigned: [{ label: 'Start Work (In Progress)', status: 'in_progress' }],
  in_progress: [
    { label: 'Mark Fixed (Submit After-Photo for Citizen Verification)', status: 'pending_verification', requirePhoto: true },
  ],
  pending_verification: [
    { label: 'Directly Mark Resolved', status: 'resolved' },
    { label: 'Reopen Work', status: 'reopened' },
  ],
  resolved: [{ label: 'Reopen Issue', status: 'reopened' }],
  reopened: [
    { label: 'Re-assign', status: 'assigned' },
    { label: 'Resume Work (In Progress)', status: 'in_progress' },
  ],
};

interface OfficerStatusFormProps {
  issueId: string;
  currentStatus: IssueStatus;
}

export function OfficerStatusForm({ issueId, currentStatus }: OfficerStatusFormProps) {
  const router = useRouter();
  const { addToast } = useToast();

  const [note, setNote] = useState('');
  const [afterPhotoUrl, setAfterPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const availableTransitions = VALID_TRANSITIONS[currentStatus] || [];

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const reader = new FileReader();

      reader.onload = async () => {
        let photoUrl = reader.result as string;

        try {
          const supabase = createClient();
          const fileName = `after-${Date.now()}-${issueId.slice(0, 8)}.jpg`;
          const { data, error } = await supabase.storage
            .from('issue-photos')
            .upload(fileName, compressed, { contentType: 'image/jpeg' });

          if (!error && data) {
            const { data: { publicUrl } } = supabase.storage
              .from('issue-photos')
              .getPublicUrl(fileName);
            if (publicUrl) photoUrl = publicUrl;
          }
        } catch (_) {}

        setAfterPhotoUrl(photoUrl);
        addToast('After-photo ready', 'success');
      };
      reader.readAsDataURL(compressed);
    } catch (err) {
      console.error('After photo upload failed:', err);
      addToast('Failed to process image', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleStatusChange = async (targetStatus: IssueStatus) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/issues/${issueId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: targetStatus,
          note: note.trim() || undefined,
          afterPhotoUrl: afterPhotoUrl || undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const v = data.ai_verification as AIVerification | null | undefined;
        if (v) {
          const pct = Math.round(v.confidence * 100);
          const msg =
            v.verdict === 'fixed'
              ? `AI check: looks fixed (${pct}% confident)`
              : v.verdict === 'partially_fixed'
                ? `AI check: partially fixed. ${v.remaining_issues.join(', ')}`
                : v.verdict === 'not_fixed'
                  ? `AI check: problem still visible${v.same_location ? '' : ' / photo may be a different location'}`
                  : 'AI check: could not judge the after-photo';
          addToast(msg, v.verdict === 'fixed' ? 'success' : 'error');
        }
        addToast(`Status updated to ${targetStatus.replace('_', ' ')}`, 'success');
        setNote('');
        setAfterPhotoUrl('');
        router.refresh();
      } else {
        const data = await res.json();
        addToast(data.error || 'Failed to update status', 'error');
      }
    } catch (err) {
      console.error('Update status error:', err);
      addToast('Network error updating status', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (availableTransitions.length === 0) {
    return (
      <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/40 p-4 text-xs text-zinc-500 text-center">
        No further status transitions available for current status ({currentStatus}).
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm">
      <h3 className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        Update Issue Status
      </h3>

      {/* After-Photo upload */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
          Upload Resolution Proof / After-Photo (Required for citizen verification)
        </label>
        <div className="flex items-center gap-3">
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:border-cyan-500 transition">
            <span>📷 Choose / Take After-Photo</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
          {uploading && <span className="text-xs text-zinc-400">Processing photo...</span>}
        </div>

        {afterPhotoUrl && (
          <div className="mt-2 relative h-28 w-44 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700">
            <img src={afterPhotoUrl} alt="After photo preview" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => setAfterPhotoUrl('')}
              className="absolute top-1 right-1 rounded-full bg-black/60 text-white text-[10px] h-5 w-5 flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Officer Note */}
      <div>
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
          Officer Action Note (visible on citizen timeline)
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="e.g. Patching crew dispatched, completed asphalt overlay."
          className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      {/* Transition Action Buttons */}
      <div className="space-y-2 pt-1">
        <span className="block text-xs font-medium text-zinc-500">
          Select Next Status:
        </span>
        <div className="flex flex-wrap gap-2.5">
          {availableTransitions.map((t) => (
            <button
              key={t.status}
              type="button"
              disabled={submitting || (t.requirePhoto && !afterPhotoUrl)}
              onClick={() => handleStatusChange(t.status)}
              className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-xs font-semibold shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? 'Updating...' : t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
