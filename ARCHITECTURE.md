# Architecture

## Runtime (production)

```mermaid
flowchart LR
    U["User"] --> UI["React + Vite UI<br/>Scanner / Shield Builder / Playbook"]
    UI -->|"message / URL / image metadata"| API["Cloudflare Pages Function<br/>/api/analyze"]
    API --> R["Deterministic rules<br/>patterns, URL/domain checks, redaction"]
    API --> M["Frozen edge model<br/>scam-model.json (int8 logreg)"]
    R --> V["Verdict + score + evidence<br/>+ safe next steps"]
    M --> V
    V --> UI
    UI --> P["Play: Shield Builder<br/>data-driven cases"]
```

## Offline training / improvement pipeline

```mermaid
flowchart TD
    A["Kaggle + public datasets<br/>515k scam rows + SMS/HF sources"] --> B["Best-candidate selection"]
    B --> C["OpenRouter offline decision layer<br/>1,425 structured labels"]
    B --> D["Adaption offline teacher<br/>Invent / Improve / Decisions / Adversarial"]
    C --> E["Merged training corpus"]
    D --> E
    E --> F["Adaption AutoScientist<br/>adapted dataset + SFT run<br/>Qwen/Qwen3.5-4B LoRA (succeeded)"]
    F --> G["Augmented export imported<br/>3,909 new unique rows<br/>+ 60 Shield Builder cases"]
    G --> H["Local CPU training<br/>npm run train"]
    H --> I["Frozen model artifact<br/>src/model/scam-model.json<br/>28,372 rows, acc 0.9082 / F1 0.9104"]
    I --> J["Cloudflare deploy<br/>$0 runtime, no external AI dependency"]
    G --> K["Shield Builder cases<br/>src/data/shieldBuilderCases.autoscientist.json"]
    K --> J
```

## Key design choices

- **No runtime LLM dependency:** users do not rely on Adaption/OpenRouter/Kaggle/Workers AI.
- **Frozen model:** the shipped model is a small signed/hashed n-gram logistic regression JSON artifact.
- **Rules + model:** deterministic rules catch high-signal scam patterns; the model adds a bounded risk signal.
- **Privacy:** no message database; BYOK keys stay in browser memory and go only to the user-chosen provider.
- **Data-driven game:** Shield Builder reads cases from `src/data/shieldBuilderCases.ts` so AutoScientist exports can be swapped in.
