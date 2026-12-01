'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ensureUser } from '@/lib/supabase/ensure-user';
import { useToast } from '@/components/ui/toast';

interface Comment {
  id: string;
  author_name: string | null;
  author_role: 'citizen' | 'officer' | 'admin';
  is_official: boolean;
  body: string;
  created_at: string;
  departments?: { name: string } | null;
}

function timeAgo(iso: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/**
 * Public, transparent Q&A between citizens and the responsible department.
 * `asOfficer` only changes the copy; the server decides who is official.
 */
export function IssueDiscussion({ issueId, asOfficer = false }: { issueId: string; asOfficer?: boolean }) {
  const { addToast } = useToast();
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/issues/${issueId}/comments`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({ comments: [] }));
    setComments(data.comments || []);
    setLoaded(true);
  }, [issueId]);

  useEffect(() => {
    load();
    // Live updates
    const supabase = createClient();
    const channel = supabase
      .channel(`comments-${issueId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'issue_comments', filter: `issue_id=eq.${issueId}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [issueId, load]);

  const send = async () => {
    const body = text.trim();
    if (body.length < 2) return;
    setSending(true);
    try {
      if (!asOfficer) await ensureUser(createClient());
      const res = await fetch(`/api/issues/${issueId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send');
      setText('');
      setComments((c) => (c.some((x) => x.id === data.comment.id) ? c : [...c, data.comment]));
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Could not send', 'error');
    } finally {
      setSending(false);
    }
  };

  const officialCount = comments.filter((c) => c.is_official).length;

  return (
    <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">💬 Public discussion</h2>
        <span className="text-[11px] text-zinc-500">
          {comments.length} message{comments.length === 1 ? '' : 's'}
          {officialCount > 0 && ` · ${officialCount} official`}
        </span>
      </div>
      <p className="text-[11px] text-zinc-500">
        Everything here is public. Officials&apos; replies are marked so citizens can see exactly what the department has said.
      </p>

      <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
        {loaded && comments.length === 0 && (
          <p className="py-4 text-center text-xs text-zinc-400">
            {asOfficer ? 'No messages yet. Post an update for citizens.' : 'No messages yet. Ask the department a question.'}
          </p>
        )}
        {comments.map((c) => (
          <div
            key={c.id}
            className={`rounded-xl px-3 py-2 text-sm ${
              c.is_official
                ? 'border border-teal-200 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/30'
                : 'bg-zinc-50 dark:bg-zinc-800/60'
            }`}
          >
            <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">{c.author_name || 'Citizen'}</span>
              {c.is_official && (
                <span className="rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  ✓ Official{c.departments?.name ? ` · ${c.departments.name}` : ''}
                </span>
              )}
              <span className="text-zinc-400">{timeAgo(c.created_at)}</span>
            </div>
            <p className="whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{c.body}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1000))}
          rows={2}
          placeholder={asOfficer ? 'Post an official update for citizens…' : 'Ask a question or add information…'}
          className="min-h-[44px] flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 dark:border-zinc-700 dark:bg-zinc-950"
        />
        <button
          onClick={send}
          disabled={sending || text.trim().length < 2}
          className="rounded-full bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {sending ? '…' : asOfficer ? 'Post official reply' : 'Send'}
        </button>
      </div>
    </section>
  );
}
