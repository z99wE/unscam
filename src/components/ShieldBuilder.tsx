import { useState } from 'react';

type Case = {
  id: string;
  text: string;
  label: 'scam' | 'safe';
  tactic: string;
  reason: string;
  action: string;
};

const CASES: Case[] = [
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

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j] as T; a[j] = t as T;
  }
  return a;
}

export function ShieldBuilder() {
  const [deck, setDeck] = useState<Case[]>(() => shuffle(CASES));
  const [index, setIndex] = useState(0);
  const [blocks, setBlocks] = useState<Array<'ok' | 'bad' | null>>(Array(8).fill(null));
  const [hearts, setHearts] = useState(3);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<'scam' | 'safe' | null>(null);
  const [done, setDone] = useState(false);

  const current = deck[index];
  const placed = blocks.filter(Boolean).length;
  const won = placed === 8;

  function reset() {
    setDeck(shuffle(CASES));
    setIndex(0);
    setBlocks(Array(8).fill(null));
    setHearts(3);
    setStreak(0);
    setScore(0);
    setPicked(null);
    setDone(false);
  }

  function answer(choice: 'scam' | 'safe') {
    if (!current || picked) return;
    setPicked(choice);
    const correct = choice === current.label;
    if (correct) {
      setBlocks((prev) => {
        const next = [...prev];
        const slot = next.findIndex((x) => x === null);
        if (slot !== -1) next[slot] = 'ok';
        return next;
      });
      setStreak((s) => { const n = s + 1; setScore((sc) => sc + 10 + (n > 1 ? (n - 1) * 2 : 0)); return n; });
    } else {
      setStreak(0);
      setHearts((h) => {
        const nh = h - 1;
        if (nh <= 0) setDone(true);
        return nh;
      });
      setBlocks((prev) => {
        const next = [...prev];
        const slot = next.findIndex((x) => x === null);
        if (slot !== -1) next[slot] = 'bad';
        return next;
      });
    }
  }

  function next() {
    if (won || hearts <= 0) { setDone(true); return; }
    const nextIndex = index + 1;
    if (nextIndex >= deck.length) {
      setDeck(shuffle(CASES));
      setIndex(0);
    } else {
      setIndex(nextIndex);
    }
    setPicked(null);
  }

  const status = won ? 'Shield complete. You spotted the scams.' : hearts <= 0 ? 'Shield cracked. Try again.' : 'Build your shield.';

  return (
    <section className="play-section" aria-labelledby="play-heading">
      <div className="section-inner">
        <p className="eyebrow">Play</p>
        <h2 id="play-heading" className="section-heading">Shield Builder</h2>
        <p className="section-lede">Spot scam vs safe messages. Every correct call adds a block to your shield.</p>

        <div className="play-layout">
          <div className="play-board physical-card">
            <div className="play-stats">
              <span className="play-stat"><strong>{score}</strong> points</span>
              <span className="play-stat"><strong>{streak}</strong> streak</span>
              <span className="play-stat"><strong>{'❤'.repeat(Math.max(0,hearts))}{'·'.repeat(Math.max(0,3-hearts))}</strong> lives</span>
            </div>

            <div className="shield-grid" aria-label="Shield blocks" role="img">
              {blocks.map((b, i) => (
                <div key={i} className={`shield-block ${b === 'ok' ? 'placed' : b === 'bad' ? 'cracked' : ''}`}>
                  <span className="shield-stud" />
                  <span className="shield-stud" />
                  <span className="shield-stud" />
                  <span className="shield-stud" />
                  <span className="shield-block-label">{b === 'ok' ? 'SAFE CALL' : b === 'bad' ? 'MISS' : ''}</span>
                </div>
              ))}
            </div>
            <p className="play-status">{status}</p>
            {(won || done || hearts <= 0) && (
              <button type="button" className="btn-primary" onClick={reset}>Play again</button>
            )}
          </div>

          <div className="play-card physical-card">
            {!won && hearts > 0 && current && (
              <>
                <p className="play-round">Message {placed + (picked ? 0 : 1)} / 8</p>
                <div className="play-message">
                  <p className="play-message-text">{current.text}</p>
                </div>

                {!picked ? (
                  <div className="play-actions">
                    <button type="button" className="btn-primary" onClick={() => answer('scam')}>It’s a scam</button>
                    <button type="button" className="btn-secondary" onClick={() => answer('safe')}>It’s safe</button>
                  </div>
                ) : (
                  <div className={`play-result ${picked === current.label ? 'good' : 'bad'}`}>
                    <p className="play-result-head">{picked === current.label ? 'Correct. Block placed.' : 'Wrong. Shield cracked.'}</p>
                    <p className="play-result-line"><strong>Answer:</strong> {current.label === 'scam' ? 'Scam' : 'Safe'} — {current.tactic}</p>
                    <p className="play-result-line"><strong>Why:</strong> {current.reason}</p>
                    <p className="play-result-line"><strong>Safe move:</strong> {current.action}</p>
                    <button type="button" className="btn-primary" onClick={next}>Next message</button>
                  </div>
                )}
              </>
            )}
            {(won || hearts <= 0) && (
              <div className="play-result good">
                <p className="play-result-head">{won ? 'You built the shield.' : 'Good try.'}</p>
                <p className="play-result-line">Score: {score}. Correct blocks: {blocks.filter(b=>b==='ok').length}/8.</p>
                <p className="play-result-line">The more you spot the pattern, the harder you are to scam.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
