import glob, json, os
BASE = os.path.dirname(os.path.abspath(__file__))
for path in sorted(glob.glob(os.path.join(BASE, "lesen", "own", "lv_*.json"))):
    blind = []
    for x in json.load(open(path, encoding="utf-8")):
        b = {k: x[k] for k in ("id", "kind", "title", "text", "heads", "ads") if k in x}
        if "texts" in x:
            b["texts"] = [{"text": t["text"]} for t in x["texts"]]
        if "items" in x:
            b["items"] = [{k: it[k] for k in ("q", "o", "s") if k in it} for it in x["items"]]
        blind.append(b)
    out = os.path.join(BASE, "lesen", "own", "blind", "lvb_" + os.path.basename(path)[3:])
    json.dump(blind, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", os.path.relpath(out, BASE), len(blind), "tasks")
