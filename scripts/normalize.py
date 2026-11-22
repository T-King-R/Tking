import json, re, os

SRC = r"D:\AI\codex\cet-vocab\scripts\cet_full_list.json"
OUTDIR = r"D:\AI\codex\cet-vocab\src\assets\words"
os.makedirs(OUTDIR, exist_ok=True)

with open(SRC, encoding="utf-8") as f:
    raw = json.load(f)
lst = list(raw.values())[0]

# 词性标记（用于从中文释义串里切出词性）
POS_PATTERNS = [
    (r"^(vt\.|vi\.|v\.|n\.|adj\.|adv\.|prep\.|conj\.|pron\.|art\.|num\.|int\.|aux\.|pl\.)", lambda m: m.group(1)),
]

# 中文顿号/分号切分多义项
def split_senses(meaning: str):
    if not meaning:
        return []
    parts = re.split(r"[；;]", meaning)
    senses = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        pos = ""
        for pat, fn in POS_PATTERNS:
            m = re.match(pat, p)
            if m:
                pos = fn(m)
                p = p[m.end():].strip()
                break
        senses.append({"pos": pos, "meaning": p})
    return senses or [{"pos": "", "meaning": meaning}]

words4, words6 = [], []
for i, x in enumerate(lst):
    w = x.get("单词", "").strip()
    if not w:
        continue
    level = 6 if x.get("六级") else 4
    senses = split_senses(x.get("释义", ""))
    phonetic = x.get("英式音标") or ""
    # 多读音取第一个
    if ";" in phonetic:
        phonetic = phonetic.split(";")[0].strip()
    example = {
        "en": x.get("例句") or "",
        "zh": x.get("例句翻译") or "",
        "source": x.get("例句来源") or "",
    }
    tags = []
    if x.get("学术词汇"): tags.append("学术")
    if x.get("高级词汇"): tags.append("高级")
    if x.get("分类名称"): tags.append(x["分类名称"])
    obj = {
        "id": i + 1,
        "word": w,
        "phonetic": phonetic,
        "senses": senses,
        "examples": [example] if example["en"] else [],
        "level": level,
        "freq": x.get("序号", i + 1),  # 序号即词频序
        "cefr": x.get("CEFR等级") or "",
        "tags": tags,
    }
    (words6 if level == 6 else words4).append(obj)

def dump(path, arr):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(arr, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{os.path.basename(path)}: {len(arr)} words, {os.path.getsize(path)/1024:.0f} KB")

dump(os.path.join(OUTDIR, "cet4.json"), words4)
dump(os.path.join(OUTDIR, "cet6.json"), words6)
print("sample:", json.dumps(words4[10], ensure_ascii=False)[:300])
