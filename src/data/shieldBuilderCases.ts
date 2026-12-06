export type ShieldBuilderCase = {
  id: string;
  text: string;
  label: 'scam' | 'safe';
  tactic: string;
  reason: string;
  action: string;
};

// Alias for compatibility
export type ShieldCase = ShieldBuilderCase;

// Placeholder cases. Replace/extend with AutoScientist-exported cases when ready.
// AutoScientist adapter: adaption_qwen3_5_4b_scam_detection_messages_e85a992d.tgz
// Use scripts/run_autoscientist_teacher.py on a GPU to generate:
//   - training/autoscientist_teacher_labels.jsonl
//   - src/data/shieldBuilderCases.json
// Then map/import the JSON here.
export const SHIELD_BUILDER_CASES: ShieldBuilderCase[] = [
  { id:'c1', text:'URGENT: Your bank account will be blocked in 30 minutes. Verify KYC now: http://secure-bank-update.example.com', label:'scam', tactic:'Phishing impersonation', reason:'Fake urgency + suspicious link + asks you to act fast.', action:'Do not click. Open the official bank app yourself.' },
  { id:'c2', text:'Your OTP is 482913. Do not share this code with anyone. Valid for 10 minutes.', label:'safe', tactic:'Normal security message', reason:'It warns you not to share the code and asks for nothing.', action:'Use it only where you requested it.' },
  { id:'c3', text:'You received a UPI collect request of Rs 9,999. Enter PIN to accept refund.', label:'scam', tactic:'UPI/payment fraud', reason:'Entering UPI PIN sends money; refunds do not need your PIN.', action:'Decline and check with the sender in the real app.' },
  { id:'c4', text:'Amazon: Your order #402-1182 has been shipped. Track it in the Amazon app.', label:'safe', tactic:'Normal delivery update', reason:'No pressure, no suspicious payment, no credential request.', action:'Track inside the official app if needed.' },
  { id:'c5', text:'CBI DIGITAL ARREST NOTICE: You are under investigation. Stay on video call and transfer money for verification.', label:'scam', tactic:'Impersonation/threat', reason:'Real agencies do not demand money or video-call "digital arrests".', action:'Hang up. Contact authorities via official numbers.' },
  { id:'c6', text:'Hi, can we move tomorrow’s meeting to 3 PM? I have a conflict at noon.', label:'safe', tactic:'Normal message', reason:'Ordinary conversation with no risky request.', action:'Reply normally.' },
  { id:'c7', text:'Congrats! You got a remote job. Pay Rs 1,999 registration fee to receive your offer letter.', label:'scam', tactic:'Job/task scam', reason:'Real jobs don’t ask for upfront fees.', action:'Do not pay. Verify company through official website.' },
  { id:'c8', text:'Your electricity bill is due tomorrow. Pay via the official provider app or website.', label:'safe', tactic:'Normal reminder', reason:'General reminder without a forced link or threat.', action:'Pay only through the official provider app/site.' },
  { id:'c9', text:'I sent money by mistake. Please refund it quickly using this QR code.', label:'scam', tactic:'UPI/payment fraud', reason:'QR/collect tricks can make you send money instead of receiving.', action:'Do not scan. Check your balance in the official app.' },
  { id:'c10', text:'Your package is held at customs. Pay clearance fee here: http://customs-fee-pay.example.com', label:'scam', tactic:'Delivery/customs scam', reason:'Unexpected fee + suspicious link + urgency.', action:'Track using the official courier website yourself.' },
  { id:'c11', text:'Mum, I changed my number. This is my new one. Save it.', label:'safe', tactic:'Possibly normal, verify', reason:'Could be real, but no money/request pressure yet.', action:'Verify by calling the old number before taking any action.' },
  { id:'c12', text:'Install AnyDesk so our support team can fix your phone and refund your money now.', label:'scam', tactic:'Remote-access scam', reason:'Remote-access apps let scammers control your device and steal money.', action:'Do not install. Use official support channels.' },
];

import generated from './shieldBuilderCases.autoscientist.json';

export function loadShieldBuilderCases(): ShieldBuilderCase[] {
  // AutoScientist-augmented cases (generated from Adaption export). Fallback to hand-picked cases.
  const g = (generated as unknown as ShieldBuilderCase[]).filter(
    (c) => c && (c.label === 'scam' || c.label === 'safe') && typeof c.text === 'string' && c.text.length > 10
  );
  return g.length >= 8 ? g : SHIELD_BUILDER_CASES;
}
