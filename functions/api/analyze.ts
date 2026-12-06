import type { AnalyzeRequest, ContentChannel, ScamAnalysisResult } from '../../src/types/scam';
import { runEdgeForensics } from '../../src/lib/forensics';

interface Env {
  RATE_LIMIT_PER_MINUTE?: string;
  SITE_ORIGIN?: string;
}

const MAX_CONTENT_LENGTH = 10_000;
const MAX_BODY_BYTES = 60_000;
const DEFAULT_RATE_LIMIT = 60;

const VALID_CHANNELS = new Set<ContentChannel>(['auto', 'sms', 'email', 'url', 'offer']);

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      ...extraHeaders,
    },
  });
}

function readLimit(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(600, Math.floor(parsed)) : fallback;
}

/* ------------------------------------------------------------------------- */
/* Abuse and cost controls                                                   */
/* ------------------------------------------------------------------------- */

interface TokenBucket {
  tokens: number;
  updated: number;
}

/**
 * Per-isolate token bucket. This is a cost guard, not a security boundary:
 * Cloudflare may run several isolates, but the effect is still to stop a
 * single client from burning the endpoint in a loop. Durable rate limiting is
 * deliberately avoided so the project stays inside the free tier.
 */
const buckets = new Map<string, TokenBucket>();

function takeToken(scope: string, clientId: string, limit: number): { ok: boolean; remaining: number; retryAfter: number } {
  const key = `${scope}:${clientId}`;
  const now = Date.now();
  const bucket = buckets.get(key) ?? { tokens: limit, updated: now };
  const refill = ((now - bucket.updated) / 60_000) * limit;
  const tokens = Math.min(limit, bucket.tokens + refill);

  if (tokens < 1) {
    buckets.set(key, { tokens, updated: now });
    return { ok: false, remaining: 0, retryAfter: Math.max(1, Math.ceil(((1 - tokens) / limit) * 60)) };
  }

  buckets.set(key, { tokens: tokens - 1, updated: now });

  if (buckets.size > 5000) {
    for (const [entryKey, entry] of buckets) {
      if (now - entry.updated > 120_000) buckets.delete(entryKey);
    }
  }

  return { ok: true, remaining: Math.floor(tokens - 1), retryAfter: 0 };
}

function clientIdOf(request: Request): string {
  const connecting = request.headers.get('cf-connecting-ip')?.trim();
  if (connecting) return connecting.slice(0, 64);
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded ? forwarded.slice(0, 64) : 'anonymous';
}

function rateHeadersFor(limit: number, remaining: number): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(Math.max(0, remaining)),
  };
}

/**
 * Cheap origin check. The API is meant to be called by this app, not by a
 * random third-party page. A same-site server-to-server client may omit
 * Origin; browsers that include it must be on our allowlist.
 */
function isAllowedOrigin(request: Request, env: Env): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return request.headers.get('Sec-Fetch-Site') !== 'cross-site';

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }

  const self = new URL(request.url);
  if (parsed.origin === self.origin) return true;

  const configured = env.SITE_ORIGIN
    ?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured?.includes(parsed.origin)) return true;

  // Cloudflare Pages preview/production hosts for this project.
  return parsed.hostname === 'unscam.pages.dev' || parsed.hostname.endsWith('.unscam.pages.dev');
}

/* ------------------------------------------------------------------------- */
/* Handler                                                                   */
/* ------------------------------------------------------------------------- */

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Use POST /api/analyze.' }, 405, { Allow: 'POST' });
  }

  if (!isAllowedOrigin(request, env)) {
    return jsonResponse({ error: 'Cross-origin requests are not allowed.' }, 403);
  }

  const clientId = clientIdOf(request);
  const generalLimit = readLimit(env.RATE_LIMIT_PER_MINUTE, DEFAULT_RATE_LIMIT);
  const general = takeToken('all', clientId, generalLimit);
  if (!general.ok) {
    return jsonResponse({ error: 'Too many checks. Please wait a moment and try again.' }, 429, {
      'Retry-After': String(general.retryAfter),
    });
  }

  const startedAt = Date.now();

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return jsonResponse({ error: 'Could not read the request body.' }, 400);
  }

  if (raw.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request body is too large.' }, 413);
  }

  let body: AnalyzeRequest;
  try {
    body = JSON.parse(raw) as AnalyzeRequest;
  } catch {
    return jsonResponse({ error: 'Body must be valid JSON.' }, 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ error: 'Body must be a JSON object.' }, 400);
  }

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) {
    return jsonResponse({ error: 'Paste a message, email, offer, or URL to analyze.' }, 400);
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return jsonResponse(
      { error: `Content is too long. Limit is ${MAX_CONTENT_LENGTH.toLocaleString()} characters.` },
      413
    );
  }

  const channel: ContentChannel =
    typeof body.channel === 'string' && VALID_CHANNELS.has(body.channel as ContentChannel)
      ? (body.channel as ContentChannel)
      : 'auto';

  let baseline: ScamAnalysisResult;
  try {
    baseline = runEdgeForensics(content, channel);
  } catch {
    return jsonResponse({ error: 'Analysis failed. Please try a shorter message.' }, 500);
  }

  /*
   * Frozen intelligence.
   *
   * The shipped verdict comes from the committed distilled model and the
   * deterministic rule engine. Both run on Cloudflare's edge with no external
   * model dependency, no per-check bill, and no third-party data egress.
   */
  const result: ScamAnalysisResult = {
    ...baseline,
    latencyMs: Math.max(1, Date.now() - startedAt),
    stages: [
      ...(baseline.stages ?? []),
      {
        id: 'explain',
        label: 'Explanation',
        ms: 0,
        ran: true,
        note: 'Frozen on-edge explanation from the distilled model and rule evidence',
      },
    ],
  };

  return jsonResponse(result, 200, rateHeadersFor(generalLimit, general.remaining));
};
