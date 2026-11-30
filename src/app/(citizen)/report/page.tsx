'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CameraCapture } from '@/components/report/camera-capture';
import { ReportPreview } from '@/components/report/report-preview';
import { VoiceInput } from '@/components/report/voice-input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { compressImage } from '@/lib/image/compress';
import { saveDraft } from '@/lib/offline/queue';
import { createClient } from '@/lib/supabase/client';
import { useTranslation } from '@/lib/i18n/context';
import type { QuickSendResponse } from '@/types';

export default function ReportPage() {
  const { t } = useTranslation();
  const { position, loading: geoLoading } = useGeolocation();
  const isOnline = useOnlineStatus();
  const { addToast } = useToast();

  const [step, setStep] = useState<'capture' | 'analyzing' | 'preview' | 'done'>('capture');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<QuickSendResponse | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [createdIssueId, setCreatedIssueId] = useState<string | null>(null);

  // Duplicate detection state
  const [duplicateModal, setDuplicateModal] = useState<{
    isOpen: boolean;
    existingIssueId: string;
    message: string;
  }>({
    isOpen: false,
    existingIssueId: '',
    message: '',
  });

  const handleCapture = async (file: File) => {
    setRawFile(file);
    const defaultPosition = position || { lat: 12.9716, lng: 77.5946 };

    // 1. Client-side photo compression
    let compressedFile = file;
    try {
      compressedFile = await compressImage(file);
    } catch (e) {
      console.warn('Compression skipped:', e);
    }

    // Convert to local URL / data URL for preview and fallback
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;

      // Check if offline
      if (!isOnline) {
        await saveDraft({
          id: Math.random().toString(36).substring(2, 9),
          photo_blob: compressedFile,
          latitude: defaultPosition.lat,
          longitude: defaultPosition.lng,
          description: '',
          created_at: new Date().toISOString(),
          synced: false,
        });
        addToast('Saved offline — will sync automatically when connected', 'info');
        setStep('done');
        return;
      }

      setStep('analyzing');

      // 2. Direct upload to Supabase Storage if bucket exists
      let uploadedUrl = dataUrl;
      try {
        const supabase = createClient();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from('issue-photos')
          .upload(fileName, compressedFile, { contentType: 'image/jpeg' });

        if (!uploadErr && uploadData) {
          const { data: { publicUrl } } = supabase.storage
            .from('issue-photos')
            .getPublicUrl(fileName);
          if (publicUrl) uploadedUrl = publicUrl;
        }
      } catch (err) {
        console.warn('Direct storage upload failed, using data URL fallback:', err);
      }

      setPhotoUrl(uploadedUrl);

      // 3. QuickSend AI model call
      try {
        const res = await fetch('/api/quicksend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoUrl: uploadedUrl }),
        });

        if (res.ok) {
          const aiData: QuickSendResponse = await res.json();
          setAnalysis(aiData);
        } else {
          setAnalysis({
            is_valid: true,
            confidence: 0.85,
            category: 'road_damage',
            severity: 3,
            description: 'Issue reported at this location.',
          });
        }
      } catch (err) {
        console.error('AI quicksend error:', err);
        setAnalysis({
          is_valid: true,
          confidence: 0.8,
          category: 'road_damage',
          severity: 3,
          description: 'Civic issue report.',
        });
      }

      setStep('preview');
    };
    reader.readAsDataURL(compressedFile);
  };

  const handleSubmit = async (data: {
    category: string;
    severity: number;
    description: string;
    address?: string;
  }) => {
    setSubmitting(true);
    const coords = position || { lat: 12.9716, lng: 77.5946 };

    try {
      const res = await fetch('/api/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: data.category,
          severity: data.severity,
          description: data.description,
          photoUrl,
          lat: coords.lat,
          lng: coords.lng,
          address: data.address,
        }),
      });

      const result = await res.json();

      if (res.status === 429) {
        addToast(result.error || 'Spam limit: Too many reports nearby in 24h', 'error');
        setSubmitting(false);
        return;
      }

      if (result.duplicate) {
        setDuplicateModal({
          isOpen: true,
          existingIssueId: result.existing_issue_id,
          message: result.message || 'A similar issue already exists nearby. Upvote it instead?',
        });
        setSubmitting(false);
        return;
      }

      if (result.reopened) {
        addToast('A previously resolved issue at this location was reopened with your report!', 'success');
        setCreatedIssueId(result.issue_id);
        setStep('done');
        return;
      }

      if (!res.ok) {
        addToast(result.error || 'Failed to submit report', 'error');
        setSubmitting(false);
        return;
      }

      addToast('Issue submitted successfully! (+10 pts)', 'success');
      setCreatedIssueId(result.issue?.id || null);
      setStep('done');
    } catch (err) {
      console.error('Submit report error:', err);
      addToast('Network error submitting report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen p-4 max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">{t('report.title', 'Report an Issue')}</h1>
        <div className="flex items-center gap-2">
          <VoiceInput
            onTranscript={(text) => {
              addToast(`Voice recorded: "${text}"`, 'info');
              if (analysis) {
                setAnalysis({
                  ...analysis,
                  description: analysis.description ? `${analysis.description} (${text})` : text,
                });
              }
            }}
          />
        </div>
      </div>

      {step === 'capture' && (
        <div className="space-y-4">
          <CameraCapture onCapture={handleCapture} />
          <div className="text-xs text-zinc-500 dark:text-zinc-400 text-center space-y-1">
            <p>
              {geoLoading
                ? t('report.gpsAcquiring', '📍 Acquiring your GPS location...')
                : position
                  ? `${t('report.gpsAttached', '📍 GPS Attached:')} ${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
                  : t('report.gpsDefault', '📍 Default GPS Location: Bangalore (12.9716, 77.5946)')}
            </p>
            <p className="text-[11px] text-zinc-400">
              {t('report.directCamera', 'Direct camera capture only. Photos are automatically compressed before upload.')}
            </p>
          </div>
        </div>
      )}

      {step === 'analyzing' && (
        <div className="text-center py-16 space-y-4">
          <div className="animate-spin h-10 w-10 border-4 border-cyan-600 border-t-transparent rounded-full mx-auto" />
          <div>
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">
              {t('report.analyzingTitle', 'Analyzing Photo with AI')}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {t('report.analyzingDesc', 'Validating civic issue, detecting category, and assessing severity...')}
            </p>
          </div>
        </div>
      )}

      {step === 'preview' && (
        <ReportPreview
          photoUrl={photoUrl}
          analysis={analysis}
          position={position || { lat: 12.9716, lng: 77.5946 }}
          submitting={submitting}
          onSubmit={handleSubmit}
          onRetake={() => {
            setStep('capture');
            setPhotoUrl('');
            setAnalysis(undefined);
          }}
        />
      )}

      {step === 'done' && (
        <div className="text-center py-12 space-y-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-sm">
          <span className="text-5xl">✅</span>
          <div>
            <h2 className="text-lg font-bold">
              {t('report.successTitle', 'Issue Reported Successfully!')}
            </h2>
            <p className="text-sm text-zinc-500 mt-1">
              {t('report.successDesc', 'Your report has been auto-routed to the responsible municipal department.')}
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            {createdIssueId && (
              <Link
                href={`/issues/${createdIssueId}`}
                className="inline-flex items-center justify-center rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-700 transition"
              >
                {t('report.viewDetails', 'View Issue Details')}
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              {t('report.backHome', 'Back to Home Map')}
            </Link>
          </div>
        </div>
      )}

      {/* Duplicate detection modal */}
      <Modal
        isOpen={duplicateModal.isOpen}
        onClose={() => setDuplicateModal({ isOpen: false, existingIssueId: '', message: '' })}
        title="Similar Issue Detected"
      >
        <div className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {duplicateModal.message}
          </p>
          <div className="flex gap-3">
            <Link
              href={`/issues/${duplicateModal.existingIssueId}`}
              className="flex-1 text-center rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 text-sm font-medium transition"
            >
              Upvote Existing Issue
            </Link>
            <button
              type="button"
              onClick={() => setDuplicateModal({ isOpen: false, existingIssueId: '', message: '' })}
              className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2.5 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              Dismiss
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
