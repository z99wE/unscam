# unScam — AI Scam Shield

**unScam** detects, explains, and helps prevent digital scams (phishing SMS, fraudulent websites, fake offers, suspicious emails, and social-engineering attempts). Built for **Cloudflare Pages + Workers** (free tier) with zero-cost edge forensics and low-cost **Adaption Labs** AI reasoning.

## Architecture

```mermaid
flowchart LR
    U["User (Browser)"] -->|"Paste message / URL"| UI["React + Vite UI (Cloudflare Pages)"]
    UI -->|"POST /api/analyze"| FN["Pages Function (/functions/api/analyze.ts)"]
    FN -->|"1. Instant (<5 ms, $0)"| EF["Edge Forensics Engine (URL, Homograph, Brand, Patterns)"]
    EF -->|"2. Compact signals + PII-redacted text"| AI["Adaption Labs API (deepseek-v4-flash)"]
    AI -->|"Plain-English explanation + next steps"| FN
    EF -->|"Fallback if no API key"| FN
    FN -->|"JSON Verdict + Risk Score (0-100)"| UI
```

## Key Capabilities

- **Zero-Cost Edge Forensics (`src/lib/forensics.ts`):** Detects brand impersonation (16+ brands), Punycode (`xn--`), `@` credential-masking URLs, raw IP links, suspicious TLDs, zero-width/Cyrillic homoglyphs, urgency triggers, credential/OTP harvesting, and seed-phrase/gift-card traps.
- **Low-Cost AI Reasoning (`functions/api/analyze.ts`):** Strips card/SSN patterns before calling Adaption Labs (`deepseek-v4-flash`), keeping token usage minimal.
- **Privacy & Security:** Zero server-side storage of user submissions, strict CSP headers (`public/_headers`), and input size limits.

## Local Development

```bash
npm install
cp .env.example .dev.vars   # Add your ADAPTION_API_KEY
npm test                    # Run Vitest unit tests
npm run build               # Type-check + production bundle
npm run dev                 # Start Vite dev server
```

## Deploy to Cloudflare Pages (Free)

```bash
npm run build
npx wrangler pages deploy dist
```

Set `ADAPTION_API_KEY` in **Cloudflare Pages → Settings → Environment variables**.
