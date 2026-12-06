import type { HealthResponse } from '../../src/types/scam';
import { ENGINE_VERSION } from '../../src/lib/forensics';
import { brandCount } from '../../src/lib/brands';
import { patternCount } from '../../src/lib/patterns';
import { MODEL_INFO } from '../../src/lib/classifier';

interface Env {
  RATE_LIMIT_PER_MINUTE?: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const payload: HealthResponse = {
    status: 'ok',
    service: 'unscam-edge',
    engineVersion: ENGINE_VERSION,
    aiConfigured: false,
    model: `frozen-distilled-${MODEL_INFO.version}`,
    guardCount: brandCount(),
    patternCount: patternCount(),
    distilledModel: {
      version: MODEL_INFO.version,
      examples: MODEL_INFO.examples,
      parameters: MODEL_INFO.parameters,
      holdoutAccuracy: MODEL_INFO.holdoutAccuracy,
      holdoutF1: MODEL_INFO.holdoutF1,
      licence: MODEL_INFO.licence,
      sha256: MODEL_INFO.sha256,
    },
    datasetExamples: MODEL_INFO.examples,
    rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE) || 60,
  };

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
};
