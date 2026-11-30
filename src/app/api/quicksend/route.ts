import { NextResponse } from 'next/server';
import { analyzeImage, fallbackResult } from '@/lib/ai/vlm';

export const maxDuration = 30;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_CHARS = 4_000_000; // ~3MB image, under Vercel's request body limit

/**
 * POST /api/quicksend
 * Body: { image: base64 | data URL, mime_type?, language? }  or  { image_url: <Supabase storage URL>, language? }
 * Returns the AI triage of the photo. Never errors on AI failure: returns { fallback: true } instead.
 */
export async function POST(request: Request) {
  let body: { image?: unknown; image_url?: unknown; photoUrl?: unknown; mime_type?: unknown; language?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const url = typeof body.image_url === 'string' ? body.image_url : typeof body.photoUrl === 'string' ? body.photoUrl : '';
  const image = typeof body.image === 'string' ? body.image : url;
  const mime = typeof body.mime_type === 'string' ? body.mime_type : 'image/jpeg';
  const language = typeof body.language === 'string' ? body.language : 'en';

  if (!image || (!url && !image.startsWith('data:') && !ALLOWED_MIME.has(mime))) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 });
  }
  if (image.length > MAX_BASE64_CHARS) {
    return NextResponse.json({ error: 'Image too large' }, { status: 413 });
  }

  try {
    return NextResponse.json(await analyzeImage(image, mime, language));
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('QuickSend failed:', errMsg);
    return NextResponse.json(fallbackResult(errMsg));
  }
}
