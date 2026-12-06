#!/usr/bin/env python3
"""
Offline teacher: run the Adaption AutoScientist LoRA adapter on scam messages.

This DOES NOT run in Cloudflare. Run on a GPU machine (Kaggle/Colab/local GPU).
It reads messages, asks the fine-tuned model for scam/legit JSON decisions,
and writes JSONL you can merge into training + Shield Builder game data.

Setup (Kaggle/Colab):
  pip install -U transformers peft accelerate torch

Inputs:
  - AutoScientist export .tgz (zstd tar) OR extracted adapter folder
  - input JSONL with {"t":"message text"} per line (or {"text":...})

Outputs:
  - training/autoscientist_teacher_labels.jsonl
  - src/data/shieldBuilderCases.json  (game-ready cases)

Example:
  python scripts/run_autoscientist_teacher.py \
    --adapter-tgz adaption_qwen3_5_4b_scam_detection_messages_e85a992d.tgz \
    --input training/best-candidates/best_1000.jsonl \
    --limit 200
"""
from __future__ import annotations

import argparse, json, os, random, re, tarfile
from pathlib import Path

PROMPT_TMPL = """Task: Scam detection for SMS/WhatsApp/email.
Classify the message as scam or legit. Return JSON with keys label, tactic, reason, safe_action.
Message: {text}"""


def read_jsonl(path: Path):
    rows = []
    with path.open() as f:
        for line in f:
            line=line.strip()
            if not line: continue
            obj=json.loads(line)
            text=obj.get('t') or obj.get('text') or obj.get('prompt') or ''
            text=str(text).strip()
            if text:
                rows.append({"text":text, "src":obj})
    return rows


def extract_tgz_zstd(tgz: Path, out: Path):
    import zstandard
    out.mkdir(parents=True, exist_ok=True)
    dctx = zstandard.ZstdDecompressor()
    with tgz.open('rb') as f:
        with dctx.stream_reader(f) as reader:
            with tarfile.open(fileobj=reader, mode='r|') as tar:
                tar.extractall(out)
    # adapter files may be at root or inside a folder
    if (out/'adapter_config.json').exists():
        return out
    for p in out.rglob('adapter_config.json'):
        return p.parent
    raise SystemExit('adapter_config.json not found after extract')


def parse_json(text: str):
    text=text.strip()
    # strip code fences
    text=re.sub(r'^```(?:json)?\s*','',text)
    text=re.sub(r'\s*```$','',text)
    m=re.search(r'\{.*\}', text, re.S)
    if not m: return None
    try:
        obj=json.loads(m.group(0))
    except Exception:
        return None
    label=str(obj.get('label','')).lower().strip()
    if label not in ('scam','legit'): return None
    return {
        'label': label,
        'tactic': str(obj.get('tactic','')).strip()[:120] or ('none' if label=='legit' else 'social engineering'),
        'reason': str(obj.get('reason','')).strip()[:280] or ('Scam indicators present.' if label=='scam' else 'No clear scam indicators.'),
        'safe_action': str(obj.get('safe_action','')).strip()[:280] or ('Do not click links or share OTP/PIN/money. Verify via official channel.' if label=='scam' else 'No risky action needed.'),
    }


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--adapter-tgz', default='adaption_qwen3_5_4b_scam_detection_messages_e85a992d.tgz')
    ap.add_argument('--adapter-dir', default='')
    ap.add_argument('--base-model', default='')
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', default='training/autoscientist_teacher_labels.jsonl')
    ap.add_argument('--game-output', default='src/data/shieldBuilderCases.json')
    ap.add_argument('--limit', type=int, default=200)
    ap.add_argument('--max-new-tokens', type=int, default=180)
    args=ap.parse_args()

    adapter_dir = Path(args.adapter_dir) if args.adapter_dir else None
    if not adapter_dir:
        tgz=Path(args.adapter_tgz)
        if not tgz.exists():
            raise SystemExit(f'Adapter not found: {tgz}')
        print('Extracting adapter...')
        adapter_dir = extract_tgz_zstd(tgz, Path('/tmp/adaption_export'))
    print('Adapter dir:', adapter_dir)

    cfg=json.loads((adapter_dir/'adapter_config.json').read_text())
    base_model = args.base_model or cfg.get('base_model_name_or_path') or 'Qwen/Qwen3.5-4B'
    print('Base model:', base_model)

    from transformers import AutoTokenizer, AutoModelForCausalLM
    from peft import PeftModel
    import torch

    tok = AutoTokenizer.from_pretrained(base_model, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        torch_dtype=torch.bfloat16 if torch.cuda.is_available() else torch.float32,
        device_map='auto',
        trust_remote_code=True,
    )
    model = PeftModel.from_pretrained(model, str(adapter_dir))
    model.eval()

    rows = read_jsonl(Path(args.input))[:args.limit]
    out_path = Path(args.output); out_path.parent.mkdir(parents=True, exist_ok=True)
    game_cases = []
    seen=set()

    with out_path.open('w') as f:
        for i, row in enumerate(rows, 1):
            text=row['text']
            prompt=PROMPT_TMPL.format(text=text[:1200])
            messages=[{"role":"user","content":prompt}]
            if hasattr(tok, 'apply_chat_template'):
                input_text = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
            else:
                input_text = prompt
            inputs = tok(input_text, return_tensors='pt').to(model.device)
            with torch.no_grad():
                gen = model.generate(**inputs, max_new_tokens=args.max_new_tokens, do_sample=False, temperature=None, top_p=None)
            decoded = tok.decode(gen[0][inputs['input_ids'].shape[1]:], skip_special_tokens=True)
            parsed = parse_json(decoded)
            rec = {
                'text': text,
                'raw': decoded[:1000],
                'parsed': parsed,
                'label': (parsed['label'] if parsed else None),
                'tactic': (parsed['tactic'] if parsed else None),
                'reason': (parsed['reason'] if parsed else None),
                'safe_action': (parsed['safe_action'] if parsed else None),
            }
            f.write(json.dumps(rec, ensure_ascii=False) + '\n')
            if parsed:
                key = re.sub(r'\s+',' ',text.lower()).strip()
                if key not in seen:
                    seen.add(key)
                    game_cases.append({
                        'id': f'as-{len(game_cases)+1}',
                        'text': text[:320],
                        'label': parsed['label'],
                        'tactic': parsed['tactic'],
                        'reason': parsed['reason'],
                        'action': parsed['safe_action'],
                    })
            if i % 10 == 0:
                print(f'{i}/{len(rows)} ok={sum(1 for c in game_cases)}')

    Path(args.game_output).parent.mkdir(parents=True, exist_ok=True)
    Path(args.game_output).write_text(json.dumps(game_cases, ensure_ascii=False, indent=2))
    print('Wrote', out_path)
    print('Wrote', args.game_output, 'cases=', len(game_cases))

if __name__ == '__main__':
    main()
