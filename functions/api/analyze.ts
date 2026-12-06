import type { AnalyzeRequest, ContentChannel, ScamAnalysisResult } from '../../src/types/scam';
import { runEdgeForensics } from '../../src/lib/forensics';

interface Env {
  RATE_LIMIT_PER_MINUTE?: string;
  SITE_ORIGIN?: string;
}

const MAX_CONTENT_LENGTH = 10_000;
const MAX_BODY_BYTES = 60_000;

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

/* ------------------------------------------------------------------------- */
/* Abuse and cost controls                                                   */
/* ------------------------------------------------------------------------- */

interface HitWindow {
  times: number[];
  blockedUntil?: number;
}

/**
 * Lightweight per-isolate bot guard (free-tier friendly).
 * Normal users can analyze multiple messages. Rate limiting kicks in when
 * behavior looks suspicious (rapid burst from same IP), not for ordinary use.
 */
const hits = new Map<string, HitWindow>();

function readLimit(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(600, Math.floor(parsed)) : fallback;
}

function checkRateLimit(clientId: string, configuredLimit?: string): { ok: boolean; retryAfter: number; suspicious: boolean } {
  const now = Date.now();
  const windowMs = 60_000;
  const burstMs = 10_000;
  const maxPerMinute = readLimit(configuredLimit, 60); // generous default for normal use
  const maxBurst = Math.min(maxPerMinute, 12);         // rapid-fire burst = suspicious bot
  const blockMs = 30_000;

  const rec = hits.get(clientId) ?? { times: [] };
  if (rec.blockedUntil && rec.blockedUntil > now) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((rec.blockedUntil - now) / 1000)), suspicious: true };
  }
  rec.times = rec.times.filter((t) => now - t < windowMs);
  const burstCount = rec.times.filter((t) => now - t < burstMs).length;
  const suspicious = burstCount >= maxBurst || rec.times.length >= maxPerMinute;
  if (suspicious) {
    rec.blockedUntil = now + blockMs;
    hits.set(clientId, rec);
    return { ok: false, retryAfter: Math.ceil(blockMs / 1000), suspicious: true };
  }
  rec.times.push(now);
  hits.set(clientId, rec);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      const last = v.times[v.times.length - 1] ?? 0;
      if (now - last > 120_000 && (!v.blockedUntil || v.blockedUntil < now)) hits.delete(k);
    }
  }
  return { ok: true, retryAfter: 0, suspicious: false };
}

function clientIdOf(request: Request): string {
  const connecting = request.headers.get('cf-connecting-ip')?.trim();
  if (connecting) return connecting.slice(0, 64);
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded ? forwarded.slice(0, 64) : 'anonymous';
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
  const rate = checkRateLimit(clientId, env.RATE_LIMIT_PER_MINUTE);
  if (!rate.ok) {
    return jsonResponse(
      { error: 'Too many checks from this connection. Please wait a moment and try again.' },
      429,
      { 'Retry-After': String(rate.retryAfter) }
    );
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

  return jsonResponse(result, 200);
};
