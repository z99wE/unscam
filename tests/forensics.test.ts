import { describe, expect, it } from 'vitest';
import { extractAndAnalyzeUrls, runEdgeForensics } from '../src/lib/forensics';

describe('unScam Edge Forensics', () => {
  it('flags brand impersonation + urgency + credential harvesting as scam', () => {
    const res = runEdgeForensics(
      'URGENT: Your Chase account has been suspended. Verify your identity within 24 hours at https://chase-verify-secure.xyz/login',
      'sms'
    );
    expect(res.verdict).toBe('scam');
    expect(res.riskScore).toBeGreaterThanOrEqual(60);
    expect(res.signals.some((s) => s.category === 'impersonation')).toBe(true);
    expect(res.signals.some((s) => s.category === 'urgency')).toBe(true);
    expect(res.actionableSteps.length).toBeGreaterThan(0);
  });

  it('flags crypto seed-phrase trap and raw IP URL as critical scam', () => {
    const res = runEdgeForensics(
      'Claim your prize airdrop! Enter your 12-word recovery phrase at http://192.168.1.45/claim',
      'offer'
    );
    expect(res.verdict).toBe('scam');
    expect(res.urls[0]?.isIpAddress).toBe(true);
    expect(res.signals.some((s) => s.severity === 'critical')).toBe(true);
  });

  it('marks legitimate official PayPal link without scam triggers as safe', () => {
    const res = runEdgeForensics(
      'Your monthly statement is ready at https://www.paypal.com/myaccount/statements',
      'email'
    );
    expect(res.verdict).toBe('safe');
    expect(res.riskScore).toBeLessThan(25);
    expect(res.urls[0]?.impersonatedBrand).toBeUndefined();
  });

  it('detects punycode and @ credential masking in URLs', () => {
    const urls = extractAndAnalyzeUrls(
      'Check https://paypal.com@xn--pple-43d.com/login'
    );
    expect(urls).toHaveLength(1);
    expect(urls[0]?.hasCredentialMask).toBe(true);
    expect(urls[0]?.isPunycode).toBe(true);
  });

  it('detects zero-width obfuscation characters', () => {
    const res = runEdgeForensics('Verify\u200B your\u200B account');
    expect(res.signals.some((s) => s.id === 'obf-zero-width')).toBe(true);
  });
});
