import type { SignalCategory, SignalSeverity } from '../types/scam';

export interface PatternRule {
  /** Stable id fragment — used to dedupe signals. */
  id: string;
  pattern: RegExp;
  title: string;
  category: SignalCategory;
  weight: number;
  explanation: string;
  advice: string;
}

/**
 * Severity is a pure function of weight so the UI and the score can never
 * disagree about how bad a signal is.
 */
export function severityForWeight(weight: number): SignalSeverity {
  if (weight >= 30) return 'critical';
  if (weight >= 20) return 'high';
  if (weight >= 10) return 'medium';
  return 'low';
}

const rule = (
  id: string,
  pattern: RegExp,
  title: string,
  category: SignalCategory,
  weight: number,
  explanation: string,
  advice: string
): PatternRule => ({ id, pattern, title, category, weight, explanation, advice });

/* ------------------------------------------------------------------------- */
/* Manufactured urgency and fear                                             */
/* ------------------------------------------------------------------------- */

export const URGENCY_RULES: PatternRule[] = [
  rule(
    'deadline',
    /(?:\bwithin\s+(?:the\s+next\s+)?\d+\s*(?:hours?|hrs?|minutes?)\b|\bimmediately\b|\bact\s+now\b|\bexpires?\s+(?:today|tonight|soon)\b|\bfinal\s+notice\b|\blast\s+chance\b|\burgent\b)/i,
    'Artificial deadline',
    'urgency',
    14,
    'A countdown is used to stop you from thinking or checking with someone you trust.',
    'Slow down. Real institutions give you days or weeks, not hours, and never enforce deadlines over SMS.'
  ),
  rule(
    'account-threat',
    /\b(?:account|profile|card|subscription)\s+(?:has\s+been\s+|is\s+|will\s+be\s+)?(?:suspended|locked|restricted|frozen|compromised|terminated|deactivated|closed)\b/i,
    'Account suspension threat',
    'urgency',
    20,
    'Threatening to close your account is the most common way to make a phishing link feel mandatory.',
    'Sign in by typing the company’s address yourself. A real provider will still show the warning inside your account.'
  ),
  rule(
    'legal-threat',
    /\b(?:legal\s+action|arrest\s+warrant|law\s?suit|court\s+summons|irs\s+notice|tax\s+penalty|deportation|criminal\s+charges)\b/i,
    'Legal or government intimidation',
    'urgency',
    22,
    'Government agencies do not open cases, demand payment or threaten arrest by text message or email.',
    'Do not respond. Look up the agency’s published phone number and call it directly if you are worried.'
  ),
  rule(
    'security-alert',
    /\b(?:unauthori[sz]ed\s+(?:login|transaction|activity|charge|access)|security\s+alert|suspicious\s+sign[- ]?in)\b/i,
    'Fear-based security alert',
    'urgency',
    16,
    'Fake "we noticed something" alerts create panic, which is exactly when people click without checking.',
    'Open the app or type the official domain yourself instead of using the link in the message.'
  ),
  rule(
    'secrecy',
    /\b(?:do\s+not\s+(?:tell|inform|discuss)|keep\s+(?:this|it)\s+(?:confidential|secret)|between\s+(?:us|you\s+and\s+me)|don'?t\s+tell\s+anyone)\b/i,
    'Request for secrecy',
    'urgency',
    24,
    'Isolating you from friends, family or bank staff is a hallmark of fraud — it removes the person who would spot it.',
    'Tell someone you trust before you do anything else. Legitimate business never requires secrecy.'
  ),
];

/* ------------------------------------------------------------------------- */
/* Credential and identity harvesting                                        */
/* ------------------------------------------------------------------------- */

export const CREDENTIAL_RULES: PatternRule[] = [
  rule(
    'verify-identity',
    /\b(?:verify|confirm|validate|re-?confirm)\s+(?:your\s+)?(?:identity|account|billing|details|information|card|ssn|address)\b/i,
    'Credential or identity harvesting',
    'credential',
    24,
    'You are being asked to re-enter identity details, which is how phishing pages capture logins.',
    'Never enter account details from a link in a message. Navigate to the service yourself.'
  ),
  rule(
    'seed-phrase',
    /\b(?:seed\s+phrase|recovery\s+phrase|secret\s+phrase|private\s+key|12[-\s]?word|24[-\s]?word|wallet\s+backup)\b/i,
    'Crypto seed phrase request',
    'credential',
    40,
    'Anyone who has your seed phrase owns your wallet. No legitimate service, support agent or airdrop ever needs it.',
    'Never type or share a seed phrase. If you already did, move your funds to a new wallet immediately.'
  ),
  rule(
    'otp-share',
    /\b(?:(?:one[- ]?time|verification|security|2fa|authentication)\s+(?:pass)?code|otp)\b[\s\S]{0,60}\b(?<!do\s+not\s)(?<!don't\s)(?<!don['’]t\s)(?<!never\s)(?:share|send|reply|forward|tell|give|read\s+out)\b/i,
    'Two-factor code request',
    'credential',
    32,
    'A one-time code is the last lock on your account. Anyone asking you to read it out is logging in as you.',
    'Never share a code with anyone — including someone claiming to be from the company.'
  ),
  rule(
    'password-request',
    /\b(?:enter|confirm|re-?enter|send|provide|share)\s+(?:your\s+)?(?:password|passcode|pin\b)/i,
    'Direct password request',
    'credential',
    26,
    'No bank, exchange or platform will ever ask for your password in a message or a linked form.',
    'Close the message. Change that password from the official site if you already entered it.'
  ),
  rule(
    'password-reset-lure',
    /\b(?:reset\s+your\s+password|update\s+(?:your\s+)?payment\s+(?:method|details)|billing\s+(?:failed|problem|issue)|payment\s+declined)\b/i,
    'Account takeover lure',
    'credential',
    18,
    'Fake billing failures push you to a lookalike login page where your credentials are captured.',
    'Check billing status inside the app or website you opened yourself, never through the message.'
  ),
  rule(
    'ssn-request',
    /\b(?:social\s+security\s+number|ssn|national\s+insurance\s+number|tax\s?payer\s?id)\b/i,
    'Sensitive identifier requested',
    'credential',
    28,
    'Full government identifiers are rarely needed by message and are a direct identity-theft target.',
    'Do not send identifying numbers over SMS, email or chat. Verify the requester through an official channel.'
  ),
  rule(
    'security-question',
    /\b(?:mother'?s\s+maiden\s+name|first\s+pet|date\s+of\s+birth\s+to\s+verify|security\s+question)\b/i,
    'Account recovery questions requested',
    'credential',
    24,
    'Recovery answers are used to reset passwords, so harvesting them is equivalent to harvesting a password.',
    'Treat recovery answers like passwords. Never provide them in response to a message.'
  ),
  rule(
    'upi-collect',
    /\b(?:upi\s+(?:collect|request|pin)|approve\s+(?:the\s+)?(?:collect|payment)\s+request|enter\s+upi\s+pin\s+to\s+(?:receive|claim|get)|scan\s+qr\s+to\s+receive)\b/i,
    'UPI collect / PIN trap',
    'credential',
    34,
    'You never enter a UPI PIN to receive money. Approving a collect request or entering a PIN sends money out.',
    'Decline collect requests from strangers. Open your UPI app yourself; do not approve requests to “receive” funds.'
  ),
  rule(
    'apk-install',
    /\b(?:download\s+(?:this\s+)?apk|install\s+(?:this\s+)?app\s+from\s+link|\.apk\b|teamviewer|anydesk|quicksupport|screen\s+share\s+app)\b/i,
    'Remote-access / malicious app install',
    'credential',
    30,
    'Installing unknown APKs or remote-access apps lets attackers control your device or steal OTPs and banking data.',
    'Do not install apps from links. Use official app stores only and never share your screen with unknown callers.'
  ),
];

/* ------------------------------------------------------------------------- */
/* Money movement                                                            */
/* ------------------------------------------------------------------------- */

export const FINANCIAL_RULES: PatternRule[] = [
  rule(
    'gift-card-code',
    /\b(?:gift|itunes|google\s+play|steam|amazon|prepaid)\s+cards?\b[\s\S]{0,60}\b(?:codes?|pins?|numbers?|receipts?|scratch|serials?|vouchers?)\b/i,
    'Gift card code demanded',
    'financial',
    34,
    'Gift cards are untraceable and irreversible — the single most requested payment method in scams.',
    'Never read or send a gift card code to anyone. No employer, court, utility or support desk asks for one.'
  ),
  rule(
    'gift-card-buy',
    /\b(?:buy|purchase|get|pick\s+up)\s+(?:me\s+)?(?:a\s+|some\s+)?(?:gift|itunes|google\s+play|steam|amazon|prepaid)\s+cards?\b/i,
    'Asked to buy gift cards',
    'financial',
    30,
    'Being told to buy gift cards and share the codes is the standard script for payment fraud.',
    'Do not buy anything. Call the person or organisation on a number you already know and confirm the request.'
  ),
  rule(
    'irreversible-payment',
    /\b(?:wire\s+transfer|western\s+union|moneygram|zelle\s+only|crypto\s+only|bitcoin\s+only|send\s+(?:usdt|btc|eth)\b)/i,
    'Irreversible payment method',
    'financial',
    22,
    'Wires and crypto cannot be reversed once sent, which is why fraudsters insist on them.',
    'Use a payment method with buyer protection, or don’t pay at all until you have verified the recipient.'
  ),
  rule(
    'guaranteed-return',
    /\b(?:guaranteed\s+(?:returns?|profit|income)|risk[- ]?free\s+(?:investment|returns?)|double\s+your\s+(?:money|crypto|investment)|(?:10|20|50|100)x\s+returns?|get\s+rich\s+quick|make\s+money\s+fast|easy\s+money)\b/i,
    'Unrealistic financial return',
    'financial',
    28,
    'Guaranteed or multiplied returns do not exist. This is the core promise of investment fraud.',
    'Walk away. Report the account to the platform it contacted you on and to your regulator.'
  ),
  rule(
    'prize-lure',
    /\b(?:claim\s+your\s+(?:prize|reward|airdrop|refund|inheritance|winnings)|you(?:'ve|\s+have)?\s+(?:won|been\s+selected)|congratulations,?\s+you)\b/i,
    'Fake prize or airdrop',
    'financial',
    22,
    'You cannot win a lottery you never entered. Fake prizes exist to collect a "release fee" or your details.',
    'Ignore it. A real prize never requires an upfront payment or your account password.'
  ),
  rule(
    'digital-arrest',
    /\b(?:digital\s+arrest|cbi\b|cyber\s+crime\s+(?:branch|cell)|narcotics\s+control|money\s+laundering\s+case|fir\s+registered|stay\s+on\s+(?:the\s+)?(?:call|video|line)|video\s+call\s+verification\s+with\s+(?:police|officer))\b/i,
    'Digital arrest / law-enforcement impersonation',
    'urgency',
    34,
    'Real police or agencies do not conduct “digital arrests”, demand money transfers, or keep you on a call to avoid arrest.',
    'Hang up. Call your local police or the official agency number yourself. Do not transfer money or share details.'
  ),
  rule(
    'service-disconnect',
    /\b(?:sim\s+(?:will\s+be\s+)?(?:deactivated|blocked|disconnected)|electricity\s+(?:will\s+be\s+)?(?:disconnected|cut)|service\s+will\s+be\s+terminated|account\s+will\s+be\s+blocked\s+today)\b/i,
    'Service disconnection threat',
    'urgency',
    24,
    'Threatening to cut SIM/electricity/bank service is used to make you act before verifying.',
    'Do not use the message link or number. Check the official app/bill or call the official support number.'
  ),
  rule(
    'job-task-scam',
    /\b(?:task\s+job|like\s+(?:youtube\s+)?videos?\s+and\s+earn|prepaid\s+task|telegram\s+(?:manager|task|hr)|work\s+from\s+home\s+earn|daily\s+(?:salary|income)\s+\d+|part[- ]?time\s+job\s+offer)\b/i,
    'Work-from-home / task scam lure',
    'financial',
    26,
    'Fake job/task offers pay small amounts first, then pressure you to deposit money to “unlock” earnings.',
    'Do not pay to get paid. Verify the company independently and never move money to strangers for a job.'
  ),
  rule(
    'investment-crypto',
    /\b(?:guaranteed\s+(?:profit|income|return)|double\s+your\s+money|crypto\s+mining\s+profit|forex\s+signals?|vip\s+investment\s+group|join\s+(?:our\s+)?(?:telegram|whatsapp)\s+(?:group|channel)\s+for\s+(?:profit|returns|signals))\b/i,
    'Investment / crypto scam lure',
    'financial',
    28,
    'Guaranteed profits, secret signal groups, and “double your money” claims are common investment-fraud hooks.',
    'Do not invest through unsolicited messages. Use regulated platforms you verified yourself.'
  ),
  rule(
    'advance-fee',
    /\b(?:processing\s+fee|customs\s+(?:fee|duty)|release\s+fee|clearance\s+fee|advance\s+fee|small\s+fee\s+to\s+(?:release|unlock|claim))\b/i,
    'Advance-fee pattern',
    'financial',
    24,
    'Being asked to pay a small fee to unlock a larger sum is classic advance-fee fraud.',
    'Do not pay. Nothing real is ever released by sending an upfront fee to a stranger.'
  ),
  rule(
    'investment-pitch',
    /\b(?:trading\s+(?:signals|platform|group)|investment\s+(?:plan|mentor|opportunity)|passive\s+income|financial\s+freedom|my\s+(?:uncle|mentor)\s+(?:trades|invests))\b/i,
    'Investment solicitation',
    'financial',
    20,
    'Unsolicited investment advice — especially from a new online contact — is the entry point to "pig butchering" fraud.',
    'Do not deposit money with someone you met online. Verify any platform against your regulator’s register.'
  ),
  rule(
    'overpayment',
    /\b(?:overpayment|accidentally\s+(?:sent|transferred)\s+too\s+much|refund\s+the\s+difference|send\s+back\s+the\s+extra)\b/i,
    'Overpayment / refund reversal',
    'financial',
    24,
    'The "accidental overpayment" is usually a fraudulent or reversed transfer; anything you send back is your own money lost.',
    'Do not send money back. Contact your bank and let them reverse the original transaction.'
  ),
];

/* ------------------------------------------------------------------------- */
/* Parcel and delivery lures                                                 */
/* ------------------------------------------------------------------------- */

export const DELIVERY_RULES: PatternRule[] = [
  rule(
    'parcel-held',
    /\b(?:package|parcel|shipment|delivery)\b[\s\S]{0,60}\b(?:on\s+hold|held|pending|failed|attempted|awaiting|undeliverable)\b/i,
    'Parcel held or delivery failed',
    'delivery',
    18,
    'Fake courier notices are one of the highest-volume smishing templates because almost everyone has a parcel in transit.',
    'Track the parcel only through the courier’s app or the tracking link on your original order confirmation.'
  ),
  rule(
    'redelivery-fee',
    /\b(?:redelivery|re-?delivery|reschedule\s+delivery)\b[\s\S]{0,40}\b(?:fee|charge|payment|\$\d)/i,
    'Redelivery fee request',
    'delivery',
    22,
    'Real couriers do not collect a small card payment by SMS link for a missed delivery.',
    'Never pay a delivery fee through a texted link. Check the tracking number on the courier’s official site.'
  ),
];

/* ------------------------------------------------------------------------- */
/* Contact-channel and remote-access pressure                                */
/* ------------------------------------------------------------------------- */

export const CONTACT_RULES: PatternRule[] = [
  rule(
    'remote-access',
    /\b(?:anydesk|teamviewer|remote\s+(?:access|desktop|support)|screen\s+sharing|install\s+(?:this|our)\s+(?:app|tool))\b/i,
    'Remote access software requested',
    'contact',
    32,
    'Installing remote-control software hands your screen — and your banking session — to the caller.',
    'Never install remote-access tools for an unsolicited caller. Hang up and call the company’s published number.'
  ),
  rule(
    'off-platform',
    /\b(?:message|contact|reach)\s+me\s+(?:on|via|at)\s+(?:whats\s?app|telegram|signal|wechat)\b|\b(?:whats\s?app|telegram)\s+(?:me|only)\b/i,
    'Push to an unmonitored chat app',
    'contact',
    16,
    'Moving the conversation to WhatsApp or Telegram removes platform spam detection and makes the sender untraceable.',
    'Keep conversations on the original platform. Never move a payment or job negotiation to a private chat app.'
  ),
  rule(
    'callback-number',
    /\b(?:call|text|contact)\s+(?:us|me)?\s*(?:back\s+)?(?:at|on)\s*\+?\d[\d\s().-]{7,}\b/i,
    'Callback number supplied in the message',
    'contact',
    10,
    'The number in a scam message reaches the scammer, not the company it claims to represent.',
    'Look the number up independently on the organisation’s official website before calling.'
  ),
];

/* ------------------------------------------------------------------------- */
/* Job, tech-support and authority pretexts                                  */
/* ------------------------------------------------------------------------- */

export const PRETEXT_RULES: PatternRule[] = [
  rule(
    'fake-check',
    /\b(?:deposit|mobile\s+deposit)\s+(?:this|the)\s+check\b|\bcheck\s+to\s+(?:buy|purchase)\s+(?:your\s+)?(?:equipment|supplies|software)\b|\bkeep\s+the\s+difference\b/i,
    'Fake-check overpayment job',
    'financial',
    30,
    'Sending you a check to buy "equipment" is check fraud: the deposit reverses after you have forwarded the money.',
    'Never deposit a check from an employer you have not verified, and never forward funds from one.'
  ),
  rule(
    'too-good-job',
    /\b(?:work\s+from\s+home|remote\s+position|no\s+experience\s+(?:required|needed))\b[\s\S]{0,90}\b(?:\$\s?\d[\d,]{2,}|\d+\s*(?:k|USD)\s*(?:per|\/)\s*(?:week|month|day))\b/i,
    'Unrealistic job offer',
    'financial',
    20,
    'Effortless high pay is bait. Job scams harvest identity documents or push fake-equipment payments.',
    'Research the employer independently. A real recruiter never asks you to pay for equipment or software.'
  ),
  rule(
    'tech-support',
    /\b(?:your\s+(?:computer|device|pc|mac)\s+(?:is|has\s+been)\s+(?:infected|locked|compromised)|virus\s+(?:detected|found)|call\s+(?:microsoft|apple|windows|google)\s+support|your\s+windows\s+license\s+(?:has\s+)?expired)\b/i,
    'Tech-support scare',
    'urgency',
    22,
    'Fake virus warnings are designed to make you call a number where "support" takes control of your machine.',
    'Close the window. Microsoft and Apple never cold-call about a virus, and no real alert demands a phone call.'
  ),
  rule(
    'authority-impersonation',
    /\b(?:internal\s+revenue\s+service|social\s+security\s+administration|medicare\s+(?:refund|benefit)|police\s+department|court\s+order|customs\s+officer)\b/i,
    'Government authority impersonation',
    'urgency',
    20,
    'Agencies communicate by post and official portals; they do not demand payment or details by message.',
    'Verify with the agency using a number you look up yourself. Never use contact details from the message.'
  ),
];

export const ALL_RULES: PatternRule[] = [
  ...URGENCY_RULES,
  ...CREDENTIAL_RULES,
  ...FINANCIAL_RULES,
  ...DELIVERY_RULES,
  ...CONTACT_RULES,
  ...PRETEXT_RULES,
];

export function patternCount(): number {
  return ALL_RULES.length;
}
