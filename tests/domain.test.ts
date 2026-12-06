import { describe, expect, it } from 'vitest';
import {
  decodePunycode,
  editDistance,
  hostMatches,
  isIpAddress,
  mainLabel,
  normalizeHost,
  registrableDomain,
  skeletonize,
} from '../src/lib/domain';

describe('normalizeHost', () => {
  it('strips scheme, credentials, port, path and trailing dot', () => {
    expect(normalizeHost('HTTPS://user:pass@Login.Chase.com:8443/a/b?q=1#frag.')).toBe('login.chase.com');
  });

  it('keeps IPv6 literals intact', () => {
    expect(normalizeHost('http://[2001:db8::1]:8080/x')).toBe('[2001:db8::1]');
  });
});

describe('registrableDomain', () => {
  it('returns two labels for a normal TLD', () => {
    expect(registrableDomain('login.secure.chase.com')).toBe('chase.com');
  });

  it('handles multi-part public suffixes', () => {
    expect(registrableDomain('paypal.co.uk')).toBe('paypal.co.uk');
    expect(registrableDomain('mail.accounts.google.co.uk')).toBe('google.co.uk');
  });

  it('keeps IP addresses as-is', () => {
    expect(registrableDomain('192.168.1.45')).toBe('192.168.1.45');
  });
});

describe('mainLabel', () => {
  it('returns the brand-carrying label, not the suffix', () => {
    expect(mainLabel('login.secure.chase.com')).toBe('chase');
    expect(mainLabel('chase-verify.xyz')).toBe('chase-verify');
    expect(mainLabel('paypal.co.uk')).toBe('paypal');
  });
});

describe('isIpAddress', () => {
  it('detects IPv4 and bracketed IPv6', () => {
    expect(isIpAddress('10.0.0.1')).toBe(true);
    expect(isIpAddress('[2001:db8::1]')).toBe(true);
    expect(isIpAddress('chase.com')).toBe(false);
  });
});

describe('decodePunycode', () => {
  it('decodes a homoglyph label to Unicode', () => {
    // xn--pple-43d is "аpple" with a Cyrillic а.
    expect(decodePunycode('xn--pple-43d')).toBe('\u0430pple');
  });

  it('returns undefined for malformed input instead of throwing', () => {
    expect(decodePunycode('xn--')).toBeUndefined();
    expect(decodePunycode('xn--not-valid-!!!')).toBeUndefined();
  });
});

describe('skeletonize', () => {
  it('folds leet digits back to letters', () => {
    expect(skeletonize('paypa1')).toBe('paypal');
    expect(skeletonize('g00gle')).toBe('google');
  });

  it('folds Unicode homoglyphs to Latin', () => {
    expect(skeletonize('p\u0430ypal')).toBe('paypal');
    expect(skeletonize('xn--pple-43d')).toBe('apple');
  });

  it('folds rn/vv sequences used to fake m/w', () => {
    expect(skeletonize('rnicrosoft')).toBe('microsoft');
    expect(skeletonize('vvellsfargo')).toBe('wellsfargo');
  });
});

describe('editDistance', () => {
  it('computes small distances and honours the ceiling', () => {
    expect(editDistance('paypal', 'paypal')).toBe(0);
    expect(editDistance('paypal', 'paypa1')).toBe(1);
    expect(editDistance('paypal', 'zzzzzzzzzz', 3)).toBe(4);
  });
});

describe('hostMatches', () => {
  it('matches exact and subdomain hosts only', () => {
    expect(hostMatches('www.paypal.com', 'paypal.com')).toBe(true);
    expect(hostMatches('paypal.com', 'paypal.com')).toBe(true);
    expect(hostMatches('notpaypal.com', 'paypal.com')).toBe(false);
  });
});
