# unScam frozen edge model
- Version: 1.0.0
- Type: signed-hashed-ngram-logistic-regression
- Parameters: 4096
- Training rows: 21442 (balanced 10721 scam / 10721 legitimate)
- Source library: 117310 unique rows (real + Adaption-generated + synthetic multilingual)
- Holdout: accuracy 0.9578, precision 0.9417, recall 0.9754, F1 0.9583
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0

## Focus
- Global phishing / smishing / social-engineering / fraud.
- India digital-payment, UPI, KYC, bank-impersonation, digital-arrest, electricity/customs scams.
- Multilingual patterns (English, Hindi, Hinglish, Spanish, French).
- Pre-scam decision shield (before you click/pay/share/install).

## Adaption (offline only)
- Teacher-label rows: 71
- Generated adversarial/multilingual rows: 150
- Used via Adaption chat completions API for offline labeling/generation; outputs reviewed/merged into corpus.
- No Adaption/runtime LLM dependency in production.

## Provenance
- Trained deterministically by `npm run train` from `training/corpus.jsonl`.
- Model SHA-256: `a4749e3e5ec72f520706f914525d0963d6152a1994b17a37b21e5a71c15031c0`
