const TELEMETRY_ITEMS = [
  'PUNYCODE_GUARD: ACTIVE',
  'HOMOGLYPH_SCAN: 0.4MS',
  'CREDENTIAL_MASK: ENABLED',
  'BRAND_LEVENSHTEIN: 16_GUARDS',
  'SEED_PHRASE_TRAP: ARMED',
  'PII_REDACTION: STRICT',
];

export function TerminalNoise() {
  return (
    <div className="terminal-noise" aria-hidden="true">
      <div className="terminal-track">
        {[...TELEMETRY_ITEMS, ...TELEMETRY_ITEMS].map((item, idx) => (
          <span key={idx} className="terminal-token">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
