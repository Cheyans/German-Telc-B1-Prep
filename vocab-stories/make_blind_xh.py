import glob, json, os, re
BASE = os.path.dirname(os.path.abspath(__file__))
AUD = os.environ.get("B1_AUDIO") or os.path.join(os.environ.get("B1_PRIVATE", os.path.join(BASE, "private")), "official-audio")
def files(i):
    if i.startswith("NW"):
        return [f"{AUD}/nicos/{i}.vtt", f"{AUD}/nicos-ms/{i}.txt"]
    pre = re.match(r"(TB|TS|TP|DWT|G[12][EJ]|OE|OJ)", i).group(1)
    w = f"{AUD}/transcripts/{i if pre in ('OE', 'OJ') else pre}.txt"
    p = f"{AUD}/pdf/{pre}-pdf-transcript.txt"
    return [w] + ([p] if os.path.exists(p) else [])
for path in sorted(glob.glob(os.path.join(BASE, "hoeren", "x", "x_*.json"))):
    blind = []
    for T in json.load(open(path, encoding="utf-8")):
        b = {k: T[k] for k in ("id", "intro", "from", "to", "texts") if k in T}
        b["items"] = [{k: it[k] for k in ("t", "s") if k in it} for it in T["items"]]
        b["files"] = files(T["id"])
        blind.append(b)
    out = os.path.join(BASE, "hoeren", "x", "blind", "xb_" + os.path.basename(path)[2:])
    json.dump(blind, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", os.path.relpath(out, BASE), len(blind), "tasks")
