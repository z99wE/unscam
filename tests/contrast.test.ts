import { describe, expect, it } from 'vitest';

/**
 * WCAG 2.1 contrast maths, so the palette cannot quietly drift below AA.
 * Values mirror `src/styles/tokens.css`; the test fails if they regress.
 */

const TOKENS = {
  navy: '#000b50',
  cobalt: '#1d6ae5',
  cobaltDark: '#1658c4',
  gold: '#ffc729',
  cream: '#f9f0e2',
  white: '#ffffff',
  inkDark: '#212121',
  inkMuted: '#5c5c5c',
  riskSafe: '#0f7b4c',
  riskSuspicious: '#8a4f00',
  riskScam: '#b42318',
} as const;

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

const AA_NORMAL = 4.5;
const AA_LARGE = 3;

describe('WCAG AA contrast', () => {
  it('keeps body and heading ink legible on cream', () => {
    expect(contrast(TOKENS.inkDark, TOKENS.cream)).toBeGreaterThanOrEqual(7);
    expect(contrast(TOKENS.inkMuted, TOKENS.cream)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('keeps white text legible on the navy surface', () => {
    expect(contrast(TOKENS.white, TOKENS.navy)).toBeGreaterThanOrEqual(7);
  });

  it('keeps navy text legible on gold callouts', () => {
    expect(contrast(TOKENS.navy, TOKENS.gold)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('keeps links legible on cream', () => {
    // Plain cobalt is a fill/brand colour; text links use the darker step so
    // they still pass AA on the cream page background.
    expect(contrast(TOKENS.cobaltDark, TOKENS.cream)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('keeps white text legible on the cobalt button', () => {
    expect(contrast(TOKENS.white, TOKENS.cobalt)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('keeps verdict colours legible on white cards', () => {
    expect(contrast(TOKENS.riskSafe, TOKENS.white)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(contrast(TOKENS.riskSuspicious, TOKENS.white)).toBeGreaterThanOrEqual(AA_NORMAL);
    expect(contrast(TOKENS.riskScam, TOKENS.white)).toBeGreaterThanOrEqual(AA_NORMAL);
  });

  it('keeps large display text above the large-text threshold', () => {
    expect(contrast(TOKENS.cobalt, TOKENS.white)).toBeGreaterThanOrEqual(AA_LARGE);
  });
});
