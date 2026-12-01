'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLabels } from '@/lib/i18n/labels';
import { NotifyPrompt } from '@/components/engage/notify-prompt';
import { useGeolocation } from '@/hooks/useGeolocation';
import { createClient } from '@/lib/supabase/client';
import { ensureUser } from '@/lib/supabase/ensure-user';
import { compressImage } from '@/lib/image/compress';
import { CameraCapture } from '@/components/report/camera-capture';
import { ReportPreview, type ReportDraft } from '@/components/report/report-preview';
import { saveDraft } from '@/lib/offline/queue';
import { useTranslation } from '@/lib/i18n/context';
import type { AIAnalysis, LatLng, QuickSendResponse } from '@/types';

interface DuplicateInfo {
  id: string;
  category: string;
  description: string;
  photo_url: string | null;
  status: string;
  report_count: number;
  distance_m: number;
  ai: { confidence: number; reason: string } | null;
}

type Step = 'capture' | 'analyzing' | 'preview' | 'submitting' | 'done' | 'duplicate' | 'error';
type Analysis = QuickSendResponse & { fallback?: boolean };

// Only block a photo when the AI is very sure it is not a real civic issue
const BLOCK_CONFIDENCE = 0.85;

const EMPTY_DRAFT: ReportDraft = {
  category: 'other',
  severity: 3,
  description: '',
  expectedTimeframe: '3d',
  secondaryDepartmentId: undefined,
};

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

  const L = useLabels();
  const [step, setStep] = useState<Step>('capture');
  const [cameraKey, setCameraKey] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReportDraft>(EMPTY_DRAFT);
  const [blocked, setBlocked] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [shotPos, setShotPos] = useState<LatLng | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [resultKind, setResultKind] = useState<'created' | 'reopened' | 'joined'>('created');
  const [dup, setDup] = useState<DuplicateInfo | null>(null);
  const [joining, setJoining] = useState(false);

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
    setAnalysis(null);
    setAiModel(null);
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

    let result: Analysis | null = null;

    if (navigator.onLine) {
      try {
        await ensureUser(supabase);
      } catch (_) {}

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
        if (res.ok) result = (await res.json()) as Analysis;
      } catch (err) {
        console.error('QuickSend failed:', err);
      }
    }

    if (result && !result.fallback) {
      setDraft({
        category: result.category || 'other',
        severity: result.severity || 3,
        description: result.description || '',
        expectedTimeframe: result.expected_timeframe || (result.severity >= 4 ? '24h' : '3d'),
      });
      setAnalysis(result.analysis ?? null);
      setAiModel(result.model ?? null);
      setFallback(false);
      setBlocked(!result.is_valid && result.confidence >= BLOCK_CONFIDENCE);
    } else {
      setDraft(EMPTY_DRAFT);
      setAnalysis(null);
      setAiModel(null);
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
      let user = null;
      try {
        user = await ensureUser(supabase);
      } catch (_) {}

      // Try client storage upload first
      let photoUrl = uploadedUrlRef.current;
      let photoBase64: string | null = null;

      if (!photoUrl && user) {
        try {
          const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from('issue-photos')
            .upload(path, file, { contentType: 'image/jpeg', upsert: false });

          if (!uploadError) {
            photoUrl = supabase.storage.from('issue-photos').getPublicUrl(path).data.publicUrl;
            uploadedUrlRef.current = photoUrl;
          }
        } catch (uploadErr) {
          console.warn('Client storage upload failed, will fallback to server payload:', uploadErr);
        }
      }

      // If client upload was bypassed or failed, encode base64 for resilient server handling
      if (!photoUrl) {
        photoBase64 = await fileToBase64(file);
      }

      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photo_url: photoUrl,
          photo_base64: photoBase64,
          lat: pos.lat,
          lng: pos.lng,
          category: draft.category,
          severity: draft.severity,
          description: draft.description,
          expected_timeframe: draft.expectedTimeframe || '3d',
          secondary_department_id: draft.secondaryDepartmentId || null,
          ai_analysis: analysis,
          ai_model: aiModel,
          language: locale || 'en',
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
        setDup(data.duplicate ?? null);
        setStep('duplicate');
      } else {
        setResultKind(data.outcome === 'reopened' ? 'reopened' : 'created');
        setStep('done');
      }
    } catch (err) {
      console.error('Report submission error:', err);
      setNotice(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setStep('preview');
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center items-center w-full px-4 py-6">
      <div className="w-full max-w-md mx-auto space-y-4">
        <div className="text-center md:text-left">
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {t('report.title', 'Report an Issue')}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Help municipal departments fix community problems quickly
          </p>
        </div>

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
          <div className="text-center py-16 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 shadow-sm">
            <div className="animate-spin h-10 w-10 border-4 border-teal-600 border-t-transparent rounded-full mx-auto" />
            <p className="mt-4 font-semibold text-sm text-zinc-800 dark:text-zinc-200">
              {t('report.analyzing', 'Analyzing your photo…')}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Identifying category, hazard level, and jurisdiction
            </p>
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
            analysis={analysis}
            aiModel={aiModel}
            submitting={step === 'submitting'}
            onSubmit={() => submit(false)}
            onRetake={reset}
          />
        )}

        {step === 'duplicate' && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-5 space-y-4 shadow-sm">
            <div className="text-center space-y-1">
              <p className="text-3xl">👥</p>
              <p className="font-semibold text-zinc-900 dark:text-zinc-50">
                {t('report.duplicateTitle', 'This looks already reported nearby')}
              </p>
              <p className="text-xs text-zinc-500">
                Adding your voice to the existing report raises its priority, and you get its updates.
              </p>
            </div>

            {dup && (
              <div className="flex gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5">
                {dup.photo_url && (
                  <img src={dup.photo_url} alt="" className="h-20 w-20 flex-none rounded-lg object-cover bg-zinc-100" />
                )}
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">{L.category(dup.category)}</p>
                  <p className="line-clamp-2 text-zinc-600 dark:text-zinc-400">{dup.description}</p>
                  <p className="text-[11px] text-zinc-500">
                    {dup.distance_m} m away · {dup.status.replace(/_/g, ' ')} · {dup.report_count} report{dup.report_count > 1 ? 's' : ''}
                  </p>
                  {dup.ai && (
                    <p className="text-[11px] text-teal-700 dark:text-teal-300">
                      ✨ AI match {Math.round(dup.ai.confidence * 100)}%: {dup.ai.reason}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {resultId && (
                <button
                  disabled={joining}
                  onClick={async () => {
                    setJoining(true);
                    try {
                      const res = await fetch(`/api/issues/${resultId}/join`, { method: 'POST' });
                      if (!res.ok) throw new Error();
                      setResultKind('joined');
                      setStep('done');
                    } catch {
                      setNotice('Could not add your report. Please try again.');
                    } finally {
                      setJoining(false);
                    }
                  }}
                  className="rounded-full bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 text-xs font-semibold shadow-sm disabled:opacity-60"
                >
                  {joining ? '…' : '🙋 Me too: add my report to this issue'}
                </button>
              )}
              {resultId && (
                <Link href={`/issues/${resultId}`} className="text-center text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {t('report.viewUpvote', 'View the existing report')}
                </Link>
              )}
              <button
                onClick={() => submit(true)}
                className="rounded-full border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
              >
                {t('report.reportAnyway', "It's a different issue, report anyway")}
              </button>
              <button onClick={reset} className="text-xs text-zinc-500 hover:text-teal-600">
                {t('common.cancel', 'Cancel')}
              </button>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 text-center space-y-3 shadow-sm">
            <p className="text-4xl">✅</p>
            <p className="font-bold text-base text-zinc-900 dark:text-zinc-50">
              {resultKind === 'reopened'
                ? t('report.reopened', 'Existing issue reopened')
                : resultKind === 'joined'
                  ? 'Your report was added to the existing issue'
                  : t('report.successTitle', 'Issue reported successfully!')}
            </p>
            <p className="text-xs text-zinc-500">
              {resultKind === 'reopened'
                ? t('report.reopenedDesc', 'A recently closed issue here was reopened because of your fresh report.')
                : resultKind === 'joined'
                  ? 'Its priority went up, and you will be notified as it progresses.'
                  : t('report.successDesc', 'Department officers have been notified. Thank you for making your community better.')}
            </p>
            <NotifyPrompt />
            <div className="flex flex-col gap-2 pt-3">
              {resultId && (
                <Link
                  href={`/issues/${resultId}`}
                  className="rounded-full bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 text-xs font-semibold shadow-sm"
                >
                  {t('report.viewReport', 'Track your report')}
                </Link>
              )}
              <button
                onClick={reset}
                className="rounded-full border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
              >
                {t('report.reportAnother', 'Report another issue')}
              </button>
              <Link href="/" className="text-xs text-zinc-500 hover:text-teal-600 pt-1">
                {t('report.backToMap', 'Back to civic map')}
              </Link>
            </div>
          </div>
        )}

        {step === 'error' && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-6 text-center space-y-3 shadow-sm">
            <p className="text-4xl">⚠️</p>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 font-medium">{errorMsg}</p>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                href="/login?next=/report"
                className="rounded-full bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 text-xs font-semibold"
              >
                {t('auth.signIn', 'Go to sign in')}
              </Link>
              <button onClick={reset} className="text-xs text-zinc-500 hover:text-teal-600">
                {t('common.tryAgain', 'Try again')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
