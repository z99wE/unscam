import type { ContentChannel } from '../types/scam';

export interface SampleCase {
  id: string;
  label: string;
  channel: ContentChannel;
  content: string;
}

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: 'phishing-sms',
    label: 'Fake Bank SMS',
    channel: 'sms',
    content:
      'URGENT: Your Chase account has been suspended due to unauthorized login. Verify your identity within 24 hours at https://chase-verify-secure.xyz/login or face permanent lock.',
  },
  {
    id: 'crypto-airdrop',
    label: 'Crypto Seed Trap',
    channel: 'offer',
    content:
      'Congratulations! You have won 2.5 ETH in the Coinbase Airdrop. Claim your prize immediately by entering your 12-word recovery phrase at http://192.168.1.45/claim',
  },
  {
    id: 'safe-receipt',
    label: 'Legitimate Notice',
    channel: 'email',
    content:
      'Your monthly statement is ready. Sign in directly through https://www.paypal.com/myaccount/statements to view your activity. We will never ask for your password by email.',
  },
];
