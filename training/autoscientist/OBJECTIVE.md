# AutoScientist objective (unScam)

## Task
Binary classification of messages for scam/fraud risk.

## Labels
- `scam` (1): phishing, smishing, impersonation, OTP/PIN theft, UPI collect fraud, digital arrest, fake KYC/refund/delivery, malicious links, investment/task scams, remote-access scams.
- `legit` (0): genuine transactional/personal/service messages with no fraud action.

## Goal
Maximize precision and recall on real-world scam detection, especially:
- India UPI/KYC/bank/Aadhaar/PAN/FASTag/electricity/courier scams
- multilingual (English, Hindi, Hinglish, regional transliteration)
- evasive lookalike-domain / urgency / social-engineering variants

## Runtime constraint
Final model must be distillable/freeze-able for low-cost Cloudflare edge/browser inference (no per-user LLM cost). Prefer a small efficient classifier or a teacher model whose outputs can distill into an edge model.

## Evaluation
Holdout accuracy/F1 on balanced scam/legit set; prioritize high recall on scam and low false positives on legitimate OTP/transaction alerts.
