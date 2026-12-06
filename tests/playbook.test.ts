import { describe, expect, it } from 'vitest';
import { fingerprintAttack, STAGE_ORDER } from '../src/lib/playbook';
import type { ExtractedUrl, ForensicSignal } from '../src/types/scam';

function signal(
  id: string,
  category: ForensicSignal['category'],
  scoreImpact: number,
  severity: ForensicSignal['severity'] = 'medium'
): ForensicSignal {
  return {
    id,
    category,
    severity,
    title: id,
    evidence: 'evidence',
    explanation: 'explanation',
    scoreImpact,
  };
}

function url(overrides: Partial<ExtractedUrl> = {}): ExtractedUrl {
  return {
    raw: 'https://example.com',
    hostname: 'example.com',
    registrableDomain: 'example.com',
    tld: 'com',
    isIpAddress: false,
    isPunycode: false,
    isShortener: false,
    suspiciousTld: false,
    hasCredentialMask: false,
    isInsecure: false,
    hasExplicitPort: false,
    ...overrides,
  };
}

describe('fingerprintAttack', () => {
  it('returns an empty playbook when nothing matched', () => {
    const playbook = fingerprintAttack([], []);
    expect(playbook.tactics).toHaveLength(0);
    expect(playbook.furthestStage).toBeNull();
    expect(playbook.name).toBe('No recognisable playbook');
    expect(playbook.stages.every((stage) => !stage.active)).toBe(true);
  });

  it('maps rule signals onto the tactics they represent', () => {
    const playbook = fingerprintAttack(
      [
        signal('rule-otp-share', 'credential', 30, 'critical'),
        signal('rule-deadline', 'urgency', 14),
      ],
      []
    );

    const ids = playbook.tactics.map((tactic) => tactic.id);
    expect(ids).toContain('credential-harvest');
    expect(ids).toContain('urgency');
  });

  it('uses URL structure as evidence for the delivery tactic', () => {
    const playbook = fingerprintAttack([], [url({ isShortener: true })]);
    expect(playbook.tactics.map((tactic) => tactic.id)).toContain('obfuscation');
  });

  it('recognises brand impersonation from URL metadata', () => {
    const playbook = fingerprintAttack([], [url({ impersonatedBrand: 'Chase' })]);
    const authority = playbook.tactics.find((tactic) => tactic.id === 'authority');
    expect(authority).toBeDefined();
    expect(authority?.stage).toBe('trust');
  });

  it('orders tactics by weight so the strongest lever leads', () => {
    const playbook = fingerprintAttack(
      [
        signal('rule-deadline', 'urgency', 5),
        signal('rule-gift-card-code', 'financial', 40, 'critical'),
      ],
      []
    );
    expect(playbook.tactics[0]?.id).toBe('payment-reroute');
    expect(playbook.name).toContain('Payment');
  });

  it('reports the furthest kill-chain stage reached', () => {
    const playbook = fingerprintAttack(
      [
        signal('rule-prize-lure', 'financial', 12),
        signal('rule-otp-share', 'credential', 30, 'critical'),
      ],
      []
    );
    expect(playbook.furthestStage).toBe('extraction');
    expect(playbook.stages.find((stage) => stage.id === 'extraction')?.active).toBe(true);
  });

  it('keeps stages in the canonical order with accurate counts', () => {
    const playbook = fingerprintAttack(
      [
        signal('rule-deadline', 'urgency', 14),
        signal('rule-account-threat', 'urgency', 12),
        signal('rule-otp-share', 'credential', 30, 'critical'),
      ],
      []
    );
    expect(playbook.stages.map((stage) => stage.id)).toEqual(STAGE_ORDER);
    const pressure = playbook.stages.find((stage) => stage.id === 'pressure');
    expect(pressure?.count).toBeGreaterThanOrEqual(1);
    expect(playbook.stages.find((stage) => stage.id === 'hook')?.active).toBe(false);
  });

  it('captures the exact signal ids behind each tactic', () => {
    const playbook = fingerprintAttack([signal('rule-otp-share', 'credential', 30, 'critical')], []);
    const tactic = playbook.tactics.find((item) => item.id === 'credential-harvest');
    expect(tactic?.signalIds).toContain('rule-otp-share');
    expect(tactic?.counter).toMatch(/credential/i);
  });
});
