import glob, json, os, re, sys
BASE = os.path.dirname(os.path.abspath(__file__))
AUD = os.environ.get("B1_AUDIO") or os.path.join(os.environ.get("B1_PRIVATE", os.path.join(BASE, "private")), "official-audio")
TRAPS = {"when", "who", "number", "change", "flip", "overstate", "negation", "paraphrase", "same-word", "none"}
DASH = re.compile("[–—]")
linked = {x["id"]: x for x in json.load(open(f"{BASE}/hoeren/linked.json", encoding="utf-8"))}
paths = sys.argv[1:] or sorted(glob.glob(f"{BASE}/hoeren/x/x_*.json"))
words = lambda s: re.findall(r"[A-Za-zÄÖÜäöüß0-9]+", s or "")


def sec(t):
    m = re.fullmatch(r"(\d{1,3}):(\d{2})", t or "")
    return int(m.group(1)) * 60 + int(m.group(2)) if m and int(m.group(2)) < 60 else None


def norm(s):
    return re.sub(r"[^\wäöüß]+", " ", (s or "").lower().replace("ß", "ss")).split()


def kind(i):
    m = re.fullmatch(r"(TB|TS|TP|OE|OJ|DWT)([123])", i)
    if m:
        return "x", m.group(1), int(m.group(2))
    m = re.fullmatch(r"(G[12][EJ])([1-4])", i)
    if m:
        return "g", m.group(1), int(m.group(2))
    m = re.fullmatch(r"NW(\d\d)", i)
    if m and 1 <= int(m.group(1)) <= 76:
        return "n", "NW", int(m.group(1))
    return None


def spec(k):
    if k[0] == "x":
        return 10, 4, 6, 7, k[2] in (1, 3)
    if k[0] == "g":
        return (10, 4, 6, 7, True) if k[2] == 1 else (8, 3, 5, 6, False) if k[2] in (2, 3) else (10, 4, 6, 7, False)
    return 5, 2, 3, 3, False


CACHE = {}


def media(i, k):
    if i in CACHE:
        return CACHE[i]
    lines, dur, off = [], None, ""
    if k[0] == "n":
        p = f"{AUD}/nicos/{i}.vtt"
        if os.path.exists(p):
            for m in re.finditer(r"(\d\d):(\d\d):(\d\d)\.\d+ --> (\d\d):(\d\d):(\d\d)\.\d+[^\n]*\n(.*?)(?:\n\n|\Z)", open(p, encoding="utf-8").read(), re.S):
                g = [int(x) for x in m.groups()[:6]]
                txt = re.sub(r"<[^>]+>", "", m.group(7)).replace("\n", " ")
                lines.append((g[0] * 3600 + g[1] * 60 + g[2], txt))
                dur = g[3] * 3600 + g[4] * 60 + g[5]
            off = " ".join(x for _, x in lines)
    else:
        f = i if k[1] in ("OE", "OJ") else k[1]
        p = f"{AUD}/transcripts/{f}.txt"
        if os.path.exists(p):
            t = open(p, encoding="utf-8").read()
            m = re.search(r"\((\d+):(\d\d) long\)", t)
            dur = int(m.group(1)) * 60 + int(m.group(2)) if m else None
            for m in re.finditer(r"^\[(\d+):(\d\d)(?:\.\d)?\] (.*)$", t, re.M):
                lines.append((int(m.group(1)) * 60 + int(m.group(2)), m.group(3)))
        q = f"{AUD}/pdf/{k[1]}-pdf-transcript.txt"
        if os.path.exists(q):
            off = open(q, encoding="utf-8").read()
    CACHE[i] = (lines, dur, off)
    return CACHE[i]


total_e = total_w = 0
seen = set()
for path in paths:
    for T in json.load(open(path, encoding="utf-8")):
        err, warn = [], []
        i = T.get("id", "?")
        k = kind(i)
        if not k or i not in linked:
            print(f"{i} ({os.path.basename(path)}): unknown id")
            total_e += 1
            continue
        if i in seen:
            err.append("duplicate id")
        seen.add(i)
        n_items, lo, hi, need, multi = spec(k)
        lines, dur, off = media(i, k)
        if not lines:
            warn.append("transcript not found, times and ev not checked")
        for key in ("intro", "from", "to", "items") + (("title",) if k[0] != "n" else ()) + (("texts",) if multi else ()):
            if key not in T:
                err.append(f"missing {key}")
        if not multi and "texts" in T:
            err.append("texts only belong to parts with five short texts")
        f0, t0 = sec(T.get("from")), sec(T.get("to"))
        if f0 is None or t0 is None or f0 >= t0:
            err.append(f"bad from/to {T.get('from')} to {T.get('to')}")
            f0, t0 = 0, 10 ** 6
        elif dur and t0 > dur + 3:
            err.append(f"to {T.get('to')} is after the end of the file ({dur // 60}:{dur % 60:02d})")
        if k[0] == "n" and f0 != 0:
            err.append("Nicos Weg tasks start at 00:00")
        for key in ("intro", "title"):
            v = T.get(key) or ""
            if DASH.search(v) or '"' in v:
                err.append(f"dash or straight quote in {key}")
        if re.search(r"\b(Sie hören|du hörst|hörst du|hören Sie)\b", T.get("intro") or "", re.I):
            warn.append("intro addresses the learner, describe the situation instead")
        win = {}
        if multi:
            tx = T.get("texts") or []
            if [x.get("t") for x in tx] != [1, 2, 3, 4, 5]:
                err.append("texts must be t 1 to 5 in order")
            last = -1
            for x in tx:
                a, b = sec(x.get("from")), sec(x.get("to"))
                if a is None or b is None or a >= b:
                    err.append(f"text {x.get('t')}: bad from/to")
                    continue
                if a < f0 - 2 or b > t0 + 2:
                    err.append(f"text {x.get('t')}: window {x.get('from')} to {x.get('to')} is outside the task window")
                if a < last - 1:
                    err.append(f"text {x.get('t')}: overlaps the text before")
                last = b
                win[x.get("t")] = (a, b)
        items = T.get("items") or []
        if len(items) != n_items:
            err.append(f"{len(items)} items, want {n_items}")
        trues = sum(1 for it in items if it.get("a") is True)
        if not lo <= trues <= hi:
            err.append(f"{trues} true of {len(items)}, want {lo} to {hi}")
        run, prev, mx = 0, None, 0
        for it in items:
            run = run + 1 if it.get("a") == prev else 1
            prev = it.get("a")
            mx = max(mx, run)
        if mx > 3:
            err.append(f"{mx} equal answers in a row")
        if sum(1 for it in items if it.get("trap") != "none") < need:
            err.append(f"fewer than {need} items with a trap tag other than none")
        if multi:
            per = {}
            for it in items:
                per[it.get("t")] = per.get(it.get("t"), 0) + 1
            if any(per.get(n, 0) != 2 for n in range(1, 6)):
                err.append(f"want 2 items per text, have {per}")
            if [it.get("t") for it in items] != sorted(it.get("t") or 0 for it in items):
                err.append("items are not in text order")
        if k[0] == "g" and k[2] == 4:
            if sum(1 for it in items if re.search(r"\b(meint|findet|glaubt|denkt|sagt|hält|ist dafür|ist dagegen|wünscht|kritisiert|empfiehlt|schlägt)\b", it.get("s", ""))) < 5:
                warn.append("Teil 4: fewer than 5 items say who holds an opinion")
        last_at = -1
        for n, it in enumerate(items, 1):
            tag = f"item {n}"
            for key in ("s", "a", "at", "ev", "why", "trap", "w") + (("t",) if multi else ()):
                if key not in it:
                    err.append(f"{tag}: missing {key}")
            if not multi and "t" in it:
                err.append(f"{tag}: t only belongs to parts with five short texts")
            if not isinstance(it.get("a"), bool):
                err.append(f"{tag}: a must be true or false")
            if it.get("trap") not in TRAPS:
                err.append(f"{tag}: unknown trap {it.get('trap')}")
            if len(words(it.get("s"))) > 14:
                err.append(f"{tag}: statement has {len(words(it.get('s')))} words, 14 at most")
            if len(words(it.get("ev"))) > 12:
                err.append(f"{tag}: ev has {len(words(it.get('ev')))} words, 12 at most")
            if not 20 <= len(it.get("why") or "") <= 400:
                err.append(f"{tag}: why must be 20 to 400 characters")
            w = it.get("w")
            if not isinstance(w, list) or not 1 <= len(w) <= 3 or any(not isinstance(x, list) or len(x) != 2 or not all(isinstance(y, str) and y for y in x) for x in w):
                err.append(f"{tag}: w must be 1 to 3 pairs [German, English]")
            for key in ("s", "ev"):
                v = it.get(key) or ""
                if DASH.search(v):
                    err.append(f"{tag}: dash in {key}")
                if '"' in v:
                    err.append(f"{tag}: straight quote in {key}")
            a = sec(it.get("at"))
            if a is None:
                err.append(f"{tag}: bad at {it.get('at')}")
                continue
            if not f0 - 3 <= a <= t0 + 3:
                err.append(f"{tag}: at {it.get('at')} is outside the task window")
            if multi and it.get("t") in win:
                wa, wb = win[it["t"]]
                if not wa - 3 <= a <= wb + 3:
                    err.append(f"{tag}: at {it.get('at')} is outside text {it['t']} ({wa // 60:02d}:{wa % 60:02d} to {wb // 60:02d}:{wb % 60:02d})")
            if a < last_at - 5:
                warn.append(f"{tag}: at {it.get('at')} is earlier than the item before")
            last_at = max(last_at, a)
            ev = norm(it.get("ev"))
            if lines and ev:
                near = norm(" ".join(x for s, x in lines if a - 20 <= s <= a + 25))
                hit = sum(1 for x in ev if x in near) / len(ev)
                if hit < 0.7:
                    warn.append(f"{tag}: ev not found near {it.get('at')} ({hit:.0%} of its words)")
            if off and ev:
                ow = set(norm(off))
                hit = sum(1 for x in ev if x in ow) / len(ev)
                if hit < 0.8:
                    warn.append(f"{tag}: ev words missing from the official text ({hit:.0%} found)")
        total_e += len(err)
        total_w += len(warn)
        print(f"{i} ({os.path.basename(path)}): {len(items)} items, {trues} true, {len(err)} errors, {len(warn)} warnings")
        for e in err:
            print("  ERROR " + e)
        for x in warn:
            print("  warn  " + x)
print(f"tasks: {len(seen)} | errors: {total_e} | warnings: {total_w}")
sys.exit(1 if total_e else 0)
