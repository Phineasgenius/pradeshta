import type { StatusHistoryEntry } from '@/types';

interface StatusTimelineProps {
  history: StatusHistoryEntry[];
}

export function StatusTimeline({ history }: StatusTimelineProps) {
  if (!history.length) {
    return <p className="text-sm text-gray-500">No status updates yet.</p>;
  }

  return (
    <div className="space-y-0">
      {history.map((entry, i) => (
        <div key={entry.id} className="flex gap-3">
          <div className="flex flex-col items-center">
            <div className="h-3 w-3 rounded-full bg-cyan-600" />
            {i < history.length - 1 && <div className="w-0.5 flex-1 bg-gray-200 dark:bg-gray-700" />}
          </div>
          <div className="pb-4">
            <p className="text-sm font-medium capitalize">{entry.status.replace('_', ' ')}</p>
            {entry.note && <p className="text-xs text-gray-500 mt-0.5">{entry.note}</p>}
            {entry.after_photo_url && (
              <div className="mt-2">
                <span className="text-[10px] uppercase font-bold text-green-600 block mb-1">After-Photo (Resolution Evidence):</span>
                <img
                  src={entry.after_photo_url}
                  alt="Resolution proof"
                  className="h-28 w-44 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700"
                />
              </div>
            )}
            <p className="text-xs text-gray-400 mt-1">
              {new Date(entry.created_at).toLocaleString()}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
