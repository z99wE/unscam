/**
 * Shared contracts between the browser UI, the edge forensics engine and the
 * Cloudflare Pages Function. Keep this file dependency-free so it can be
 * imported from both the Vite bundle and the Worker runtime.
 */

export type ContentChannel = 'auto' | 'sms' | 'email' | 'url' | 'offer';

/** Text and image are deliberately separate pipelines; images never hit the API. */
export type ScanMode = 'text' | 'image';

export type RiskVerdict = 'safe' | 'suspicious' | 'scam';

export type SignalSeverity = 'low' | 'medium' | 'high' | 'critical';

export type SignalCategory =
  | 'obfuscation'
  | 'url'
  | 'impersonation'
  | 'credential'
  | 'financial'
  | 'urgency'
  | 'delivery'
  | 'contact';

export interface ForensicSignal {
  /** Stable, unique id — safe to use as a React key. */
  id: string;
  category: SignalCategory;
  severity: SignalSeverity;
  title: string;
  /** The literal fragment that triggered the signal (already PII-free). */
  evidence: string;
  /** Plain-English explanation of why this matters. */
  explanation: string;
  scoreImpact: number;
  /** One concrete thing the reader should do about this specific signal. */
  advice?: string;
}

export type ImpersonationKind =
  | 'typosquat'
  | 'homoglyph'
  | 'brand-in-subdomain'
  | 'brand-with-lure';

export interface ExtractedUrl {
  raw: string;
  hostname: string;
  registrableDomain: string;
  tld: string;
  isIpAddress: boolean;
  isPunycode: boolean;
  isShortener: boolean;
  suspiciousTld: boolean;
  hasCredentialMask: boolean;
  isInsecure: boolean;
  hasExplicitPort: boolean;
  impersonatedBrand?: string;
  impersonationKind?: ImpersonationKind;
}

/* ------------------------------------------------------------------------- */
/* Attack-playbook layer                                                     */
/* ------------------------------------------------------------------------- */

export type TacticId =
  | 'authority'
  | 'fear'
  | 'urgency'
  | 'isolation'
  | 'credential-harvest'
  | 'payment-reroute'
  | 'too-good'
  | 'obfuscation'
  | 'intimidation';

export type KillChainStage = 'hook' | 'trust' | 'pressure' | 'extraction';

export interface Tactic {
  id: TacticId;
  label: string;
  description: string;
  stage: KillChainStage;
  /** Summed score contribution of the signals that matched. */
  weight: number;
  signalIds: string[];
  /** What breaks this specific lever. */
  counter: string;
}

export interface KillChainStep {
  id: KillChainStage;
  label: string;
  active: boolean;
  count: number;
}

export interface AttackPlaybook {
  name: string;
  tactics: Tactic[];
  stages: KillChainStep[];
  /** How far down the extraction chain the message got. */
  furthestStage: KillChainStage | null;
}

/* ------------------------------------------------------------------------- */
/* Staged analysis                                                           */
/* ------------------------------------------------------------------------- */

export type AnalysisStageId = 'screen' | 'forensics' | 'explain';

export interface AnalysisStage {
  id: AnalysisStageId;
  label: string;
  /** Wall-clock time spent in this stage, in milliseconds (0 when skipped). */
  ms: number;
  /** False when a later, costlier stage was deliberately skipped. */
  ran: boolean;
  note: string;
}

/* ------------------------------------------------------------------------- */
/* Result                                                                    */
/* ------------------------------------------------------------------------- */

export interface ScamAnalysisResult {
  verdict: RiskVerdict;
  /** 0–100 risk score. Higher is riskier. */
  riskScore: number;
  confidence: 'high' | 'medium' | 'low';
  scamType: string;
  summary: string;
  signals: ForensicSignal[];
  urls: ExtractedUrl[];
  actionableSteps: string[];
  safeReplyDraft?: string;
  engine: 'edge-forensics' | 'hybrid-ai';
  modelUsed?: string;
  /** Human-readable note about the AI layer (offline, degraded, skipped…). */
  aiNote?: string;
  latencyMs: number;
  engineVersion: string;
  /** Probability from the committed distilled model, 0–100. */
  modelScore?: number;
  modelConfidence?: 'low' | 'medium' | 'high';
  modelVersion?: string;
  /** Deterministic description of the con's structure, when one was found. */
  playbook?: AttackPlaybook;
  /** What actually ran, in order — quick screen, deep read, explanation. */
  stages?: AnalysisStage[];
}

export interface AnalyzeRequest {
  content: string;
  channel?: ContentChannel;
  useAi?: boolean;
}

export interface AnalyzeError {
  error: string;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  engineVersion: string;
  aiConfigured: boolean;
  model: string;
  guardCount: number;
  patternCount: number;
  distilledModel?: {
    version: string;
    examples: number;
    parameters: number;
    holdoutAccuracy: number;
    holdoutF1: number;
    licence: string;
    sha256: string;
  };
  datasetExamples?: number;
  rateLimitPerMinute?: number;
}
