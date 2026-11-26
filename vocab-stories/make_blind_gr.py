import json, os, sys
BASE = os.path.dirname(os.path.abspath(__file__))
for n in sys.argv[1:]:
    topics = json.load(open(f"{BASE}/grammatik/g_{n}.json", encoding="utf-8"))
    blind = [{"id": t["id"], "title": t["title"], "items": [{"q": it["q"], "o": it["o"]} for it in t["items"]]} for t in topics]
    json.dump(blind, open(f"{BASE}/blind/gr_{n}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(n, len(blind), "topics", sum(len(t["items"]) for t in blind), "items")
