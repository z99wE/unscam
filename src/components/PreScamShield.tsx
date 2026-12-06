import { useMemo, useState } from 'react';

type SignalId =
  | 'asked-otp'
  | 'asked-money'
  | 'asked-install'
  | 'urgent'
  | 'unknown-contact'
  | 'too-good'
  | 'threat'
  | 'asked-click'
  | 'digital-arrest'
  | 'disconnect'
  | 'job-task';

interface Signal {
  id: SignalId;
  label: string;
  weight: number;
  advice: string;
}

const SIGNALS: Signal[] = [
  { id: 'asked-otp', label: 'They asked for OTP / PIN / password', weight: 35, advice: 'Never share OTP, PIN, password, or recovery code. Real support will never ask.' },
  { id: 'asked-money', label: 'They asked for money / transfer / gift cards', weight: 30, advice: 'Do not send money or buy codes. Verify through an official channel you open yourself.' },
  { id: 'asked-install', label: 'They asked to install app / AnyDesk / screen share', weight: 28, advice: 'Do not install remote-access apps. Hang up and use the official app/site.' },
  { id: 'urgent', label: 'They are creating urgency or fear', weight: 15, advice: 'Pause. Scams use urgency to stop you thinking. Real issues can wait 10 minutes for verification.' },
  { id: 'unknown-contact', label: 'Unexpected call/message from unknown number', weight: 12, advice: 'Do not trust caller ID. Call back using the official number from the app/website.' },
  { id: 'too-good', label: 'Prize / refund / job / reward sounds too good', weight: 18, advice: 'If it sounds too good, verify independently. Don’t click claim links.' },
  { id: 'threat', label: 'Threat of arrest / block / disconnection', weight: 20, advice: 'Threats are a pressure tactic. Contact the organisation via official channels.' },
  { id: 'asked-click', label: 'They want you to click a link right now', weight: 16, advice: 'Don’t click. Open the official app or type the website yourself.' },
  { id: 'digital-arrest', label: 'Police/CBI/courier says “digital arrest” or legal case', weight: 35, advice: 'Real agencies do not do digital arrests or demand money on calls. Hang up and call official numbers.' },
  { id: 'disconnect', label: 'SIM/electricity/bank will be cut off today', weight: 22, advice: 'Disconnection threats are pressure tactics. Check your official app/bill directly.' },
  { id: 'job-task', label: 'Job/task/investment asks you to pay or move money first', weight: 28, advice: 'Never pay to get paid. Verify the company independently; avoid Telegram “manager” payment flows.' },
];

function decision(score: number): { label: string; tone: string; action: string } {
  if (score >= 55) return { label: 'High risk — stop now', tone: 'scam', action: 'Stop contact. Do not share codes, money, or install anything. Verify using an official number/app you choose yourself.' };
  if (score >= 25) return { label: 'Caution — verify first', tone: 'suspicious', action: 'Slow down. Do not click or share information. Verify independently before taking any action.' };
  return { label: 'Low risk so far', tone: 'safe', action: 'Stay alert. If they ask for OTP, money, remote access, or urgent action, stop and verify.' };
}

export function PreScamShield() {
  const [selected, setSelected] = useState<SignalId[]>([]);

  const score = useMemo(
    () => Math.min(100, selected.reduce((sum, id) => sum + (SIGNALS.find((s) => s.id === id)?.weight ?? 0), 0)),
    [selected]
  );
  const d = useMemo(() => decision(score), [score]);
  const active = SIGNALS.filter((s) => selected.includes(s.id));

  const toggle = (id: SignalId) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <section className="section-band section-band-alt" aria-labelledby="preshield-title">
      <div className="section-inner">
        <p className="hero-eyebrow preshield-eyebrow">Before-scam protection</p>
        <h2 id="preshield-title" className="section-heading">Stop it before it happens</h2>
        <p className="section-sub">
          Most scams win before you paste a message. Select what’s happening right now and get an
          instant decision: stop, verify, or proceed with care.
        </p>

        <div className="preshield-layout">
          <div className="preshield-signals">
            {SIGNALS.map((s) => (
              <label key={s.id} className={`preshield-signal${selected.includes(s.id) ? ' preshield-signal-on' : ''}`}>
                <input
                  type="checkbox"
                  checked={selected.includes(s.id)}
                  onChange={() => toggle(s.id)}
                />
                <span>{s.label}</span>
              </label>
            ))}
          </div>

          <div className={`physical-card preshield-result preshield-${d.tone}`} aria-live="polite">
            <p className="verdict-label">Decision</p>
            <p className="preshield-score">{score}<span className="preshield-score-max">/100</span></p>
            <h3 className="preshield-decision">{d.label}</h3>
            <p className="preshield-action">{d.action}</p>
            {active.length > 0 && (
              <ul className="preshield-advice">
                {active.map((s) => <li key={s.id}>{s.advice}</li>)}
              </ul>
            )}
            <p className="preshield-note">
              Decision intelligence runs locally from your selections. No data stored.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
