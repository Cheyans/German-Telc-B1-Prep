import glob, json, os, sys
BASE = os.path.dirname(os.path.abspath(__file__))
which = set(sys.argv[1:])
keys, src = {}, {}
for path in sorted(glob.glob(os.path.join(BASE, "hoeren", "x", "x_*.json"))):
    tag = os.path.basename(path)[2:-5]
    for T in json.load(open(path, encoding="utf-8")):
        keys[T["id"]] = T
        src[T["id"]] = tag
out = {}
for path in sorted(glob.glob(os.path.join(BASE, "hoeren", "x", "solve", "xs_*.json"))):
    for s in json.load(open(path, encoding="utf-8")):
        T = keys.get(s.get("id"))
        if not T or (which and src[T["id"]] not in which):
            continue
        got = {a.get("k"): a for a in s.get("answers", [])}
        for k, it in enumerate(T["items"], 1):
            a = got.get(k) or {}
            kinds = [f for f in ("unsure", "ambiguous", "guessable") if a.get(f)]
            if a.get("a") is not None and a.get("a") != it["a"]:
                kinds.insert(0, "mismatch")
            if not kinds and (a.get("note") or "").strip():
                kinds = ["note"]
            if kinds:
                out.setdefault(src[T["id"]], []).append({"id": T["id"], "k": k, "flags": kinds, "solver_answer": a.get("a"), "solver_ev": a.get("ev", ""), "solver_note": a.get("note", ""), "s": it["s"], "key": it["a"]})
for tag, L in out.items():
    json.dump(L, open(os.path.join(BASE, "hoeren", "x", "solve", f"flags_{tag}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(tag, len(L), "flagged items")
