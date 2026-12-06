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
  const [packets, setPackets] = useState(0);
  const [caseIdx, setCaseIdx] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizGuess, setQuizGuess] = useState<'scam' | 'safe' | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [running, setRunning] = useState(false);

  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const snakeRef = useRef<Point[]>([
    { x: 6, y: 8 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
  ]);
  const foodRef = useRef<Point>({ x: 11, y: 8 });
  const currentCase = cases[caseIdx % cases.length]!;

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
    setPackets(0);
    setCaseIdx(0);
    setQuizOpen(false);
    setQuizGuess(null);
    setGameOver(false);
    setRunning(true);
  }

  function setDirection(next: Point) {
    if (quizOpen || gameOver) return;
    const cur = dirRef.current;
    if (cur.x + next.x === 0 && cur.y + next.y === 0) return;
    dirRef.current = next;
    if (!running) setRunning(true);
  }

  function handleQuizAnswer(choice: 'scam' | 'safe') {
    if (quizGuess !== null) return;
    setQuizGuess(choice);
    if (choice === currentCase.label) {
      setScore((s) => s + 50);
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

  function resumeFromQuiz() {
    setQuizOpen(false);
    setQuizGuess(null);
    setCaseIdx((i) => i + 1);
    if (hearts > 0) setRunning(true);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (quizOpen || gameOver) return;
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
  }, [quizOpen, gameOver]);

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
    if (!running || gameOver || quizOpen) return;

    const timer = setInterval(() => {
      const snake = snakeRef.current;
      const head = snake[0]!;
      const next: Point = {
        x: head.x + dirRef.current.x,
        y: head.y + dirRef.current.y,
      };

      if (
        next.x < 0 ||
        next.x >= GRID ||
        next.y < 0 ||
        next.y >= GRID ||
        snake.some((s) => s.x === next.x && s.y === next.y)
      ) {
        setGameOver(true);
        setRunning(false);
        return;
      }

      const nextSnake = [next, ...snake];
      if (next.x === foodRef.current.x && next.y === foodRef.current.y) {
        setScore((s) => s + 10);
        foodRef.current = randomFood(nextSnake);
        setPackets((p) => {
          const nextP = p + 1;
          if (nextP % 3 === 0) {
            setRunning(false);
            setQuizOpen(true);
          }
          return nextP;
        });
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      draw();
    }, 170);

    return () => clearInterval(timer);
  }, [running, gameOver, quizOpen]);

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
          style={{ borderRadius: 10, border: '1.5px solid var(--gq-hairline)', maxWidth: '100%' }}
          aria-label="Cyber Snake game board"
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 48px)', gap: 6 }}>
          <div />
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: -1 })} aria-label="Up">↑</button>
          <div />
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: -1, y: 0 })} aria-label="Left">←</button>
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 0, y: 1 })} aria-label="Down">↓</button>
          <button type="button" className="sample-chip" onClick={() => setDirection({ x: 1, y: 0 })} aria-label="Right">→</button>
        </div>

        {!running && !gameOver && !quizOpen && (
          <button type="button" className="btn-primary" onClick={() => setRunning(true)}>
            Start Game
          </button>
        )}

        {gameOver && (
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'var(--gq-orange)', fontWeight: 600, margin: '0 0 10px' }}>
              Game Over — Final Score: {score}
            </p>
            <button type="button" className="btn-primary" onClick={resetGame}>
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="card-surface" aria-live="polite">
        <span className="overline">SCAM CHECKPOINT</span>
        {!quizOpen ? (
          <div>
            <h2 className="card-heading" style={{ color: '#ffffff' }}>
              Collect 3 packets to unlock a scam quiz
            </h2>
            <p className="card-sub">
              Use Arrow keys, WASD, or the D-pad. Every 3rd packet triggers a
              scam-spotting checkpoint (+50 bonus points for right answers, -1 heart for misses).
            </p>
            <div className="sb-stat-pill" style={{ display: 'inline-block' }}>
              PACKETS TO NEXT QUIZ: <strong>{3 - (packets % 3)}</strong>
            </div>
          </div>
        ) : (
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
                  {quizGuess === currentCase.label ? 'Correct! +50 Bonus Points' : 'Missed! -1 Heart'}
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
                {!gameOver && (
                  <button type="button" className="btn-primary" onClick={resumeFromQuiz}>
                    Resume Snake
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
