import { useMemo, useState } from 'react';
import { loadShieldBuilderCases, type ShieldBuilderCase } from '../data/shieldBuilderCases';

const TOTAL_BLOCKS = 8;
const MAX_HEARTS = 3;

export function ShieldBuilder() {
  const cases = useMemo<ShieldBuilderCase[]>(() => loadShieldBuilderCases(), []);
  const [index, setIndex] = useState(0);
  const [blocks, setBlocks] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [lastGuess, setLastGuess] = useState<'scam' | 'safe' | null>(null);
  const [cracked, setCracked] = useState(false);

  const current = cases[index % cases.length]!;
  const isWon = blocks >= TOTAL_BLOCKS;
  const isLost = hearts <= 0;
  const isGameOver = isWon || isLost;

  function handleGuess(choice: 'scam' | 'safe') {
    if (lastGuess !== null || isGameOver) return;
    setLastGuess(choice);
    if (choice === current.label) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 100 * nextStreak);
      setBlocks((b) => Math.min(TOTAL_BLOCKS, b + 1));
      setCracked(false);
    } else {
      setStreak(0);
      setHearts((h) => Math.max(0, h - 1));
      setCracked(true);
    }
  }

  function handleNext() {
    setLastGuess(null);
    setCracked(false);
    setIndex((i) => i + 1);
  }

  function handleReset() {
    setIndex(0);
    setBlocks(0);
    setHearts(MAX_HEARTS);
    setLastGuess(null);
    setCracked(false);
  }

  return (
    <div className="sb-shell">
      <div className="sb-hud">
        <div>
          <span className="overline" style={{ marginBottom: 4 }}>SHIELD BUILDER</span>
          <div style={{ fontSize: 15, color: 'var(--gq-ink-soft)' }}>
            Spot scams to snap all 8 Lego blocks into your shield.
          </div>
        </div>
        <div className="sb-stats" aria-live="polite">
          <div className="sb-stat-pill">
            SCORE: <strong>{score}</strong>
          </div>
          <div className="sb-stat-pill">
            STREAK: <strong>{streak}x</strong>
          </div>
          <div className="sb-stat-pill">
            BLOCKS: <strong>{blocks}/{TOTAL_BLOCKS}</strong>
          </div>
          <div className="sb-stat-pill">
            HEARTS: <strong>{hearts}/{MAX_HEARTS}</strong>
          </div>
        </div>
      </div>

      {/* 8-Block Lego Shield */}
      <div
        className={`sb-shield-grid${cracked ? ' sb-cracked' : ''}`}
        role="img"
        aria-label={`Shield progress: ${blocks} of ${TOTAL_BLOCKS} blocks built, ${hearts} hearts remaining`}
      >
        {Array.from({ length: TOTAL_BLOCKS }).map((_, i) => {
          const filled = i < blocks;
          return (
            <div key={i} className={`sb-brick${filled ? ' sb-brick-filled' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-evenly', width: '100%' }}>
                <span className="sb-stud" />
                <span className="sb-stud" />
              </div>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, opacity: filled ? 1 : 0.45, color: '#ffffff' }}>
                {filled ? 'LOCKED' : `0${i + 1}`}
              </span>
            </div>
          );
        })}
      </div>

      {isGameOver ? (
        <div className="card-surface" style={{ textAlign: 'center', padding: 32 }}>
          <h2 className="card-heading" style={{ color: '#ffffff' }}>
            {isWon ? 'Shield Complete.' : 'Shield Cracked.'}
          </h2>
          <p className="card-sub" style={{ marginBottom: 20 }}>
            {isWon
              ? 'You locked all 8 blocks and spotted every trap.'
              : 'You ran out of hearts. Review the tactics and try again.'}
          </p>
          <button type="button" className="btn-primary" onClick={handleReset}>
            Play Again
          </button>
        </div>
      ) : (
        <div className="card-surface">
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--gq-orange)', marginBottom: 10 }}>
            ROUND {index + 1}
          </div>
          <p style={{ fontSize: 18, lineHeight: 1.5, color: '#ffffff', margin: '0 0 22px' }}>
            “{current.text}”
          </p>

          {lastGuess === null ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => handleGuess('scam')}
              >
                It’s a scam
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleGuess('safe')}
              >
                It’s safe
              </button>
            </div>
          ) : (
            <div className="sb-reveal" aria-live="polite">
              <div style={{ fontWeight: 600, fontSize: 15, color: lastGuess === current.label ? '#e7f6ee' : 'var(--gq-orange)', marginBottom: 6 }}>
                {lastGuess === current.label ? 'Correct — +1 Shield Block' : 'Missed — Shield Cracked (-1 Heart)'}
              </div>
              <div style={{ fontSize: 14, color: '#ffffff', marginBottom: 4 }}>
                <strong>Answer:</strong> {current.label.toUpperCase()} • {current.tactic}
              </div>
              <div style={{ fontSize: 14, color: 'var(--gq-ink-soft)', marginBottom: 4 }}>
                <strong>Why:</strong> {current.reason}
              </div>
              <div style={{ fontSize: 14, color: 'var(--gq-ink-soft)', marginBottom: 16 }}>
                <strong>Safe move:</strong> {current.action}
              </div>
              <button type="button" className="btn-primary" onClick={handleNext}>
                Next Round
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
