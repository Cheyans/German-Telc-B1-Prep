import glob, json, os
BASE = os.path.dirname(os.path.abspath(__file__))
for path in sorted(glob.glob(os.path.join(BASE, "sb", "sb_*.json"))):
    sets = json.load(open(path, encoding="utf-8"))
    blind = []
    for x in sets:
        b = {k: x[k] for k in ("id", "kind", "title", "text") if k in x}
        if "words" in x:
            b["words"] = x["words"]
        b["gaps"] = [{"n": g["n"], **({"o": g["o"]} if "o" in g else {})} for g in x["gaps"]]
        blind.append(b)
    out = os.path.join(BASE, "sb", "blind", "sbb_" + os.path.basename(path)[3:])
    json.dump(blind, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", os.path.relpath(out, BASE), len(blind), "sets")
