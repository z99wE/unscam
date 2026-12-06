import type {
  ContentChannel,
  ExtractedUrl,
  ForensicSignal,
  RiskVerdict,
  ScamAnalysisResult,
  SignalCategory,
} from '../types/scam';
import { detectImpersonation } from './brands';
import { classifyText } from './classifier';
import {
  HIGH_RISK_TLDS,
  URL_SHORTENERS,
  decodePunycode,
  isIpAddress,
  normalizeHost,
  registrableDomain,
} from './domain';
import { ALL_RULES, severityForWeight, type PatternRule } from './patterns';
import { fingerprintAttack } from './playbook';

export const ENGINE_VERSION = '2.2.0';

/** Per-category ceilings keep one noisy category from saturating the score. */
const CATEGORY_CAPS: Record<SignalCategory, number> = {
  obfuscation: 30,
  url: 55,
  impersonation: 40,
  credential: 45,
  financial: 45,
  urgency: 26,
  delivery: 20,
  contact: 20,
};

const VERDICT_SCAM_AT = 65;
const VERDICT_SUSPICIOUS_AT = 30;

const MAX_URLS = 12;

const FILE_EXTENSION_NOISE = new Set([
  'html', 'htm', 'php', 'asp', 'aspx', 'jsp', 'cgi', 'js', 'mjs', 'css',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'pdf', 'doc', 'docx',
  'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'json', 'xml', 'zip', 'gz',
]);

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF\u2060]/;
const ZERO_WIDTH_COUNT_REGEX = /[\u200B-\u200D\uFEFF\u2060]/g;
const BIDI_REGEX = /[\u202A-\u202E\u2066-\u2069]/;
const TAG_CHARS_REGEX = /[\u{E0000}-\u{E007F}]/u;
const LATIN_REGEX = /\p{Script=Latin}/u;
const CYRILLIC_REGEX = /\p{Script=Cyrillic}/u;
const GREEK_REGEX = /\p{Script=Greek}/u;

const FULL_URL_REGEX = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const BARE_DOMAIN_REGEX =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24})\b(?:\/[^\s<>"'`]*)?/gi;
const TRAILING_PUNCTUATION = /[.,;:!?'")\]]+$/;
const PHONE_REGEX = /\b(?:\+\d{1,3}[ .-]?)?(?:\(\d{3}\)[ .-]?\d{3}[ .-]\d{4}|\d{10,15})\b/;
const EMAIL_REGEX = /\b[\w.+-]+@[\w-]+(?:\.[\w-]{2,})+\b/;

/* ------------------------------------------------------------------------- */
/* URL extraction                                                            */
/* ------------------------------------------------------------------------- */

/** Fold "defanged" indicators (`hxxp`, `[.]`, `(dot)`) back into real URLs. */
function refang(text: string): string {
  return text
    .replace(/\bhxxp(s?):\/\//gi, 'http$1://')
    .replace(/\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\)/gi, '.')
    .replace(/\[:\]/g, ':');
}

function trimUrl(raw: string): string {
  return raw.replace(TRAILING_PUNCTUATION, '');
}

function isLikelyFile(match: string): boolean {
  const path = match.split('/').slice(1).join('/');
  if (!path) return false;
  const lastSegment = path.split(/[?#]/)[0] ?? '';
  const extension = lastSegment.includes('.') ? lastSegment.split('.').pop() : undefined;
  return extension ? FILE_EXTENSION_NOISE.has(extension.toLowerCase()) : false;
}

/**
 * Pull every URL-ish string out of a message. Handles full URLs, bare domains
 * typed without a scheme (`chase-verify.xyz/login`) and defanged indicators.
 * Returns at most `MAX_URLS` unique candidates.
 */
export function extractUrlCandidates(text: string): string[] {
  const haystack = refang(text);
  const found: string[] = [];
  const seen = new Set<string>();

  const push = (candidate: string) => {
    const trimmed = trimUrl(candidate);
    if (!trimmed) return;

    const host = normalizeHost(trimmed);
    if (!host) return;

    if (!isIpAddress(host)) {
      if (!host.includes('.')) return;
      const tld = host.split('.').pop() ?? '';
      if (tld.length < 2) return;
      if (FILE_EXTENSION_NOISE.has(tld) && !trimmed.startsWith('http')) return;
    }

    const key = trimmed.toLowerCase().replace(/\/$/, '');
    if (seen.has(key)) return;
    seen.add(key);
    found.push(trimmed);
  };

  for (const match of haystack.match(FULL_URL_REGEX) ?? []) {
    push(match);
  }

  for (const match of haystack.match(BARE_DOMAIN_REGEX) ?? []) {
    const startIndex = haystack.indexOf(match);
    const previousChar = startIndex > 0 ? haystack[startIndex - 1] : '';
    if (previousChar === '@' || previousChar === '.' || previousChar === '/') continue;
    if (isLikelyFile(match)) continue;
    push(match);
  }

  return found.slice(0, MAX_URLS);
}

function maskUrl(raw: string): string {
  try {
    const parsed = new URL(raw.includes('://') ? raw : `http://${raw}`);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const query = parsed.search;
    const hasCredentials = Boolean(parsed.username || parsed.password);
    return `${parsed.protocol}//${hasCredentials ? '[hidden]@' : ''}${parsed.hostname}${path}${query}`;
  } catch {
    return raw;
  }
}

export function analyzeUrl(raw: string): ExtractedUrl {
  const withScheme = raw.includes('://') ? raw : `http://${raw}`;
  const parsed = new URL(withScheme);
  const hostname = parsed.hostname.toLowerCase();
  const registrable = registrableDomain(hostname);
  const tld = hostname.split('.').pop() ?? '';
  const impersonation = detectImpersonation(hostname);
  const portMatch = /:(\d{2,5})$/.exec(parsed.host);

  return {
    raw,
    hostname,
    registrableDomain: registrable,
    tld,
    isIpAddress: isIpAddress(hostname),
    isPunycode: hostname.includes('xn--'),
    isShortener: URL_SHORTENERS.has(registrable) || URL_SHORTENERS.has(hostname),
    suspiciousTld: HIGH_RISK_TLDS.has(tld),
    hasCredentialMask: Boolean(parsed.username || parsed.password),
    isInsecure: /^http:\/\//i.test(raw),
    hasExplicitPort: Boolean(portMatch && portMatch[1] !== '80' && portMatch[1] !== '443'),
    impersonatedBrand: impersonation?.brand,
    impersonationKind: impersonation?.kind,
  };
}

export function extractAndAnalyzeUrls(text: string): ExtractedUrl[] {
  const urls: ExtractedUrl[] = [];
  for (const candidate of extractUrlCandidates(text)) {
    try {
      urls.push(analyzeUrl(candidate));
    } catch {
      // Not a parseable URL — ignore rather than fail the whole analysis.
    }
  }
  return urls;
}

/* ------------------------------------------------------------------------- */
/* Signals                                                                   */
/* ------------------------------------------------------------------------- */

function clampEvidence(value: string, limit = 140): string {
  const compact = value.replace(/\s+/g, ' ').trim();
  return compact.length > limit ? `${compact.slice(0, limit - 1)}…` : compact;
}

function obfuscationSignals(text: string): ForensicSignal[] {
  const signals: ForensicSignal[] = [];

  if (ZERO_WIDTH_REGEX.test(text)) {
    const count = text.match(ZERO_WIDTH_COUNT_REGEX)?.length ?? 1;
    signals.push({
      id: 'obf-zero-width',
      category: 'obfuscation',
      severity: 'high',
      title: 'Invisible zero-width characters',
      evidence: `${count} hidden character${count === 1 ? '' : 's'}`,
      explanation:
        'Invisible Unicode characters are inserted to slip past spam filters while the message looks normal to you.',
      scoreImpact: 18,
      advice: 'Delete the message. Do not copy it into another app or form.',
    });
  }

  if (BIDI_REGEX.test(text)) {
    signals.push({
      id: 'obf-bidi',
      category: 'obfuscation',
      severity: 'critical',
      title: 'Text-direction override characters',
      evidence: 'Unicode bidi control characters',
      explanation:
        'Direction overrides can visually reverse part of a filename or link so the extension you read is not the one that opens.',
      scoreImpact: 30,
      advice: 'Do not open any attachment or link in this message.',
    });
  }

  if (TAG_CHARS_REGEX.test(text)) {
    signals.push({
      id: 'obf-tag-chars',
      category: 'obfuscation',
      severity: 'critical',
      title: 'Unicode tag characters (ASCII smuggling)',
      evidence: 'Characters from the U+E0000 block',
      explanation:
        'Tag characters are invisible to you but can carry hidden instructions that an AI assistant or filter will read.',
      scoreImpact: 32,
      advice: 'Treat this message as hostile. Do not paste it into any AI tool.',
    });
  }

  const hasLatin = LATIN_REGEX.test(text);
  const hasCyrillic = CYRILLIC_REGEX.test(text);
  const hasGreek = GREEK_REGEX.test(text);
  if (hasLatin && (hasCyrillic || hasGreek)) {
    signals.push({
      id: 'obf-mixed-script',
      category: 'obfuscation',
      severity: 'high',
      title: 'Mixed-alphabet homoglyphs',
      evidence: hasCyrillic ? 'Cyrillic letters mixed into Latin text' : 'Greek letters mixed into Latin text',
      explanation:
        'Lookalike letters from another alphabet are used to spoof a trusted brand name so it survives visual inspection.',
      scoreImpact: 22,
      advice: 'Compare the sender and domain letter-by-letter, or reach the company through its official app.',
    });
  }

  return signals;
}

function urlSignals(urls: ExtractedUrl[]): ForensicSignal[] {
  const signals: ForensicSignal[] = [];

  urls.forEach((url, index) => {
    const id = (suffix: string) => `url-${index}-${suffix}`;

    if (url.impersonatedBrand) {
      const kind = url.impersonationKind;
      const weight = kind === 'brand-with-lure' ? 28 : 36;
      signals.push({
        id: id('brand'),
        category: 'impersonation',
        severity: severityForWeight(weight),
        title: `Lookalike ${url.impersonatedBrand} domain`,
        evidence: url.hostname,
        explanation:
          kind === 'brand-in-subdomain'
            ? `"${url.hostname}" places the ${url.impersonatedBrand} name in a subdomain, but the real domain after the last dot is "${url.registrableDomain}".`
            : `"${url.registrableDomain}" imitates ${url.impersonatedBrand} but is not an official ${url.impersonatedBrand} domain.`,
        scoreImpact: weight,
        advice: `Reach ${url.impersonatedBrand} by typing its address yourself or opening its app.`,
      });
    }

    if (url.isPunycode) {
      const decoded = url.hostname
        .split('.')
        .map((label) => (label.startsWith('xn--') ? decodePunycode(label) ?? label : label))
        .join('.');
      const spoofsBrand = detectImpersonation(decoded)?.brand;
      signals.push({
        id: id('punycode'),
        category: 'url',
        severity: spoofsBrand ? 'critical' : 'high',
        title: 'Internationalised (Punycode) domain',
        evidence: spoofsBrand ? `${url.hostname} → ${decoded}` : url.hostname,
        explanation: spoofsBrand
          ? `The encoded domain decodes to "${decoded}", which imitates ${spoofsBrand}.`
          : 'Punycode (xn--) domains let non-Latin letters render as Latin ones, so the address you see is not the address you visit.',
        scoreImpact: spoofsBrand ? 30 : 20,
        advice: 'Do not sign in. Type the official domain yourself instead.',
      });
    }

    if (url.isIpAddress) {
      signals.push({
        id: id('ip'),
        category: 'url',
        severity: 'high',
        title: 'Raw IP address link',
        evidence: url.hostname,
        explanation:
          'Legitimate companies publish domain names, not bare IP addresses. IP links are used to dodge domain blocklists.',
        scoreImpact: 20,
        advice: 'Do not open the link.',
      });
    }

    if (url.hasCredentialMask) {
      signals.push({
        id: id('mask'),
        category: 'url',
        severity: 'critical',
        title: 'Credentials hidden inside the link',
        evidence: maskUrl(url.raw),
        explanation:
          'Everything before "@" in a URL is ignored by the browser, so this link actually goes to a different site than it appears to.',
        scoreImpact: 34,
        advice: 'Never trust the first part of an @-link. Report it and delete the message.',
      });
    }

    if (url.suspiciousTld) {
      signals.push({
        id: id('tld'),
        category: 'url',
        severity: 'medium',
        title: `High-abuse domain ending (.${url.tld})`,
        evidence: url.hostname,
        explanation:
          'Cheap or free TLDs are heavily used for throwaway phishing sites because they cost nothing to abandon.',
        scoreImpact: 12,
        advice: 'Treat the link as untrusted unless the sender is independently verified.',
      });
    }

    if (url.isShortener) {
      signals.push({
        id: id('shortener'),
        category: 'url',
        severity: 'low',
        title: 'Shortened link hides the destination',
        evidence: url.registrableDomain,
        explanation:
          'A shortener conceals the real destination until the moment you click, which is how blocked domains get delivered.',
        scoreImpact: 8,
        advice: 'Expand the link with a link-preview tool before clicking, or don’t click at all.',
      });
    }

    if (url.hasExplicitPort) {
      signals.push({
        id: id('port'),
        category: 'url',
        severity: 'medium',
        title: 'Non-standard network port',
        evidence: url.hostname,
        explanation:
          'Consumer login and payment pages run on standard ports. An explicit odd port usually means a hobby server or a proxy.',
        scoreImpact: 10,
        advice: 'Do not enter any details on this page.',
      });
    }

    if (url.isInsecure) {
      signals.push({
        id: id('http'),
        category: 'url',
        severity: 'low',
        title: 'Unencrypted http:// link',
        evidence: url.hostname,
        explanation:
          'Traffic to an http:// page is not encrypted, so anything you type can be read or modified in transit.',
        scoreImpact: 7,
        advice: 'Only enter information on pages that show https:// and a valid certificate.',
      });
    }
  });

  return signals;
}

function contentSignals(text: string): ForensicSignal[] {
  const signals: ForensicSignal[] = [];

  for (const rule of ALL_RULES) {
    const match = rule.pattern.exec(text);
    if (!match) continue;
    signals.push({
      id: `rule-${rule.id}`,
      category: rule.category,
      severity: severityForWeight(rule.weight),
      title: rule.title,
      evidence: clampEvidence(match[0]),
      explanation: rule.explanation,
      scoreImpact: rule.weight,
      advice: rule.advice,
    });
  }

  // Enrichment-only signals: no score, but useful context for the reader.
  const email = EMAIL_REGEX.exec(text);
  if (email) {
    signals.push({
      id: 'ctx-email',
      category: 'contact',
      severity: 'low',
      title: 'Reply-to address shown in the message',
      evidence: clampEvidence(email[0]),
      explanation:
        'Check the full address, not the display name. Attackers register lookalike mailboxes that render identically.',
      scoreImpact: 0,
      advice: 'Compare the domain after "@" against the company’s real domain.',
    });
  }

  const phone = PHONE_REGEX.exec(text);
  if (phone) {
    signals.push({
      id: 'ctx-phone',
      category: 'contact',
      severity: 'low',
      title: 'Phone number in the message',
      evidence: clampEvidence(phone[0]),
      explanation:
        'A number printed in the message reaches whoever wrote the message — not necessarily the company named.',
      scoreImpact: 0,
      advice: 'Find the number on the official website instead of using the one supplied.',
    });
  }

  return signals;
}

/* ------------------------------------------------------------------------- */
/* Scoring                                                                   */
/* ------------------------------------------------------------------------- */

export function scoreToVerdict(score: number): RiskVerdict {
  if (score >= VERDICT_SCAM_AT) return 'scam';
  if (score >= VERDICT_SUSPICIOUS_AT) return 'suspicious';
  return 'safe';
}

/**
 * Score thresholds alone would let a single critical finding (a seed-phrase
 * request, a gift-card demand) sit in "suspicious". Hard evidence decides the
 * verdict; the score is then lifted so the number never contradicts the label.
 */
export function resolveVerdict(score: number, signals: ForensicSignal[]): RiskVerdict {
  const critical = signals.filter((s) => s.severity === 'critical' && s.scoreImpact > 0).length;
  const high = signals.filter((s) => s.severity === 'high' && s.scoreImpact > 0).length;

  if (critical >= 1) return 'scam';

  const base = scoreToVerdict(score);
  if (base === 'safe' && high >= 3) return 'suspicious';
  return base;
}

function dedupeSignals(signals: ForensicSignal[]): ForensicSignal[] {
  const byId = new Map<string, ForensicSignal>();
  for (const signal of signals) {
    const existing = byId.get(signal.id);
    if (!existing || signal.scoreImpact > existing.scoreImpact) byId.set(signal.id, signal);
  }
  return [...byId.values()];
}

function computeScore(signals: ForensicSignal[]): number {
  const used: Record<SignalCategory, number> = {
    obfuscation: 0,
    url: 0,
    impersonation: 0,
    credential: 0,
    financial: 0,
    urgency: 0,
    delivery: 0,
    contact: 0,
  };

  for (const signal of signals) {
    const cap = CATEGORY_CAPS[signal.category];
    used[signal.category] = Math.min(cap, used[signal.category] + signal.scoreImpact);
  }

  const total = Object.values(used).reduce((sum, value) => sum + value, 0);
  return Math.min(100, Math.max(0, Math.round(total)));
}

/**
 * The distilled model is a second, independent opinion. It may nudge the score
 * inside a tier and promote a borderline case, but it can never condemn clean
 * text on its own and can never cross from "suspicious" to "scam" unless it is
 * very confident. Hard rule evidence always wins.
 */
function modelLift(modelScore: number, signalCount: number): number {
  if (signalCount === 0) return 0;
  const delta = Math.round((modelScore - 50) / 6.25);
  return Math.max(-4, Math.min(8, delta));
}

function computeConfidence(verdict: RiskVerdict, signals: ForensicSignal[]): 'high' | 'medium' | 'low' {
  const strong = signals.filter((s) => s.severity === 'critical' || s.severity === 'high');
  const categories = new Set(strong.map((s) => s.category));

  if (verdict === 'scam') {
    if (categories.size >= 2) return 'high';
    return strong.some((s) => s.severity === 'critical') ? 'high' : 'medium';
  }
  if (verdict === 'suspicious') {
    return categories.size >= 2 ? 'medium' : 'low';
  }
  return strong.length === 0 ? 'high' : 'medium';
}

/* ------------------------------------------------------------------------- */
/* Narrative                                                                 */
/* ------------------------------------------------------------------------- */

function inferScamType(signals: ForensicSignal[], urls: ExtractedUrl[]): string {
  const has = (id: string) => signals.some((s) => s.id === `rule-${id}`);

  if (has('seed-phrase')) return 'Crypto Wallet Theft';
  if (has('otp-share') || has('verify-identity') || has('password-request')) {
    return 'Credential Phishing';
  }
  if (has('gift-card-code') || has('gift-card-buy') || has('fake-check') || has('prize-lure') || has('guaranteed-return') || has('overpayment')) {
    return 'Financial Fraud';
  }
  if (urls.some((u) => u.impersonatedBrand)) return 'Brand Impersonation';
  if (has('parcel-held') || has('redelivery-fee')) return 'Delivery Smishing';
  if (has('remote-access') || has('tech-support')) return 'Tech-Support Scam';
  if (has('investment-pitch') || has('off-platform')) return 'Investment / Relationship Fraud';
  if (has('too-good-job') || has('fake-check')) return 'Job-Offer Scam';
  if (signals.some((s) => s.category === 'urgency')) return 'Social Engineering';
  return signals.length === 0 ? 'No Obvious Scam Signals' : 'Suspicious Communication';
}

function buildSummary(
  verdict: RiskVerdict,
  score: number,
  signals: ForensicSignal[],
  urls: ExtractedUrl[]
): string {
  const ranked = [...signals]
    .filter((s) => s.scoreImpact > 0)
    .sort((a, b) => b.scoreImpact - a.scoreImpact);
  const first = ranked[0];
  const second = ranked[1];

  const lead = first ? first.title.toLowerCase() : 'unusual phrasing';
  const tail = second ? ` and ${second.title.toLowerCase()}` : '';

  if (verdict === 'scam') {
    return `Very likely a scam (${score}/100). The message combines ${lead}${tail}${
      urls.some((u) => u.impersonatedBrand) ? ' with a domain that imitates a real brand' : ''
    }. Do not click, reply, or send money.`;
  }

  if (verdict === 'suspicious') {
    return `Treat this with caution (${score}/100). It shows ${lead}${tail}, and those are the tactics used to rush you into a bad decision. Verify the sender through a channel you choose.`;
  }

  return `No obvious automated scam markers (${score}/100). ${
    urls.length > 0
      ? 'The links present do not match known impersonation or obfuscation patterns.'
      : 'Nothing in the text matched a known fraud pattern.'
  } An unexpected message can still be fraudulent, so confirm it independently before acting.`;
}

function buildActionableSteps(
  verdict: RiskVerdict,
  signals: ForensicSignal[],
  urls: ExtractedUrl[],
  channel: ContentChannel
): string[] {
  const has = (id: string) => signals.some((s) => s.id === `rule-${id}` || s.id === id);
  const hasCategory = (category: SignalCategory) => signals.some((s) => s.category === category);

  if (verdict === 'safe') {
    return [
      'Confirm unexpected requests through a channel you initiate — the company’s app or a number you look up.',
      'Check the sender’s full address or number, not the display name.',
      channel === 'url'
        ? 'Confirm the domain is spelled exactly as the official site before you sign in.'
        : 'Never share passwords, one-time codes, or seed phrases, even with someone who seems official.',
    ];
  }

  const steps: string[] = [
    'Do not click links, open attachments, or call numbers that appear in this message.',
  ];

  if (has('seed-phrase') || has('otp-share') || has('password-request') || has('verify-identity')) {
    steps.push(
      'Sign in only by opening the company’s app or typing its address yourself. If you already entered a password or code, change it now and enable 2FA.'
    );
  }

  if (has('remote-access')) {
    steps.push('Uninstall any remote-access app you were asked to install and run a malware scan.');
  }

  if (hasCategory('financial')) {
    steps.push('Send no money by gift card, wire, Zelle, or crypto — those payments cannot be reversed.');
  }

  if (urls.some((u) => u.hasCredentialMask || u.isPunycode || u.impersonatedBrand)) {
    steps.push('If you already opened the link, close it, clear the tab, and watch your accounts for unfamiliar activity.');
  }

  steps.push('Block the sender, then report it — forward SMS to 7726, or file at reportfraud.ftc.gov.');

  return steps.slice(0, 6);
}

function buildReplyDraft(scamType: string): string {
  if (scamType === 'Investment / Relationship Fraud') {
    return 'I do not send money or share account access with people I have not met in person. Please do not contact me again.';
  }
  if (scamType === 'Job-Offer Scam') {
    return 'I do not pay for equipment or deposit checks from employers. Please share your company’s official careers page instead.';
  }
  return 'I do not verify account or payment details through links or messages. I will contact the organization directly using its official website or phone number.';
}

/* ------------------------------------------------------------------------- */
/* Entry point                                                               */
/* ------------------------------------------------------------------------- */

export function runEdgeForensics(
  content: string,
  channel: ContentChannel = 'auto'
): ScamAnalysisResult {
  const startedAt = Date.now();
  const text = content.trim();

  /*
   * Beat one — the quick screen. The distilled model scores the text and the
   * link extractor parses every host, without running the full rule pack. It is
   * fast enough to run on every keystroke (the browser uses it for the quiet
   * pre-screen) and it decides whether the deeper read is worth doing.
   */
  const screenStartedAt = Date.now();
  const model = classifyText(text);
  const urls = extractAndAnalyzeUrls(text);
  const screenMs = Math.max(0, Date.now() - screenStartedAt);

  // Beat two — the deep read: every deterministic rule, scoring, kill chain.
  const deepStartedAt = Date.now();
  const signals = dedupeSignals([
    ...obfuscationSignals(text),
    ...urlSignals(urls),
    ...contentSignals(text),
  ]);

  const rawScore = computeScore(signals);

  const lift = modelLift(model.modelScore, signals.length);
  let adjustedScore = Math.min(100, Math.max(0, rawScore + lift));

  // A confident model may tip a borderline case over the line; an unsure one
  // may not. Critical rule evidence is untouched by this and always decides.
  if (resolveVerdict(rawScore, signals) !== 'scam' && adjustedScore >= VERDICT_SCAM_AT && model.modelScore < 88) {
    adjustedScore = VERDICT_SCAM_AT - 1;
  }

  const verdict = resolveVerdict(adjustedScore, signals);

  // Keep score and verdict consistent: a forced verdict lifts the score floor.
  const riskScore =
    verdict === 'scam'
      ? Math.max(adjustedScore, VERDICT_SCAM_AT)
      : verdict === 'suspicious'
        ? Math.max(adjustedScore, VERDICT_SUSPICIOUS_AT)
        : adjustedScore;

  const scamType = verdict === 'safe' ? 'No Obvious Scam Signals' : inferScamType(signals, urls);
  const playbook = fingerprintAttack(signals, urls);

  const ordered = [...signals].sort((a, b) => {
    if (b.scoreImpact !== a.scoreImpact) return b.scoreImpact - a.scoreImpact;
    return a.id.localeCompare(b.id);
  });

  const deepMs = Math.max(0, Date.now() - deepStartedAt);

  return {
    verdict,
    riskScore,
    confidence: computeConfidence(verdict, ordered),
    scamType,
    summary: buildSummary(verdict, riskScore, ordered, urls),
    signals: ordered,
    urls,
    actionableSteps: buildActionableSteps(verdict, ordered, urls, channel),
    safeReplyDraft: verdict === 'safe' ? undefined : buildReplyDraft(scamType),
    engine: 'edge-forensics',
    latencyMs: Math.max(1, Date.now() - startedAt),
    engineVersion: ENGINE_VERSION,
    modelScore: model.modelScore,
    modelConfidence: model.confidence,
    modelVersion: model.modelVersion,
    playbook: playbook.tactics.length > 0 ? playbook : undefined,
    stages: [
      {
        id: 'screen',
        label: 'Quick screen',
        ms: screenMs,
        ran: true,
        note: 'Distilled model and link structure',
      },
      {
        id: 'forensics',
        label: 'Deep read',
        ms: deepMs,
        ran: true,
        note: 'Rule pack, scoring and kill chain',
      },
    ],
  };
}

/** Exported for tests. */
export function topRules(text: string): PatternRule[] {
  return ALL_RULES.filter((rule) => rule.pattern.test(text));
}
