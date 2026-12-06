import type { RiskVerdict, ScamAnalysisResult, SignalSeverity } from '../types/scam';

export function verdictLabel(verdict: RiskVerdict): string {
  if (verdict === 'scam') return 'Very likely a scam';
  if (verdict === 'suspicious') return 'Suspicious';
  return 'No obvious scam signals';
}

export function verdictShort(verdict: RiskVerdict): string {
  if (verdict === 'scam') return 'Scam';
  if (verdict === 'suspicious') return 'Suspicious';
  return 'Safe';
}

export function severityLabel(severity: SignalSeverity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

export function confidenceLabel(confidence: ScamAnalysisResult['confidence']): string {
  if (confidence === 'high') return 'High confidence';
  if (confidence === 'medium') return 'Medium confidence';
  return 'Low confidence';
}

export function engineLabel(result: ScamAnalysisResult): string {
  if (result.engine === 'hybrid-ai') {
    return `Edge + AI${result.modelUsed ? ` (${result.modelUsed})` : ''}`;
  }
  return 'Edge forensics only';
}

/**
 * Plain-text report the user can paste into a group chat, a support ticket,
 * or a police report. Deliberately avoids markdown so it survives anywhere.
 */
export function buildReport(result: ScamAnalysisResult, original: string): string {
  const lines: string[] = [
    'unScam — Scam Risk Report',
    '=========================',
    `Verdict: ${verdictLabel(result.verdict)} (${result.riskScore}/100)`,
    `Type: ${result.scamType}`,
    `Confidence: ${confidenceLabel(result.confidence)}`,
    `Engine: ${engineLabel(result)}`,
    '',
    'Summary',
    result.summary,
    '',
  ];

  if (result.stages && result.stages.length > 0) {
    lines.push('How this was checked');
    for (const stage of result.stages) {
      lines.push(`- ${stage.label}: ${stage.ran ? `${stage.ms} ms` : 'skipped'} — ${stage.note}`);
    }
    lines.push('');
  }

  if (result.signals.length > 0) {
    lines.push('Red flags');
    for (const signal of result.signals) {
      lines.push(
        `- [${signal.severity.toUpperCase()}] ${signal.title} — ${signal.explanation}`,
        `  Evidence: ${signal.evidence}`
      );
    }
    lines.push('');
  }

  if (result.urls.length > 0) {
    lines.push('Links inspected');
    for (const url of result.urls) {
      const flags = [
        url.impersonatedBrand ? `imitates ${url.impersonatedBrand}` : null,
        url.isIpAddress ? 'raw IP' : null,
        url.isPunycode ? 'punycode' : null,
        url.hasCredentialMask ? 'hidden credentials' : null,
        url.isShortener ? 'shortened' : null,
        url.isInsecure ? 'no TLS' : null,
      ].filter((flag): flag is string => Boolean(flag));
      lines.push(`- ${url.hostname}${flags.length > 0 ? ` (${flags.join(', ')})` : ''}`);
    }
    lines.push('');
  }

  if (result.actionableSteps.length > 0) {
    lines.push('What to do');
    result.actionableSteps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
    lines.push('');
  }

  if (result.safeReplyDraft) {
    lines.push('Safe reply', `“${result.safeReplyDraft}”`, '');
  }

  lines.push('Submitted message (first 400 characters)');
  lines.push(original.slice(0, 400) + (original.length > 400 ? '…' : ''));

  return lines.join('\n');
}

export function relativeTime(timestamp: number): string {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} h ago`;
}
