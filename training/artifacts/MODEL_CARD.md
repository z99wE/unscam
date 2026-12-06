# unScam frozen edge model

- Version: 1.0.0
- Type: signed-hashed-ngram-logistic-regression
- Parameters: 4096
- Training rows: 30212 (balanced 15109 scam / 15103 legitimate)
- Source library: 75884 rows
- Holdout: accuracy 0.9536, precision 0.9149, recall 0.9997, F1 0.9554
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0

## Focus
- Global phishing / smishing / social-engineering / fraud.
- India digital-payment, UPI, KYC, bank-impersonation scams (offline teacher-labeled examples).
- Multilingual scam patterns (English, Hindi, Hinglish, Spanish, French).

## Provenance
- Trained deterministically by `npm run train` from `training/corpus.jsonl`.
- Adaption used offline only as teacher labeler for a small capped batch; no runtime Adaption calls.
- Model SHA-256: `49f6995f36c4cb424443f42dfb337ad54d6e2d30473e6a2ecc7b27a5ccc1e1f2`
