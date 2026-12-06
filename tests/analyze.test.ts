import { describe, expect, it } from 'vitest';
import { onRequest } from '../functions/api/analyze';
import type { ScamAnalysisResult } from '../src/types/scam';

interface MockContext {
  request: Request;
  env: Record<string, string>;
  params: Record<string, string>;
  data: Record<string, unknown>;
  next: () => Promise<Response>;
  functionPath: string;
  waitUntil: () => void;
  passThroughOnException: () => void;
}

function context(request: Request, env: Record<string, string> = {}): MockContext {
  return {
    request,
    env,
    params: {},
    data: {},
    next: async () => new Response(null, { status: 404 }),
    functionPath: '/api/analyze',
    waitUntil: () => undefined,
    passThroughOnException: () => undefined,
  };
}

function post(body: unknown): Request {
  return new Request('https://unscam.test/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** PagesFunction's context type is structural; the mock satisfies it at runtime. */
async function invoke(request: Request, env: Record<string, string> = {}) {
  const response = await onRequest(
    context(request, env) as unknown as Parameters<typeof onRequest>[0]
  );
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe('POST /api/analyze', () => {
  it('rejects a non-POST method with JSON 405', async () => {
    const result = await invoke(new Request('https://unscam.test/api/analyze'));
    expect(result.status).toBe(405);
    expect(result.body.error).toMatch(/POST/i);
  });

  it('rejects malformed JSON', async () => {
    const result = await invoke(post('{nope'));
    expect(result.status).toBe(400);
  });

  it('rejects missing and whitespace-only content', async () => {
    expect((await invoke(post({}))).status).toBe(400);
    expect((await invoke(post({ content: '   ' }))).status).toBe(400);
  });

  it('rejects content over the character limit with 413', async () => {
    const result = await invoke(post({ content: 'a'.repeat(10_001) }));
    expect(result.status).toBe(413);
    expect(result.body.error).toMatch(/too long/i);
  });

  it('returns a frozen edge result for a risky message', async () => {
    const result = await invoke(
      post({
        content:
          'URGENT: Your Chase account has been suspended. Verify your identity within 24 hours at https://chase-verify-secure.xyz/login or face permanent lock.',
      })
    );
    expect(result.status).toBe(200);

    const body = result.body as unknown as ScamAnalysisResult;
    expect(body.engine).toBe('edge-forensics');
    expect(body.verdict).toBe('scam');
    expect(body.riskScore).toBeGreaterThanOrEqual(65);
    expect(body.latencyMs).toBeGreaterThan(0);
    expect(body.engineVersion).toBeTruthy();
    expect(Array.isArray(body.signals)).toBe(true);
    expect(body.stages?.map((stage) => stage.id)).toEqual(['screen', 'forensics', 'explain']);
    expect(body.stages?.every((stage) => stage.ran)).toBe(true);
    expect(body.stages?.[2]?.note).toMatch(/frozen on-edge/i);
  });

  it('never calls an external model (independent frozen intelligence)', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    try {
      const result = await invoke(
        post({ content: 'Your parcel is on hold, pay a redelivery fee at https://dhl-redelivery-fee.xyz/pay' }),
        { ADAPTION_API_KEY: 'test-key', AI_ENABLED: 'true' }
      );
      expect(result.status).toBe(200);
      const body = result.body as unknown as ScamAnalysisResult;
      expect(body.engine).toBe('edge-forensics');
      expect(body.verdict).not.toBe('safe');
      expect(calls).toBe(0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('ignores an invalid channel instead of failing', async () => {
    const result = await invoke(post({ content: 'hello there', channel: 'carrier-pigeon' }));
    expect(result.status).toBe(200);
    expect((result.body as unknown as ScamAnalysisResult).verdict).toBe('safe');
  });

  it('never returns 500 for a weird but valid body', async () => {
    const result = await invoke(post({ content: 'x', channel: 42, useAi: 'yes' }));
    expect(result.status).toBe(200);
  });

  it('rejects a cross-origin browser request', async () => {
    const request = new Request('https://unscam.test/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: JSON.stringify({ content: 'hello' }),
    });
    const result = await invoke(request);
    expect(result.status).toBe(403);
  });

  it('accepts a same-origin request', async () => {
    const request = new Request('https://unscam.test/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://unscam.test',
        'Sec-Fetch-Site': 'same-origin',
      },
      body: JSON.stringify({ content: 'hello' }),
    });
    expect((await invoke(request)).status).toBe(200);
  });

  it('rate-limits a single client without touching others', async () => {
    const body = JSON.stringify({ content: 'hello', useAi: false });
    const call = (ip: string) =>
      invoke(
        new Request('https://unscam.test/api/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'cf-connecting-ip': ip,
            Origin: 'https://unscam.test',
          },
          body,
        }),
        { RATE_LIMIT_PER_MINUTE: '1' }
      );

    expect((await call('198.51.100.7')).status).toBe(200);
    const limited = await call('198.51.100.7');
    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatch(/too many/i);
    expect((await call('198.51.100.8')).status).toBe(200);
  });

  it('returns a clear frozen explanation stage for clean messages too', async () => {
    const result = await invoke(post({ content: 'Hi, are we still on for lunch tomorrow at noon?' }));
    expect(result.status).toBe(200);
    const body = result.body as unknown as ScamAnalysisResult;
    expect(body.verdict).toBe('safe');
    expect(body.stages?.[2]?.id).toBe('explain');
    expect(body.stages?.[2]?.ran).toBe(true);
    expect(body.stages?.[2]?.note).toMatch(/frozen/i);
  });
});
