import { get, set, del, keys } from 'idb-keyval';
import type { OfflineDraft } from '@/types';

const DRAFT_PREFIX = 'draft_';

/** Save a draft report to IndexedDB for offline support. */
export async function saveDraft(draft: OfflineDraft): Promise<void> {
  await set(`${DRAFT_PREFIX}${draft.id}`, draft);
}

/** Get all pending (unsynced) drafts. */
export async function getPendingDrafts(): Promise<OfflineDraft[]> {
  const allKeys = await keys();
  const draftKeys = allKeys.filter(
    (k) => typeof k === 'string' && k.startsWith(DRAFT_PREFIX)
  );

  const drafts: OfflineDraft[] = [];
  for (const key of draftKeys) {
    const draft = await get<OfflineDraft>(key);
    if (draft && !draft.synced) {
      drafts.push(draft);
    }
  }

  return drafts.sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

/** Remove a synced draft from IndexedDB. */
export async function markSynced(draftId: string): Promise<void> {
  await del(`${DRAFT_PREFIX}${draftId}`);
}

/**
 * Sync all pending drafts. Called on 'online' event and app load.
 * TODO: Implement actual sync — upload photo, call /api/quicksend, then /api/issues
 */
export async function syncDrafts(): Promise<number> {
  const drafts = await getPendingDrafts();
  let synced = 0;

  for (const draft of drafts) {
    try {
      // TODO: 1. Upload photo to Supabase Storage
      // TODO: 2. Call /api/quicksend with photo URL
      // TODO: 3. Call /api/issues to create the issue
      // TODO: 4. Mark draft as synced
      console.log('Syncing draft:', draft.id);
      await markSynced(draft.id);
      synced++;
    } catch (error) {
      console.error('Failed to sync draft:', draft.id, error);
      break; // Stop on first failure, retry later
    }
  }

  return synced;
}
