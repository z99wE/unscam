import { describe, expect, it } from 'vitest';
import { DISTILLED_MODEL, MODEL_INFO, classifyText } from '../src/lib/classifier';

const SCAM_SAMPLES = [
  'URGENT: your Chase account is locked. Verify your identity within 24 hours or it will be permanently suspended.',
  'Congratulations! You won a $1,000 gift card. Send the code to claim your prize now.',
  'This is Microsoft support. Install AnyDesk so we can refund the virus charge on your computer.',
  'Your parcel is held at customs. Pay the redelivery fee here to release it today.',
  'I am a soldier stationed overseas. Send me Bitcoin so I can come home to you.',
];

const LEGITIMATE_SAMPLES = [
  'Your Amazon order has shipped and will arrive on Thursday. Track it in the app.',
  'Sofia: are we still meeting for coffee at 10 tomorrow?',
  'Your monthly statement is ready. Sign in to your account to view it.',
  'The library will be closed on Monday for the public holiday.',
  'Thanks for your application. We will be in touch within five working days.',
];

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('distilled model integrity', () => {
  it('ships a checksum that matches the weights', async () => {
    const { modelSha256, ...rest } = DISTILLED_MODEL;
    const recomputed = await sha256Hex(JSON.stringify(rest));
    expect(recomputed).toBe(modelSha256);
  });

  it('publishes honest, internally consistent holdout metrics', () => {
    const { holdout, corpus } = DISTILLED_MODEL;
    expect(holdout.examples).toBe(
      holdout.truePositive + holdout.trueNegative + holdout.falsePositive + holdout.falseNegative
    );
    expect(corpus.examples).toBe(corpus.scam + corpus.legitimate);
    expect(holdout.accuracy).toBeGreaterThanOrEqual(0.9);
    expect(holdout.f1).toBeGreaterThanOrEqual(0.85);
  });

  it('exposes compact metadata for the UI without the weights', () => {
    expect(MODEL_INFO.parameters).toBe(DISTILLED_MODEL.weights.length);
    expect(MODEL_INFO.parameters).toBeLessThanOrEqual(4096);
    expect(MODEL_INFO.sha256).toBe(DISTILLED_MODEL.modelSha256);
  });
});

describe('classifyText', () => {
  it('is deterministic', () => {
    const first = classifyText('Pay the redelivery fee to release your parcel.');
    const second = classifyText('Pay the redelivery fee to release your parcel.');
    expect(first).toEqual(second);
  });

  it('returns a finite probability in range for every input', () => {
    for (const text of ['', '   ', '🙂🙂🙂', 'a'.repeat(20_000), '\u0000\u202E']) {
      const prediction = classifyText(text);
      expect(Number.isFinite(prediction.scamProbability)).toBe(true);
      expect(prediction.scamProbability).toBeGreaterThanOrEqual(0);
      expect(prediction.scamProbability).toBeLessThanOrEqual(1);
      expect(prediction.modelScore).toBeGreaterThanOrEqual(0);
      expect(prediction.modelScore).toBeLessThanOrEqual(100);
    }
  });

  it('scores known scams above known legitimate messages', () => {
    const average = (samples: string[]) =>
      samples.reduce((sum, sample) => sum + classifyText(sample).scamProbability, 0) / samples.length;

    expect(average(SCAM_SAMPLES)).toBeGreaterThan(average(LEGITIMATE_SAMPLES) + 0.25);
  });

  it('reports a model version the UI can display', () => {
    expect(classifyText('hello').modelVersion).toBe(DISTILLED_MODEL.version);
  });
});
