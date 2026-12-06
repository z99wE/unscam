# unScam frozen edge model
- Version: 1.0.0
- Type: signed-hashed-ngram-logistic-regression
- Parameters: 4096
- Training rows: 22284 (balanced 11142 scam / 11142 legitimate)
- Source library: 117310 unique rows
- Holdout: accuracy 0.9306, precision 0.8979, recall 0.9668, F1 0.9311
- Runtime: Cloudflare Pages/Functions + browser (no external inference dependency)
- Cost per inference: $0

## Pipeline (offline -> frozen)
1. Source data: Kaggle/public SMS + phishing-email datasets + curated + multilingual synthetic.
2. OpenRouter cheap decision model: offline labeling/decision layer (500 rows).
3. Adaption: offline teacher for hard/adversarial/multilingual generation + labeling (71 labeled, 150 generated).
4. Train/freeze small model locally (CPU, deterministic).
5. Deploy frozen model to Cloudflare. Runtime uses no LLM.

## Focus
- Global phishing / smishing / social-engineering / fraud.
- India digital-payment, UPI, KYC, bank-impersonation, digital-arrest, electricity/customs scams.
- Multilingual patterns (English, Hindi, Hinglish, Spanish, French).
- Pre-scam decision shield.

## Provenance
- Model SHA-256: `677dd6d5dd7f931d05c42ae0de7c27255066ff0509d96c3a59fdd20cf4641233`
