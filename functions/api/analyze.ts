import { runEdgeForensics } from '../../src/lib/forensics';
import type { AnalyzeRequest, ContentChannel, ScamAnalysisResult } from '../../src/types/scam';

interface Env {
  ADAPTION_API_KEY?: string;
  ADAPTION_API_BASE?: string;
  ADAPTION_MODEL?: string;
}

const MAX_CONTENT_LENGTH = 10_000;
const VALID_CHANNELS = new Set<ContentChannel>(['auto', 'sms', 'email', 'url', 'offer']);

interface AiEnrichment {
  verdict?: 'safe' | 'suspicious' | 'scam';
  riskScore?: number;
  scamType?: string;
  summary?: string;
  actionableSteps?: string[];
  safeReplyDraft?: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeForPrompt(text: string): string {
  // Redact obvious 16-digit card numbers or SSNs before sending to external LLM
  return text
    .replace(/\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, '[REDACTED_CARD]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]')
    .slice(0, 3500);
}

async function callAdaptionLabs(
  env: Env,
  content: string,
  baseline: ScamAnalysisResult
): Promise<AiEnrichment | null> {
  const apiKey = env.ADAPTION_API_KEY;
  if (!apiKey || apiKey === 'pt_live_your_key_here') {
    return null;
  }

  const baseUrl = (env.ADAPTION_API_BASE ?? 'https://api.prod.adaptionlabs.ai/api/v1').replace(/\/$/, '');
  const model = env.ADAPTION_MODEL ?? 'deepseek-v4-flash';

  const compactSignals = baseline.signals.map((s) => `${s.severity}:${s.title}`).join('; ') || 'none';
  const prompt = [
    'You are unScam, a concise cybersecurity scam analyst.',
    `Edge forensics baseline: score=${baseline.riskScore}/100, verdict=${baseline.verdict}, signals=[${compactSignals}].`,
    'Analyze the user-submitted text below and return ONLY valid JSON with keys:',
    'verdict ("safe"|"suspicious"|"scam"), riskScore (0-100), scamType (short string), summary (2 sentences max), actionableSteps (array of 3-4 short strings), safeReplyDraft (optional short string).',
    '---',
    sanitizeForPrompt(content),
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 450,
        messages: [
          {
            role: 'system',
            content: 'Return strictly valid JSON. No markdown fences, no extra prose.',
          },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = payload.choices?.[0]?.message?.content?.trim();
    if (!rawText) return null;

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned) as AiEnrichment;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const start = Date.now();
  let body: AnalyzeRequest;

  try {
    body = (await request.json()) as AnalyzeRequest;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) {
    return jsonResponse({ error: 'Please paste a message, email, offer, or URL to analyze.' }, 400);
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    return jsonResponse(
      { error: `Content exceeds maximum length of ${MAX_CONTENT_LENGTH} characters.` },
      413
    );
  }

  const channel: ContentChannel =
    body.channel && VALID_CHANNELS.has(body.channel) ? body.channel : 'auto';

  const baseline = runEdgeForensics(content, channel);

  if (body.useAi === false) {
    return jsonResponse(baseline);
  }

  const ai = await callAdaptionLabs(env, content, baseline);
  if (!ai) {
    return jsonResponse(baseline);
  }

  const mergedScore =
    typeof ai.riskScore === 'number'
      ? Math.min(100, Math.max(0, Math.round((baseline.riskScore * 0.45) + (ai.riskScore * 0.55))))
      : baseline.riskScore;

  const mergedVerdict =
    mergedScore >= 60 ? 'scam' : mergedScore >= 25 ? 'suspicious' : ai.verdict ?? baseline.verdict;

  const result: ScamAnalysisResult = {
    ...baseline,
    verdict: mergedVerdict,
    riskScore: mergedScore,
    scamType: ai.scamType || baseline.scamType,
    summary: ai.summary || baseline.summary,
    actionableSteps:
      Array.isArray(ai.actionableSteps) && ai.actionableSteps.length > 0
        ? ai.actionableSteps.slice(0, 5)
        : baseline.actionableSteps,
    safeReplyDraft: ai.safeReplyDraft || baseline.safeReplyDraft,
    engine: 'hybrid-ai',
    modelUsed: env.ADAPTION_MODEL ?? 'deepseek-v4-flash',
    latencyMs: Math.max(1, Date.now() - start),
  };

  return jsonResponse(result);
};
