import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { callGemini, geminiKey } from '@/lib/ai/gemini';

export const maxDuration = 30;

const MAX_BYTES = 3_500_000; // stays under Vercel's 4.5 MB request limit
const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
  bn: 'Bengali',
  pa: 'Punjabi',
};

export async function POST(request: Request) {
  // Try to get user, but allow guest reporting without hard block
  try {
    const supabase = await createClient();
    await supabase.auth.getUser();
  } catch (_) {}

  if (!geminiKey()) {
    return NextResponse.json(
      { error: 'Speech-to-text API is not configured on server. Please use microphone on Chrome/Safari or type.' },
      { status: 503 }
    );
  }

  let audio: File | null = null;
  let language = 'en';
  try {
    const form = await request.formData();
    audio = form.get('audio') as File | null;
    language = String(form.get('language') || 'en');
  } catch {
    return NextResponse.json({ error: 'Invalid audio upload' }, { status: 400 });
  }
  if (!audio) return NextResponse.json({ error: 'Audio file required' }, { status: 400 });
  if (audio.size > MAX_BYTES) return NextResponse.json({ error: 'Recording too long' }, { status: 413 });

  const langName = LANGUAGE_NAMES[language] ?? 'English';
  const data = Buffer.from(await audio.arrayBuffer()).toString('base64');
  const mime = audio.type && audio.type.startsWith('audio/') ? audio.type.split(';')[0] : 'audio/wav';

  try {
    const text = await callGemini(
      [
        {
          text: `Transcribe this short voice note, spoken by a citizen reporting a civic problem (road, water, power, garbage, street light, drainage). The speaker most likely uses ${langName}, but may mix in English words. Write the transcription in the script of the language actually spoken. Return ONLY the transcription text. If there is no intelligible speech, return an empty string.`,
        },
        { inline_data: { mime_type: mime, data } },
      ],
      { temperature: 0 }
    );
    return NextResponse.json({ text: text.trim() });
  } catch (err) {
    console.error('Transcribe failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Transcription failed. Please speak clearly or type.' }, { status: 502 });
  }
}
