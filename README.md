# unScam

unScam helps people spot digital scams before they take the bait. Paste a suspicious message, email, fake offer, website link, or screenshot and get a clear answer: how risky it looks, why, and what to do next.

**Live app:** https://unscam.pages.dev  
**Source code:** https://github.com/z99wE/unscam  
**Deployment:** Cloudflare Pages (auto-deployable via Wrangler/Pages)

## About

unScam is a free, privacy-first scam checker. It helps users identify phishing messages, fraudulent websites, fake offers, suspicious emails, and social-engineering attempts, then gives a clear risk score, plain-language reasons, and safe next steps. It also includes a Cyber Snake practice game powered by AutoScientist-augmented scam examples.

## The problem it solves

Scams don’t look like scams anymore. A phishing text looks like your bank. A fake website looks one letter off. A job offer looks real until it asks for a fee. A “support” call creates panic and pushes you to act fast.

unScam is built for that moment. It checks suspicious content, explains the danger in plain language, and gives people a safer next move before they click, pay, share an OTP, or install something they shouldn’t.

## What it covers

- **Phishing messages** — bank/UPI/KYC/account-alert texts, WhatsApp messages, DMs.
- **Fraudulent websites & links** — lookalike domains, fake login/payment pages, suspicious short links.
- **Fake offers** — job/task scams, refunds, prizes, investment traps, “too good to be true” deals.
- **Suspicious emails** — impersonation, urgency, credential theft, malicious instructions.
- **Social-engineering attempts** — digital arrest threats, OTP/PIN pressure, remote-access requests, fear/urgency tactics.

## Key features

- **Clear verdict:** Safe / Suspicious / Scam with a 0–100 risk score.
- **Why it looks risky:** Shows the exact signals behind the result (impersonation, urgency, fake payment flow, credential theft, suspicious link, etc.).
- **How the scam works:** A simple breakdown of the trick — hook, borrowed trust, pressure, and the action the scammer wants.
- **Actionable guidance:** Every result ends with plain next steps: pause, verify, block, report, or proceed carefully.
- **Pre-Scam Shield:** A quick decision checklist for live situations (OTP requests, UPI collect, digital arrest, remote-access install, job/task scams, disconnection threats).
- **Play (Cyber Snake):** A retro snake game where each move is powered by a real scam-spotting question. Pick “Scam” or “Safe”, learn why, and grow your score. The game questions are data-driven and refreshed from AutoScientist-augmented data.
- **Screenshot/image check:** Reads image details in the browser to flag editing/generator traces; the image itself is not uploaded.
- **Multilingual + India-aware:** Handles common global scams and India-specific patterns (UPI, KYC, Aadhaar/PAN, FASTag, courier, electricity, bank impersonation, digital arrest).
- **Private by default:** No account, no saved message history, no message database. Shared result links do not include the original message.
- **Works after first load:** Installable PWA with offline support.
- **Optional second opinion:** A user can use their own AI access for an extra check. The key stays in the browser tab and is never sent to unScam.
- **Free to run:** The built-in checker runs on Cloudflare’s free tier with no per-user cost.

## Real-world applications

- **Everyday users:** Check a bank text, delivery message, job offer, or “refund” before acting.
- **Families and seniors:** Use the Pre-Scam Shield during a live call or panic message to slow down and verify.
- **Students/job seekers:** Spot fake job offers, task scams, and fee traps.
- **Digital payments:** Catch UPI collect/PIN traps, fake KYC links, and impersonated support messages.
- **Workplaces and teams:** Give people a quick way to triage suspicious emails/messages and follow safe next steps.
- **Learning by doing:** Use Play mode (Cyber Snake) to practice spotting scams in a safe environment.

## Full pipeline

![unScam pipeline flow](public/flow.gif)

```mermaid
flowchart TD
    A["1. Kaggle + public datasets<br/>515k Kaggle scam rows<br/>UCI SMS + HF phishing<br/>177k unique source library"] --> B["2. Best-candidate selection<br/>Hard cases: UPI/KYC, digital arrest,<br/>Hinglish, lookalike domains, threats"]
    B --> C["3. OpenRouter decision layer (offline)<br/>Cheap decision model labels best candidates<br/>1,425 structured decisions"]
    B --> D["4. Adaption teacher (offline)<br/>Invent 205 + Improve 72 + Decisions 207<br/>Adversarial 137 (5s-gap batches)"]
    C --> E["5. Merge + clean training corpus"]
    D --> E
    E --> F["6. Adaption AutoScientist (lab)<br/>Dataset adapted + AutoScientist SFT run<br/>Qwen/Qwen3.5-4B LoRA (succeeded)"]
    F --> G["7. AutoScientist augmented dataset imported<br/>21,897 augmented rows parsed<br/>3,909 new unique rows merged"]
    G --> H["8. Freeze small model (local CPU)<br/>npm run train<br/>28,372 balanced rows<br/>holdout acc 0.9082 / F1 0.9104"]
    H --> I["9. Cloudflare Pages + Functions<br/>Frozen model + rules<br/>$0 per user, no LLM runtime"]
    I --> J["User: verdict + score + evidence<br/>+ pre-scam shield + Play: Cyber Snake"]
    J -. "new scam patterns / feedback" .-> B
    F -. "distill/export decisions + game cases" .-> E
```

## How unScam makes decisions

1. **Reads the content:** The message, link, or screenshot details are inspected for scam signals.
2. **Finds the trick:** It looks for phishing patterns, fake domains, impersonation, urgency, payment traps, and social-engineering tactics.
3. **Explains the risk:** It shows why the content looks risky in plain language.
4. **Guides the user:** It gives clear, practical next steps so the user can make a safer decision.
5. **Teaches the pattern:** Play mode turns real scam patterns into a quick Cyber Snake game (spot scam vs safe, see why, learn the safe move).

## How we used Adaption in the build

We used multiple Adaption product capabilities in the offline build pipeline (not in the live user runtime):

- **Dataset creation & curation:** built scam/legit datasets from real public sources, then selected hard cases (UPI/KYC, digital arrest, lookalike domains, Hinglish, pressure tactics).
- **Data adaption / augmentation:** expanded and improved the dataset (quality 6.0 → 8.0, C → B) to create stronger training coverage.
- **Decision/label generation:** generated structured outputs (label, tactic, reason, safe action) used for both model training and the Cyber Snake game questions.
- **Synthetic/adversarial hard cases:** added invented and adversarial examples to cover tricky scam patterns and reduce false positives.
- **AutoScientist training/evaluation:** ran AutoScientist SFT (Qwen/Qwen3.5-4B LoRA, succeeded, 3/3 iterations, best win rate 0.4548) and exported the augmented results.
- **Distillation into production:** imported 3,909 new unique rows from the AutoScientist-augmented export, retrained the frozen edge model (28,372 balanced rows, holdout accuracy 0.9082 / F1 0.9104), and deployed the result. The same augmented export also powers Cyber Snake’s question bank (60 curated cases with label/tactic/reason/safe action).

## Adaption artifacts in this repo

- `training/autoscientist/` — AutoScientist-ready dataset/objective.
- `training/autoscientist_augmented.jsonl` — balanced rows imported from AutoScientist augmented export.
- `src/data/shieldBuilderCases.autoscientist.json` — 60 Cyber Snake game cases generated from the AutoScientist-augmented export.
- `src/data/shieldBuilderCases.ts` — data loader used by Cyber Snake (easy swap point for future AutoScientist exports).
- `scripts/import_autoscientist_augmented.py` — converts the Adaption augmented export into training rows + game cases.
- `scripts/run_autoscientist_teacher.py` — optional GPU script to run the AutoScientist LoRA adapter offline for more labels.
- `training/artifacts/model-manifest.json` — includes AutoScientist run metadata (run id, model, win rate, imported rows).

### How the fine-tuned/augmented data powers Cyber Snake

- Adaption AutoScientist produced an **augmented dataset** from our scam-detection task (fine-tuned SFT run: Qwen/Qwen3.5-4B LoRA, succeeded 3/3 iterations).
- We exported that augmented dataset (`scam_detection_messages (augmented).jsonl`) and converted it with `scripts/import_autoscientist_augmented.py`.
- The script extracts each message + the model’s structured answer (`label`, `tactic`, `reason`, `safe_action`) and writes:
  - `training/autoscientist_augmented.jsonl` for model training (merged into the frozen edge model), and
  - `src/data/shieldBuilderCases.autoscientist.json` for the game.
- Cyber Snake loads these cases at runtime via `src/data/shieldBuilderCases.ts` and shows them as scam-vs-safe challenges. Correct answers move the snake forward and teach the user the safe move; wrong answers cost a heart.
- This means the same AutoScientist-augmented knowledge improves both the **scanner** (frozen model) and the **game** (practice questions).

## Technical implementation

- **Frontend:** React + Vite + TypeScript (strict), custom CSS, no icon dependency.
- **Backend:** Cloudflare Pages Functions (`/api/analyze`, `/api/health`).
- **Built-in checker:** signed hashed n-gram risk model (4,096 buckets, int8 weights) shipped as JSON.
- **Training:** deterministic local script (`scripts/train-model.mjs`) with reproducible corpus/artifacts.
- **Safety/privacy:** no message database, same-origin API checks, size/rate limits, strict CSP/security headers, redaction before any optional user-provided AI check.
- **Testing:** Vitest + Testing Library + axe accessibility checks.

## Project links and supporting materials

- **Live app:** https://unscam.pages.dev
- **GitHub repository:** https://github.com/z99wE/unscam
- **Model card:** [`training/artifacts/MODEL_CARD.md`](training/artifacts/MODEL_CARD.md)
- **Model manifest:** [`training/artifacts/model-manifest.json`](training/artifacts/model-manifest.json)
- **Holdout metrics:** [`training/artifacts/holdout-metrics.json`](training/artifacts/holdout-metrics.json)
- **Training corpus:** [`training/corpus.jsonl`](training/corpus.jsonl)
- **AutoScientist augmented import:** [`training/autoscientist_augmented.jsonl`](training/autoscientist_augmented.jsonl)
- **AutoScientist dataset/objective:** [`training/autoscientist/`](training/autoscientist/)
- **Architecture notes:** [`ARCHITECTURE.md`](ARCHITECTURE.md)
- **Project context:** [`CONTEXT.md`](CONTEXT.md)

## Local development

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

## Security and privacy

- No user accounts and no server-side message database.
- Shared result links store only the result payload in the URL fragment (not the original message).
- The optional second-opinion check goes directly from the browser to the user-chosen service; keys stay in memory and are never sent to unScam.
- The default experience does not depend on external AI services.

## License

MIT
