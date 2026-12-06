# unScam

unScam is an AI-powered scam-detection web app that helps people check suspicious messages, links, and screenshots before they act. It returns a clear verdict, a 0–100 risk score, the evidence behind the decision, a plain-English explanation of the scam pattern, and safe next steps.

**Live app:** https://unscam.pages.dev  
**Source code:** https://github.com/z99wE/unscam

## Solution

Scam messages work by creating urgency and pushing people into one dangerous action: click a link, share an OTP/PIN, approve a UPI collect request, install a remote-access app, or send money. unScam is built to interrupt that moment.

A user can paste an SMS, WhatsApp message, email, DM, job offer, or link (or drop in a screenshot/image). unScam analyzes it locally/on the edge and answers four questions:

1. Is this likely safe, suspicious, or a scam?
2. Why?
3. What is the attacker trying to make me do?
4. What should I do right now?

The product is designed for real-world use: fast, private, mobile-friendly, installable, and free to run at scale.

## Key Features

- **Instant scam verdict:** Safe / Suspicious / Scam with a 0–100 risk score.
- **Evidence-based explanation:** Highlights the signals behind the result (urgency, credential theft, fake payment flows, impersonation, suspicious links, etc.).
- **Kill-chain view:** Shows how the scam works: hook → borrowed trust → pressure → extraction, plus the action that breaks it.
- **Pre-Scam Shield:** A before-the-scam decision checklist for live situations (OTP requests, UPI collect, digital arrest, remote-access install, job/task scams, disconnection threats).
- **Image/screenshot provenance check:** Reads local image metadata in the browser to flag editor/generator/C2PA traces; pixels are not uploaded.
- **Multilingual + India-focused coverage:** Detects common global scams and India-specific patterns (UPI/KYC/bank impersonation, Aadhaar/PAN/FASTag/electricity/courier/digital-arrest).
- **Privacy by default:** No account, no database, no stored message history on the server. Share links use URL fragments, so the original message is not sent to the server.
- **Works offline after first load:** Installable PWA with service-worker caching.
- **BYOK second opinion (optional):** Users can bring their own OpenAI-compatible/OpenRouter/local model key. The key stays in browser memory, is sent directly to the chosen provider, and never goes to unScam.
- **Frozen edge inference:** The shipped model runs in Cloudflare Pages/Functions and the browser with $0 per check and no external runtime model dependency.

## Real-World Applications

- **Everyday users:** Quickly check suspicious bank/UPI/courier/job/refund messages before clicking or paying.
- **Families and seniors:** Use the Pre-Scam Shield during a live call or message to decide “stop, verify, or proceed.”
- **India digital payments:** Detect UPI collect/PIN traps, fake KYC, impersonated bank/support messages, and digital-arrest pressure tactics.
- **Workplaces and support teams:** Triage suspicious emails/messages and give staff a consistent safe-action checklist.
- **Community sharing:** Share a privacy-safe verdict link without exposing the original message content.

## Full Pipeline

![unScam pipeline flow](public/flow.gif)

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

## How It Works

### Runtime (what users interact with)

1. **Deterministic forensics (edge/browser):** URL/domain checks, impersonation heuristics, obfuscation detection, credential/payment lure patterns, and scam playbook mapping.
2. **Frozen distilled model (edge/browser):** a signed-hashed n-gram logistic-regression classifier (4,096 buckets, int8 weights) adds a bounded risk signal.
3. **Safety merge:** the model can raise caution, but it cannot override hard evidence or downgrade a dangerous verdict.
4. **Actionable output:** verdict, score, evidence, kill chain, and next steps.

### Offline training/distillation (how the model improves)

1. **Data sources:** Kaggle/public scam datasets + curated examples.
2. **OpenRouter decision layer:** cheap offline model labels hard candidates with structured decisions.
3. **Adaption teacher:** used offline for Invent, Improve, hard-case decisions, and adversarial generation.
4. **AutoScientist-ready dataset:** prepared for Adaption AutoScientist training/evaluation.
5. **Freeze and deploy:** train locally (`npm run train`), commit the frozen model, deploy to Cloudflare.

This keeps runtime cost at zero while still using stronger models offline to improve the frozen detector.

## Technical Implementation

- **Frontend:** React + Vite + TypeScript (strict mode), custom CSS, no icon dependency.
- **Backend:** Cloudflare Pages Functions (`/api/analyze`, `/api/health`).
- **Model:** signed hashed unigram/bigram logistic regression, quantized to int8, shipped as JSON.
- **Training:** deterministic local script (`scripts/train-model.mjs`) with reproducible corpus/artifacts.
- **Safety/privacy:** no message database, same-origin API checks, size/rate limits, strict CSP/security headers, redaction before any optional BYOK model call.
- **Testing:** Vitest + Testing Library + axe accessibility checks.

## Project Links and Supporting Materials

- **Live app:** https://unscam.pages.dev
- **GitHub repository:** https://github.com/z99wE/unscam
- **Model card:** [`training/artifacts/MODEL_CARD.md`](training/artifacts/MODEL_CARD.md)
- **Model manifest:** [`training/artifacts/model-manifest.json`](training/artifacts/model-manifest.json)
- **Holdout metrics:** [`training/artifacts/holdout-metrics.json`](training/artifacts/holdout-metrics.json)
- **Training corpus:** [`training/corpus.jsonl`](training/corpus.jsonl)
- **Source library (177k rows):** [`training/corpus.source-100k.jsonl`](training/corpus.source-100k.jsonl)
- **AutoScientist dataset/objective:** [`training/autoscientist/`](training/autoscientist/)
- **Architecture notes:** [`ARCHITECTURE.md`](ARCHITECTURE.md)
- **Project context:** [`CONTEXT.md`](CONTEXT.md)

## Local Development

```bash
npm install
cp .env.example .dev.vars
npm run dev
```

Quality checks:

```bash
npm test
npm run build
```

Train/freeze the model locally (CPU, deterministic):

```bash
npm run train
```

## Deployment (Cloudflare)

```bash
npm run build
npx wrangler pages deploy dist --project-name=unscam --branch=main
```

## Security and Privacy Notes

- No user accounts and no server-side message database.
- Shared verdict links store only the verdict payload in the URL fragment (not the original message).
- The optional BYOK model call is browser-direct; keys are memory-only and never sent to unScam.
- The default runtime does not depend on Adaption/OpenRouter/Kaggle.

## License

MIT
