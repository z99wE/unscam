import type {
  AttackPlaybook,
  ExtractedUrl,
  ForensicSignal,
  KillChainStage,
  Tactic,
  TacticId,
} from '../types/scam';

export type { AttackPlaybook, KillChainStage, KillChainStep, Tactic, TacticId } from '../types/scam';

export const STAGE_ORDER: KillChainStage[] = ['hook', 'trust', 'pressure', 'extraction'];

const STAGE_LABELS: Record<KillChainStage, string> = {
  hook: 'Hook',
  trust: 'Borrowed trust',
  pressure: 'Pressure',
  extraction: 'Extraction',
};

interface TacticRule {
  id: TacticId;
  label: string;
  description: string;
  stage: KillChainStage;
  counter: string;
  ruleIds: string[];
  categories?: ForensicSignal['category'][];
  urlCheck?: (urls: ExtractedUrl[]) => boolean;
}

const TACTIC_RULES: TacticRule[] = [
  {
    id: 'authority',
    label: 'Borrowed authority',
    description:
      'A trusted name — bank, courier, government, employer or tech brand — is worn like a uniform so you stop questioning the request.',
    stage: 'trust',
    counter: 'Judge the request by how you were reached, not by the logo in the message.',
    ruleIds: ['authority-impersonation', 'tech-support'],
    categories: ['impersonation'],
    urlCheck: (urls) => urls.some((url) => Boolean(url.impersonatedBrand)),
  },
  {
    id: 'fear',
    label: 'Manufactured fear',
    description:
      'A threat of loss — suspended account, stolen money, arrest, deleted files — narrows attention to the threat instead of the sender.',
    stage: 'pressure',
    counter: 'Nothing is truly urgent until you have verified it through a channel you chose.',
    ruleIds: ['account-threat', 'security-alert', 'legal-threat'],
    categories: ['urgency'],
  },
  {
    id: 'urgency',
    label: 'Countdown pressure',
    description:
      'A deadline turns a decision into a reflex. Real institutions give you days; cons give you minutes.',
    stage: 'pressure',
    counter: 'Wait. A genuine deadline survives a ten-minute pause and a phone call.',
    ruleIds: ['deadline'],
  },
  {
    id: 'isolation',
    label: 'Isolation',
    description:
      'You are pushed away from the person who would spot the scam: secrecy, a private channel, or a callback number supplied by the sender.',
    stage: 'pressure',
    counter: 'Tell someone you trust before acting. Secrecy is not a normal business requirement.',
    ruleIds: ['secrecy', 'off-platform', 'callback-number'],
  },
  {
    id: 'intimidation',
    label: 'Technical intimidation',
    description:
      'Threats of arrest or infection are paired with a technical instruction — install this, call this, keep the line open.',
    stage: 'pressure',
    counter: 'Hang up. Real support never needs remote control of your device to give you a refund.',
    ruleIds: ['legal-threat', 'remote-access'],
  },
  {
    id: 'credential-harvest',
    label: 'Credential harvest',
    description:
      'The goal is a password, one-time code, seed phrase or identity document — the keys that let the attacker become you.',
    stage: 'extraction',
    counter: 'Never type a credential into a page you reached from a message.',
    ruleIds: [
      'verify-identity',
      'seed-phrase',
      'otp-share',
      'password-request',
      'password-reset-lure',
      'ssn-request',
      'security-question',
    ],
    categories: ['credential'],
    urlCheck: (urls) => urls.some((url) => url.hasCredentialMask || url.isPunycode),
  },
  {
    id: 'payment-reroute',
    label: 'Payment reroute',
    description:
      'Money is moved to a method that cannot be reversed — gift cards, wire, crypto, or a “refundable” fee paid before anything is returned.',
    stage: 'extraction',
    counter: 'No legitimate refund, prize or employer ever requires you to pay first.',
    ruleIds: [
      'gift-card-code',
      'gift-card-buy',
      'irreversible-payment',
      'advance-fee',
      'overpayment',
      'fake-check',
    ],
    categories: ['financial'],
  },
  {
    id: 'too-good',
    label: 'Too good to be true',
    description:
      'A prize, guaranteed return or effortless income is the bait; the cost appears only after you have committed.',
    stage: 'hook',
    counter: 'If the upside is guaranteed and the ask is urgent, the offer is the product.',
    ruleIds: ['prize-lure', 'guaranteed-return', 'investment-pitch', 'too-good-job'],
  },
  {
    id: 'obfuscation',
    label: 'Delivery trickery',
    description:
      'Lookalike domains, punycode, raw IPs, shorteners or hidden characters are used to get the payload past your eyes and filters.',
    stage: 'hook',
    counter: 'Read the domain after the last dot, never the part before it.',
    ruleIds: [],
    categories: ['obfuscation'],
    urlCheck: (urls) =>
      urls.some(
        (url) =>
          url.isIpAddress ||
          url.isShortener ||
          url.suspiciousTld ||
          url.isPunycode ||
          url.hasCredentialMask
      ),
  },
];

function ruleIdOf(signal: ForensicSignal): string {
  return signal.id.startsWith('rule-') ? signal.id.slice('rule-'.length) : signal.id;
}

/**
 * Match tactics against the evidence. Weight is the sum of the matched
 * signals' score impact, so the strongest levers surface first.
 */
export function fingerprintAttack(
  signals: ForensicSignal[],
  urls: ExtractedUrl[]
): AttackPlaybook {
  const tactics: Tactic[] = [];

  for (const rule of TACTIC_RULES) {
    const matched = signals.filter((signal) => {
      const id = ruleIdOf(signal);
      if (rule.ruleIds.includes(id)) return true;
      if (rule.categories?.includes(signal.category)) return true;
      return false;
    });
    const urlHit = rule.urlCheck ? rule.urlCheck(urls) : false;
    if (matched.length === 0 && !urlHit) continue;

    const weight = matched.reduce((sum, signal) => sum + signal.scoreImpact, 0) + (urlHit ? 8 : 0);
    tactics.push({
      id: rule.id,
      label: rule.label,
      description: rule.description,
      stage: rule.stage,
      weight,
      signalIds: matched.map((signal) => signal.id),
      counter: rule.counter,
    });
  }

  tactics.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
  });

  const stages = STAGE_ORDER.map((id) => {
    const inStage = tactics.filter((tactic) => tactic.stage === id);
    return { id, label: STAGE_LABELS[id], active: inStage.length > 0, count: inStage.length };
  });

  const activeStages = stages.filter((stage) => stage.active);
  const furthestStage = activeStages.length > 0 ? activeStages[activeStages.length - 1]?.id ?? null : null;
  const lead = tactics[0]?.id;

  const names: Record<TacticId, string> = {
    authority: 'Brand-impersonation playbook',
    fear: 'Fear-and-deadline playbook',
    urgency: 'Countdown playbook',
    isolation: 'Isolation playbook',
    intimidation: 'Tech-intimidation playbook',
    'credential-harvest': 'Credential-theft kill chain',
    'payment-reroute': 'Payment-diversion kill chain',
    'too-good': 'Too-good-to-be-true playbook',
    obfuscation: 'Lookalike-delivery playbook',
  };

  return {
    name: lead ? names[lead] : 'No recognisable playbook',
    tactics,
    stages,
    furthestStage,
  };
}
