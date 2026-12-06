import { describe, expect, it } from 'vitest';
import { describeRedactions, redactSensitive } from '../src/lib/redact';

describe('redactSensitive', () => {
  it('redacts a Luhn-valid card number but keeps an invalid one', () => {
    const valid = redactSensitive('card 4242 4242 4242 4242 please');
    expect(valid.text).toContain('[REDACTED_CARD]');
    expect(valid.text).not.toContain('4242 4242');
    expect(valid.counts.cards).toBe(1);

    const invalid = redactSensitive('order 1234 5678 9012 3456 shipped');
    expect(invalid.text).toContain('1234 5678 9012 3456');
    expect(invalid.counts.cards).toBe(0);
  });

  it('redacts US SSNs', () => {
    const result = redactSensitive('ssn 123-45-6789');
    expect(result.text).toContain('[REDACTED_ID]');
    expect(result.counts.governmentIds).toBe(1);
  });

  it('redacts emails and phone numbers', () => {
    const result = redactSensitive('mail jane.doe@example.com or call +1 (415) 555-0132');
    expect(result.text).toContain('[REDACTED_EMAIL]');
    expect(result.text).toContain('[REDACTED_PHONE]');
    expect(result.counts.emails).toBe(1);
    expect(result.counts.phones).toBe(1);
  });

  it('redacts credentials embedded in a URL', () => {
    const result = redactSensitive('see https://admin:hunter2@evil.example/login now');
    expect(result.text).toContain('[REDACTED_LOGIN]@');
    expect(result.text).not.toContain('hunter2');
    expect(result.counts.urlCredentials).toBe(1);
  });

  it('redacts crypto wallet addresses', () => {
    const result = redactSensitive('send to 0x52908400098527886E0F7030069857D2E4169EE7');
    expect(result.text).toContain('[REDACTED_WALLET]');
    expect(result.counts.wallets).toBe(1);
  });

  it('leaves ordinary text untouched', () => {
    const input = 'Your parcel is waiting at the depot.';
    const result = redactSensitive(input);
    expect(result.text).toBe(input);
    expect(result.total).toBe(0);
  });

  it('describes what was redacted for the user', () => {
    const result = redactSensitive('jane@example.com 123-45-6789');
    expect(describeRedactions(result.counts)).toBe('1 government ID, 1 email');
  });
});
