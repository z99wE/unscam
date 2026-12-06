const COINS = [
  { label: 'Phishing text', x: 10, y: 18, size: 132, delay: '0s', dur: '7s', tint: 'lavender' },
  { label: 'Fake website', x: 58, y: 8, size: 156, delay: '-1.8s', dur: '8.5s', tint: 'orange' },
  { label: 'Suspicious offer', x: 24, y: 56, size: 118, delay: '-3.2s', dur: '7.6s', tint: 'glass' },
  { label: 'Pressure trick', x: 66, y: 52, size: 140, delay: '-0.9s', dur: '9s', tint: 'lavender' },
  { label: 'Safe move', x: 42, y: 34, size: 110, delay: '-4.6s', dur: '6.8s', tint: 'orange' },
] as const;

export function GlassCoins() {
  return (
    <div className="glass-coins" aria-hidden="true">
      <div className="glass-coins-glow glass-coins-glow-a" />
      <div className="glass-coins-glow glass-coins-glow-b" />
      {COINS.map((coin) => (
        <div
          key={coin.label}
          className={`coin coin-${coin.tint}`}
          style={{
            left: `${coin.x}%`,
            top: `${coin.y}%`,
            width: coin.size,
            height: coin.size,
            animationDelay: coin.delay,
            ['--dur' as string]: coin.dur,
          }}
        >
          <div className="coin-rim">
            <div className="coin-face coin-face-front">
              <span className="coin-mark">!</span>
            </div>
            <div className="coin-face coin-face-back">
              <span className="coin-label">{coin.label}</span>
            </div>
          </div>
        </div>
      ))}
      <div className="glass-coins-caption">
        <span className="glass-coins-caption-dot" />
        <span>Spot the trick before it lands</span>
      </div>
    </div>
  );
}
