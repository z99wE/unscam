#!/usr/bin/env python3
import json, re, hashlib, random
from pathlib import Path
random.seed(7)

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'scam_detection_messages (augmented).jsonl'
OUT_CORPUS = ROOT / 'training' / 'autoscientist_augmented.jsonl'
OUT_GAME = ROOT / 'src' / 'data' / 'shieldBuilderCases.autoscientist.json'

def norm(t): return re.sub(r'\s+',' ', str(t)).strip()
def key(t): return hashlib.sha256(norm(t).lower().encode()).hexdigest()

def parse_completion(text):
    text = (text or '').strip()
    text = re.sub(r'^```(?:json)?\s*', '', text)
    text = re.sub(r'\s*```$', '', text)
    m = re.search(r'\{.*\}', text, re.S)
    if not m: return None
    try:
        obj = json.loads(m.group(0))
    except Exception:
        return None
    label = str(obj.get('label','')).lower().strip()
    if label not in ('scam','legit'): return None
    return {
        'label': label,
        'tactic': norm(obj.get('tactic',''))[:120] or ('none' if label=='legit' else 'social engineering'),
        'reason': norm(obj.get('reason',''))[:320] or ('Scam indicators present.' if label=='scam' else 'No clear scam indicators.'),
        'safe_action': norm(obj.get('safe_action',''))[:320] or ('Do not click links or share OTP/PIN/money. Verify via official channel.' if label=='scam' else 'No risky action needed.'),
    }

rows=[]
seen=set()
for line in SRC.open():
    line=line.strip()
    if not line: continue
    r=json.loads(line)
    comp = r.get('enhanced_completion') or r.get('original_completion') or ''
    if '"label"' not in comp: continue
    p=(r.get('original_prompt') or r.get('enhanced_prompt') or '')
    m = re.search(r'Message:\s*(.*)', p, re.S)
    if not m:
        m = re.search(r'संदेश\s*[:：]\s*(.*)', p, re.S)
    msg = norm(m.group(1)) if m else ''
    if len(msg) < 12 or len(msg) > 500: continue
    k = key(msg)
    if k in seen: continue
    parsed = parse_completion(comp)
    if not parsed: continue
    seen.add(k)
    rows.append({'text':msg, **parsed})

random.shuffle(rows)
# balance
scams=[r for r in rows if r['label']=='scam']
legit=[r for r in rows if r['label']=='legit']
n=min(len(scams), len(legit))
balanced = scams[:n] + legit[:n]
random.shuffle(balanced)

OUT_CORPUS.parent.mkdir(parents=True, exist_ok=True)
with OUT_CORPUS.open('w') as f:
    for r in balanced:
        f.write(json.dumps({
            'y': 1 if r['label']=='scam' else 0,
            't': r['text'],
            'tactic': r['tactic'],
            'why': r['reason'],
            'safe_action': r['safe_action'],
            'source': 'autoscientist-augmented'
        }, ensure_ascii=False) + '\n')

# game cases: pick diverse, clear ones
game = []
seen2=set()
for r in balanced:
    k=key(r['text'])
    if k in seen2: continue
    if len(r['text']) > 220: continue
    seen2.add(k)
    game.append({'id': f"as-{len(game)+1}", 'text': r['text'], 'label': r['label'], 'tactic': r['tactic'], 'reason': r['reason'], 'action': r['safe_action']})
    if len(game) >= 60: break

OUT_GAME.parent.mkdir(parents=True, exist_ok=True)
OUT_GAME.write_text(json.dumps(game, ensure_ascii=False, indent=2))
print('total parsed', len(rows), 'scam', len(scams), 'legit', len(legit))
print('balanced corpus', len(balanced), '->', OUT_CORPUS)
print('game cases', len(game), '->', OUT_GAME)
