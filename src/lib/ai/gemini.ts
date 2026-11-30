// Shared Gemini REST helper used by photo analysis and speech-to-text.
// Tries the VLM_MODEL env var first, then known-good stable models, so a retired
// or mistyped model id doesn't silently disable the AI.

const FALLBACK_MODELS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-2.0-flash-lite-preview-02-05',
];

export function geminiKey(): string | null {
  for (const k of [process.env.VLM_API_KEY, process.env.GEMINI_API_KEY, process.env.SPEECH_API_KEY]) {
    const v = k?.trim();
    if (v && v.toLowerCase() !== 'placeholder') return v;
  }
  return null;
}

function modelList(): string[] {
  const configured = process.env.VLM_MODEL?.trim();
  return Array.from(new Set([...(configured ? [configured] : []), ...FALLBACK_MODELS]));
}

export type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }
  | { inlineData: { mimeType: string; data: string } };

/** Returns the model's text output. Throws with a readable message on failure. */
export async function callGemini(
  parts: GeminiPart[],
  generationConfig: Record<string, unknown> = {},
  timeoutMs = 25000
): Promise<string> {
  const key = geminiKey();
  if (!key) throw new Error('No Gemini API key configured (set GEMINI_API_KEY or VLM_API_KEY in Vercel)');

  // Normalize parts to Google Gemini REST API format: inlineData { mimeType, data }
  const normalizedParts = parts.map((part) => {
    if ('inline_data' in part) {
      return {
        inlineData: {
          mimeType: part.inline_data.mime_type,
          data: part.inline_data.data,
        },
      };
    }
    return part;
  });

  let lastError = 'unknown error';
  for (const model of modelList()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify({ contents: [{ parts: normalizedParts }], generationConfig }),
        signal: controller.signal,
      });
      if (res.ok) {
        const json = await res.json();
        const out: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
        const text = out.map((p) => p.text ?? '').join('').trim();
        if (text) return text;
        lastError = `${model}: empty response`;
        continue;
      }
      const body = (await res.text()).slice(0, 300);
      console.warn(`[Gemini API] Model ${model} returned HTTP ${res.status}: ${body}`);
      lastError = `${model}: HTTP ${res.status} ${body}`;
      // Bad key or quota: trying another model won't help.
      if (res.status === 401 || res.status === 403 || res.status === 429) break;
    } catch (err) {
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(lastError);
}
