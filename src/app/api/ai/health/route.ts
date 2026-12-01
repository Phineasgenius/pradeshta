import { NextResponse } from 'next/server';
import { generate, geminiKey } from '@/lib/ai/provider';
import { pushConfigured } from '@/lib/notifications/hub';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

let cache: { at: number; body: Record<string, unknown> } | null = null;

/** GET /api/ai/health: which AI provider/model currently answers (no secrets). Cached 5 min. */
export async function GET() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return NextResponse.json({ ...cache.body, cached: true });

  const body: Record<string, unknown> = {
    gemini_key_configured: !!geminiKey(),
    gateway_key_configured: !!process.env.AI_GATEWAY_API_KEY,
    on_vercel: !!process.env.VERCEL,
    push_configured: pushConfigured(),
    email_configured: !!process.env.RESEND_API_KEY,
  };
  const started = Date.now();
  try {
    const r = await generate({ parts: [{ text: 'Reply with exactly: OK' }], timeoutMs: 20_000, maxOutputTokens: 256 });
    Object.assign(body, { ok: true, provider: r.provider, model: r.model, reply: r.text.slice(0, 20) });
  } catch (err) {
    Object.assign(body, { ok: false, error: (err instanceof Error ? err.message : String(err)).replace(/key=[^&\s]+/gi, 'key=***') });
  }
  body.latency_ms = Date.now() - started;
  cache = { at: Date.now(), body };
  return NextResponse.json(body);
}
