# unScam frozen edge model

- Version: 1.0.0
- Type: signed-hashed-ngram-logistic-regression
- Parameters: 4096
- Corpus: 224 examples (109 scam / 115 legitimate)
- Holdout: accuracy 0.9268, precision 0.9333, recall 0.875, F1 0.9032
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0

## Focus
- Global phishing / smishing / social-engineering / fraud.
- Extra depth for India digital-payment, UPI, KYC, bank-impersonation scams (offline teacher-labeled examples).

## Provenance
- Trained deterministically by `npm run train` from `training/corpus.jsonl`.
- Adaption was used offline only as a teacher labeler for a small capped batch; no runtime Adaption calls.
- Model SHA-256: `450e191a2ed8ee98615a4b647a5b8d863fd8bd2f0a511c535ce60d94a2c58feb`

## Limits
- Text classifier, not a URL sandbox or image pixel detector.
- Should be used with deterministic rules and human judgment.
