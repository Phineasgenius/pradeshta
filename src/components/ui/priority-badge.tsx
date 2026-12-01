import type { PriorityBand } from '@/types';

const STYLE: Record<PriorityBand, { label: string; cls: string; hint: string }> = {
  P1: { label: 'P1 Critical', cls: 'bg-red-600 text-white', hint: 'Act within 24 hours' },
  P2: { label: 'P2 High', cls: 'bg-orange-500 text-white', hint: 'Act within 3 days' },
  P3: { label: 'P3 Medium', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300', hint: 'Schedule this week' },
  P4: { label: 'P4 Low', cls: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300', hint: 'Routine' },
};

export function PriorityBadge({ band, score }: { band?: PriorityBand | null; score?: number }) {
  if (!band) return null;
  const s = STYLE[band];
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.cls}`}
      title={`${s.hint}${score !== undefined ? ` · priority score ${score}` : ''}`}
    >
      {s.label}
    </span>
  );
}
