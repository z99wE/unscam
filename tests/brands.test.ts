import { describe, expect, it } from 'vitest';
import { detectImpersonation, brandCount } from '../src/lib/brands';

describe('detectImpersonation', () => {
  it('accepts official domains and their subdomains', () => {
    expect(detectImpersonation('paypal.com')).toBeUndefined();
    expect(detectImpersonation('www.paypal.com')).toBeUndefined();
    expect(detectImpersonation('login.accounts.google.com')).toBeUndefined();
    expect(detectImpersonation('chase.com')).toBeUndefined();
  });

  it('does not flag shared cloud infrastructure', () => {
    expect(detectImpersonation('s3.amazonaws.com')).toBeUndefined();
    expect(detectImpersonation('bucket.s3.amazonaws.com')).toBeUndefined();
    expect(detectImpersonation('storage.googleapis.com')).toBeUndefined();
  });

  it('detects a homoglyph domain', () => {
    const match = detectImpersonation('xn--pple-43d.com');
    expect(match?.brand).toBe('Apple');
    expect(match?.kind).toBe('homoglyph');
  });

  it('detects a leetspeak typosquat', () => {
    const match = detectImpersonation('paypa1.com');
    expect(match?.brand).toBe('PayPal');
    expect(match?.kind).toBe('homoglyph');
  });

  it('detects a single-character typo', () => {
    const match = detectImpersonation('microsofl.com');
    expect(match?.brand).toBe('Microsoft');
    expect(match?.kind).toBe('typosquat');
  });

  it('detects a brand name inside a subdomain of an unrelated domain', () => {
    const match = detectImpersonation('paypal.com.secure-login.xyz');
    expect(match?.brand).toBe('PayPal');
    expect(match?.kind).toBe('brand-in-subdomain');
  });

  it('detects a brand plus lure word on an unrelated domain', () => {
    const match = detectImpersonation('chase-verify-secure.xyz');
    expect(match?.brand).toBe('Chase');
    expect(match?.kind).toBe('brand-with-lure');
  });

  it('does not flag a domain that merely contains a brand as a substring', () => {
    // "chaser" contains "chase" but has no lure word.
    expect(detectImpersonation('chaser-app.com')).toBeUndefined();
  });

  it('exposes the guard count used by the UI', () => {
    expect(brandCount()).toBeGreaterThanOrEqual(20);
  });
});
