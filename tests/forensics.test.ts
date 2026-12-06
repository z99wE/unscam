import { describe, expect, it } from 'vitest';
import {
  ENGINE_VERSION,
  analyzeUrl,
  extractAndAnalyzeUrls,
  extractUrlCandidates,
  resolveVerdict,
  runEdgeForensics,
} from '../src/lib/forensics';
import { SAMPLE_CASES } from '../src/data/samples';

describe('URL extraction', () => {
  it('finds bare domains typed without a scheme', () => {
    const urls = extractAndAnalyzeUrls('I got this from chase-verify.xyz/login today');
    expect(urls).toHaveLength(1);
    expect(urls[0]?.hostname).toBe('chase-verify.xyz');
  });

  it('refangs defanged indicators', () => {
    const candidates = extractUrlCandidates('see hxxps://usps-redelivery[.]top/track');
    expect(candidates[0]).toBe('https://usps-redelivery.top/track');
  });

  it('ignores email addresses and file names', () => {
    expect(extractUrlCandidates('write to bob@example.com about report.pdf')).toHaveLength(0);
  });

  it('deduplicates a full URL and its bare-domain echo', () => {
    const candidates = extractUrlCandidates('https://chase.com/login and chase.com/login');
    expect(candidates).toHaveLength(1);
  });

  it('reads credentials, punycode and IP markers from a URL', () => {
    const url = analyzeUrl('https://paypal.com@xn--pple-43d.com/login');
    expect(url.hasCredentialMask).toBe(true);
    expect(url.isPunycode).toBe(true);
    expect(url.impersonatedBrand).toBe('Apple');
    expect(url.hostname).toBe('xn--pple-43d.com');
  });

  it('flags raw IPs, insecure schemes and odd ports', () => {
    const url = analyzeUrl('http://192.168.1.45:8080/claim');
    expect(url.isIpAddress).toBe(true);
    expect(url.isInsecure).toBe(true);
    expect(url.hasExplicitPort).toBe(true);
  });
});

describe('runEdgeForensics — scam detection', () => {

  it('does not flag a legitimate OTP warning message as a scam', () => {
    const result = runEdgeForensics(
      'Your OTP is 482913. Do not share this with anyone. Valid for 10 minutes.',
      'sms'
    );
    expect(result.verdict).not.toBe('scam');
    expect(result.signals.some((s) => s.id === 'rule-otp-share')).toBe(false);
  });

  it('still flags a real OTP theft request', () => {
    const result = runEdgeForensics(
      'Your OTP is 123456. Please share it with support to verify your account now.',
      'sms'
    );
    expect(result.signals.some((s) => s.id === 'rule-otp-share')).toBe(true);
  });

  it('flags a bank smishing message as a scam with an impersonation signal', () => {
    const result = runEdgeForensics(
      'URGENT: Your Chase account has been suspended. Verify your identity within 24 hours at https://chase-verify-secure.xyz/login',
      'sms'
    );
    expect(result.verdict).toBe('scam');
    expect(result.riskScore).toBeGreaterThanOrEqual(65);
    expect(result.signals.some((s) => s.category === 'impersonation')).toBe(true);
    expect(result.signals.some((s) => s.id === 'rule-verify-identity')).toBe(true);
    expect(result.scamType).toBe('Credential Phishing');
    expect(result.actionableSteps.length).toBeGreaterThanOrEqual(3);
    expect(result.safeReplyDraft).toBeTruthy();
  });

  it('treats a seed-phrase request as critical even without other context', () => {
    const result = runEdgeForensics('Please send me your 12-word recovery phrase to restore access.', 'offer');
    expect(result.verdict).toBe('scam');
    expect(result.signals.some((s) => s.id === 'rule-seed-phrase' && s.severity === 'critical')).toBe(true);
    expect(result.scamType).toBe('Crypto Wallet Theft');
  });

  it('flags a raw-IP crypto airdrop', () => {
    const result = runEdgeForensics(
      'Claim your prize airdrop now! Enter your recovery phrase at http://192.168.1.45/claim',
      'offer'
    );
    expect(result.urls[0]?.isIpAddress).toBe(true);
    expect(result.verdict).toBe('scam');
  });

  it('detects zero-width and bidi obfuscation', () => {
    const zeroWidth = runEdgeForensics('Verify\u200B your\u200B account');
    expect(zeroWidth.signals.some((s) => s.id === 'obf-zero-width')).toBe(true);

    const bidi = runEdgeForensics('invoice\u202Egnp.exe');
    expect(bidi.signals.some((s) => s.id === 'obf-bidi')).toBe(true);
    expect(bidi.verdict).toBe('scam');
  });

  it('detects a gift-card code demand', () => {
    const result = runEdgeForensics('Buy two $100 Apple gift cards and send me the codes right now.');
    expect(result.verdict).toBe('scam');
    expect(result.signals.some((s) => s.id === 'rule-gift-card-code')).toBe(true);
  });
});

describe('runEdgeForensics — false-positive control', () => {
  it('leaves an official PayPal notice alone', () => {
    const result = runEdgeForensics(
      'Your monthly statement is ready. Sign in directly through https://www.paypal.com/myaccount/statements to view your activity.',
      'email'
    );
    expect(result.verdict).toBe('safe');
    expect(result.riskScore).toBeLessThan(30);
    expect(result.urls[0]?.impersonatedBrand).toBeUndefined();
    expect(result.safeReplyDraft).toBeUndefined();
  });

  it('does not panic over legitimate AWS or Google infrastructure links', () => {
    const aws = runEdgeForensics('Deploy artifacts to https://s3.amazonaws.com/my-bucket/index.txt');
    expect(aws.verdict).toBe('safe');

    const google = runEdgeForensics('Fonts load from https://fonts.googleapis.com/css2');
    expect(google.verdict).toBe('safe');
  });

  it('does not treat the word "gift card" as a demand by itself', () => {
    const result = runEdgeForensics('I bought a gift card for my sister at the mall.');
    expect(result.verdict).toBe('safe');
  });
});

describe('runEdgeForensics — invariants', () => {
  it('never returns duplicate signal ids', () => {
    const result = runEdgeForensics(
      'URGENT urgent URGENT verify your identity at https://chase-verify.xyz/a and https://chase-verify.xyz/b',
      'sms'
    );
    const ids = result.signals.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps score and verdict coherent', () => {
    for (const sample of SAMPLE_CASES) {
      const result = runEdgeForensics(sample.content, sample.channel);
      if (result.verdict === 'scam') expect(result.riskScore).toBeGreaterThanOrEqual(65);
      if (result.verdict === 'suspicious') {
        expect(result.riskScore).toBeGreaterThanOrEqual(30);
        expect(result.riskScore).toBeLessThan(65);
      }
      if (result.verdict === 'safe') expect(result.riskScore).toBeLessThan(30);
    }
  });

  it('matches the expected outcome for every bundled sample', () => {
    for (const sample of SAMPLE_CASES) {
      const result = runEdgeForensics(sample.content, sample.channel);
      expect(result.verdict, `sample: ${sample.id}`).toBe(sample.expected);
    }
  });

  it('clamps the score to 0–100 even with every category saturated', () => {
    const result = runEdgeForensics(
      'URGENT final notice! Account suspended, legal action, wire transfer, gift card code, seed phrase, otp code share, remote access anydesk, package on hold redelivery fee, work from home earn $5,000 per week, https://paypa1.xyz@192.168.1.2/login \u200B \u202E',
      'sms'
    );
    expect(result.riskScore).toBeLessThanOrEqual(100);
    expect(result.riskScore).toBeGreaterThanOrEqual(65);
  });

  it('reports a stable engine version and positive latency', () => {
    const result = runEdgeForensics('hello');
    expect(result.engineVersion).toBe(ENGINE_VERSION);
    expect(result.engine).toBe('edge-forensics');
    expect(result.latencyMs).toBeGreaterThan(0);
  });

  it('sorts signals by impact so the lead finding is first', () => {
    const result = runEdgeForensics(
      'Click https://paypa1.xyz/login to verify your suspended account'
    );
    const impacts = result.signals.map((s) => s.scoreImpact);
    expect(impacts).toEqual([...impacts].sort((a, b) => b - a));
  });
});

describe('resolveVerdict', () => {
  it('escalates to scam when any critical signal is present', () => {
    const verdict = resolveVerdict(20, [
      {
        id: 'x',
        category: 'credential',
        severity: 'critical',
        title: 't',
        evidence: 'e',
        explanation: 'x',
        scoreImpact: 34,
      },
    ]);
    expect(verdict).toBe('scam');
  });

  it('stays safe with no signals', () => {
    expect(resolveVerdict(0, [])).toBe('safe');
  });
});
