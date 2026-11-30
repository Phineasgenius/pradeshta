import { GoogleGenAI } from '@google/genai';

// Models in order of capability and stability
const FALLBACK_MODELS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
];

export function geminiKey(): string | null {
  for (const k of [process.env.VLM_API_KEY, process.env.GEMINI_API_KEY, process.env.SPEECH_API_KEY]) {
    const v = k?.trim();
    if (v && v.toLowerCase() !== 'placeholder') return v;
  }
  return null;
}

export function getGenAIClient(): GoogleGenAI {
  const key = geminiKey();
  if (!key) throw new Error('No Gemini API key configured (set GEMINI_API_KEY in Vercel)');
  return new GoogleGenAI({ apiKey: key });
}

function modelList(): string[] {
  const configured = process.env.VLM_MODEL?.trim();
  return Array.from(new Set([...(configured ? [configured] : []), ...FALLBACK_MODELS]));
}

export type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } }
  | { inlineData: { mimeType: string; data: string } };

/**
 * Calls Gemini using the official @google/genai SDK.
 * Tries the primary configured model (default: gemini-2.0-flash),
 * falling back to stable alternatives if needed.
 */
export async function callGemini(
  parts: (GeminiPart | string)[],
  generationConfig: Record<string, unknown> = {},
  timeoutMs = 25000
): Promise<string> {
  const ai = getGenAIClient();

  // Normalize contents for @google/genai
  const contents: any[] = parts.map((part) => {
    if (typeof part === 'string') {
      return part;
    }
    if ('inline_data' in part) {
      return {
        inlineData: {
          mimeType: part.inline_data.mime_type,
          data: part.inline_data.data,
        },
      };
    }
    if ('inlineData' in part) {
      return {
        inlineData: {
          mimeType: part.inlineData.mimeType,
          data: part.inlineData.data,
        },
      };
    }
    if ('text' in part) {
      return part.text;
    }
    return part;
  });

  let lastError = 'unknown error';
  for (const model of modelList()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          ...generationConfig,
          abortSignal: controller.signal,
        },
      });

      const text = response.text?.trim();
      if (text) {
        return text;
      }
      lastError = `${model}: empty response text`;
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.warn(`[GenAI SDK] Error with model ${model}:`, msg);
      lastError = `${model}: ${msg}`;
      // Bad API key or quota limits: trying another model won't help.
      if (
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('429') ||
        msg.includes('API_KEY_INVALID')
      ) {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastError);
}
