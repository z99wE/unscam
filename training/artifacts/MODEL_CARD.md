# unScam frozen edge model
- Version: 1.0.0
- Parameters: 4096
- Training rows: 30231 (balanced 15125 scam / 15106 legitimate)
- Source library: 75884 rows
- Holdout: accuracy 0.9366, precision 0.8871, recall 0.9997, F1 0.94
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0
## Focus
- Global phishing / smishing / social-engineering / fraud.
- India digital-payment, UPI, KYC, bank-impersonation scams (offline teacher-labeled examples).
- Multilingual scam patterns (English, Hindi, Hinglish, Spanish, French).
## Provenance
- Trained deterministically by `npm run train` from `training/corpus.jsonl`.
- Adaption used offline only as teacher labeler for small capped batches; no runtime Adaption calls.
- Model SHA-256: `ac1852ac11f669672fa75e8504b11e70baa80d1c6bba4408f8697ba6f49bb9e5`
