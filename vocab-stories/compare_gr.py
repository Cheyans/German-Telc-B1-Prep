import json, os, sys
BASE = os.path.dirname(os.path.abspath(__file__))
for n in sys.argv[1:]:
    topics = {t["id"]: t for t in json.load(open(f"{BASE}/grammatik/g_{n}.json", encoding="utf-8"))}
    solved = json.load(open(f"{BASE}/solve/gr_{n}.json", encoding="utf-8"))
    bad = 0
    for tid, picks in solved.items():
        T = topics[tid]
        for i, p in enumerate(picks):
            it = T["items"][i]
            if p.get("pick") != it["a"] or p.get("sure") != "yes" or p.get("note"):
                bad += 1
                print(f"{n} {tid} #{i + 1}: key {it['a']} ({it['o'][it['a']]}), solver {p.get('pick')} sure={p.get('sure')} | {it['q']} {it['o']} | {p.get('note', '')}")
    print(f"g_{n}: {sum(len(v) for v in solved.values())} items, {bad} to look at")
