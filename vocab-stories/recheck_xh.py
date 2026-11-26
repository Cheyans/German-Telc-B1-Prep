import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
X = os.path.join(BASE, "hoeren", "x")
sys.path.insert(0, BASE)
mode, names = sys.argv[1], sys.argv[2:]
keys, src = {}, {}
for path in sorted(glob.glob(os.path.join(X, "x_*.json"))):
    for T in json.load(open(path, encoding="utf-8")):
        keys[T["id"]] = T
        src[T["id"]] = os.path.basename(path)[2:-5]
def files_for(i):
    import importlib.util
    spec = importlib.util.spec_from_file_location("mbx", os.path.join(BASE, "make_blind_xh.py"))
    src_text = open(os.path.join(BASE, "make_blind_xh.py"), encoding="utf-8").read().split("for path in sorted")[0]
    ns = {"__file__": os.path.join(BASE, "make_blind_xh.py")}
    exec(src_text, ns)
    return ns["files"](i)
for name in names:
    fx = os.path.join(X, "solve", f"fixed_{name}.json")
    if not os.path.exists(fx):
        print(name, "has no fixed list"); continue
    want = {}
    for e in json.load(open(fx, encoding="utf-8")):
        want.setdefault(e["id"], set()).add(e["k"])
    if mode == "make":
        out = []
        for i, ks in want.items():
            T = keys[i]
            b = {k: T[k] for k in ("id", "intro", "from", "to", "texts") if k in T}
            b["items"] = [dict({"k": k}, **{f: T["items"][k - 1][f] for f in ("t", "s") if f in T["items"][k - 1]}) for k in sorted(ks)]
            b["files"] = files_for(i)
            out.append(b)
        p = os.path.join(X, "blind", f"xr_{name}.json")
        json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("wrote", os.path.relpath(p, BASE), sum(len(v) for v in want.values()), "items")
    else:
        p = os.path.join(X, "solve", "recheck", f"xrs_{name}.json")
        if not os.path.exists(p):
            print(name, "not rechecked yet"); continue
        bad = 0
        for s in json.load(open(p, encoding="utf-8")):
            T = keys[s["id"]]
            for a in s.get("answers", []):
                it = T["items"][a["k"] - 1]
                flags = [f for f in ("unsure", "ambiguous", "guessable") if a.get(f)]
                if a.get("a") != it["a"] or flags:
                    bad += 1
                    print(f"  {s['id']} item {a['k']}: key {it['a']} solver {a.get('a')} {flags} | {it['s']} | {a.get('note', '')[:150]}")
        print(name, "recheck problems:", bad)
