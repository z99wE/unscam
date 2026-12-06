import { Anchor, BadgeCheck, HandCoins, Timer } from 'lucide-react';
import type { AttackPlaybook, KillChainStage } from '../types/scam';

const STAGE_ICON: Record<KillChainStage, typeof Anchor> = {
  hook: Anchor,
  trust: BadgeCheck,
  pressure: Timer,
  extraction: HandCoins,
};

const STAGE_LABEL: Record<KillChainStage, string> = {
  hook: 'Hook',
  trust: 'Borrowed trust',
  pressure: 'Pressure',
  extraction: 'Extraction',
};

interface AttackPathProps {
  playbook: AttackPlaybook;
}

/**
 * Visualises the con as a four-stage chain instead of a flat list of red
 * flags. The furthest reached stage is announced to assistive tech via
 * `aria-current`, so the sequence is understandable without seeing colour.
 */
export function AttackPath({ playbook }: AttackPathProps) {
  const reachedIndex = playbook.furthestStage
    ? playbook.stages.findIndex((stage) => stage.id === playbook.furthestStage)
    : -1;

  return (
    <section className="result-section playbook" aria-labelledby="playbook-heading">
      <h3 id="playbook-heading" className="result-heading">
        How the con is built
      </h3>
      <p className="playbook-name">{playbook.name}</p>

      <ol className="killchain" aria-label="Attack stages detected in this message">
        {playbook.stages.map((stage, index) => {
          const Icon = STAGE_ICON[stage.id];
          const state = !stage.active ? 'dormant' : index === reachedIndex ? 'reached' : 'active';
          return (
            <li
              key={stage.id}
              className={`killchain-step killchain-${state}`}
              aria-current={index === reachedIndex ? 'step' : undefined}
            >
              <span className="killchain-node" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="killchain-label">{STAGE_LABEL[stage.id]}</span>
              <span className="sr-only">
                {stage.active
                  ? index === reachedIndex
                    ? '— furthest stage reached'
                    : '— present'
                  : '— not detected'}
              </span>
            </li>
          );
        })}
      </ol>

      <ul className="tactic-list">
        {playbook.tactics.slice(0, 5).map((tactic) => (
          <li key={tactic.id} className={`tactic-item tactic-${tactic.stage}`}>
            <div className="tactic-head">
              <span className="tactic-label">{tactic.label}</span>
              <span className="tactic-stage">{STAGE_LABEL[tactic.stage]}</span>
            </div>
            <p className="tactic-body">{tactic.description}</p>
            <p className="tactic-counter">
              <strong>Break it:</strong> {tactic.counter}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
