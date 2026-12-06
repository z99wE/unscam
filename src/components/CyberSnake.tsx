import { useEffect, useMemo, useRef, useState } from 'react';
import { loadShieldBuilderCases, type ShieldBuilderCase } from '../data/shieldBuilderCases';

const GRID = 16;
const CELL = 20;
const SIZE = GRID * CELL;
const MAX_HEARTS = 3;

type Point = { x: number; y: number };

function randomFood(snake: Point[]): Point {
  while (true) {
    const pt = {
      x: Math.floor(Math.random() * GRID),
      y: Math.floor(Math.random() * GRID),
    };
    if (!snake.some((s) => s.x === pt.x && s.y === pt.y)) return pt;
  }
}

export function CyberSnake() {
  const cases = useMemo<ShieldBuilderCase[]>(() => loadShieldBuilderCases(), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [wins, setWins] = useState(0);
  const [caseIdx, setCaseIdx] = useState(0);
  const [quizGuess, setQuizGuess] = useState<'scam' | 'safe' | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [running, setRunning] = useState(false);
  const [flash, setFlash] = useState(false);
  const [level, setLevel] = useState<'slow' | 'medium' | 'fast'>('slow');

  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const snakeRef = useRef<Point[]>([
    { x: 6, y: 8 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
  ]);
  const foodRef = useRef<Point>({ x: 11, y: 8 });
  const gameOverRef = useRef(false);
  const wonRef = useRef(false);
  const currentCase = cases[caseIdx % cases.length]!;

  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { wonRef.current = won; }, [won]);

  function resetGame() {
    snakeRef.current = [
      { x: 6, y: 8 },
      { x: 5, y: 8 },
      { x: 4, y: 8 },
    ];
    dirRef.current = { x: 1, y: 0 };
    foodRef.current = randomFood(snakeRef.current);
    setScore(0);
    setHearts(MAX_HEARTS);
    setWins(0);
    setCaseIdx(0);
    setQuizGuess(null);
    setGameOver(false);
    setWon(false);
    setRunning(false);
  }

  function setDirection(next: Point) {
    if (gameOverRef.current || wonRef.current) return;
    const cur = dirRef.current;
    if (cur.x + next.x === 0 && cur.y + next.y === 0) return;
    dirRef.current = next;
    const snake = snakeRef.current;
    const head = snake[0]!;
    const moved = {
      x: Math.max(0, Math.min(GRID - 1, head.x + next.x)),
      y: Math.max(0, Math.min(GRID - 1, head.y + next.y)),
    };
    const nextSnake = [moved, ...snake];
    if (moved.x === foodRef.current.x && moved.y === foodRef.current.y) {
      setScore((s) => s + 10);
      foodRef.current = randomFood(nextSnake);
      setFlash(true);
      setTimeout(() => setFlash(false), 250);
    } else {
      nextSnake.pop();
    }
    snakeRef.current = nextSnake;
    setRunning((r) => !r);
  }

  function stepTowardFood() {
    const snake = snakeRef.current;
    const head = snake[0]!;
    const f = foodRef.current;
    const dx = Math.sign(f.x - head.x);
    const dy = Math.sign(f.y - head.y);
    const stepDir = dx !== 0 ? { x: dx, y: 0 } : { x: 0, y: dy || 1 };
    dirRef.current = stepDir;
    const next = {
      x: Math.max(0, Math.min(GRID - 1, head.x + stepDir.x)),
      y: Math.max(0, Math.min(GRID - 1, head.y + stepDir.y)),
    };
    const nextSnake = [next, ...snake];
    if (next.x === f.x && next.y === f.y) {
      setScore((s) => s + 25);
      foodRef.current = randomFood(nextSnake);
    } else {
      nextSnake.pop();
    }
    snakeRef.current = nextSnake;
  }

  function handleQuizAnswer(choice: 'scam' | 'safe') {
    if (quizGuess !== null || gameOverRef.current || wonRef.current) return;
    setQuizGuess(choice);
    if (choice === currentCase.label) {
      setScore((s) => s + 50);
      const steps = level === 'fast' ? 3 : level === 'medium' ? 2 : 1;
      for (let i = 0; i < steps; i++) stepTowardFood();
      // Move target ahead so the snake keeps chasing it
      const f = foodRef.current;
      const candidate = {
        x: (f.x + steps) % GRID,
        y: (f.y + (Math.random() > 0.5 ? 1 : 0)) % GRID,
      };
      const onSnake = snakeRef.current.some((s) => s.x === candidate.x && s.y === candidate.y);
      foodRef.current = onSnake ? randomFood(snakeRef.current) : candidate;
      setWins((w) => {
        const nextW = w + 1;
        if (nextW >= 5) {
          setWon(true);
          setRunning(false);
        }
        return nextW;
      });
    } else {
      setHearts((h) => {
        const next = Math.max(0, h - 1);
        if (next <= 0) {
          setGameOver(true);
          setRunning(false);
        }
        return next;
      });
    }
  }

  function nextQuestion() {
    setQuizGuess(null);
    setCaseIdx((i) => i + 1);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameOverRef.current || wonRef.current) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement | null)?.isContentEditable) return;
      if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        setDirection({ x: 0, y: -1 });
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        setDirection({ x: 0, y: 1 });
      } else if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault();
        setDirection({ x: -1, y: 0 });
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        setDirection({ x: 1, y: 0 });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameOver, won]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const draw = () => {
      ctx.fillStyle = '#050506';
      ctx.fillRect(0, 0, SIZE, SIZE);

      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL, 0);
        ctx.lineTo(i * CELL, SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * CELL);
        ctx.lineTo(SIZE, i * CELL);
        ctx.stroke();
      }

      const f = foodRef.current;
      ctx.fillStyle = '#f43e01';
      ctx.fillRect(f.x * CELL + 3, f.y * CELL + 3, CELL - 6, CELL - 6);

      snakeRef.current.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#ffffff' : '#f43e01';
        ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
      });
    };

    draw();
  }, [score, wins, gameOver, won, running]);

  return (
    <div className="workspace-grid">
      <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: 320, alignItems: 'center', gap: 8 }}>
          <div className="sb-stat-pill">SCORE: <strong>{score}</strong></div>
          <div className="sb-stat-pill">HEARTS: <strong>{hearts}/{MAX_HEARTS}</strong></div>
        </div>

        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          role="img"
          tabIndex={0}
          style={{
            borderRadius: 10,
            border: flash ? '2px solid var(--gq-orange)' : '1.5px solid var(--gq-hairline)',
            boxShadow: flash ? '0 0 20px rgba(244, 62, 1, 0.5)' : 'none',
            transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
            maxWidth: '100%',
            outlineOffset: 4,
          }}
          aria-label={`Cyber Snake game board. Score ${score}. Hearts ${hearts}. Wins ${wins} of 5.`}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 6 }} role="group" aria-label="Move snake">
          <div />
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: -1 })} aria-label="Up">↑</button>
          <div />
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: -1, y: 0 })} aria-label="Left">←</button>
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: 1 })} aria-label="Down">↓</button>
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 1, y: 0 })} aria-label="Right">→</button>
        </div>

        {(gameOver || won) && (
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'var(--gq-orange)', fontWeight: 600, margin: '0 0 10px' }}>
              {won ? `You Won! Final Score: ${score}` : `Game Over — Final Score: ${score}`}
            </p>
            <button type="button" className="btn-primary" onClick={resetGame}>
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="card-surface" aria-live="polite">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <span className="overline" style={{ margin: 0 }}>SCAM QUIZ ({cases.length} QUESTIONS)</span>
          <div style={{ display: 'flex', gap: 6 }} role="group" aria-label="Speed">
            {(['slow', 'medium', 'fast'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                className="sample-chip"
                aria-pressed={level === lvl}
                style={{
                  background: level === lvl ? 'var(--gq-orange)' : undefined,
                  color: level === lvl ? '#ffffff' : undefined,
                  borderColor: level === lvl ? 'var(--gq-orange)' : undefined,
                }}
                onClick={() => setLevel(lvl)}
              >
                {lvl.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="sb-stat-pill">WINS: <strong>{wins}/5</strong></div>
        </div>
        <div>
          <h2 className="card-heading" style={{ color: '#ffffff', fontSize: 20 }}>
            Is this message a scam or safe?
          </h2>
          <p style={{ fontSize: 16, lineHeight: 1.5, color: '#ffffff', margin: '12px 0 20px' }}>
            “{currentCase.text}”
          </p>

          {quizGuess === null ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button type="button" className="btn-primary" onClick={() => handleQuizAnswer('scam')}>
                It’s a scam
              </button>
              <button type="button" className="btn-secondary" onClick={() => handleQuizAnswer('safe')}>
                It’s safe
              </button>
            </div>
          ) : (
            <div className="sb-reveal">
              <div style={{ fontWeight: 600, fontSize: 15, color: quizGuess === currentCase.label ? '#e7f6ee' : 'var(--gq-orange)', marginBottom: 6 }}>
                {quizGuess === currentCase.label ? 'Correct! +50 Bonus Points (+1 Win)' : 'Missed! -1 Heart'}
              </div>
              <div style={{ fontSize: 14, color: '#ffffff', marginBottom: 4 }}>
                <strong>Answer:</strong> {currentCase.label.toUpperCase()} • {currentCase.tactic}
              </div>
              <div style={{ fontSize: 14, color: 'var(--gq-ink-soft)', marginBottom: 4 }}>
                <strong>Why:</strong> {currentCase.reason}
              </div>
              <div style={{ fontSize: 14, color: 'var(--gq-ink-soft)', marginBottom: 16 }}>
                <strong>Safe move:</strong> {currentCase.action}
              </div>
              {!gameOver && !won && (
                <button type="button" className="btn-primary" onClick={nextQuestion}>
                  Next Question
                </button>
              )}
            </div>
          )}

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--gq-hairline)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--gq-ink-muted)' }}>
              STEER SNAKE
            </span>
            <div style={{ display: 'flex', gap: 6 }} role="group" aria-label="Steer snake">
              <button type="button" className="sample-chip" onClick={() => setDirection({ x: -1, y: 0 })} aria-label="Steer Left">←</button>
              <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: -1 })} aria-label="Steer Up">↑</button>
              <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: 1 })} aria-label="Steer Down">↓</button>
              <button type="button" className="sample-chip" onClick={() => setDirection({ x: 1, y: 0 })} aria-label="Steer Right">→</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
