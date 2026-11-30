import { NextResponse } from 'next/server';
import { analyzeImage } from '@/lib/ai/vlm';

export async function POST(request: Request) {
  try {
    const { photoUrl } = await request.json();

    if (!photoUrl) {
      return NextResponse.json({ error: 'photoUrl is required' }, { status: 400 });
    }

    const result = await analyzeImage(photoUrl);
    return NextResponse.json(result);
  } catch (error) {
    console.error('QuickSend error:', error);
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}
