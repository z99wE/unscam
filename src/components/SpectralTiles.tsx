export function SpectralTiles() {
  return (
    <div className="spectral-wrapper" aria-hidden="true">
      <div className="spectral-light" />
      <div className="spectral-grid">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="spectral-tile" />
        ))}
      </div>
    </div>
  );
}
