import type { RiskVerdict, ScamAnalysisResult } from '../types/scam';

/**
 * Verdict sharing without a database.
 *
 * The verdict is packed into the URL *fragment*, which browsers never send to
 * the server. There is no account, no storage and nothing to leak — and the
 * link still works when someone pastes it into a group chat, which is the
 * growth loop of a scam-awareness tool.
 */

export interface SharedVerdict {
  verdict: RiskVerdict;
  riskScore: number;
  scamType: string;
  confidence: 'high' | 'medium' | 'low';
  signalTitles: string[];
  engineVersion: string;
}

const MAX_TITLES = 4;
const MAX_TITLE = 110;
const MAX_TYPE = 48;
const MAX_ENCODED = 1400;
const MAX_SCORE = 100;

const VALID_VERDICTS = new Set<RiskVerdict>(['safe', 'suspicious', 'scam']);
const VALID_CONFIDENCE = new Set<SharedVerdict['confidence']>(['high', 'medium', 'low']);

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function clean(value: unknown, limit: number): string | null {
  if (typeof value !== 'string') return null;
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact ? compact.slice(0, limit) : null;
}

/** Build the compact payload from a full analysis result. */
export function toSharedVerdict(result: ScamAnalysisResult): SharedVerdict {
  return {
    verdict: result.verdict,
    riskScore: Math.min(MAX_SCORE, Math.max(0, Math.round(result.riskScore))),
    scamType: result.scamType.slice(0, MAX_TYPE),
    confidence: result.confidence,
    signalTitles: result.signals
      .filter((signal) => signal.scoreImpact > 0)
      .slice(0, MAX_TITLES)
      .map((signal) => signal.title.slice(0, MAX_TITLE)),
    engineVersion: result.engineVersion.slice(0, 16),
  };
}

export function encodeSharedVerdict(result: ScamAnalysisResult): string {
  const shared = toSharedVerdict(result);
  const payload = JSON.stringify({
    v: shared.verdict,
    s: shared.riskScore,
    t: shared.scamType,
    c: shared.confidence,
    g: shared.signalTitles,
    e: shared.engineVersion,
  });
  return toBase64Url(payload);
}

/**
 * Decode an untrusted fragment. Every field is validated and clamped — a
 * hand-edited link is just a share card, never instructions or markup.
 */
export function decodeSharedVerdict(encoded: string): SharedVerdict | null {
  if (!encoded || encoded.length > MAX_ENCODED) return null;
  const text = fromBase64Url(encoded);
  if (!text) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const source = parsed as Record<string, unknown>;
  if (typeof source.v !== 'string' || !VALID_VERDICTS.has(source.v as RiskVerdict)) return null;
  if (typeof source.s !== 'number' || !Number.isFinite(source.s)) return null;
  if (typeof source.c !== 'string' || !VALID_CONFIDENCE.has(source.c as SharedVerdict['confidence'])) {
    return null;
  }

  const scamType = clean(source.t, MAX_TYPE);
  if (!scamType) return null;

  const titles = Array.isArray(source.g)
    ? source.g
        .map((title) => clean(title, MAX_TITLE))
        .filter((title): title is string => Boolean(title))
        .slice(0, MAX_TITLES)
    : [];

  return {
    verdict: source.v as RiskVerdict,
    riskScore: Math.min(MAX_SCORE, Math.max(0, Math.round(source.s))),
    scamType,
    confidence: source.c as SharedVerdict['confidence'],
    signalTitles: titles,
    engineVersion: clean(source.e, 16) ?? 'unknown',
  };
}

export function buildShareUrl(result: ScamAnalysisResult, origin: string, pathname: string): string {
  return `${origin}${pathname}#v=${encodeSharedVerdict(result)}`;
}

/** Read `#v=…` from a location hash. Returns null for anything malformed. */
export function readSharedVerdict(hash: string): SharedVerdict | null {
  const match = /(?:^#|&)v=([A-Za-z0-9_-]+)/.exec(hash);
  return match?.[1] ? decodeSharedVerdict(match[1]) : null;
}
