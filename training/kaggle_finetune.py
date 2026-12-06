# Kaggle GPU fine-tune (optional, offline). Produces a small transformer fine-tuned
# for scam detection. For Cloudflare runtime we distill/freeze into the edge model.
# Run on Kaggle with GPU enabled.
#
# Inputs: training/corpus.jsonl (y,t)
# Output: training/artifacts/transformer/ (model + tokenizer + metrics)

import json, random, os
from pathlib import Path

def load_rows(path):
    rows=[]
    for line in Path(path).read_text().splitlines():
        if not line.strip(): continue
        o=json.loads(line)
        rows.append({"text":o["t"], "label":int(o["y"])})
    return rows

def main():
    from datasets import Dataset
    from transformers import (AutoTokenizer, AutoModelForSequenceClassification,
                              DataCollatorWithPadding, TrainingArguments, Trainer)
    import numpy as np
    from sklearn.metrics import accuracy_score, precision_recall_fscore_support

    rows = load_rows("training/corpus.jsonl")
    random.seed(42); random.shuffle(rows)
    split = int(len(rows)*0.9)
    train_rows, eval_rows = rows[:split], rows[split:]
    model_name = os.environ.get("BASE_MODEL","distilbert-base-multilingual-cased")
    tok = AutoTokenizer.from_pretrained(model_name)
    def tok_fn(batch): return tok(batch["text"], truncation=True, max_length=256)
    train_ds = Dataset.from_list(train_rows).map(tok_fn, batched=True)
    eval_ds = Dataset.from_list(eval_rows).map(tok_fn, batched=True)
    model = AutoModelForSequenceClassification.from_pretrained(model_name, num_labels=2)

    def metrics(pred):
        labels = pred.label_ids
        preds = np.argmax(pred.predictions, axis=1)
        p,r,f1,_ = precision_recall_fscore_support(labels, preds, average="binary")
        acc = accuracy_score(labels, preds)
        return {"accuracy":acc,"precision":p,"recall":r,"f1":f1}

    args = TrainingArguments(
        output_dir="training/artifacts/transformer",
        learning_rate=2e-5, per_device_train_batch_size=16, per_device_eval_batch_size=32,
        num_train_epochs=2, weight_decay=0.01, eval_strategy="epoch", save_strategy="epoch",
        load_best_model_at_end=True, logging_steps=100, report_to=[]
    )
    trainer = Trainer(model=model, args=args, train_dataset=train_ds, eval_dataset=eval_ds,
                      tokenizer=tok, data_collator=DataCollatorWithPadding(tokenizer=tok),
                      compute_metrics=metrics)
    trainer.train()
    m = trainer.evaluate()
    Path("training/artifacts/transformer/metrics.json").write_text(json.dumps(m, indent=2))
    trainer.save_model("training/artifacts/transformer/model")
    tok.save_pretrained("training/artifacts/transformer/model")
    print(m)

if __name__ == "__main__":
    main()
