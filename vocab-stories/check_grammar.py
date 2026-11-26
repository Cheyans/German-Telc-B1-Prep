import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
paths = sys.argv[1:] or sorted(glob.glob(os.path.join(BASE, "grammatik", "g_*.json")))
GROUPS = {"Satzbau", "Verben", "Nomen und Pronomen", "Adjektive und Adverbien", "Präpositionen", "Wörter und Zahlen", "Schreiben"}
DASH = re.compile("[–—]")
errs, seen, n = [], set(), 0
def german(T):
    out = [T.get("title", "")]
    for s in T.get("sections", []):
        out.append(s.get("h", ""))
        tb = s.get("table") or {}
        out += tb.get("head", [])
        for r in tb.get("rows", []):
            out += r
        out += [e[0] for e in s.get("ex", []) if isinstance(e, list) and e]
    out += [m[0] for m in T.get("mistakes", []) if isinstance(m, list) and m] + [m[1] for m in T.get("mistakes", []) if isinstance(m, list) and len(m) > 1]
    for it in T.get("items", []):
        out.append(it.get("q", ""))
        out += it.get("o", [])
    return out
for p in paths:
    for T in json.load(open(p, encoding="utf-8")):
        n += 1
        tag = f"{T.get('id', '?')} ({os.path.basename(p)})"
        e = []
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", T.get("id", "")):
            e.append("id must be lowercase-with-dashes")
        if T.get("id") in seen:
            e.append("duplicate id")
        seen.add(T.get("id"))
        if T.get("group") not in GROUPS:
            e.append(f"group must be one of {sorted(GROUPS)}")
        if not T.get("title"):
            e.append("missing title")
        if T.get("level") not in ("A1", "A2", "B1"):
            e.append("level must be A1, A2 or B1")
        if not 30 <= len(T.get("summary", "")) <= 400:
            e.append("summary must be 30 to 400 characters")
        secs = T.get("sections", [])
        if not 2 <= len(secs) <= 6:
            e.append(f"{len(secs)} sections, want 2 to 6")
        for i, s in enumerate(secs, 1):
            if not s.get("h"):
                e.append(f"section {i}: missing h")
            if not (s.get("p") or s.get("table") or s.get("ex")):
                e.append(f"section {i}: needs p, table or ex")
            if "p" in s and (not isinstance(s["p"], list) or not all(isinstance(x, str) and x for x in s["p"])):
                e.append(f"section {i}: p must be a list of strings")
            tb = s.get("table")
            if tb:
                head, rows = tb.get("head", []), tb.get("rows", [])
                if not head or len(head) > 6 or not rows:
                    e.append(f"section {i}: table needs a head (at most 6 columns) and rows")
                if any(len(r) != len(head) or not all(isinstance(c, str) for c in r) for r in rows):
                    e.append(f"section {i}: every table row needs {len(head)} string cells")
            for x in s.get("ex", []):
                if not (isinstance(x, list) and len(x) == 2 and all(isinstance(y, str) and y for y in x)):
                    e.append(f"section {i}: ex must be [German, English] pairs")
                    break
        ms = T.get("mistakes", [])
        if not 3 <= len(ms) <= 6 or any(not (isinstance(m, list) and len(m) == 3 and all(isinstance(y, str) and y for y in m)) for m in ms):
            e.append("mistakes: 3 to 6 entries of [wrong, right, note]")
        if not 30 <= len(T.get("exam", "")) <= 500:
            e.append("exam must be 30 to 500 characters")
        its = T.get("items", [])
        if len(its) != 6:
            e.append(f"{len(its)} items, want 6")
        for i, it in enumerate(its, 1):
            if it.get("q", "").count("___") != 1:
                e.append(f"item {i}: q needs exactly one ___")
            o = it.get("o", [])
            if len(o) != 3 or len(set(o)) != 3 or not all(isinstance(x, str) and x.strip() for x in o):
                e.append(f"item {i}: needs 3 different options")
            if it.get("a") not in (0, 1, 2):
                e.append(f"item {i}: a must be 0, 1 or 2")
            if not 20 <= len(it.get("why", "")) <= 350:
                e.append(f"item {i}: why must be 20 to 350 characters")
        if its and len({it.get("a") for it in its}) < 2:
            e.append("spread the right answers over a, b and c")
        for s in german(T):
            if DASH.search(s or ""):
                e.append(f"dash in German text: {s[:40]!r}")
                break
        for s in german(T):
            if '"' in (s or ""):
                e.append(f"straight quote in German text: {s[:40]!r}")
                break
        errs += [f"{tag}: {x}" for x in e]
print(f"topics: {n} in {len(paths)} file(s)")
print(f"problems: {len(errs)}")
for x in errs:
    print("  " + x)
sys.exit(1 if errs else 0)
