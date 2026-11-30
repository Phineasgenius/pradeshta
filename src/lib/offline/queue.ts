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
 * Converts blobs, uploads photo, analyzes if needed, and posts to /api/issues.
 */
export async function syncDrafts(): Promise<number> {
  const drafts = await getPendingDrafts();
  let synced = 0;

  for (const draft of drafts) {
    try {
      let photoUrl = '';

      if (draft.photo_blob) {
        // Convert blob to base64 data URL
        photoUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(draft.photo_blob!);
        });

        // Try to upload to Supabase Storage if configured
        try {
          const { createClient } = await import('@/lib/supabase/client');
          const supabase = createClient();
          const fileName = `offline-${Date.now()}-${draft.id}.jpg`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('issue-photos')
            .upload(fileName, draft.photo_blob, { contentType: 'image/jpeg' });

          if (!uploadError && uploadData) {
            const { data: { publicUrl } } = supabase.storage
              .from('issue-photos')
              .getPublicUrl(fileName);
            if (publicUrl) photoUrl = publicUrl;
          }
        } catch (e) {
          console.warn('Storage upload in syncDrafts fallback to data URL:', e);
        }
      }

      // QuickSend analysis if description is not yet populated
      let category = 'other';
      let severity = 3;
      let description = draft.description || 'Offline reported civic issue';

      let aiAnalysis: unknown = null;
      let aiModel: string | null = null;
      if (photoUrl) {
        try {
          const qRes = await fetch('/api/quicksend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(
              photoUrl.startsWith('data:') ? { image: photoUrl } : { image_url: photoUrl }
            ),
          });
          if (qRes.ok) {
            const analysis = await qRes.json();
            if (analysis.category) category = analysis.category;
            if (analysis.severity) severity = analysis.severity;
            if (!draft.description && analysis.description) {
              description = analysis.description;
            }
            if (!analysis.fallback) {
              aiAnalysis = analysis.analysis ?? null;
              aiModel = analysis.model ?? null;
            }
          }
        } catch (_) {}
      }

      // Submit to issues API
      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          severity,
          description,
          photo_url: photoUrl && !photoUrl.startsWith('data:') ? photoUrl : null,
          photo_base64: photoUrl && photoUrl.startsWith('data:') ? photoUrl.split(',')[1] : null,
          ai_analysis: aiAnalysis,
          ai_model: aiModel,
          lat: draft.latitude,
          lng: draft.longitude,
        }),
      });

      if (res.ok) {
        await markSynced(draft.id);
        synced++;
      } else {
        console.error('Failed to submit synced issue:', await res.text());
        break;
      }
    } catch (error) {
      console.error('Failed to sync draft:', draft.id, error);
      break; // Stop on first failure, retry later
    }
  }

  return synced;
}
