# unScam — AI Scam Shield

Paste a suspicious SMS, email, offer or link. unScam returns a verdict, a 0–100 risk score, the
evidence behind it, the con's kill chain, and concrete next steps — in milliseconds, with no account
and no database.

It ships with a **frozen scam classifier that runs on the edge**, so the product has no recurring
inference bill. Built for **Cloudflare Pages + Pages Functions** on the free tier. React + Vite in
front.

**Live:** https://unscam.pages.dev

## Full story (what we built)

![unScam pipeline flow](public/flow.gif)

### End-to-end flow

```mermaid
flowchart TD
    A["1. Kaggle + public datasets<br/>515k Kaggle scam rows<br/>UCI SMS + HF phishing<br/>177k unique source library"] --> B["2. Best-candidate selection<br/>Hard cases: UPI/KYC, digital arrest,<br/>Hinglish, lookalike domains, threats"]
    B --> C["3. OpenRouter decision layer (offline)<br/>Cheap decision model labels best candidates<br/>1,425 structured decisions"]
    B --> D["4. Adaption teacher (offline)<br/>Invent 205 + Improve 72 + Decisions 207<br/>Adversarial 137 (5s-gap batches)"]
    C --> E["5. Merge + clean training corpus"]
    D --> E
    E --> F["6. Adaption AutoScientist (lab)<br/>Upload dataset + objective<br/>Train/evaluate, export best result"]
    F --> G["7. Freeze small model (local CPU)<br/>npm run train<br/>Signed-hashed n-gram logreg"]
    G --> H["8. Cloudflare Pages + Functions<br/>Frozen model + rules<br/>$0 per user, no LLM runtime"]
    H --> I["User: verdict + score + evidence<br/>+ pre-scam shield + BYOK (own key)"]
    H -. "iterate with new scam patterns" .-> B
    F -. "distill/export decisions" .-> E
```

### What each tool did

| Layer | Tool | What it did | Runtime cost |
|---|---|---|---|
| Data source | Kaggle + public datasets | 515k Kaggle scam rows + UCI SMS + HF phishing emails; 177k unique source library | $0 |
| Decision layer | OpenRouter (cheap model) | Offline labeling/decision pass on best candidates (1,425 rows) | offline only |
| Teacher | Adaption (API) | Invent 205, Improve 72, Decisions 207, Adversarial 137, teacher-labeled rows; AutoScientist-ready dataset prepared | offline only |
| Training | Local CPU (Node) | Deterministic training (`npm run train`), frozen int8 model | $0 |
| Runtime | Cloudflare Pages/Functions | Serves frozen model + rules in browser/edge | $0 per user |
| Optional user BYOK | OpenRouter/OpenAI-compatible/local | User brings own key in browser memory; never sent to unScam | user-paid |

### The key rule

**No customer depends on our API keys.** The live app runs on the frozen model + deterministic rules on Cloudflare. OpenRouter/Adaption/Kaggle are used only in the offline training/distillation pipeline.

## The moat

Most "AI scam detector" demos are a prompt wrapped around a paid model. That is not a moat: the
model is rented, the cost scales with usage, and every competitor can call the same API.

unScam inverts it:

1. **Teachers label data offline.** OpenRouter (cheap decision layer) and Adaption (invent/improve/decision teacher) are used offline to label, generate, and refine training data. Their output is reviewed and committed as examples, not called in production.
2. **A student ships with the app.** `scripts/train-model.mjs` trains a signed-hashed n-gram
   logistic-regression classifier over **4,096 buckets**, quantises it to int8 and commits **~31 KB**
   of JSON. The same file is imported by the browser bundle and the Pages Function.
3. **Marginal cost is zero.** Every scan is scored locally or in the Worker. No API key, no vendor
   dependency, no per-check bill — the deploy stays inside Cloudflare's free tier.
4. **Deterministic rules keep it honest.** The model is a bounded second opinion. It may nudge a
   score or promote a borderline case, but it can never invent a `scam` verdict on clean text and
   can never override hard rule evidence.

The moat compounds in a second way: shared verdicts (below) are privacy-preserving, so the product
spreads without collecting messages, and every public example is a labelled training row you can
review and add.

### Is it a small LLM?

No — and that is deliberate. It is a **linear classifier over hashed token and bigram features**,
not a generative transformer. It has no vocabulary, no attention and no ability to write text. That
buys determinism, auditability, a 31 KB payload and sub-millisecond scoring, which is exactly what a
verdict layer needs. The generative model stays where it belongs: offline, labelling and explaining.

### How it spreads

- **Shareable verdict links.** `Share verdict` packs the score, verdict, type and top red flags into
  the URL **fragment** (`#v=…`). Fragments are never sent to a server, so the link carries no message
  text and needs no database — but it still previews in a group chat.
- **Installable PWA.** The app registers a service worker over HTTPS, so it opens offline after the
  first visit. A scam checker that works on a plane or in a bad-signal parking garage is the one
  people keep.
- **Explain, don't gate.** The kill-chain view ("hook → borrowed trust → pressure → extraction")
  teaches the pattern, which is more shareable than a bare score.

### What we took from OSS

The design borrows the parts of open-source security tooling that age well: rule sets that are
readable, versioned and testable (YARA/Suricata); hashed feature spaces that avoid a vocabulary
(SparseML/scikit-learn hashing tricks); reproducible offline training with seeded shuffles (MLRepro);
static-first deployment with no server state (the Jamstack); and progressive enhancement where the
core verdict never depends on a network call. The result is a security product whose evidence can be
diffed in a pull request.

## Two layers, one answer

1. **Distilled model + deterministic forensics (free, <5 ms).** URL structure, brand impersonation,
   homoglyphs, hidden Unicode, credential/OTP harvesting, payment pressure and delivery lures are
   checked in code. The committed classifier adds a learned opinion inside a bounded band.
2. **Optional AI explanation.** Sensitive identifiers are redacted first, then the model writes the
   summary and advice. It may raise risk but can never lower a verdict that hard evidence
   established.

```mermaid
flowchart LR
    U["Browser"] -->|"POST /api/analyze"| FN["Pages Function"]
    FN --> EDGE["Distilled model + forensics<br/>playbook + score"]
    EDGE -->|"redacted text + scored signals"| AI["Adaption Labs<br/>optional, redacted"]
    AI --> MERGE["Validated merge<br/>risk can only rise"]
    EDGE --> MERGE
    MERGE -->|"verdict, score, evidence, tactics"| U
    U -.->|"network down"| LOCAL["Same engine in the browser"]
    U -.->|"Share verdict"| LINK["#v= fragment<br/>no server, no message text"]
```

The same engine (`src/lib/forensics.ts`) runs in the browser. If the API is unreachable the UI runs
it locally and says so instead of silently faking a result.

## What it checks

- **Distilled classifier** — signed-hashed unigrams/bigrams, 4,096 buckets, int8 weights, holdout
  accuracy **94.4%** / F1 **0.92** on 36 examples from a 183-example corpus. Integrity is checked by
  SHA-256 in the test suite.
- **Domain forensics** — registrable domain (multi-part suffix aware), Punycode decoding, confusable
  skeletons, edit distance, and four impersonation heuristics: typosquat, homoglyph, brand in a
  subdomain of an unrelated domain, and brand + lure word on an unrelated domain. Shared cloud
  infrastructure (`amazonaws.com`, `googleapis.com`, …) is allowlisted.
- **URL signals** — raw IP hosts, `user:pass@host` masking, shorteners, high-abuse TLDs, non-standard
  ports, plain `http://`, defanged indicators (`hxxp`, `[.]`) refanged. Bare domains are extracted.
- **Obfuscation** — zero-width characters, bidi overrides, Unicode tag characters (ASCII smuggling),
  mixed Latin/Cyrillic/Greek homoglyphs.
- **Content** — 29 fraud patterns across urgency, credentials, payments, delivery, contact pressure
  and pretexts (fake check, tech support, authority impersonation).
- **Attack playbook** — matched signals are mapped to tactics and four kill-chain stages, each with
  the one counter-move that breaks that lever.
- **Redaction** — Luhn-validated card numbers, government IDs, emails, phones, IBANs, crypto wallets
  and URL-embedded logins are replaced before anything reaches a model.

Scoring uses per-category ceilings so one noisy category cannot saturate the score. A critical signal
(seed-phrase request, gift-card demand, bidi filename) forces a `scam` verdict and lifts the score
floor, so the label and number can never disagree.

## Privacy and security

- No database, accounts or server-side history. The session strip lives in React state only.
- Shared verdicts live in the URL fragment; the original message is never encoded.
- The AI call is optional, off without a key, and can be hard-disabled with `AI_ENABLED=false`.
- The API is same-origin checked, size-limited and token-bucket rate-limited per isolate; a single
  client cannot burn AI credits in a loop.
- Strict CSP without `'unsafe-inline'`, HSTS, COOP/CORP, frame denial, `nosniff`, and a restrictive
  permissions policy in `public/_headers`.
- All styling is in CSS files, so the policy can forbid inline styles entirely.

## Local development

```bash
npm install
cp .env.example .dev.vars      # optional: add ADAPTION_API_KEY
npm test                       # 116 Vitest tests, 11 files
npm run build                  # tsc -b && vite build
npm run dev                    # Vite on :5173
npx wrangler pages dev dist --port 8788   # serves /api/* for local UI work
```

`vite.config.ts` proxies `/api` to `127.0.0.1:8788`, matching `wrangler pages dev`.

## Training the student

The corpus is `training/corpus.jsonl` (`{"y":0|1,"t":"..."}`) and the pipeline is dependency-free and
reproducible: a deterministic hash split, seeded shuffles, no timestamps.

```bash
npm run train                                   # writes src/model + public/model copies
UNSCAM_VERBOSE=1 npm run train                  # print holdout mistakes
UNSCAM_DIMS=8192 UNSCAM_EPOCHS=200 npm run train
```

The trainer exits non-zero if holdout accuracy drops below 0.90. Rerunning on the same corpus
produces byte-identical weights and SHA-256.

To label new examples with the teacher (never in production):

```bash
npm run distill -- --input unlabelled.jsonl --limit 50
# review training/candidates.jsonl, merge good rows into training/corpus.jsonl, then npm run train
```

## Deploy

Manual:

```bash
npm run build
npx wrangler pages deploy dist --project-name=unscam --branch=main
```

CI: `.github/workflows/deploy.yml` typechecks, tests and builds on every PR, then deploys `main` with
`cloudflare/wrangler-action`. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the repo
secrets. Set `ADAPTION_API_KEY` in **Cloudflare Pages → Settings → Environment variables** only if
you want the optional AI explanation.

## Project layout

```
src/
  types/scam.ts        shared contracts (UI + Worker, dependency-free)
  lib/domain.ts        registrable domain, punycode, skeletons, edit distance
  lib/brands.ts        28-brand impersonation registry + infrastructure allowlist
  lib/patterns.ts      29 fraud-pattern rules + severity mapping
  lib/modelFeatures.ts shared tokeniser/hashing (trainer + runtime)
  lib/classifier.ts    distilled-model inference + MODEL_INFO
  lib/playbook.ts      tactics and kill-chain fingerprinting
  lib/share.ts         fragment-only verdict links (validated, clamped)
  lib/redact.ts        PII redaction for the AI path
  lib/forensics.ts     engine: URL extraction, signals, scoring, model blend, narrative
  lib/ai.ts            AI response validation + non-downgrading merge + prompt
  lib/format.ts        labels, plain-text report, relative time
  hooks/               useScan (API + local fallback), useHealth
  components/          Header, Hero, Scanner, VerdictPanel, AttackPath, SessionHistory,
                       SharedVerdictCard, HowItWorks, Footer
functions/api/         analyze.ts (POST), health.ts (GET)
scripts/               train-model.mjs, distill-with-adaption.mjs
training/              corpus.jsonl (183 labelled examples)
src/model/             scam-model.json (committed, checksummed)
tests/                 11 files: domain, brands, forensics, redact, ai, handler, classifier,
                       playbook, share, a11y (SSR), WCAG contrast
public/                _headers, robots.txt, manifest.webmanifest, sw.js, icons
```

## Design

The interface follows the Betterment-derived system in `betterment.design.md`: navy `#000b50`,
cream `#f9f0e2`, cobalt `#1d6ae5`, gold `#ffc729` as a background accent only, serif display headings
at 32px+, 20px cards, 3px buttons, and the compound `--btm-card-shadow` on cards only. Contrast is
enforced by a WCAG AA test, and the scanner's channel picker, focus management, live verdict
announcement and 44px touch targets are covered by an SSR accessibility test. Lighthouse on the
built app scores **100 accessibility, 100 best practices and 100 SEO**.

## Known limits (stated in the product too)

unScam cannot see the page behind a link, verify a sender, or recover money. It is a fast second
opinion; your bank and the official app remain the source of truth. If money has already moved,
contact the bank first — the first hours matter most.
