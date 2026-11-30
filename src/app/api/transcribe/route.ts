import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audio = formData.get('audio') as File | null;

    if (!audio) {
      return NextResponse.json({ error: 'Audio file required' }, { status: 400 });
    }

    // TODO: Send audio to Speech API (e.g., Google Cloud Speech, Whisper)
    // const apiKey = process.env.SPEECH_API_KEY;

    return NextResponse.json({
      text: 'TODO: Implement transcription',
      language: 'en',
    });
  } catch (error) {
    console.error('Transcribe error:', error);
    return NextResponse.json({ error: 'Transcription failed' }, { status: 500 });
  }
}
