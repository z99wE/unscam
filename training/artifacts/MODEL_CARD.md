# unScam frozen edge model
- Version: 1.0.0
- Type: signed-hashed-ngram-logistic-regression
- Parameters: 4096
- Training rows: 21420 (balanced 10710 scam / 10710 legitimate)
- Source library: 117310 unique rows (real + Adaption-generated + synthetic multilingual)
- Holdout: accuracy 0.9529, precision 0.9287, recall 0.9792, F1 0.9533
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0

## Focus
- Global phishing / smishing / social-engineering / fraud.
- India digital-payment, UPI, KYC, bank-impersonation, digital-arrest, electricity/customs scams.
- Multilingual patterns (English, Hindi, Hinglish, Spanish, French).
- Pre-scam decision shield (before you click/pay/share/install).

## Adaption (offline only)
- Teacher-label rows: 56
- Generated adversarial/multilingual rows: 150
- Used via Adaption chat completions API for offline labeling/generation; outputs reviewed/merged into corpus.
- No Adaption/runtime LLM dependency in production.

## Provenance
- Trained deterministically by `npm run train` from `training/corpus.jsonl`.
- Model SHA-256: `5622d9d182ab74d23bc320affdcd2061a7be184800b974c78031de9220213083`
