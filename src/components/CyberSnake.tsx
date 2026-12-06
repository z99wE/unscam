import { useEffect, useRef, useState } from 'react';

const GRID = 16;
const CELL = 20;
const SIZE = GRID * CELL;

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [running, setRunning] = useState(true);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const snakeRef = useRef<Point[]>([
    { x: 6, y: 8 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
  ]);
  const foodRef = useRef<Point>({ x: 11, y: 8 });

  function resetGame() {
    snakeRef.current = [
      { x: 6, y: 8 },
      { x: 5, y: 8 },
      { x: 4, y: 8 },
    ];
    dirRef.current = { x: 1, y: 0 };
    foodRef.current = randomFood(snakeRef.current);
    setScore(0);
    setGameOver(false);
    setRunning(true);
  }

  function setDirection(next: Point) {
    const cur = dirRef.current;
    if (cur.x + next.x === 0 && cur.y + next.y === 0) return;
    dirRef.current = next;
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const draw = () => {
      ctx.fillStyle = '#050506';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Subtle grid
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

      // Food (hot orange)
      const f = foodRef.current;
      ctx.fillStyle = '#f43e01';
      ctx.fillRect(f.x * CELL + 3, f.y * CELL + 3, CELL - 6, CELL - 6);

      // Snake
      snakeRef.current.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#ffffff' : '#f43e01';
        ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
      });
    };

    draw();
    if (!running || gameOver) return;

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
      } else {
        nextSnake.pop();
      }
      snakeRef.current = nextSnake;
      draw();
    }, 135);

    return () => clearInterval(timer);
  }, [running, gameOver]);

  return (
    <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', maxWidth: 320, alignItems: 'center' }}>
        <span className="overline" style={{ margin: 0 }}>CYBER SNAKE</span>
        <div className="sb-stat-pill">SCORE: <strong>{score}</strong></div>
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

      {gameOver && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--gq-orange)', fontWeight: 600, margin: '0 0 10px' }}>
            Game Over — Score: {score}
          </p>
          <button type="button" className="btn-primary" onClick={resetGame}>
            Play Again
          </button>
        </div>
      )}
    </div>
  );
}
