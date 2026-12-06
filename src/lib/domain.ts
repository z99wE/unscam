/**
 * Domain forensics: registrable-domain extraction, IDN (Punycode) decoding and
 * confusable "skeleton" normalisation.
 *
 * The goal is to answer one question honestly: *is this hostname trying to be
 * somebody else?* Everything here is deterministic, allocation-light and safe
 * to run at the edge (no dependencies, no network).
 */

/** Second-level suffixes that make the registrable domain span three labels. */
const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'net.uk', 'ltd.uk', 'plc.uk',
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'id.au',
  'co.nz', 'net.nz', 'org.nz', 'govt.nz',
  'co.za', 'org.za', 'gov.za', 'net.za',
  'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp',
  'com.br', 'net.br', 'org.br', 'gov.br',
  'com.mx', 'com.ar', 'com.co', 'com.pe', 'com.ve', 'com.uy',
  'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'com.hk', 'com.sg', 'com.my',
  'com.tr', 'com.tw', 'com.ua', 'com.pl', 'com.ru',
  'co.in', 'net.in', 'org.in', 'gov.in', 'ac.in', 'firm.in', 'gen.in',
  'co.kr', 'or.kr', 'co.il', 'org.il', 'ac.il', 'gov.il',
  'co.id', 'or.id', 'co.th', 'in.th', 'com.vn', 'com.ph', 'com.pk',
  'com.eg', 'com.sa', 'com.qa', 'com.ng', 'com.gh', 'com.ke',
]);

const IPV4_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}$/;

/** TLDs with a documented history of abuse in disposable phishing campaigns. */
export const HIGH_RISK_TLDS = new Set([
  'tk', 'ml', 'ga', 'cf', 'gq', 'xyz', 'top', 'click', 'zip', 'mov', 'work',
  'date', 'loan', 'win', 'bid', 'stream', 'download', 'racing', 'icu', 'buzz',
  'rest', 'cam', 'monster', 'cyou', 'sbs', 'cfd', 'quest', 'lol', 'autos',
  'bond', 'beauty', 'makeup', 'skin', 'hair', 'mom', 'boats', 'homes',
]);

export const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'shorturl.at', 'rb.gy', 'tiny.cc', 'lnkd.in',
  't.ly', 'shorte.st', 'adf.ly', 'bl.ink', 's.id', 'v.gd', 'clck.ru',
]);

export function isIpAddress(host: string): boolean {
  if (IPV4_REGEX.test(host)) return true;
  return host.startsWith('[') && host.endsWith(']');
}

/**
 * Reduce any user-supplied URL-ish string to a bare lowercase hostname.
 * Handles scheme, credentials, port, path, query, fragment and trailing dot.
 */
export function normalizeHost(input: string): string {
  let host = input.trim().toLowerCase();
  host = host.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  host = host.split('/')[0] ?? host;
  host = host.split('?')[0] ?? host;
  host = host.split('#')[0] ?? host;

  const at = host.lastIndexOf('@');
  if (at >= 0) host = host.slice(at + 1);

  if (host.startsWith('[')) {
    const end = host.indexOf(']');
    if (end > 0) return host.slice(0, end + 1);
  }

  const colon = host.indexOf(':');
  if (colon >= 0) host = host.slice(0, colon);

  return host.replace(/\.+$/, '');
}

/** e.g. `login.chase-verify.secure.xyz` → `secure.xyz`. */
export function registrableDomain(host: string): string {
  const clean = host.toLowerCase().replace(/\.+$/, '');
  if (!clean || isIpAddress(clean)) return clean;

  const labels = clean.split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.');

  const last = labels[labels.length - 1] ?? '';
  const secondLast = labels[labels.length - 2] ?? '';
  if (MULTI_PART_SUFFIXES.has(`${secondLast}.${last}`)) {
    return labels.slice(-3).join('.');
  }
  return `${secondLast}.${last}`;
}

/** The brand-carrying label, e.g. `chase-verify` for `chase-verify.secure.xyz`. */
export function mainLabel(host: string): string {
  const registrable = registrableDomain(host);
  const labels = registrable.split('.');
  if (labels.length < 2) return registrable;

  const last = labels[labels.length - 1] ?? '';
  const secondLast = labels[labels.length - 2] ?? '';
  const suffixLabels = MULTI_PART_SUFFIXES.has(`${secondLast}.${last}`) ? 2 : 1;

  return labels.slice(0, labels.length - suffixLabels).join('.');
}

/* ------------------------------------------------------------------------- */
/* Punycode (RFC 3492)                                                        */
/* ------------------------------------------------------------------------- */

const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : Math.floor(delta / 2);
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > 455) {
    d = Math.floor(d / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * d) / (d + SKEW));
}

function basicToDigit(code: number): number {
  if (code >= 0x30 && code <= 0x39) return 26 + (code - 0x30);
  if (code >= 0x41 && code <= 0x5a) return code - 0x41;
  if (code >= 0x61 && code <= 0x7a) return code - 0x61;
  return BASE;
}

/**
 * Decode a single `xn--…` label to Unicode. Returns `undefined` when the label
 * is not well-formed so callers never have to deal with partial decodes.
 */
export function decodePunycode(input: string): string | undefined {
  const raw = input.replace(/^xn--/i, '');
  if (!raw) return undefined;

  const output: number[] = [];
  const basic = raw.lastIndexOf('-');
  if (basic > 0) {
    for (let j = 0; j < basic; j += 1) output.push(raw.charCodeAt(j));
  }

  let index = basic > 0 ? basic + 1 : 0;
  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;

  try {
    while (index < raw.length) {
      const oldI = i;
      let weight = 1;
      for (let k = BASE; ; k += BASE) {
        if (index >= raw.length) throw new Error('truncated');
        const digit = basicToDigit(raw.charCodeAt(index));
        index += 1;
        if (digit >= BASE) throw new Error('bad digit');
        i += digit * weight;

        const threshold = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias;
        if (digit < threshold) break;
        weight *= BASE - threshold;
        if (!Number.isFinite(weight)) throw new Error('overflow');
      }

      const outLength = output.length + 1;
      bias = adapt(i - oldI, outLength, oldI === 0);
      n += Math.floor(i / outLength);
      i %= outLength;

      if (n > 0x10ffff) throw new Error('out of range');
      output.splice(i, 0, n);
      i += 1;
    }
  } catch {
    return undefined;
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return undefined;
  }
}

/* ------------------------------------------------------------------------- */
/* Confusable skeletons                                                       */
/* ------------------------------------------------------------------------- */

/** Unicode lookalikes that render close enough to a Latin letter to fool a reader. */
const UNICODE_CONFUSABLES: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', ѕ: 's', і: 'i',
  ј: 'j', ԁ: 'd', һ: 'h', ӏ: 'l', ԛ: 'q', ԝ: 'w', ɡ: 'g', ь: 'b',
  α: 'a', β: 'b', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't',
  υ: 'u', χ: 'x', ω: 'w', γ: 'y', η: 'n', μ: 'u',
  'ı': 'i', 'ȷ': 'j', 'ℓ': 'l', '℃': 'c',
};

/** Latin digit / symbol substitutions attackers use in place of letters. */
const ASCII_CONFUSABLES: Array<[RegExp, string]> = [
  [/0/g, 'o'],
  [/1/g, 'l'],
  [/3/g, 'e'],
  [/4/g, 'a'],
  [/5/g, 's'],
  [/7/g, 't'],
  [/8/g, 'b'],
  [/\$/g, 's'],
  [/@/g, 'a'],
  [/!/g, 'i'],
  [/rn/g, 'm'],
  [/vv/g, 'w'],
  [/cl/g, 'd'],
];

/**
 * Fold a hostname label to a plain-ASCII "skeleton" so that `paypa1.com`,
 * `pаypal.com` (Cyrillic а) and `paypal.com` all compare equal.
 */
export function skeletonize(input: string): string {
  let value = input.toLowerCase();

  // Decode any punycode labels first.
  value = value
    .split('.')
    .map((label) => (label.startsWith('xn--') ? decodePunycode(label) ?? label : label))
    .join('.');

  value = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

  let mapped = '';
  for (const char of value) {
    mapped += UNICODE_CONFUSABLES[char] ?? char;
  }

  for (const [pattern, replacement] of ASCII_CONFUSABLES) {
    mapped = mapped.replace(pattern, replacement);
  }

  return mapped;
}

/** Levenshtein distance with an early-exit ceiling (cheap even for long labels). */
export function editDistance(a: string, b: string, ceiling = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > ceiling) return ceiling + 1;

  const previous = new Array<number>(b.length + 1);
  const current = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    let rowMin = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const deletion = (previous[j] ?? 0) + 1;
      const insertion = (current[j - 1] ?? 0) + 1;
      const substitution = (previous[j - 1] ?? 0) + cost;
      const value = Math.min(deletion, insertion, substitution);
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }

    if (rowMin > ceiling) return ceiling + 1;
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j] ?? 0;
  }

  return previous[b.length] ?? ceiling + 1;
}

/** True when `host` is `domain` or a subdomain of it. */
export function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}
