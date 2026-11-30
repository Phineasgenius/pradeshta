import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { analyzeImage, fallbackResult } from '@/lib/ai/vlm';

export const maxDuration = 30;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_CHARS = 4_000_000; // ~3MB image, under Vercel's request body limit

export async function POST(request: Request) {
  // Only signed-in users (guests count) can use the AI, so it can't be abused anonymously
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }

  let body: { image?: unknown; mime_type?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const image = typeof body.image === 'string' ? body.image : '';
  const mime = typeof body.mime_type === 'string' ? body.mime_type : 'image/jpeg';
  const language = typeof body.language === 'string' ? body.language : 'en';

  if (!image || !ALLOWED_MIME.has(mime)) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 });
  }
  if (image.length > MAX_BASE64_CHARS) {
    return NextResponse.json({ error: 'Image too large' }, { status: 413 });
  }

  try {
    return NextResponse.json(await analyzeImage(image, mime, language));
  } catch (err) {
    // Never block reporting because the AI failed (rate limit, bad model name, timeout)
    console.error('QuickSend failed:', err);
    return NextResponse.json(fallbackResult());
  }
}
