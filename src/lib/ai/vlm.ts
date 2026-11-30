import { CATEGORIES, CATEGORY_VALUES } from '@/lib/categories';
import type { QuickSendResponse } from '@/types';
import { callGemini, geminiKey } from '@/lib/ai/gemini';


const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
  bn: 'Bengali',
  pa: 'Punjabi',
};

export type QuickSendResult = QuickSendResponse & { fallback?: boolean; reason?: string };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Returned when no API key is set or the AI call fails: the user fills the form by hand. */
export function fallbackResult(reason?: string): QuickSendResult {
  return {
    is_valid: true,
    confidence: 0,
    category: 'other',
    severity: 3,
    description: '',
    expected_timeframe: '3d',
    fallback: true,
    reason,
  };
}

function buildPrompt(language: string): string {
  const langName = LANGUAGE_NAMES[language] ?? 'English';
  const categoryList = CATEGORIES.map((c) => `${c.value} (${c.label})`).join(', ');

  return `You analyse photos for a civic issue reporting app in India.
Look at the photo and reply with ONLY a JSON object, no other text:
{
  "is_valid": boolean,
  "confidence": number,
  "category": string,
  "severity": integer,
  "description": string,
  "expected_timeframe": string
}

Rules:
- is_valid: true if the photo shows a real public/civic problem (road, water, power, waste, drainage, street lights, footpath, traffic hazard). false if it is a screenshot, a photo of a screen, a selfie, a meme, an indoor/private scene, or clearly unrelated to any civic problem.
- confidence: 0 to 1, how sure you are about is_valid.
- category: exactly one of: ${categoryList}. Pick the closest matching value. Use "other" if none fits.
- severity: 1 (cosmetic) to 5 (immediate danger to public safety).
  * 5: Open manhole, live fallen power wire, active severe flooding, structural collapse
  * 4: Major pothole on fast road, burst water main, flooded lane, serious traffic hazard
  * 3: Moderate pothole, uncollected garbage dump, dark street (broken light), blocked drain
  * 2: Minor sidewalk crack, dripping street tap, flickering street light
  * 1: Faded road marking, minor roadside debris
- description: 1 or 2 short factual sentences describing the exact defect or problem seen in the image. Do NOT speculate about causes. Maximum 250 characters. Write it in ${langName}.
- expected_timeframe: one of:
  * "24h" (for urgent/severe issues, severity 4-5, immediate hazard)
  * "3d" (standard civic issues, severity 2-3)
  * "1w" (planned maintenance, severity 1-2)
  * "1m" (major infrastructure work)`;
}

export async function analyzeImage(
  base64OrUrl: string,
  mimeType = 'image/jpeg',
  language = 'en'
): Promise<QuickSendResult> {
  if (!geminiKey()) {
    console.warn('QuickSend: Neither GEMINI_API_KEY nor VLM_API_KEY is configured in environment.');
    return fallbackResult('No Gemini API key configured on server');
  }

  let cleanBase64 = base64OrUrl;
  let cleanMime = mimeType;

  // Handle data URL or HTTP URL
  if (base64OrUrl.startsWith('data:')) {
    const matches = base64OrUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (matches) {
      cleanMime = matches[1];
      cleanBase64 = matches[2];
    }
  } else if (base64OrUrl.startsWith('http://') || base64OrUrl.startsWith('https://')) {
    try {
      const res = await fetch(base64OrUrl);
      if (res.ok) {
        const ct = res.headers.get('content-type');
        if (ct) cleanMime = ct;
        const arrayBuffer = await res.arrayBuffer();
        cleanBase64 = Buffer.from(arrayBuffer).toString('base64');
      }
    } catch {
      return fallbackResult('Failed to download image from URL');
    }
  }

  try {
    const text = await callGemini(
      [{ text: buildPrompt(language) }, { inlineData: { mimeType: cleanMime, data: cleanBase64 } }],
      { responseMimeType: 'application/json', temperature: 0.2 }
    );
    const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const raw = JSON.parse(cleaned);

    const severity = clamp(Math.round(Number(raw.severity)) || 3, 1, 5);
    const timeframe = ['24h', '3d', '1w', '1m'].includes(raw.expected_timeframe)
      ? raw.expected_timeframe
      : (severity >= 4 ? '24h' : '3d');

    return {
      is_valid: raw.is_valid !== false,
      confidence: clamp(Number(raw.confidence) || 0, 0, 1),
      category: CATEGORY_VALUES.includes(raw.category) ? raw.category : 'other',
      severity,
      description: String(raw.description ?? '').trim().slice(0, 300),
      expected_timeframe: timeframe,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('QuickSend analysis failed:', errMsg);
    return fallbackResult(errMsg);
  }
}
