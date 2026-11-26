import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
paths = sys.argv[1:] or sorted(glob.glob(os.path.join(BASE, "lesen", "own", "lv_*.json")))
errs, seen, counts = [], set(), {"lv1": 0, "lv2": 0, "lv3": 0}
DASH = re.compile("[–—]")
W = lambda s: len(re.findall(r"[A-Za-zÄÖÜäöüß]+", s or ""))


def german(x):
    out = [x.get("title", ""), x.get("text", "")]
    out += x.get("heads", [])
    out += [t.get("text", "") for t in x.get("texts", [])]
    for a in x.get("ads", []):
        out += [a.get("t", ""), a.get("text", "")]
    for it in x.get("items", []):
        out += [it.get("q", ""), it.get("s", ""), it.get("ev", "")] + list(it.get("o", []))
    return out


def why_ok(tag, w):
    if not (25 <= len(w or "") <= 320):
        errs.append(f"{tag}: why must be 25 to 320 characters")


for p in paths:
    for x in json.load(open(p, encoding="utf-8")):
        tag = f"{x.get('id', '?')} ({os.path.basename(p)})"
        k = x.get("kind")
        if not re.fullmatch(r"L\d\d", x.get("id", "")):
            errs.append(f"{tag}: id must look like L07")
        if x.get("id") in seen:
            errs.append(f"{tag}: duplicate id")
        seen.add(x.get("id"))
        if k not in counts:
            errs.append(f"{tag}: kind must be lv1, lv2 or lv3")
            continue
        counts[k] += 1
        for key in ("theme", "title"):
            if not x.get(key):
                errs.append(f"{tag}: missing {key}")
        if k == "lv1":
            h, t = x.get("heads", []), x.get("texts", [])
            if len(h) != 10 or len(set(h)) != 10:
                errs.append(f"{tag}: needs 10 different headlines")
            if len(t) != 5:
                errs.append(f"{tag}: needs 5 texts")
            ans = [y.get("a") for y in t]
            if len(set(ans)) != len(ans) or any(not isinstance(a, int) or not 0 <= a <= 9 for a in ans):
                errs.append(f"{tag}: the 5 answers must be 5 different headlines 0 to 9")
            if ans == sorted(ans):
                errs.append(f"{tag}: answers are in headline order, mix them")
            for i, y in enumerate(t):
                if not 55 <= W(y.get("text")) <= 95:
                    errs.append(f"{tag} text {i + 1}: {W(y.get('text'))} words, want 55 to 90")
                why_ok(f"{tag} text {i + 1}", y.get("why"))
        elif k == "lv2":
            n = W(x.get("text"))
            if not 290 <= n <= 390:
                errs.append(f"{tag}: article has {n} words, want 300 to 380")
            it = x.get("items", [])
            if len(it) != 5:
                errs.append(f"{tag}: needs 5 items")
            for i, y in enumerate(it):
                if len(y.get("o", [])) != 3 or len(set(y.get("o", []))) != 3:
                    errs.append(f"{tag} item {i + 6}: needs 3 different options")
                if y.get("a") not in (0, 1, 2):
                    errs.append(f"{tag} item {i + 6}: a must be 0, 1 or 2")
                ev = y.get("ev", "")
                if not ev or ev not in x.get("text", ""):
                    errs.append(f"{tag} item {i + 6}: ev must be copied exactly from the text")
                if W(ev) > 22:
                    errs.append(f"{tag} item {i + 6}: ev is too long")
                why_ok(f"{tag} item {i + 6}", y.get("why"))
        else:
            ads, it = x.get("ads", []), x.get("items", [])
            if len(ads) != 12:
                errs.append(f"{tag}: needs 12 ads")
            for i, a in enumerate(ads):
                if not a.get("t") or not 18 <= W(a.get("text")) <= 55:
                    errs.append(f"{tag} ad {'abcdefghijkl'[i] if i < 12 else i}: needs a title and 20 to 50 words")
            if len(it) != 10:
                errs.append(f"{tag}: needs 10 situations")
            ans = [y.get("a") for y in it]
            used = [a for a in ans if a != -1]
            if any(not isinstance(a, int) or not -1 <= a <= 11 for a in ans):
                errs.append(f"{tag}: answers must be -1 (x) or 0 to 11")
            if len(set(used)) != len(used):
                errs.append(f"{tag}: an ad is used twice")
            if ans.count(-1) not in (1, 2):
                errs.append(f"{tag}: needs 1 or 2 situations with x (-1), has {ans.count(-1)}")
            for i, y in enumerate(it):
                if not 10 <= W(y.get("s")) <= 28:
                    errs.append(f"{tag} situation {i + 11}: {W(y.get('s'))} words, want 12 to 25")
                why_ok(f"{tag} situation {i + 11}", y.get("why"))
        for f in german(x):
            if DASH.search(f or ""):
                errs.append(f"{tag}: dash in German text: {f[:40]!r}")
                break
        for f in german(x):
            if '"' in (f or ""):
                errs.append(f"{tag}: straight quote in German text: {f[:40]!r}")
                break
print(f"tasks: {sum(counts.values())} {counts} in {len(paths)} file(s)")
print(f"problems: {len(errs)}")
for e in errs:
    print("  " + e)
sys.exit(1 if errs else 0)
