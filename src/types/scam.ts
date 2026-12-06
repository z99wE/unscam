export type ContentChannel = 'auto' | 'sms' | 'email' | 'url' | 'offer';

export type RiskVerdict = 'safe' | 'suspicious' | 'scam';

export type SignalSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface ForensicSignal {
  id: string;
  category: 'url' | 'impersonation' | 'urgency' | 'financial' | 'credential' | 'obfuscation';
  severity: SignalSeverity;
  title: string;
  evidence: string;
  explanation: string;
  scoreImpact: number;
}

export interface ExtractedUrl {
  raw: string;
  hostname: string;
  isIpAddress: boolean;
  isPunycode: boolean;
  isShortener: boolean;
  suspiciousTld: boolean;
  hasCredentialMask: boolean;
  impersonatedBrand?: string;
}

export interface ScamAnalysisResult {
  verdict: RiskVerdict;
  riskScore: number;
  confidence: 'high' | 'medium' | 'low';
  scamType: string;
  summary: string;
  signals: ForensicSignal[];
  urls: ExtractedUrl[];
  actionableSteps: string[];
  safeReplyDraft?: string;
  engine: 'hybrid-ai' | 'edge-forensics';
  modelUsed?: string;
  latencyMs: number;
}

export interface AnalyzeRequest {
  content: string;
  channel?: ContentChannel;
  useAi?: boolean;
}
