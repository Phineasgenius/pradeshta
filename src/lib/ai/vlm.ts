/**
 * Civic-issue vision analysis (server-only).
 *  - analyzeImage():     detect + triage a reported problem from one photo
 *  - verifyResolution(): compare the citizen's "before" photo with the officer's "after" photo
 */
import { CATEGORIES, CATEGORY_VALUES } from '@/lib/categories';
import type { AIAnalysis, AIVerification, QuickSendResponse } from '@/types';
import { generate, parseJSON, toInlineImage, aiConfigured, type AIPart } from '@/lib/ai/provider';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  kn: 'Kannada',
  hi: 'Hindi',
  bn: 'Bengali',
  pa: 'Punjabi',
};

const TIMEFRAMES = ['24h', '3d', '1w', '1m'] as const;
const QUALITY = ['good', 'blurry', 'dark', 'too_far', 'obstructed'] as const;

export type QuickSendResult = QuickSendResponse & { fallback?: boolean; reason?: string };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const strList = (v: unknown, maxItems: number, maxLen = 80) =>
  Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];

/** Returned when AI is unavailable: the user fills the form by hand. */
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

/** Only allow fetching images from our own Supabase storage (prevents SSRF). */
export function isTrustedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const supa = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : '';
    return u.protocol === 'https:' && !!supa && u.host === supa;
  } catch {
    return false;
  }
}

async function loadImage(input: string, mime: string) {
  if (/^https?:\/\//.test(input) && !isTrustedImageUrl(input)) throw new Error('Untrusted image URL');
  return toInlineImage(input, mime);
}

// ---------------------------------------------------------------- Detection

function analysisPrompt(language: string): string {
  const langName = LANGUAGE_NAMES[language] ?? 'English';
  const categoryList = CATEGORIES.map((c) => `${c.value} (${c.label}, default severity ${c.defaultSeverity})`).join('\n  ');

  return `You are the triage engine of "Pradeshta", a civic issue reporting app used in Indian cities.
A citizen photographed a problem in a public place. Inspect the image carefully and reply with ONLY one JSON object:

{
  "is_valid": boolean,
  "confidence": number,
  "rejection_reason": string,
  "category": string,
  "secondary_category": string,
  "severity": integer,
  "title": string,
  "description": string,
  "hazards": string[],
  "affected": string[],
  "detected_objects": string[],
  "suggested_action": string,
  "expected_timeframe": string,
  "image_quality": string,
  "people_or_plates_visible": boolean
}

Field rules:
- is_valid: true only if the photo shows a real problem in a public/civic space (roads, footpaths, water, power, street lights, waste, drains, sewage, flooding). false for screenshots, photos of screens/printouts, selfies, memes, indoor private scenes, AI-generated or clearly staged images, or anything unrelated.
- confidence: 0-1, how sure you are about is_valid AND category together.
- rejection_reason: if is_valid is false, one short sentence explaining why (in ${langName}); otherwise "".
- category: exactly one value from this list (pick the closest; "other" if nothing fits):
  ${categoryList}
- secondary_category: another value from the same list if a second department must also act (e.g. a pothole caused by a water leak -> "water_leak"), else "".
- severity: 1-5, judged from what is visible, not just the category default:
  5 = immediate danger to life (open manhole on a walkway, live fallen wire, deep flooding, collapsing structure)
  4 = serious hazard (large pothole on a busy road, burst main, sewage on the street, dead animal on a road)
  3 = moderate (ordinary pothole, garbage pile, blocked drain, dark street)
  2 = minor (small crack, overflowing bin, flickering light)
  1 = cosmetic (faded marking, small debris)
  Raise severity for: busy traffic, schools/hospitals nearby, night-time darkness, children/elderly at risk, water + electricity together.
- title: 3-8 word headline of the problem (in ${langName}).
- description: 1-2 factual sentences describing exactly what is visible: size, extent, location cues (e.g. "near a bus stop"). No speculation about causes. Max 250 characters. Write it in ${langName}.
- hazards: up to 4 short risks (e.g. "two-wheeler accidents", "mosquito breeding", "electrocution") in ${langName}.
- affected: up to 4 groups at risk (e.g. "pedestrians", "school children", "motorists") in ${langName}.
- detected_objects: up to 8 relevant objects you see, in English (e.g. "pothole", "water puddle", "manhole cover", "garbage bags").
- suggested_action: one short sentence telling the municipal crew what to do (in ${langName}).
- expected_timeframe: "24h" for severity 4-5, "3d" for 2-3, "1w" for 1, "1m" only for major reconstruction.
- image_quality: one of ${QUALITY.join(', ')}.
- people_or_plates_visible: true if identifiable faces or vehicle number plates are visible.`;
}

function normalizeAnalysis(raw: Record<string, unknown>): AIAnalysis {
  const category = CATEGORY_VALUES.includes(String(raw.category)) ? String(raw.category) : 'other';
  const secondary = String(raw.secondary_category ?? '');
  const severity = clamp(Math.round(Number(raw.severity)) || 3, 1, 5);
  const tf = String(raw.expected_timeframe);
  const quality = String(raw.image_quality);
  return {
    is_valid: raw.is_valid !== false,
    confidence: clamp(Number(raw.confidence) || 0, 0, 1),
    rejection_reason: str(raw.rejection_reason, 200),
    category,
    secondary_category: CATEGORY_VALUES.includes(secondary) && secondary !== category && secondary !== 'other' ? secondary : null,
    severity,
    title: str(raw.title, 80),
    description: str(raw.description, 300),
    hazards: strList(raw.hazards, 4),
    affected: strList(raw.affected, 4),
    detected_objects: strList(raw.detected_objects, 8, 40),
    suggested_action: str(raw.suggested_action, 200),
    expected_timeframe: (TIMEFRAMES as readonly string[]).includes(tf) ? tf : severity >= 4 ? '24h' : severity === 1 ? '1w' : '3d',
    image_quality: (QUALITY as readonly string[]).includes(quality) ? quality : 'good',
    people_or_plates_visible: raw.people_or_plates_visible === true,
  };
}

export async function analyzeImage(
  base64OrUrl: string,
  mimeType = 'image/jpeg',
  language = 'en'
): Promise<QuickSendResult> {
  if (!aiConfigured()) return fallbackResult('No AI provider configured');

  let image;
  try {
    image = await loadImage(base64OrUrl, mimeType);
  } catch (err) {
    return fallbackResult(err instanceof Error ? err.message : 'Could not read image');
  }

  try {
    const result = await generate({
      parts: [{ text: analysisPrompt(language) }, { image }],
      json: true,
      timeoutMs: 24_000,
    });
    const analysis = normalizeAnalysis(parseJSON(result.text));
    return {
      is_valid: analysis.is_valid,
      confidence: analysis.confidence,
      category: analysis.category,
      severity: analysis.severity,
      description: analysis.description,
      expected_timeframe: analysis.expected_timeframe,
      analysis,
      model: `${result.provider}:${result.model}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('QuickSend analysis failed:', msg);
    return fallbackResult(msg);
  }
}

/** Server-side sanitising of an analysis object sent back by the client. */
export function sanitizeAnalysis(input: unknown): AIAnalysis | null {
  if (!input || typeof input !== 'object') return null;
  try {
    return normalizeAnalysis(input as Record<string, unknown>);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- Resolution check

const VERIFY_PROMPT = (category: string, description: string) => `You verify repair work for a civic issue app in India.
IMAGE 1 is the citizen's original report photo ("before"). IMAGE 2 is the officer's proof-of-repair photo ("after").
Reported problem: category "${category}". Description: "${description.slice(0, 300)}".

Reply with ONLY one JSON object:
{
  "same_location": boolean,
  "resolved": boolean,
  "confidence": number,
  "verdict": "fixed" | "partially_fixed" | "not_fixed" | "unclear",
  "summary": string,
  "remaining_issues": string[]
}

Rules:
- same_location: do both photos plausibly show the same place (matching background, road, walls, poles, trees)? Be strict, but allow different angles/lighting.
- resolved: true only if the specific reported problem is clearly no longer visible in IMAGE 2 AND same_location is true.
- confidence: 0-1.
- verdict: "fixed", "partially_fixed" (work visible but incomplete or poor quality), "not_fixed", or "unclear" (photo too dark, too close, unrelated or cannot judge).
- summary: one or two short English sentences explaining what changed.
- remaining_issues: up to 3 short problems still visible (e.g. "debris left on road").`;

export async function verifyResolution(
  beforeUrl: string,
  afterUrl: string,
  category: string,
  description: string
): Promise<AIVerification | null> {
  if (!aiConfigured()) return null;
  try {
    const [before, after] = await Promise.all([loadImage(beforeUrl, 'image/jpeg'), loadImage(afterUrl, 'image/jpeg')]);
    const result = await generate({
      parts: [
        { text: VERIFY_PROMPT(category, description) },
        { text: 'IMAGE 1 (before):' },
        { image: before },
        { text: 'IMAGE 2 (after):' },
        { image: after },
      ],
      json: true,
      timeoutMs: 22_000,
    });
    const raw = parseJSON(result.text);
    const verdicts = ['fixed', 'partially_fixed', 'not_fixed', 'unclear'];
    const sameLocation = raw.same_location !== false;
    const verdict = verdicts.includes(String(raw.verdict)) ? String(raw.verdict) : 'unclear';
    return {
      same_location: sameLocation,
      resolved: raw.resolved === true && sameLocation,
      confidence: clamp(Number(raw.confidence) || 0, 0, 1),
      verdict: verdict as AIVerification['verdict'],
      summary: str(raw.summary, 300),
      remaining_issues: strList(raw.remaining_issues, 3),
      model: `${result.provider}:${result.model}`,
      checked_at: new Date().toISOString(),
    };
  } catch (err) {
    console.error('Resolution verification failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

// ---------------------------------------------------------------- Duplicate check

export interface DuplicateMatch {
  index: number; // index into candidates, -1 = none
  same_problem: boolean;
  confidence: number;
  reason: string;
  model: string;
}

/**
 * Asks the VLM whether the new photo shows the same problem as one of the nearby
 * open reports. Returns null if AI is unavailable (caller falls back to rules).
 */
export async function compareForDuplicate(
  newImage: string,
  newDescription: string,
  candidates: { photo_url: string | null; description: string; category: string; distance_m: number }[]
): Promise<DuplicateMatch | null> {
  if (!aiConfigured() || candidates.length === 0) return null;
  try {
    const usable = candidates.filter((c) => c.photo_url && !c.photo_url.startsWith('data:'));
    if (!usable.length) return null;
    const [fresh, ...existing] = await Promise.all([
      loadImage(newImage, 'image/jpeg'),
      ...usable.map((c) => loadImage(c.photo_url!, 'image/jpeg')),
    ]);
    const parts: AIPart[] = [
      {
        text: `You detect duplicate civic complaints. NEW REPORT photo comes first, then ${usable.length} EXISTING open report(s) filed within ~40 m.
NEW REPORT description: "${newDescription.slice(0, 200)}"
Decide whether the NEW photo shows the SAME physical problem (same pothole, same garbage pile, same broken light) as one existing report. Different angle, zoom or lighting is still the same problem. A different pothole a few metres away is NOT the same.
Reply with ONLY JSON: {"match_index": integer (0-based index of the matching EXISTING report, or -1), "same_problem": boolean, "confidence": number 0-1, "reason": "one short English sentence"}`,
      },
      { text: 'NEW REPORT:' },
      { image: fresh },
    ];
    usable.forEach((c, i) => {
      parts.push({ text: `EXISTING ${i} (${c.category}, ${Math.round(c.distance_m)} m away): "${c.description.slice(0, 150)}"` });
      parts.push({ image: existing[i] });
    });
    const result = await generate({ parts, json: true, timeoutMs: 18_000, maxOutputTokens: 512 });
    const raw = parseJSON(result.text);
    const idx = Math.round(Number(raw.match_index));
    const same = raw.same_problem === true && idx >= 0 && idx < usable.length;
    return {
      index: same ? candidates.indexOf(usable[idx]) : -1,
      same_problem: same,
      confidence: clamp(Number(raw.confidence) || 0, 0, 1),
      reason: str(raw.reason, 200),
      model: `${result.provider}:${result.model}`,
    };
  } catch (err) {
    console.error('Duplicate comparison failed:', err instanceof Error ? err.message : err);
    return null;
  }
}
