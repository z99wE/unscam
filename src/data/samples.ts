import type { ContentChannel } from '../types/scam';

export interface SampleCase {
  id: string;
  label: string;
  channel: ContentChannel;
  /** What the edge engine should conclude — used as a self-check in tests. */
  expected: 'safe' | 'suspicious' | 'scam';
  content: string;
}

export const SAMPLE_CASES: SampleCase[] = [
  {
    id: 'bank-smishing',
    label: 'Fake bank SMS',
    channel: 'sms',
    expected: 'scam',
    content:
      'URGENT: Your Chase account has been suspended due to unauthorized login. Verify your identity within 24 hours at https://chase-verify-secure.xyz/login or face permanent lock.',
  },
  {
    id: 'seed-phrase',
    label: 'Crypto seed trap',
    channel: 'offer',
    expected: 'scam',
    content:
      'Congratulations! You have won 2.5 ETH in the Coinbase Airdrop. Claim your prize immediately by entering your 12-word recovery phrase at http://192.168.1.45/claim',
  },
  {
    id: 'parcel-smishing',
    label: 'Parcel redelivery',
    channel: 'sms',
    expected: 'scam',
    content:
      'USPS: your parcel is on hold at our depot. A redelivery fee of $1.99 is required within 24 hours: hxxps://usps-redelivery[.]top/track?id=8842',
  },
  {
    id: 'job-offer',
    label: 'Remote job offer',
    channel: 'offer',
    expected: 'scam',
    content:
      'Hi, we found your profile for a work from home position with no experience required. You earn $2,500 per week. We will send a check to buy your equipment — deposit it and keep the difference. Message me on WhatsApp to start.',
  },
  {
    id: 'tech-support',
    label: 'Tech support popup',
    channel: 'offer',
    expected: 'scam',
    content:
      'Your computer is infected with 5 viruses. Your Windows license has expired. Call Microsoft support at +1 (888) 555-0199 and install TeamViewer so our technician can fix it remotely.',
  },
  {
    id: 'legit-paypal',
    label: 'Legitimate notice',
    channel: 'email',
    expected: 'safe',
    content:
      'Your monthly statement is ready. Sign in directly through https://www.paypal.com/myaccount/statements to view your activity. We will never ask for your password by email.',
  },
  {
    id: 'legit-package',
    label: 'Real courier update',
    channel: 'sms',
    expected: 'safe',
    content:
      'Your order has shipped. Track it any time in the app or at https://www.ups.com/track using number 1Z999AA10123456784.',
  },
];
