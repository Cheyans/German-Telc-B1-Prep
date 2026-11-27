import json, os, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
DW = "https://learngerman.dw.com"
def q(path): return DW + urllib.parse.quote(path, safe="/-")
T1 = "Fünf kurze Texte, jeder nur einmal. Richtig oder falsch?"
T2 = "Ein Gespräch, zweimal. Richtig oder falsch?"
T3 = "Fünf kurze Texte, jeder zweimal. Richtig oder falsch?"
G = ["Fünf kurze Texte, jeder zweimal. Richtig oder falsch?",
     "Ein längerer Text, nur einmal. Richtig oder falsch?",
     "Ein Gespräch, nur einmal. Richtig oder falsch?",
     "Eine Diskussion, zweimal. Wer meint was? Richtig oder falsch?"]
ORIG_T = ["Sind die Aussagen 41 bis 45 richtig oder falsch?", "Sind die Aussagen 46 bis 55 richtig oder falsch?", "Sind die Aussagen 56 bis 60 richtig oder falsch?"]
ORIG_G = ["Aufgaben 1 bis 10: richtig oder falsch, dann a, b oder c.", "Aufgaben 11 bis 15: a, b oder c.", "Aufgaben 16 bis 22: richtig oder falsch.", "Aufgaben 23 bis 30: Wer sagt was?"]
exam = {}
def add(**k): exam[k["id"]] = k
TIPS = [("Teil 1", "/de/teil-1-die-aufgabe-lesen/l-73044718/e-73045091"), ("Teil 2", "/de/teil-2-die-aufgaben-lesen-1/l-73044718/e-73045833"), ("Teil 3", "/de/teil-3-die-aufgaben-lesen/l-73044718/e-73046407")]
def telc(prefix, src, setname, page, zipurl, zipname, zipmb, pdf, pq, key, tr, mp3s, plays=(1, 2, 2)):
    for i in range(3):
        add(id=f"{prefix}{i + 1}", src=src, set=setname, part=(f"Hörverstehen Teil {i + 1}" if src == "telc" else f"Hören Aufgabe {i + 1}"),
            what=["5 kurze Texte", "ein Gespräch", "5 kurze Texte"][i], task=[T1, T2, T3][i], otask=ORIG_T[i], onum=["41 bis 45", "46 bis 55", "56 bis 60"][i], n=[5, 10, 5][i], plays=plays[i],
            page=page, get=zipurl, zip=zipname, zipmb=zipmb, pdf=dict({"name": pdf, "q": pq[i], "key": key}, **({"tr": tr} if tr else {})),
            media={"kind": "audio", "file": mp3s[i]}, min=[10, 15, 15][i])
telc("TB", "telc", "telc Deutsch B1 · Übungstest 1", "https://www.telc.net/sprachpruefungen/deutsch/zertifikat-deutsch-telc-deutsch-b1/", "https://www.telc.net/fileadmin/user_upload/mock_exams/Deutsch/telc_deutsch_b1.zip", "telc_deutsch_b1.zip", 10, "telc_deutsch_b1_zd_uebungstest_1.pdf", [16, 17, 18], 43, 44, ["telc_deutsch_b1_zd_uebungstest_4.mp3"] * 3)
telc("TS", "telc", "telc Deutsch B1 Schule · Übungstest 1", "https://www.telc.net/sprachpruefungen/zertifikatspruefung/deutsch/telc-deutsch-b1-schule/", "https://www.telc.net/fileadmin/user_upload/mock_exams/Deutsch/telc_deutsch_b1_schule.zip", "telc_deutsch_b1_schule.zip", 27, "telc_deutsch_b1-schule_uebungstest_1.pdf", [16, 17, 18], 42, 43, ["telc_deutsch_b1-schule_uebungstest_1.mp3"] * 3)
telc("TP", "telc", "telc Deutsch B1+ Beruf · Übungstest 1", "https://www.telc.net/sprachpruefungen/zertifikatspruefung/deutsch/telc-deutsch-b1-beruf/", "https://www.telc.net/fileadmin/user_upload/mock_exams/Deutsch/telc_deutsch_b1_beruf.zip", "telc_deutsch_b1_beruf.zip", 31, "telc_deutsch_b1plus_beruf_uebungstest_1.pdf", [16, 17, 18], 42, 43, ["telc_deutsch_b1plus_beruf_modelltest_1.mp3"] * 3)
telc("OE", "osd", "ÖSD Zertifikat Deutsch Österreich B1 · Modellsatz", "https://osd.at/downloads/", "https://osd.at/wp-content/uploads/2026/08/ZDOe-B1_Modellsatz.zip", "ZDOe-B1_Modellsatz.zip", 49, "ZDÖ B1 Modellsatz HP.pdf", [11, 11, 12], 20, None, ["B1_ZDO_MS_A1.mp3", "B1_ZDO_MS_A2.mp3", "B1_ZDO_MS_A3_290817.mp3"])
telc("OJ", "osd", "ÖSD Zertifikat Deutsch Österreich B1 · Modellsatz Jugendliche", "https://osd.at/downloads/", "https://osd.at/wp-content/uploads/2026/08/ZDOe-B1_Jugendliche_Modellsatz.zip", "ZDOe-B1_Jugendliche_Modellsatz.zip", 52, "ZDÖ B1 J Modellsatz HP.pdf", [11, 11, 12], 20, None, ["B1_ZDO_J_MS_A1_180917.mp3", "B1_ZDO_J_MS_A2_180917.mp3", "B1_ZDO_J_MS_A3_180917.mp3"])
DWT_AUDIO = "https://radiodownloaddw-a.akamaihd.net/Events/dwelle/deutschkurse/pruefung/Gesamtaudio/Pruefung-telcDeutschB1-PR-Hoeren-Gesamtaudio.mp3"
DWT_LESSON = "/de/unser-test-für-dich-hören/l-73033929"
dwt = [("Teil 1: persönliche Berichte", [("Teil 1 bei DW", "/de/teil-1-persönliche-berichte/l-73033929/e-73034091")]),
       ("Teil 2: ein Gespräch", [("Teil 2 bei DW", "/de/teil-2-ein-gespräch/l-73033929/e-73034182")]),
       ("Teil 3: Informationstexte", [("Informationstexte (1) bei DW", "/de/teil-3-informationstexte-1/l-73033929/e-73034302"), ("Informationstexte (2) bei DW", "/de/teil-3-informationstexte-2/l-73033929/e-73034355")])]
for i, (p, ex) in enumerate(dwt):
    add(id=f"DWT{i + 1}", src="dw", set="DW: Deine Deutschprüfung B1 · Test", part="Hören " + p, what=["5 kurze Texte", "ein Gespräch", "5 kurze Texte"][i], task=[T1, T2, T3][i],
        plays=[1, 2, 2][i], media={"kind": "audio", "url": DWT_AUDIO}, orig=[{"lab": lab, "url": q(path)} for lab, path in ex], trurl=q(DWT_LESSON + "/le"), lesson=q(DWT_LESSON),
        tip={"lab": "Tipps von DW zu " + TIPS[i][0], "url": q(TIPS[i][1])}, min=[10, 15, 15][i])
GO = "https://www.goethe.de/pro/relaunch/prf/materialien/B1/"
gsets = [("G1E", "Goethe-Zertifikat B1 · Prüfungstraining 1 (Erwachsene)", "b1_modellsatz_erwachsene.pdf", "https://goethemp4s.akamaized.net/resources/files/mp468/pruefungstraining_1_hoeren_b1_erwachsene.mp4", [34, 35, 36, 37]),
         ("G2E", "Goethe-Zertifikat B1 · Prüfungstraining 2 (Erwachsene)", "B1_Uebungssatz_Erwachsene.pdf", "https://goethemp4s.akamaized.net/resources/files/mp468/pruefungstraining_2_hoeren_b1_erwachsene.mp4", [35, 36, 37, 38]),
         ("G1J", "Goethe-Zertifikat B1 · Prüfungstraining 1 (Jugendliche)", "b1_modellsatz_jugend.pdf", "https://goethemp4s.akamaized.net/resources/files/mp468/pruefungstraining_1_hoeren_b1_jugendliche.mp4", [34, 35, 36, 37]),
         ("G2J", "Goethe-Zertifikat B1 · Prüfungstraining 2 (Jugendliche)", "B1_Uebungssatz_Jugendliche.pdf", "https://goethemp4s.akamaized.net/resources/files/mp310/pruefungstraining_2_hoeren_b1_jugendliche.mp3", [35, 36, 37, 38])]
for pre, setname, pdf, audio, trs in gsets:
    for i in range(4):
        add(id=f"{pre}{i + 1}", src="goethe", set=setname, part=f"Hören Teil {i + 1}", what=["5 kurze Texte", "ein längerer Text", "ein Gespräch", "eine Diskussion"][i],
            task=G[i], otask=ORIG_G[i], onum=["1 bis 10", "11 bis 15", "16 bis 22", "23 bis 30"][i], n=[10, 5, 7, 8][i], plays=[2, 1, 1, 2][i], page=GO + pdf,
            pdf={"name": pdf, "url": GO + pdf, "q": 18 + i, "key": 33, "tr": trs[i]}, media={"kind": "audio", "url": audio}, min=[15, 10, 10, 15][i])
nm = json.load(open(os.path.join(HERE, "nw_media.json"), encoding="utf-8"))
rows = [(r["href"], r["parts"]) for r in json.load(open(os.path.join(HERE, "nicos_weg_b1.json"), encoding="utf-8")) if "abschlusstest" not in r["href"]]
nw = []
for k, (href, parts) in enumerate(rows, 1):
    i = f"NW{k:02d}"
    title = parts[0] if parts else "Lektion"
    topic = " · ".join(dict.fromkeys(parts[1:3])) if len(parts) > 1 else ""
    m = nm[i]
    nw.append(dict(id=i, src="nicos", set="DW: Nicos Weg B1", part=f"Lektion {k} von {len(rows)}: {title}", what=topic, task="Eine Folge aus dem DW-Kurs, nur zum Hören. Richtig oder falsch?", plays=1,
                   media={"kind": "audio", "url": m["mp4"]}, url=q(href), ex=m["ex"], ms=m["ms"], min=10))
ORDER = ["DWT1", "DWT2", "DWT3", "TB1", "TB2", "TB3", "OE1", "OE2", "OE3", "TS1", "TS2", "TS3", "G1E1", "G1E2", "G1E3", "G1E4", "OJ1", "OJ2", "OJ3",
         "TP1", "TP2", "TP3", "G2E1", "G2E2", "G2E3", "G2E4", "G1J1", "G1J2", "G1J3", "G1J4", "G2J1", "G2J2", "G2J3", "G2J4"]
assert sorted(ORDER) == sorted(exam), set(exam) ^ set(ORDER)
N = len(ORDER) + len(nw)
slots = {int((j + 0.5) * N / len(ORDER)): ORDER[j] for j in range(len(ORDER))}
out, it = [], iter(nw)
for p in range(N):
    out.append(exam[slots[p]] if p in slots else next(it))
assert len(out) == N and len({x["id"] for x in out}) == N
json.dump(out, open(os.path.join(HERE, "linked.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "tasks |", ", ".join(f"{s}: {sum(1 for x in out if x['src'] == s)}" for s in ["dw", "telc", "osd", "goethe", "nicos"]))
print("order:", " ".join(x["id"] for x in out[:14]), "…", " ".join(x["id"] for x in out[-6:]))
