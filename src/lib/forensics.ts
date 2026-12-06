import type {
  ContentChannel,
  ExtractedUrl,
  ForensicSignal,
  RiskVerdict,
  ScamAnalysisResult,
} from '../types/scam';

const SUSPICIOUS_TLDS = new Set([
  'tk', 'ml', 'ga', 'cf', 'gq', 'xyz', 'top', 'click', 'zip', 'mov',
  'work', 'date', 'loan', 'win', 'bid', 'stream', 'download', 'racing',
  'icu', 'buzz', 'rest', 'cam', 'monster',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd',
  'buff.ly', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 'rb.gy',
]);

const PROTECTED_BRANDS: Array<{ name: string; domains: string[] }> = [
  { name: 'PayPal', domains: ['paypal.com'] },
  { name: 'Apple', domains: ['apple.com', 'icloud.com'] },
  { name: 'Microsoft', domains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com'] },
  { name: 'Google', domains: ['google.com', 'gmail.com', 'accounts.google.com'] },
  { name: 'Amazon', domains: ['amazon.com', 'aws.amazon.com'] },
  { name: 'Chase', domains: ['chase.com'] },
  { name: 'Bank of America', domains: ['bankofamerica.com'] },
  { name: 'Wells Fargo', domains: ['wellsfargo.com'] },
  { name: 'Coinbase', domains: ['coinbase.com'] },
  { name: 'Binance', domains: ['binance.com'] },
  { name: 'Netflix', domains: ['netflix.com'] },
  { name: 'USPS', domains: ['usps.com'] },
  { name: 'FedEx', domains: ['fedex.com'] },
  { name: 'DHL', domains: ['dhl.com'] },
  { name: 'IRS', domains: ['irs.gov'] },
  { name: 'Stripe', domains: ['stripe.com'] },
];

const URGENCY_PATTERNS: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\b(within\s+24\s+hours?|immediately|urgent|act\s+now|expires?\s+today|final\s+notice)\b/i, label: 'Artificial time pressure', weight: 16 },
  { pattern: /\b(account\s+(?:has\s+been\s+)?(?:suspended|locked|restricted|compromised|terminated))\b/i, label: 'Account suspension threat', weight: 22 },
  { pattern: /\b(legal\s+action|arrest\s+warrant|lawsuit|irs\s+notice|tax\s+penalty)\b/i, label: 'Legal or government intimidation', weight: 24 },
  { pattern: /\b(unauthorized\s+(?:login|transaction|activity|charge)|security\s+alert)\b/i, label: 'Fear-based security alert', weight: 18 },
];

const CREDENTIAL_PATTERNS: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\b(verify\s+your\s+(?:identity|account|billing|card|ssn)|confirm\s+your\s+(?:password|pin|ssn|details))\b/i, label: 'Credential or identity harvesting', weight: 26 },
  { pattern: /\b(seed\s+phrase|recovery\s+phrase|private\s+key|12-word|24-word)\b/i, label: 'Crypto wallet seed phrase request', weight: 40 },
  { pattern: /\b(one-time\s+passcode|otp|2fa\s+code|verification\s+code)\b.*\b(share|send|reply|enter)\b/i, label: '2FA / OTP interception attempt', weight: 32 },
  { pattern: /\b(reset\s+your\s+password|update\s+payment\s+method|billing\s+failed)\b/i, label: 'Account takeover lure', weight: 18 },
];

const FINANCIAL_PATTERNS: Array<{ pattern: RegExp; label: string; weight: number }> = [
  { pattern: /\b(gift\s+card|apple\s+card|google\s+play\s+card|steam\s+card)\b/i, label: 'Gift card payment demand', weight: 35 },
  { pattern: /\b(wire\s+transfer|western\s+union|moneygram|zelle\s+only|crypto\s+only)\b/i, label: 'Irreversible payment method', weight: 25 },
  { pattern: /\b(guaranteed\s+(?:returns?|profit)|double\s+your\s+(?:money|crypto)|risk-free\s+investment)\b/i, label: 'Unrealistic financial return', weight: 30 },
  { pattern: /\b(claim\s+your\s+(?:prize|reward|airdrop|refund|inheritance)|you\s+(?:have\s+)?won)\b/i, label: 'Fake prize or airdrop lure', weight: 24 },
  { pattern: /\b(processing\s+fee|customs\s+fee|release\s+fee|advance\s+fee)\b/i, label: 'Advance-fee fraud pattern', weight: 24 },
];

const URL_REGEX = /https?:\/\/[^\s<>"')\]]+/gi;
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;
const CYRILLIC_REGEX = /[\u0400-\u04FF]/;

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min((dp[j] ?? 0) + 1, (dp[j - 1] ?? 0) + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n] ?? 0;
}

function detectBrandImpersonation(hostname: string): string | undefined {
  const cleanHost = hostname.toLowerCase().replace(/^www\./, '');
  const hostBase = cleanHost.split('.')[0] ?? cleanHost;

  for (const brand of PROTECTED_BRANDS) {
    if (brand.domains.some((d) => cleanHost === d || cleanHost.endsWith(`.${d}`))) {
      return undefined; // Legitimate domain
    }
    const brandSlug = brand.name.toLowerCase().replace(/\s+/g, '');
    if (cleanHost.includes(brandSlug)) {
      return brand.name;
    }
    if (hostBase.length >= 4 && levenshtein(hostBase, brandSlug) <= 2) {
      return brand.name;
    }
  }
  return undefined;
}

export function extractAndAnalyzeUrls(text: string): ExtractedUrl[] {
  const matches = text.match(URL_REGEX) ?? [];
  const unique = Array.from(new Set(matches)).slice(0, 15);
  const results: ExtractedUrl[] = [];

  for (const raw of unique) {
    try {
      const parsed = new URL(raw);
      const hostname = parsed.hostname.toLowerCase();
      const tld = hostname.split('.').pop() ?? '';
      const isIpAddress = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':');
      const isPunycode = hostname.includes('xn--');
      const isShortener = URL_SHORTENERS.has(hostname);
      const suspiciousTld = SUSPICIOUS_TLDS.has(tld);
      const hasCredentialMask = Boolean(parsed.username || parsed.password || raw.includes('@'));
      const impersonatedBrand = detectBrandImpersonation(hostname);

      results.push({
        raw,
        hostname,
        isIpAddress,
        isPunycode,
        isShortener,
        suspiciousTld,
        hasCredentialMask,
        impersonatedBrand,
      });
    } catch {
      // Ignore malformed URLs
    }
  }

  return results;
}

export function runEdgeForensics(
  content: string,
  channel: ContentChannel = 'auto'
): ScamAnalysisResult {
  const start = Date.now();
  const normalized = content.trim();
  const signals: ForensicSignal[] = [];
  let score = 0;

  // 1. Obfuscation checks
  if (ZERO_WIDTH_REGEX.test(normalized)) {
    signals.push({
      id: 'obf-zero-width',
      category: 'obfuscation',
      severity: 'high',
      title: 'Hidden zero-width characters detected',
      evidence: 'Invisible Unicode characters embedded in text',
      explanation: 'Attackers insert invisible characters to bypass spam filters while appearing normal to humans.',
      scoreImpact: 20,
    });
    score += 20;
  }

  if (CYRILLIC_REGEX.test(normalized) && /[a-zA-Z]/.test(normalized)) {
    signals.push({
      id: 'obf-homoglyph',
      category: 'obfuscation',
      severity: 'high',
      title: 'Mixed-script homoglyph characters',
      evidence: 'Cyrillic characters mixed with Latin text',
      explanation: 'Lookalike characters from different alphabets are used to spoof trusted brand names or domains.',
      scoreImpact: 25,
    });
    score += 25;
  }

  // 2. URL forensics
  const urls = extractAndAnalyzeUrls(normalized);
  for (const u of urls) {
    if (u.impersonatedBrand) {
      signals.push({
        id: `url-brand-${u.hostname}`,
        category: 'impersonation',
        severity: 'critical',
        title: `Possible ${u.impersonatedBrand} lookalike domain`,
        evidence: u.hostname,
        explanation: `The domain "${u.hostname}" resembles ${u.impersonatedBrand} but is not an official ${u.impersonatedBrand} domain.`,
        scoreImpact: 35,
      });
      score += 35;
    }
    if (u.isPunycode) {
      signals.push({
        id: `url-punycode-${u.hostname}`,
        category: 'url',
        severity: 'high',
        title: 'Internationalized (Punycode) domain',
        evidence: u.hostname,
        explanation: 'Punycode domains (xn--) can disguise lookalike characters as trusted websites.',
        scoreImpact: 25,
      });
      score += 25;
    }
    if (u.isIpAddress) {
      signals.push({
        id: `url-ip-${u.hostname}`,
        category: 'url',
        severity: 'high',
        title: 'Direct IP address link',
        evidence: u.raw,
        explanation: 'Legitimate services rarely ask users to sign in or pay via a raw IP address.',
        scoreImpact: 25,
      });
      score += 25;
    }
    if (u.hasCredentialMask) {
      signals.push({
        id: `url-mask-${u.hostname}`,
        category: 'url',
        severity: 'critical',
        title: 'Credential-masking "@" in URL',
        evidence: u.raw,
        explanation: 'Browsers ignore text before "@" in a URL, redirecting you to a different destination than it appears.',
        scoreImpact: 35,
      });
      score += 35;
    }
    if (u.suspiciousTld) {
      signals.push({
        id: `url-tld-${u.hostname}`,
        category: 'url',
        severity: 'medium',
        title: 'High-risk top-level domain',
        evidence: u.hostname,
        explanation: 'This domain uses a TLD frequently abused in disposable phishing campaigns.',
        scoreImpact: 14,
      });
      score += 14;
    }
    if (u.isShortener) {
      signals.push({
        id: `url-short-${u.hostname}`,
        category: 'url',
        severity: 'low',
        title: 'Shortened URL hides destination',
        evidence: u.raw,
        explanation: 'URL shorteners conceal the true destination until clicked.',
        scoreImpact: 10,
      });
      score += 10;
    }
  }

  // 3. Psychological & content patterns
  const matchPatterns = (
    patterns: Array<{ pattern: RegExp; label: string; weight: number }>,
    category: ForensicSignal['category'],
    explanation: string
  ) => {
    for (const item of patterns) {
      const match = normalized.match(item.pattern);
      if (match) {
        signals.push({
          id: `${category}-${item.label.toLowerCase().replace(/\s+/g, '-')}`,
          category,
          severity: item.weight >= 30 ? 'critical' : item.weight >= 20 ? 'high' : 'medium',
          title: item.label,
          evidence: match[0],
          explanation,
          scoreImpact: item.weight,
        });
        score += item.weight;
      }
    }
  };

  matchPatterns(
    URGENCY_PATTERNS,
    'urgency',
    'Scammers manufacture urgency or fear so you act before verifying.'
  );
  matchPatterns(
    CREDENTIAL_PATTERNS,
    'credential',
    'Legitimate organizations never ask for passwords, 2FA codes, or seed phrases via messages.'
  );
  matchPatterns(
    FINANCIAL_PATTERNS,
    'financial',
    'Requests for gift cards, crypto, wire transfers, or guaranteed returns are classic fraud indicators.'
  );

  // Clamp score
  const riskScore = Math.min(100, Math.max(0, score));
  const verdict: RiskVerdict =
    riskScore >= 60 ? 'scam' : riskScore >= 25 ? 'suspicious' : 'safe';

  const scamType = inferScamType(signals, channel);
  const summary = buildSummary(verdict, riskScore, signals);
  const actionableSteps = buildActionableSteps(verdict, signals, urls);

  return {
    verdict,
    riskScore,
    confidence: signals.length >= 2 ? 'high' : signals.length === 1 ? 'medium' : 'low',
    scamType,
    summary,
    signals,
    urls,
    actionableSteps,
    safeReplyDraft:
      verdict !== 'safe'
        ? 'I do not verify account or payment details through links or messages. I will contact the organization directly using their official website or phone number.'
        : undefined,
    engine: 'edge-forensics',
    latencyMs: Math.max(1, Date.now() - start),
  };
}

function inferScamType(signals: ForensicSignal[], channel: ContentChannel): string {
  if (signals.some((s) => s.category === 'credential')) return 'Credential Phishing';
  if (signals.some((s) => s.category === 'impersonation')) return 'Brand Impersonation';
  if (signals.some((s) => s.category === 'financial')) return 'Financial / Advance-Fee Fraud';
  if (signals.some((s) => s.category === 'urgency')) return 'Social Engineering / Urgency Lure';
  if (signals.length === 0) return channel === 'url' ? 'Clean URL Structure' : 'No Obvious Scam Signals';
  return 'Suspicious Communication';
}

function buildSummary(verdict: RiskVerdict, score: number, signals: ForensicSignal[]): string {
  if (verdict === 'scam') {
    return `High-risk scam indicators detected (${score}/100). Found ${signals.length} forensic red flag${signals.length === 1 ? '' : 's'} including ${signals[0]?.title.toLowerCase() ?? 'suspicious patterns'}. Do not click links, reply, or send money.`;
  }
  if (verdict === 'suspicious') {
    return `Proceed with caution (${score}/100). Detected ${signals.length} warning signal${signals.length === 1 ? '' : 's'} that warrant independent verification before taking action.`;
  }
  return `No obvious automated scam markers were found (${score}/100). Always verify the sender independently if unexpected.`;
}

function buildActionableSteps(
  verdict: RiskVerdict,
  signals: ForensicSignal[],
  urls: ExtractedUrl[]
): string[] {
  if (verdict === 'safe') {
    return [
      'Even with a low risk score, confirm unexpected requests through a known official channel.',
      'Check the sender’s full email address or phone number before sharing any personal details.',
    ];
  }

  const steps: string[] = [
    'Do not click any links, download attachments, or call phone numbers listed in this message.',
  ];

  if (signals.some((s) => s.category === 'impersonation' || s.category === 'credential')) {
    steps.push('Open a new browser tab and type the official company website yourself to check your account.');
  }
  if (signals.some((s) => s.category === 'financial')) {
    steps.push('Never pay with gift cards, wire transfers, or cryptocurrency for unexpected fees or prizes.');
  }
  if (urls.length > 0) {
    steps.push('If you already clicked a link and entered a password, change that password immediately and enable 2FA.');
  }
  steps.push('Block the sender and report the message to your email/SMS provider or FTC (reportfraud.ftc.gov).');

  return steps;
}
