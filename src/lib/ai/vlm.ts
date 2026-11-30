import { CATEGORIES, CATEGORY_VALUES } from '@/lib/categories';
import type { QuickSendResponse } from '@/types';

export type QuickSendResult = QuickSendResponse & { fallback?: boolean };

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
  bn: 'Bengali',
  pa: 'Punjabi',
};

// Model ids change over time. Override with the VLM_MODEL env var if this one is rejected.
const DEFAULT_MODEL = 'gemini-1.5-flash';

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Returned when no API key is set or the AI call fails: the user fills the form by hand. */
export function fallbackResult(): QuickSendResult {
  return {
    is_valid: true,
    confidence: 0,
    category: 'other',
    severity: 3,
    description: '',
    fallback: true,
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
  "description": string
}

Rules:
- is_valid: true if the photo shows a real public/civic problem (road, water, power, waste, drainage, street lights). false if it is a screenshot, a photo of a screen, a selfie, a meme, an indoor/private scene, or clearly unrelated to any civic problem.
- confidence: 0 to 1, how sure you are about is_valid.
- category: exactly one of: ${categoryList}. Use "other" if none fits.
- severity: 1 (cosmetic) to 5 (immediate danger to people).
- description: 1 or 2 short factual sentences about what is visible and where in the frame. No guessing about causes. Maximum 250 characters. Write it in ${langName}.`;
}

export async function analyzeImage(
  base64OrUrl: string,
  mimeType = 'image/jpeg',
  language = 'en'
): Promise<QuickSendResult> {
  const key = process.env.VLM_API_KEY || process.env.GEMINI_API_KEY;
  if (!key || key === 'placeholder') return fallbackResult();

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
      return fallbackResult();
    }
  }

  const model = process.env.VLM_MODEL || DEFAULT_MODEL;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: buildPrompt(language) },
                { inline_data: { mime_type: cleanMime, data: cleanBase64 } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      console.warn(`VLM request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
      return fallbackResult();
    }

    const json = await res.json();
    const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.map((p) => p.text ?? '').join('').trim();
    const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const raw = JSON.parse(cleaned);

    return {
      is_valid: raw.is_valid !== false,
      confidence: clamp(Number(raw.confidence) || 0, 0, 1),
      category: CATEGORY_VALUES.includes(raw.category) ? raw.category : 'other',
      severity: clamp(Math.round(Number(raw.severity)) || 3, 1, 5),
      description: String(raw.description ?? '').trim().slice(0, 300),
    };
  } catch (err) {
    console.warn('VLM analysis error:', err);
    return fallbackResult();
  } finally {
    clearTimeout(timer);
  }
}
