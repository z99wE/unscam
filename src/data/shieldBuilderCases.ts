export interface ShieldBuilderCase {
  id: string;
  text: string;
  label: 'scam' | 'safe';
  tactic: string;
  reason: string;
  action: string;
}

/**
 * TODO: Plug in AutoScientist-exported dataset/cases here.
 * Replace or map the raw AutoScientist JSON/CSV records into `ShieldBuilderCase[]`
 * inside `loadShieldBuilderCases()` without changing ShieldBuilder.tsx.
 */
export const PLACEHOLDER_SHIELD_CASES: ShieldBuilderCase[] = [
  {
    id: 'sb-1',
    text: 'URGENT: Your Chase account is locked. Verify your SSN within 2 hours at https://chase-verify-now.xyz',
    label: 'scam',
    tactic: 'Urgency + Brand Impersonation',
    reason: 'Uses artificial time pressure and a lookalike .xyz domain instead of chase.com.',
    action: 'Delete the message and open chase.com directly in a new tab.',
  },
  {
    id: 'sb-2',
    text: 'Your monthly statement is ready. Sign in at https://www.paypal.com/myaccount/statements to review.',
    label: 'safe',
    tactic: 'Official Domain Notice',
    reason: 'Points directly to the official paypal.com domain with no credential or urgency trap.',
    action: 'Safe to ignore or check via your normal bookmark.',
  },
  {
    id: 'sb-3',
    text: 'Congrats! You won 2.5 ETH. Enter your 12-word recovery phrase at http://192.168.1.45/claim to unlock.',
    label: 'scam',
    tactic: 'Seed-Phrase Theft + Raw IP',
    reason: 'No legitimate airdrop ever asks for your 12-word recovery phrase or uses a raw IP link.',
    action: 'Never share your seed phrase; block and report the sender.',
  },
  {
    id: 'sb-4',
    text: 'USPS: Package #940011 held at customs. Pay $2.99 release fee via gift card at https://usps-fee.top',
    label: 'scam',
    tactic: 'Advance-Fee + Gift Card Lure',
    reason: 'Real postal carriers do not collect fees via gift cards or .top domains.',
    action: 'Ignore the link and track packages only on usps.com.',
  },
  {
    id: 'sb-5',
    text: 'Your Apple ID was used to sign in on a new MacBook. If this was you, no action is needed.',
    label: 'safe',
    tactic: 'Standard Security Alert',
    reason: 'Informational alert with no suspicious link, no password request, and no pressure.',
    action: 'If you recognize the sign-in, no action is needed; otherwise check Settings.',
  },
  {
    id: 'sb-6',
    text: 'IRS Final Notice: Arrest warrant issued for unpaid tax. Call 1-800-555-0199 immediately to settle via Zelle.',
    label: 'scam',
    tactic: 'Government Intimidation',
    reason: 'The IRS never threatens arrest by text/call or demands Zelle payments.',
    action: 'Hang up or block; verify tax status only at irs.gov.',
  },
  {
    id: 'sb-7',
    text: 'Your library book "Clean Code" is due tomorrow. Renew online at https://nypl.org/account.',
    label: 'safe',
    tactic: 'Routine Reminder',
    reason: 'Uses the official library domain with no payment or sensitive data request.',
    action: 'Renew through your normal library account.',
  },
  {
    id: 'sb-8',
    text: 'HR Update: Confirm your direct-deposit bank routing number before 5 PM at https://hr-payroll-update.click',
    label: 'scam',
    tactic: 'Payroll Phishing',
    reason: 'Uses a disposable .click domain and tight deadline to steal payroll credentials.',
    action: 'Verify any payroll change in person or via your internal company portal.',
  },
];

export function loadShieldBuilderCases(): ShieldBuilderCase[] {
  // TODO: Swap this return with mapped AutoScientist dataset when ready.
  return PLACEHOLDER_SHIELD_CASES;
}
