import glob, json, os
BASE = os.path.dirname(os.path.abspath(__file__))
L = "abcdefghijklmno"
keys = {}
for path in sorted(glob.glob(os.path.join(BASE, "lesen", "own", "lv_*.json"))):
    for x in json.load(open(path, encoding="utf-8")):
        keys[x["id"]] = x
def key_of(x):
    if x["kind"] == "lv1":
        return [L[t["a"]] for t in x["texts"]], 1
    if x["kind"] == "lv2":
        return [it["a"] for it in x["items"]], 6
    return ["x" if it["a"] < 0 else L[it["a"]] for it in x["items"]], 11
mism, flags, solved = [], [], set()
for path in sorted(glob.glob(os.path.join(BASE, "lesen", "own", "solve", "lvs_*.json"))):
    for s in json.load(open(path, encoding="utf-8")):
        x = keys.get(s.get("id"))
        if not x:
            continue
        solved.add(x["id"])
        k, first = key_of(x)
        got = s.get("answers", [])
        for i, a in enumerate(k):
            g = got[i] if i < len(got) else None
            if g != a:
                show = (lambda v: "abc"[v] if x["kind"] == "lv2" and isinstance(v, int) and 0 <= v < 3 else str(v))
                mism.append(f"{x['id']} item {first + i}: key {show(a)}, solver {show(g)}")
        for f in s.get("flags", []):
            flags.append(f"{x['id']} item {f.get('n')}: {f.get('kind')}: {f.get('note', '')[:200]}")
print(f"solved {len(solved)} of {len(keys)} tasks | mismatches: {len(mism)} | flags: {len(flags)}")
for m in mism:
    print("  MISMATCH " + m)
for f in flags:
    print("  FLAG " + f)
clean = sorted(i for i in solved if not any(m.startswith(i + " ") for m in mism) and not any(f.startswith(i + " ") for f in flags))
print("clean tasks:", " ".join(clean))
