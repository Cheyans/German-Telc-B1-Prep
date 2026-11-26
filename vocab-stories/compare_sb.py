import glob, json, os, sys
BASE = os.path.dirname(os.path.abspath(__file__))
keys = {}
for path in sorted(glob.glob(os.path.join(BASE, "sb", "sb_*.json"))):
    for x in json.load(open(path, encoding="utf-8")):
        keys[x["id"]] = x
mism, flags, solved = [], [], set()
for path in sorted(glob.glob(os.path.join(BASE, "sb", "solve", "sbs_*.json"))):
    for s in json.load(open(path, encoding="utf-8")):
        x = keys.get(s.get("id"))
        if not x:
            continue
        solved.add(x["id"])
        for g in x["gaps"]:
            got = s.get("answers", {}).get(str(g["n"]))
            if got != g["a"]:
                lab = (lambda i: "abc"[i] if x["kind"] == "sb1" and isinstance(i, int) and 0 <= i < 3 else (x["words"][i] if isinstance(i, int) and 0 <= i < 15 else str(i)))
                mism.append(f"{x['id']} gap {g['n']}: key {lab(g['a'])}, solver {lab(got) if got is not None else 'none'}")
        for f in s.get("flags", []):
            flags.append(f"{x['id']} gap {f.get('n')}: {f.get('kind')}: {f.get('note', '')[:160]}")
print(f"solved {len(solved)} of {len(keys)} sets | mismatches: {len(mism)} | flags: {len(flags)}")
for m in mism:
    print("  MISMATCH " + m)
for f in flags:
    print("  FLAG " + f)
clean = sorted(i for i in solved if not any(m.startswith(i + " ") for m in mism) and not any(f.startswith(i + " ") for f in flags))
print("clean sets:", " ".join(clean))
