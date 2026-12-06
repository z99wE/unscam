# unScam — Full Project Context

Living project memory. Update this file when the architecture or pending actions change.

## Overview

**unScam** is an AI scam shield for Cloudflare Pages + Pages Functions (free tier). A user pastes a
suspicious SMS, email, offer or URL; a committed distilled model plus deterministic forensics produce
a verdict, a 0–100 score, evidence, the con's kill chain and next steps; an optional Adaption Labs
teacher adds a plain-English explanation and is never needed at runtime.

- **Live deployment:** https://unscam.pages.dev (deployment https://943e5ee6.unscam.pages.dev)
- **Local repo:** `/Users/souvikchakraborty/shippa/unScam` (branch `main`, no remote configured yet)
- **Design system:** `betterment.design.md` — navy `#000b50`, cream `#f9f0e2`, cobalt `#1d6ae5`,
  gold `#ffc729` as a background accent only, serif display headings, 20px cards, 3px buttons.

## Current status

- `npm test` — **136/136 passing** across 12 files (domain, brands, forensics, redact, ai, handler,
  classifier integrity/quality, playbook, share, provenance, SSR accessibility, WCAG contrast).
- `npm run build` — clean `tsc -b` under strict TypeScript (`noUncheckedIndexedAccess`,
  `noUnusedLocals`, `noUnusedParameters`) and a clean Vite production build.
- Engine `2.2.0`, 28 brand guards, 29 pattern rules, 4,096-bucket distilled model.
- Model: 183 examples (87 scam / 96 legitimate), holdout accuracy **0.9444**, precision/recall/F1
  **0.9231**, 31,463-byte JSON, SHA-256 `bb902698…`; integrity is asserted in tests.
- Lighthouse on the built app: **100 accessibility / 100 best practices / 100 SEO**.
- Offline shell verified with the dev server stopped: the app mounts from `unscam-shell-v2` and a
  scan falls back to the in-browser engine with a visible "analysed locally" notice.
- No git remote; the work is committed locally (`9ef0928` + follow-ups) and deployed from that tree.
- `gh` is authenticated as `z99wE` with `repo` + `workflow` scopes, so no re-auth is needed.

## Architecture

```mermaid
flowchart LR
    U["Browser"] -->|"POST /api/analyze"| FN["Pages Function"]
    FN --> EDGE["Distilled model + forensics (src/lib/forensics.ts)"]
    EDGE -->|"redacted text + scored signals"| AI["Adaption Labs (offline teacher; optional runtime explainer)"]
    AI --> MERGE["mergeAnalysis — risk can only rise"]
    EDGE --> MERGE
    MERGE -->|"JSON result"| U
    U -.->|"API unreachable"| LOCAL["Same engine in-browser + visible notice"]
    U -.->|"Share verdict"| LINK["#v= fragment — no server, no message text"]
```

## Moat / positioning

- **Teacher, not subscription.** Adaption labels data offline; the shipped artifact is a 31 KB
  hashed linear classifier with zero marginal inference cost. Runtime never depends on Adaption.
- **Not an LLM.** It is a linear classifier over hashed unigrams/bigrams — no vocabulary, no
  generation, no attention. Deterministic, auditable, sub-millisecond, ~31 KB.
- **Bounded blend.** The model may add at most +8 (and remove at most 4) inside a tier; critical
  rule evidence always decides and a non-scam baseline can only cross to `scam` with model ≥ 88.
- **Growth loop.** Fragment-only share links (privacy-preserving, no DB) and an offline PWA.
- **OSS lessons.** Readable/testable rule packs, hashed feature spaces, reproducible seeded training,
  static-first/no-server-state deployment, progressive enhancement.

## Key files

- `src/types/scam.ts` — dependency-free shared contracts (signals, URLs, playbook, result, health).
- `src/lib/domain.ts` — registrable domain (multi-part suffixes), RFC 3492 punycode decoder,
  confusable skeletons, capped Levenshtein distance, `hostMatches`.
- `src/lib/brands.ts` — 28-brand registry, `TRUSTED_INFRASTRUCTURE` allowlist, `LURE_WORDS`, four
  ordered impersonation heuristics.
- `src/lib/patterns.ts` — 29 `PatternRule`s across urgency, credentials, finance, delivery, contact
  and pretext categories; `severityForWeight`, `patternCount`.
- `src/lib/modelFeatures.ts` — shared normalise/tokenise/hash pipeline. The trainer and runtime must
  import this same file or weights silently drift.
- `src/lib/classifier.ts` — `classifyText` (int8 weights, sigmoid, bounded confidence) and
  `MODEL_INFO`; imports the committed JSON.
- `src/lib/playbook.ts` — maps signal ids/categories/URL flags to tactics and four kill-chain stages,
  ordered by weight, with a counter-move per tactic.
- `src/lib/share.ts` — base64url encode/decode of a compact verdict, strict validation/clamping,
  `readSharedVerdict` for `#v=`.
- `src/lib/redact.ts` — Luhn-gated card redaction, SSN/NI, email, phone, IBAN, crypto wallet and URL
  credential passes; `describeRedactions`.
- `src/lib/forensics.ts` — URL extraction, obfuscation signals, URL signals, content rules,
  category-capped scoring, model blend, `resolveVerdict`, confidence, scam type, summary, steps,
  playbook attachment, staged check trace. `ENGINE_VERSION = '2.2.0'`.
- `src/lib/ai.ts` — `sanitizeEnrichment`, `mergeAnalysis` (never downgrades), `buildPrompt`.
- `src/lib/format.ts` — labels, engine label, plain-text report, relative time.
- `src/hooks/useScan.ts` — API call, response validation, visible local fallback.
- `src/hooks/useHealth.ts` — reports AI/model configuration; never gates scanning.
- `src/components/` — Header, Hero, Scanner (mode switch, fieldset/legend radios, 44px targets),
  VerdictPanel (aria-live, focus target, model chip, share, check trace), AttackPath,
  OriginCheck/OriginReport/ProvenancePanel (local image provenance, no upload), SessionHistory,
  SharedVerdictCard, HowItWorks, Footer.
- `src/styles/tokens.css` + `src/styles/app.css` — all styling in CSS, no inline styles.
- `functions/api/analyze.ts` — method/body/size/origin guards, per-isolate token buckets, edge
  analysis, staged cost gate (paid explanation only for non-clean suspicious results when enabled),
  optional redacted AI call, validated merge; never 500s on model failure.
- `functions/api/health.ts` — engine version, counts, distilled-model metadata, AI configuration.
- `scripts/train-model.mjs` — dependency-free reproducible trainer; writes both model copies and
  fails below 0.90 holdout accuracy. Also `npm run train`.
- `scripts/distill-with-adaption.mjs` — offline teacher-labelling helper writing reviewed candidates
  to `training/candidates.jsonl`; never merges automatically. `npm run distill`.
- `training/corpus.jsonl` — 183 labelled examples.
- `tests/` — 11 files, including model SHA integrity, score separation on known scams vs legitimate
  text, playbook mapping, share round-trip/tampering, SSR a11y and WCAG AA contrast.
- `public/_headers` — CSP (no `'unsafe-inline'`, `worker-src`, `manifest-src`), HSTS, COOP, CORP,
  frame denial, no-cache for `/sw.js`.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icon-*.png` — installable offline PWA.
  The worker is registered only in production builds (`import.meta.env.PROD`), so Vite dev/HMR is
  never shadowed; cache `unscam-shell-v3` precaches individually so one bad URL cannot discard the
  shell, and API responses are never cached.
- `public/robots.txt` — allow crawl, disallow `/api/`; production shell is served for unknown paths.
- `src/vite-env.d.ts` — Vite client types for `import.meta.env.PROD`.
- `.github/workflows/deploy.yml` — lint/test/build on PRs, deploy `main` via wrangler-action.
- `.env.example` — every optional key, including `AI_ENABLED` and rate limits.

## Bugs fixed in the rebuild (do not regress)

1. Stateful `/g` regex on `ZERO_WIDTH_REGEX.test()` made obfuscation detection nondeterministic.
2. `amazonaws.com` matched the Amazon brand; shared infrastructure is now allowlisted.
3. Any `@` in the text was treated as credential masking; now only real URL userinfo counts.
4. Per-hostname URL signal ids collided as React keys; ids now include the URL index and are deduped.
5. AI merge could return `scam` with a score of 10; verdict and score resolve together and the model
   can never lower the tier.
6. Raw model JSON reached the UI; every field is validated, clamped and truncated.
7. Prompt injection could talk the analyser into "safe"; the merge floor blocks downgrades.
8. Bare domains (`chase-verify.xyz`) were not analysed; they are extracted now.
9. API failures were swallowed; the UI now states when it fell back to the local engine.
10. `mainLabel` mishandled multi-part suffixes (`paypal.co.uk` → `paypal.co`).
11. The model could have condemned clean text on its own; the blend is now bounded and never fires
    without at least one rule signal.
12. Plain cobalt body links sat just below AA on cream; links use the darker cobalt step and a
    contrast test enforces it.
13. Lighthouse found three real defects, now fixed: `/100` score text used `opacity: 0.75` and failed
    AA; history chips overrode their accessible name with `aria-label` (visible-label mismatch); and
    `/robots.txt` fell through to the SPA shell. Score text now inherits the AA risk colour, the chip's
    visible text is its accessible name with an appended screen-reader score, and `robots.txt` exists.
14. `cache.addAll` on `/index.html` failed because Pages 308-redirects it to `/`, which discarded the
    whole precache. The shell now precaches `/` and adds each URL independently.

## Commands

```bash
npm install
npm test                                                    # vitest run
npm run build                                               # tsc -b && vite build
npm run dev                                                 # Vite :5173
npm run train                                               # rebuild + commit model JSON
npm run distill -- --input file.jsonl --limit 50            # teacher labels offline
npx wrangler pages dev dist --port 8788                     # local Functions for /api/*
npx wrangler pages deploy dist --project-name=unscam --branch=main
```

## New close-but-distinct features (2026-12-06)

- **Escalation-only explanation gate + visible check receipt.** Inspired by the "screen cheap, escalate
  only when suspicious" pattern, but not named or implemented as any competitor feature. Every check
  runs the cheap on-device/edge screen (distilled model + link structure) and the deep rule read; the
  paid language-model explanation runs only for non-clean results, when AI is configured, and within
  rate limits. The UI shows a "How this was checked" receipt (ran/skipped, ms, reason) so the cost
  decision is auditable.
- **Local image provenance check.** Inspired by image/screenshot scam checking, but deliberately not a
  pixel "deepfake detector" and not named after any competitor feature. A new "Image or screenshot"
  mode reads the file's own evidence in the browser (EXIF camera tags, editor software, generator
  signatures, C2PA/IPTC synthetic-media markers, dimension heuristics). No image bytes or pixels are
  uploaded; no model call; no new dependency. The report states confidence and limits (stripped/forged
  metadata is not proof either way).

## Pending user actions

1. **Push decision (not taken).** A remote is still not configured; the commit is local and the
   build is deployed directly. To publish later:
   `gh repo create unscam --public --source=. --push` (needs explicit confirmation — the repo would
   become publicly visible).
2. **Optional Adaption Labs key.** Production is currently deployed with `aiConfigured:false`, so the
   AI explanation is off and the edge engine does all the work. Add `ADAPTION_API_KEY` in Cloudflare
   Pages → Settings → Environment variables (then redeploy) or `.dev.vars` locally. Set
   `AI_ENABLED=false` to guarantee spend stays at zero even if a key is added.
3. **CI secrets.** Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` before relying on the
   GitHub Actions deploy job.
