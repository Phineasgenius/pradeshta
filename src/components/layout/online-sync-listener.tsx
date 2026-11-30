'use client';

import { useEffect, useRef } from 'react';
import { syncDrafts } from '@/lib/offline/queue';
import { useToast } from '@/components/ui/toast';

/**
 * Headless component that listens for online network transitions
 * and automatically drains the offline IndexedDB drafts queue.
 */
export function OnlineSyncListener() {
  const { addToast } = useToast();
  const syncingRef = useRef(false);

  useEffect(() => {
    const runSync = async () => {
      if (syncingRef.current || typeof navigator === 'undefined' || !navigator.onLine) {
        return;
      }
      syncingRef.current = true;
      try {
        const syncedCount = await syncDrafts();
        if (syncedCount > 0) {
          addToast(
            `Connected! Synced ${syncedCount} offline report${syncedCount > 1 ? 's' : ''} successfully.`,
            'success'
          );
        }
      } catch (err) {
        console.error('Auto online sync error:', err);
      } finally {
        syncingRef.current = false;
      }
    };

    // Run on initial mount if already online
    runSync();

    window.addEventListener('online', runSync);
    return () => {
      window.removeEventListener('online', runSync);
    };
  }, [addToast]);

  return null;
}
