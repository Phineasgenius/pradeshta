/**
 * Unified multimodal AI provider (server-only).
 *
 * Order of attempts:
 *   1. Google Gemini API (GEMINI_API_KEY / VLM_API_KEY) using current models.
 *      If every configured model 404s, the available models are discovered via
 *      ListModels, so a model retirement can never silently break the app again.
 *   2. Vercel AI Gateway (AI_GATEWAY_API_KEY, or the deployment's OIDC token on
 *      Vercel) as a fallback when Gemini is missing, out of quota or down.
 */
import { getVercelOidcToken } from '@vercel/oidc';

export type AIPart =
  | { text: string }
  | { image: { mimeType: string; data: string } } // base64, no data: prefix
  | { audio: { mimeType: string; data: string } };

export interface AIRequest {
  system?: string;
  parts: AIPart[];
  json?: boolean;
  /** Overall budget across all providers/models. */
  timeoutMs?: number;
  maxOutputTokens?: number;
}

export interface AIResult {
  text: string;
  provider: 'gemini' | 'gateway';
  model: string;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';

// Current models first; "-latest" aliases are Google-maintained pointers.
const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
];
const PER_MODEL_TIMEOUT_MS = 11_000;
const DEFAULT_GATEWAY_MODELS = ['google/gemini-3.5-flash', 'google/gemini-3.5-flash-lite'];

function cleanEnv(v: string | undefined): string | null {
  const s = v?.trim();
  return s && s.toLowerCase() !== 'placeholder' ? s : null;
}

/** All distinct Gemini keys configured, most specific first. */
export function geminiKeys(): string[] {
  const keys = [process.env.GEMINI_API_KEY, process.env.VLM_API_KEY, process.env.SPEECH_API_KEY].map(cleanEnv);
  return Array.from(new Set(keys.filter((k): k is string => !!k)));
}

export function geminiKey(): string | null {
  return geminiKeys()[0] ?? null;
}

async function gatewayToken(): Promise<string | null> {
  const key = cleanEnv(process.env.AI_GATEWAY_API_KEY);
  if (key) return key;
  if (process.env.AI_GATEWAY_DISABLED === '1') return null;
  try {
    return await getVercelOidcToken();
  } catch {
    return cleanEnv(process.env.VERCEL_OIDC_TOKEN);
  }
}

export function aiConfigured(): boolean {
  return !!geminiKey() || !!cleanEnv(process.env.AI_GATEWAY_API_KEY) || !!process.env.VERCEL;
}

// ---------------------------------------------------------------- Gemini

let discoveredModels: string[] | null = null;
let lastGoodGeminiModel: string | null = null;

async function discoverGeminiModels(key: string, signal: AbortSignal): Promise<string[]> {
  if (discoveredModels) return discoveredModels;
  const res = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal });
  if (!res.ok) return [];
  const body = (await res.json()) as {
    models?: { name: string; supportedGenerationMethods?: string[] }[];
  };
  const score = (n: string) => {
    const v = parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? '0');
    return v * 10 + (n.includes('lite') ? 0 : 1);
  };
  discoveredModels = (body.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /gemini/.test(n) && /flash/.test(n) && !/(tts|image|live|audio|embedding|preview-\d\d-\d\d)/.test(n))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 4);
  return discoveredModels;
}

function geminiModelList(): string[] {
  const configured = cleanEnv(process.env.VLM_MODEL);
  return Array.from(
    new Set([...(lastGoodGeminiModel ? [lastGoodGeminiModel] : []), ...(configured ? [configured] : []), ...DEFAULT_GEMINI_MODELS])
  );
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function callGeminiModel(key: string, model: string, req: AIRequest, signal: AbortSignal): Promise<string> {
  const parts = req.parts.map((p) => {
    if ('text' in p) return { text: p.text };
    if ('image' in p) return { inline_data: { mime_type: p.image.mimeType, data: p.image.data } };
    return { inline_data: { mime_type: p.audio.mimeType, data: p.audio.data } };
  });
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      maxOutputTokens: req.maxOutputTokens ?? 2048,
      ...(req.json ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (req.system) body.systemInstruction = { parts: [{ text: req.system }] };

  const res = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const errText = (await res.text()).slice(0, 300);
    throw new HttpError(res.status, `${model}: HTTP ${res.status} ${errText}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) throw new HttpError(422, `${model}: blocked (${data.promptFeedback.blockReason})`);
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  if (!text) throw new HttpError(502, `${model}: empty response (${data.candidates?.[0]?.finishReason ?? 'unknown'})`);
  return text;
}

async function tryGemini(req: AIRequest, signal: AbortSignal, errors: string[]): Promise<AIResult | null> {
  const keys = geminiKeys();
  if (!keys.length) {
    errors.push('gemini: no API key');
    return null;
  }
  for (const [i, key] of keys.entries()) {
    const r = await tryGeminiKey(key, req, signal, errors);
    if (r === 'bad_key') {
      errors.push(`gemini: key #${i + 1} rejected`);
      continue; // another configured key may be valid
    }
    return r;
  }
  return null;
}

async function tryGeminiKey(
  key: string,
  req: AIRequest,
  signal: AbortSignal,
  errors: string[]
): Promise<AIResult | null | 'bad_key'> {
  const tried = new Set<string>();
  const run = async (models: string[]): Promise<AIResult | null | 'stop' | 'bad_key'> => {
    for (const model of models) {
      if (tried.has(model) || signal.aborted) continue;
      tried.add(model);
      try {
        // Cap each attempt so one overloaded/slow model can't eat the whole budget
        const attempt = AbortSignal.any([signal, AbortSignal.timeout(PER_MODEL_TIMEOUT_MS)]);
        const text = await callGeminiModel(key, model, req, attempt);
        lastGoodGeminiModel = model;
        return { text, provider: 'gemini', model };
      } catch (err) {
        const status = err instanceof HttpError ? err.status : 0;
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(msg.slice(0, 160));
        if (model === lastGoodGeminiModel) lastGoodGeminiModel = null;
        if ((status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg)) || status === 401 || status === 403) return 'bad_key';
        // Quota / blocked content: other Gemini models won't help.
        if (status === 429 || status === 422) return 'stop';
      }
    }
    return null;
  };
  const first = await run(geminiModelList());
  if (first === 'stop') return null;
  if (first) return first;
  if (signal.aborted) return null;
  // Every known model failed (likely retired) -> ask Google what exists now.
  try {
    const found = await discoverGeminiModels(key, signal);
    const second = await run(found);
    return second === 'stop' ? null : second;
  } catch (err) {
    errors.push(`gemini discovery: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

// ---------------------------------------------------------------- Gateway

async function tryGateway(req: AIRequest, signal: AbortSignal, errors: string[]): Promise<AIResult | null> {
  const token = await gatewayToken();
  if (!token) {
    errors.push('gateway: not configured');
    return null;
  }
  const content = req.parts.map((p) => {
    if ('text' in p) return { type: 'text', text: p.text };
    if ('image' in p) return { type: 'image_url', image_url: { url: `data:${p.image.mimeType};base64,${p.image.data}` } };
    const format = p.audio.mimeType.includes('mp3') || p.audio.mimeType.includes('mpeg') ? 'mp3' : 'wav';
    return { type: 'input_audio', input_audio: { data: p.audio.data, format } };
  });
  const messages = [
    ...(req.system ? [{ role: 'system', content: req.system }] : []),
    { role: 'user', content },
  ];
  const configured = cleanEnv(process.env.AI_GATEWAY_MODEL);
  for (const model of Array.from(new Set([...(configured ? [configured] : []), ...DEFAULT_GATEWAY_MODELS]))) {
    if (signal.aborted) break;
    try {
      const res = await fetch(GATEWAY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: req.maxOutputTokens ?? 2048,
          ...(req.json ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal,
      });
      if (!res.ok) {
        errors.push(`gateway ${model}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return { text, provider: 'gateway', model };
      errors.push(`gateway ${model}: empty response`);
    } catch (err) {
      errors.push(`gateway ${model}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return null;
}

// ---------------------------------------------------------------- Public API

export async function generate(req: AIRequest): Promise<AIResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 24_000);
  const errors: string[] = [];
  // Never leak keys into logs/responses
  const scrub = (e: string) => e.replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza***');
  try {
    const g = await tryGemini(req, controller.signal, errors);
    if (g) return g;
    const v = await tryGateway(req, controller.signal, errors);
    if (v) return v;
  } finally {
    clearTimeout(timer);
  }
  throw new Error(`All AI providers failed: ${scrub(errors.join(' | ')).slice(0, 900)}`);
}

/** Parses JSON from a model reply, tolerating code fences or stray prose. */
export function parseJSON<T = Record<string, unknown>>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T;
    throw new Error('Model did not return JSON');
  }
}

/** Accepts a data URL, an http(s) URL or raw base64 and returns base64 + mime. */
export async function toInlineImage(
  input: string,
  fallbackMime = 'image/jpeg'
): Promise<{ mimeType: string; data: string }> {
  if (input.startsWith('data:')) {
    const m = input.match(/^data:([^;]+);base64,(.+)$/);
    if (!m) throw new Error('Invalid data URL');
    return { mimeType: m[1], data: m[2] };
  }
  if (/^https?:\/\//.test(input)) {
    const res = await fetch(input, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Image download failed (HTTP ${res.status})`);
    const mimeType = (res.headers.get('content-type') || fallbackMime).split(';')[0];
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 6_000_000) throw new Error('Image too large');
    return { mimeType, data: buf.toString('base64') };
  }
  return { mimeType: fallbackMime, data: input };
}
