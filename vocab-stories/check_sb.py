import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
paths = sys.argv[1:] or sorted(glob.glob(os.path.join(BASE, "sb", "sb_*.json")))
errs, warns, seen, counts = [], [], set(), {"sb1": 0, "sb2": 0}
DASH = re.compile("[–—]")


def german_fields(x):
    out = [x.get("title", ""), x.get("text", "")]
    for g in x.get("gaps", []):
        out += [str(o) for o in g.get("o", [])]
    out += [str(w) for w in x.get("words", [])]
    return out


for p in paths:
    data = json.load(open(p, encoding="utf-8"))
    if not isinstance(data, list):
        errs.append(f"{os.path.basename(p)}: top level must be a list")
        continue
    for x in data:
        tag = f"{x.get('id', '?')} ({os.path.basename(p)})"
        for k in ("id", "kind", "theme", "title", "text", "gaps"):
            if k not in x:
                errs.append(f"{tag}: missing {k}")
        if not re.fullmatch(r"S\d\d", x.get("id", "")):
            errs.append(f"{tag}: id must look like S07")
        if x.get("id") in seen:
            errs.append(f"{tag}: duplicate id")
        seen.add(x.get("id"))
        kind = x.get("kind")
        if kind not in counts:
            errs.append(f"{tag}: kind must be sb1 or sb2")
            continue
        counts[kind] += 1
        nums = list(range(21, 31)) if kind == "sb1" else list(range(31, 41))
        text = x.get("text", "")
        found = [int(m) for m in re.findall(r"\{(\d+)\}", text)]
        if found != nums:
            errs.append(f"{tag}: text must contain {{{nums[0]}}} to {{{nums[-1]}}} once each, in order; found {found}")
        if re.search(r"\{(?!\d+\})", text):
            errs.append(f"{tag}: stray curly brace in text")
        words = len(re.findall(r"[A-Za-zÄÖÜäöüß]+", re.sub(r"\{\d+\}", " ", text)))
        lo, hi = (120, 230) if kind == "sb1" else (110, 210)
        if not lo <= words <= hi:
            errs.append(f"{tag}: text has {words} words, want {lo} to {hi}")
        gaps = x.get("gaps", [])
        if [g.get("n") for g in gaps] != nums:
            errs.append(f"{tag}: gaps must be numbered {nums[0]} to {nums[-1]} in order")
        for g in gaps:
            gt = f"{tag} gap {g.get('n')}"
            why = g.get("why", "")
            if not (25 <= len(why) <= 320):
                errs.append(f"{gt}: why must be 25 to 320 characters, has {len(why)}")
            if kind == "sb1":
                o = g.get("o", [])
                if len(o) != 3 or len({str(v).strip() for v in o}) != 3 or any(not str(v).strip() for v in o):
                    errs.append(f"{gt}: needs 3 different, non-empty options")
                if g.get("a") not in (0, 1, 2):
                    errs.append(f"{gt}: a must be 0, 1 or 2")
            else:
                if not isinstance(g.get("a"), int) or not 0 <= g["a"] <= 14:
                    errs.append(f"{gt}: a must be an index 0 to 14 into words")
        if kind == "sb1":
            pos = [g.get("a") for g in gaps]
            if pos and max(pos.count(v) for v in (0, 1, 2)) > 5:
                warns.append(f"{tag}: answer positions are uneven {pos}")
        else:
            w = x.get("words", [])
            if len(w) != 15 or len({str(v).strip().lower() for v in w}) != 15 or any(not str(v).strip() for v in w):
                errs.append(f"{tag}: words must be 15 different, non-empty words")
            ans = [g.get("a") for g in gaps]
            if len(set(ans)) != len(ans):
                errs.append(f"{tag}: two gaps use the same word")
        for f in german_fields(x):
            if DASH.search(f):
                errs.append(f"{tag}: dash in German text: {f[:40]!r}")
                break
        for f in german_fields(x):
            if '"' in f:
                errs.append(f"{tag}: straight quote in German text: {f[:40]!r}")
                break
print(f"sets: {sum(counts.values())} {counts} in {len(paths)} file(s)")
print(f"problems: {len(errs)}")
for e in errs:
    print("  " + e)
for w in warns:
    print("  warning: " + w)
sys.exit(1 if errs else 0)
