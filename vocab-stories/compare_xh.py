import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
keys = {}
for path in sorted(glob.glob(os.path.join(BASE, "hoeren", "x", "x_*.json"))):
    for T in json.load(open(path, encoding="utf-8")):
        keys[T["id"]] = T
def sec(t):
    m = re.fullmatch(r"(\d+):(\d\d)", t or "")
    return int(m.group(1)) * 60 + int(m.group(2)) if m else None
mism, flags, solved, far = [], [], set(), []
for path in sorted(glob.glob(os.path.join(BASE, "hoeren", "x", "solve", "xs_*.json"))):
    for s in json.load(open(path, encoding="utf-8")):
        T = keys.get(s.get("id"))
        if not T:
            continue
        solved.add(T["id"])
        got = {a.get("k"): a for a in s.get("answers", [])}
        for k, it in enumerate(T["items"], 1):
            a = got.get(k)
            tag = f"{T['id']} item {k}"
            if not a:
                mism.append(f"{tag}: no answer")
                continue
            if a.get("a") != it["a"]:
                mism.append(f"{tag}: key {it['a']}, solver {a.get('a')} | {it['s']} | solver ev: {a.get('ev', '')[:80]} | {a.get('note', '')[:120]}")
            for f in ("unsure", "ambiguous", "guessable"):
                if a.get(f):
                    flags.append(f"{tag}: {f}: {a.get('note', '')[:160]} | {it['s']}")
            x, y = sec(a.get("at")), sec(it["at"])
            if x is not None and y is not None and abs(x - y) > 20 and a.get("a") == it["a"]:
                far.append(f"{tag}: key at {it['at']}, solver at {a.get('at')}")
print(f"solved {len(solved)} of {len(keys)} tasks | mismatches: {len(mism)} | flags: {len(flags)} | far times: {len(far)}")
for m in mism:
    print("  MISMATCH " + m)
for f in flags:
    print("  FLAG " + f)
for f in far:
    print("  TIME " + f)
clean = sorted(i for i in solved if not any(m.startswith(i + " ") for m in mism + flags))
print("clean tasks:", " ".join(clean))
