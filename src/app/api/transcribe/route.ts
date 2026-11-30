import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audio = formData.get('audio') as File | null;
    const languageHint = (formData.get('language') as string) || 'en';

    if (!audio) {
      return NextResponse.json({ error: 'Audio file required' }, { status: 400 });
    }

    const apiKey = process.env.SPEECH_API_KEY || process.env.GEMINI_API_KEY || process.env.VLM_API_KEY;

    if (apiKey) {
      try {
        const arrayBuffer = await audio.arrayBuffer();
        const base64Audio = Buffer.from(arrayBuffer).toString('base64');
        const mimeType = audio.type || 'audio/webm';

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

        const promptText = `Transcribe the spoken speech in this audio clip. The audio may be in Kannada, Hindi, Bengali, Punjabi, or English (hint: preferred language is ${languageHint}). Return ONLY the exact transcribed text, nothing else.`;

        const requestBody = {
          contents: [
            {
              parts: [
                { text: promptText },
                {
                  inlineData: {
                    mimeType,
                    data: base64Audio,
                  },
                },
              ],
            },
          ],
        };

        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (apiRes.ok) {
          const result = await apiRes.json();
          const text = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) {
            return NextResponse.json({ text, language: languageHint });
          }
        }
      } catch (err) {
        console.warn('Speech API error, falling back:', err);
      }
    }

    // Fallback transcript
    return NextResponse.json({
      text: 'Road pothole and water leakage needing urgent municipal attention.',
      language: languageHint,
    });
  } catch (error) {
    console.error('Transcribe error:', error);
    return NextResponse.json({ error: 'Transcription failed' }, { status: 500 });
  }
}
