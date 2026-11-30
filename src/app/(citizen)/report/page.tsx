'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useGeolocation } from '@/hooks/useGeolocation';
import { createClient } from '@/lib/supabase/client';
import { ensureUser } from '@/lib/supabase/ensure-user';
import { compressImage } from '@/lib/image/compress';
import { CameraCapture } from '@/components/report/camera-capture';
import { ReportPreview, type ReportDraft } from '@/components/report/report-preview';
import { saveDraft } from '@/lib/offline/queue';
import { useTranslation } from '@/lib/i18n/context';
import type { LatLng, QuickSendResponse } from '@/types';

type Step = 'capture' | 'analyzing' | 'preview' | 'submitting' | 'done' | 'duplicate' | 'error';
type Analysis = QuickSendResponse & { fallback?: boolean };

// Only block a photo when the AI is very sure it is not a real civic issue
const BLOCK_CONFIDENCE = 0.85;

const EMPTY_DRAFT: ReportDraft = { category: 'other', severity: 3, description: '' };

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function ReportPage() {
  const { t, locale } = useTranslation();
  const [supabase] = useState(() => createClient());
  const { position, loading: geoLoading, refresh: refreshLocation } = useGeolocation();

  const [step, setStep] = useState<Step>('capture');
  const [cameraKey, setCameraKey] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_DRAFT);
  const [blocked, setBlocked] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [shotPos, setShotPos] = useState<LatLng | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [resultKind, setResultKind] = useState<'created' | 'reopened'>('created');

  const fileRef = useRef<File | null>(null);
  const uploadedUrlRef = useRef<string | null>(null);

  // Free the object URL when it changes or the page closes
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const reset = () => {
    fileRef.current = null;
    uploadedUrlRef.current = null;
    setPreviewUrl(null);
    setDraft(EMPTY_DRAFT);
    setBlocked(false);
    setFallback(false);
    setNotice(null);
    setErrorMsg('');
    setShotPos(null);
    setResultId(null);
    setCameraKey((k) => k + 1);
    setStep('capture');
  };

  const onCapture = async (raw: File) => {
    setStep('analyzing');
    setNotice(null);
    setShotPos(position); // GPS at the moment of capture

    const file = await compressImage(raw);
    fileRef.current = file;
    uploadedUrlRef.current = null;
    setPreviewUrl(URL.createObjectURL(file));

    let analysis: Analysis | null = null;

    if (navigator.onLine) {
      const user = await ensureUser(supabase);
      if (!user) {
        setErrorMsg('Please sign in (or enable guest sign-in) to report an issue.');
        setStep('error');
        return;
      }
      try {
        const res = await fetch('/api/quicksend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: await fileToBase64(file),
            mime_type: 'image/jpeg',
            language: locale || 'en',
          }),
        });
        if (res.ok) analysis = (await res.json()) as Analysis;
      } catch (err) {
        console.error('QuickSend failed:', err);
      }
    }

    if (analysis && !analysis.fallback) {
      setDraft({
        category: analysis.category || 'other',
        severity: analysis.severity || 3,
        description: analysis.description || '',
      });
      setFallback(false);
      setBlocked(!analysis.is_valid && analysis.confidence >= BLOCK_CONFIDENCE);
    } else {
      setDraft(EMPTY_DRAFT);
      setFallback(true);
      setBlocked(false);
    }

    setStep('preview');
  };

  const submit = async (force = false) => {
    const pos = shotPos ?? position;
    if (!pos) {
      setNotice('We need your location to file the report. Allow location access, then try again.');
      refreshLocation();
      setStep('preview');
      return;
    }
    const file = fileRef.current;
    if (!file) return;

    if (!navigator.onLine) {
      try {
        await saveDraft({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          photo_blob: file,
          latitude: pos.lat,
          longitude: pos.lng,
          description: draft.description || `${draft.category} issue`,
          created_at: new Date().toISOString(),
          synced: false,
        });
        setNotice(t('report.offlineQueued', 'Offline: report saved locally and will auto-sync when online.'));
        setStep('done');
      } catch (err) {
        setNotice('Could not save offline report.');
      }
      return;
    }

    setStep('submitting');
    setNotice(null);

    try {
      const user = await ensureUser(supabase);
      if (!user) {
        setErrorMsg('Please sign in (or enable guest sign-in) to report an issue.');
        setStep('error');
        return;
      }

      // Upload straight to Storage (keeps big files out of the API route)
      if (!uploadedUrlRef.current) {
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('issue-photos')
          .upload(path, file, { contentType: 'image/jpeg', upsert: false });
        if (uploadError) throw new Error(`Photo upload failed: ${uploadError.message}`);
        uploadedUrlRef.current = supabase.storage.from('issue-photos').getPublicUrl(path).data.publicUrl;
      }

      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photo_url: uploadedUrlRef.current,
          lat: pos.lat,
          lng: pos.lng,
          category: draft.category,
          severity: draft.severity,
          description: draft.description,
          force,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setNotice(data.error || 'Could not submit the report. Please try again.');
        setStep('preview');
        return;
      }

      setResultId(data.issue_id ?? null);
      if (data.outcome === 'duplicate') {
        setStep('duplicate');
      } else {
        setResultKind(data.outcome === 'reopened' ? 'reopened' : 'created');
        setStep('done');
      }
    } catch (err) {
      console.error(err);
      setNotice(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setStep('preview');
    }
  };

  return (
    <div className="mx-auto max-w-md p-4 space-y-4">
      <h1 className="text-xl font-bold">{t('report.title', 'Report an Issue')}</h1>

      {step === 'capture' && (
        <div className="space-y-3">
          <CameraCapture key={cameraKey} onCapture={onCapture} />
          <p className="text-xs text-zinc-500 text-center">
            {geoLoading
              ? t('report.gettingLocation', '📍 Getting your location…')
              : position
                ? `📍 ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`
                : t('report.locationUnavailable', '⚠️ Location unavailable. Allow location access to report.')}
          </p>
        </div>
      )}

      {step === 'analyzing' && (
        <div className="text-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-cyan-600 border-t-transparent rounded-full mx-auto" />
          <p className="mt-4 text-zinc-500">{t('report.analyzing', 'Analyzing your photo…')}</p>
        </div>
      )}

      {(step === 'preview' || step === 'submitting') && previewUrl && (
        <ReportPreview
          photoUrl={previewUrl}
          position={shotPos ?? position}
          draft={draft}
          onChange={(changes) => setDraft((d) => ({ ...d, ...changes }))}
          notice={notice}
          blocked={blocked}
          fallback={fallback}
          submitting={step === 'submitting'}
          onSubmit={() => submit(false)}
          onRetake={reset}
        />
      )}

      {step === 'duplicate' && (
        <div className="space-y-4 text-center py-8">
          <p className="text-4xl">📍</p>
          <p className="font-medium">{t('report.duplicateTitle', 'This looks already reported nearby')}</p>
          <p className="text-sm text-zinc-500">
            {t('report.duplicateHint', 'Upvote the existing report so it gets attention faster.')}
          </p>
          <div className="flex flex-col gap-2">
            {resultId && (
              <Link
                href={`/issues/${resultId}`}
                className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium"
              >
                {t('report.viewUpvote', 'View and upvote')}
              </Link>
            )}
            <button
              onClick={() => submit(true)}
              className="rounded-xl border border-zinc-300 dark:border-zinc-600 px-4 py-2.5 text-sm font-medium"
            >
              {t('report.reportAnyway', "It's a different issue, report anyway")}
            </button>
            <button onClick={reset} className="text-sm text-zinc-500 hover:text-cyan-600">
              {t('common.cancel', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && (
        <div className="text-center py-10 space-y-3">
          <p className="text-4xl">✅</p>
          <p className="font-medium">
            {resultKind === 'reopened'
              ? t('report.reopened', 'Existing issue reopened')
              : t('report.successTitle', 'Issue reported!')}
          </p>
          <p className="text-sm text-zinc-500">
            {resultKind === 'reopened'
              ? t('report.reopenedDesc', 'A recently fixed issue here was reopened because of your report.')
              : t('report.successDesc', 'Thank you for being an active citizen.')}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            {resultId && (
              <Link
                href={`/issues/${resultId}`}
                className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium"
              >
                {t('report.viewReport', 'View your report')}
              </Link>
            )}
            <button
              onClick={reset}
              className="rounded-xl border border-zinc-300 dark:border-zinc-600 px-4 py-2.5 text-sm font-medium"
            >
              {t('report.reportAnother', 'Report another issue')}
            </button>
            <Link href="/" className="text-sm text-zinc-500 hover:text-cyan-600">
              {t('report.backToMap', 'Back to map')}
            </Link>
          </div>
        </div>
      )}

      {step === 'error' && (
        <div className="text-center py-10 space-y-3">
          <p className="text-4xl">⚠️</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">{errorMsg}</p>
          <div className="flex flex-col gap-2">
            <Link
              href="/login?next=/report"
              className="rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium"
            >
              {t('auth.signIn', 'Go to sign in')}
            </Link>
            <button onClick={reset} className="text-sm text-zinc-500 hover:text-cyan-600">
              {t('common.tryAgain', 'Try again')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
