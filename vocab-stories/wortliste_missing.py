import glob, json, os, re, sys
from collections import Counter, defaultdict
BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE)
import annotate as A
import spacy
html = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, "..", "b1-wortschatz-geschichten.html")
D = json.loads(re.search(r'<script type="application/json" id="data">(.*?)</script>', open(html, encoding="utf-8").read(), re.S).group(1).replace("<\\/", "</"))
entries = [dict(e) for e in json.load(open(f"{BASE}/final_entries.json", encoding="utf-8"))]
index = A.Index(entries)
phrases = sorted(((A.phrase_regex(p), e) for p, e in index.phrases if e["pos"] != "verb"), key=lambda x: -len(x[0].pattern))
author_forms = defaultdict(set)
for p in sorted(glob.glob(f"{BASE}/stories/story_*.md")):
    for form, i in A.MARK.findall(A.nfc(open(p, encoding="utf-8").read())):
        if " " not in form:
            author_forms[form].add(i)
nlp = spacy.load("de_core_news_md")
matcher = A.Matcher(index, author_forms)
stats = {"auto_b1": 0, "auto_basic": 0, "compound": 0, "unmatched": Counter(), "multi": Counter(), "covered": set(), "covered_c": set(), "link": 0, "syn_counts": Counter(), "syn_ex": defaultdict(list)}
offk = {k.lower() for k in D["off"]} | {re.sub(r"^(der|die|das)\s+", "", v.get("d", "")).split(",")[0].strip().lower() for v in D["off"].values()}
texts = []
def add(src, *parts):
    for p in parts:
        if isinstance(p, str) and p.strip():
            texts.append((src, A.nfc(p)))
for V in D.get("lv", {}).values():
    add(V["id"], V.get("title"), V.get("text"), *V.get("heads", []), *[t["text"] for t in V.get("texts", [])], *[a["t"] + ". " + a["text"] for a in V.get("ads", [])])
    for it in V.get("items", []):
        add(V["id"], it.get("q"), it.get("s"), *it.get("o", []))
for S in D.get("sb", {}).values():
    txt = S["text"]
    for g in S["gaps"]:
        txt = txt.replace("{" + str(g["n"]) + "}", g["o"][g["a"]] if "o" in g else S["words"][g["a"]])
    add(S["id"], S.get("title"), txt)
for T in D.get("hlinked", []):
    add(T["id"], T.get("intro"), T.get("title"), *[it["s"] for it in T.get("items", [])], *[it.get("ev", "") for it in T.get("items", [])])
for T in D.get("hoeren", []):
    add(T["id"], T.get("intro"), T.get("title"), *[it["s"] for it in T.get("items", [])], *[it.get("ev", "") for it in T.get("items", [])])
for M in D.get("mail", []):
    add(M["id"], M.get("from"), M.get("mail"), *M.get("points", []))
for G in D.get("gram", []):
    for s in G.get("sections", []):
        add("gram:" + G["id"], *[e[0] for e in s.get("ex", [])])
    add("gram:" + G["id"], *[it["q"].replace("___", it["o"][it["a"]]) for it in G.get("items", [])], *[m[1] for m in G.get("mistakes", [])])
miss = defaultdict(lambda: {"forms": Counter(), "src": set(), "ctx": []})
for src, t in texts:
    before = Counter(stats["unmatched"])
    A.annotate_text(nlp, matcher, phrases, t, [], stats)
    new = stats["unmatched"] - before
    if not new:
        continue
    doc = nlp(t)
    for tok in doc:
        if tok.lemma_ in new and re.fullmatch(r"[A-Za-zÄÖÜäöüß-]+", tok.text) and tok.text.lower() not in offk and tok.lemma_.lower() not in offk:
            m = miss[tok.lemma_]
            m["forms"][tok.text] += 1
            m["src"].add(src)
            if len(m["ctx"]) < 2:
                m["ctx"].append(tok.sent.text.strip()[:160])
rows = sorted(miss.items(), key=lambda kv: (-sum(kv[1]["forms"].values()), kv[0]))
out = [{"form": m["forms"].most_common(1)[0][0], "lemma": k, "count": sum(m["forms"].values()), "src": sorted(m["src"]), "context": m["ctx"]} for k, m in rows]
json.dump(out, open(os.path.join(BASE, "offlist", "missing_candidates.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("texts:", len(texts), "| missing lemmas:", len(out), "| seen in 2+ places:", sum(1 for x in out if len(x["src"]) > 1))
print("top:", ", ".join(f"{x['lemma']}({x['count']})" for x in out[:70]))
