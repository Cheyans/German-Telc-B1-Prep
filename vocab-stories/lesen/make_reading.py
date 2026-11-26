import json, os, urllib.parse

DW = "https://learngerman.dw.com"


def dw(slug, lesson, ex):
    return DW + "/de/" + urllib.parse.quote(slug) + "/l-" + lesson + "/e-" + ex


TELC_TASKS = [
    ("Leseverstehen Teil 1", "5 Texte, 10 Überschriften", "Lesen Sie die Überschriften a bis j und die Texte 1 bis 5. Welche Überschrift passt zu welchem Text? Fünf Überschriften bleiben übrig.", 5, "1 bis 5", "8 und 9", 15),
    ("Leseverstehen Teil 2", "ein Zeitungsartikel, 5 Aufgaben", "Lesen Sie den Text und die Aufgaben 6 bis 10. Welche Lösung (a, b oder c) ist jeweils richtig?", 5, "6 bis 10", "10 und 11", 20),
    ("Leseverstehen Teil 3", "10 Situationen, 12 Anzeigen", "Lesen Sie die Situationen 11 bis 20 und die Anzeigen a bis l. Welche Anzeige passt zu welcher Situation? Für eine Situation gibt es keine passende Anzeige: Dann ist die Lösung x.", 10, "11 bis 20", "12 und 13", 15),
    ("Sprachbausteine Teil 1", "ein Brief mit 10 Lücken", "Lesen Sie den Text und schließen Sie die Lücken 21 bis 30. Welche Lösung (a, b oder c) ist jeweils richtig?", 10, "21 bis 30", "14", 10),
    ("Sprachbausteine Teil 2", "ein Text mit 10 Lücken, 15 Wörter", "Lesen Sie den Text und schließen Sie die Lücken 31 bis 40. Benutzen Sie die Wörter a bis o. Jedes Wort passt nur einmal.", 10, "31 bis 40", "15", 10),
]
OESD_TASKS = [
    ("Lesen Aufgabe 1", "10 Überschriften, 5 Texte", "Lesen Sie die 10 Überschriften und die 5 Texte. Welche Überschrift passt zu welchem Text?", 5, "1 bis 5", "2 und 3", "19", 15),
    ("Lesen Aufgabe 2", "ein Zeitungsartikel, 5 Aufgaben", "Lesen Sie den Zeitungsartikel und lösen Sie die fünf Aufgaben 6 bis 10.", 5, "6 bis 10", "4 und 5", "19", 20),
    ("Lesen Aufgabe 3", "10 Situationen, 12 Anzeigen", "Lesen Sie die Situationen 11 bis 20 und die 12 Anzeigen A bis M. Welche Anzeige passt zu welcher Situation?", 10, "11 bis 20", "6 bis 8", "19", 15),
    ("Sprachbausteine Aufgabe 1", "ein Brief mit 10 Lücken", "Lesen Sie den Text und kreuzen Sie für jede Lücke 21 bis 30 das richtige Wort an (A, B oder C).", 10, "21 bis 30", "9", "19", 10),
    ("Sprachbausteine Aufgabe 2", "ein Inserat und ein Brief, eine Wortliste", "Lesen Sie das Inserat und den Brief. Suchen Sie für jede Lücke 31 bis 40 das passende Wort aus der Wortliste.", 10, "31 bis 40", "10", "20", 10),
]
GOETHE_TASKS = [
    ("Lesen Teil 1", "ein Text, 6 Aussagen", "Lesen Sie den Text und die Aufgaben 1 bis 6. Sind die Aussagen richtig oder falsch?", 6, "1 bis 6", "8 und 9", 10),
    ("Lesen Teil 2", "zwei Zeitungstexte, 6 Aufgaben", "Lesen Sie die zwei Texte aus der Presse und die Aufgaben 7 bis 12. Welche Lösung (a, b oder c) passt?", 6, "7 bis 12", "10 und 11", 20),
    ("Lesen Teil 3", "7 Situationen, 10 Anzeigen", "Lesen Sie die Situationen 13 bis 19 und die Anzeigen a bis j. Welche Anzeige passt zu welcher Situation? Für eine Situation gibt es keine passende Anzeige: Dann ist die Lösung 0.", 7, "13 bis 19", "12 und 13", 10),
    ("Lesen Teil 4", "7 Meinungen", "Lesen Sie die Texte 20 bis 26. Ist die Person dafür oder dagegen?", 7, "20 bis 26", "14", 15),
    ("Lesen Teil 5", "Regeln oder Hinweise, 4 Aufgaben", "Lesen Sie die Aufgaben 27 bis 30 und den Text dazu. Welche Lösung (a, b oder c) passt?", 4, "27 bis 30", "15", 10),
]
GOETHE_SETS = [
    ("G1E", "Goethe-Zertifikat B1 · Prüfungstraining 1 (Erwachsene)", "b1_modellsatz_erwachsene.pdf"),
    ("G2E", "Goethe-Zertifikat B1 · Prüfungstraining 2 (Erwachsene)", "B1_Uebungssatz_Erwachsene.pdf"),
    ("G1J", "Goethe-Zertifikat B1 · Prüfungstraining 1 (Jugendliche)", "b1_modellsatz_jugend.pdf"),
    ("G2J", "Goethe-Zertifikat B1 · Prüfungstraining 2 (Jugendliche)", "B1_Uebungssatz_Jugendliche.pdf"),
]
GO = "https://www.goethe.de/pro/relaunch/prf/materialien/B1/"


def telc(prefix, setname, page, zipurl, pdf, key):
    return [dict(id=f"R{prefix}{i}", src="telc", set=setname, part=p, what=w, task=t, n=n, items=it, page=page, get=zipurl,
                 getlab="ZIP herunterladen", pdf={"name": pdf, "pages": pg, "key": key}, min=m)
            for i, (p, w, t, n, it, pg, m) in enumerate(TELC_TASKS, 1)]


def oesd(prefix, setname, zipurl, pdf):
    return [dict(id=f"R{prefix}{i}", src="osd", set=setname, part=p, what=w, task=t, n=n, items=it, page="https://osd.at/downloads/",
                 get=zipurl, getlab="ZIP herunterladen", pdf={"name": pdf, "pages": pg, "key": key}, min=m)
            for i, (p, w, t, n, it, pg, key, m) in enumerate(OESD_TASKS, 1)]


def goethe(prefix, setname, pdf):
    return [dict(id=f"R{prefix}{i}", src="goethe", set=setname, part=p, what=w, task=t, n=n, items=it, page=GO + pdf,
                 pdf={"name": pdf, "url": GO + pdf, "pages": pg, "key": "31"}, min=m)
            for i, (p, w, t, n, it, pg, m) in enumerate(GOETHE_TASKS, 1)]


def dwt(rid, setname, part, do, url, m):
    return dict(id=rid, src="dw", set=setname, part=part, what="wie in der Prüfung" if "Test" in setname else "Tipps und Übungen", do=do, url=url,
                go="Test bei DW öffnen" if "Test" in setname else "Übung bei DW öffnen", min=m)


DWV = "DW: Deine Deutschprüfung B1 · Vorbereitung"
DWT = "DW: Deine Deutschprüfung B1 · Test"
dw_prep = [
    dwt("RDV1", DWV, "Lesen Teil 1", "Mach die Übungen von „Die Aufgaben kennenlernen“ bis „Teil 1: Teste dich!“. DW zeigt dir die Lösungen.", dw("die-aufgaben-kennenlernen-1", "73038072", "73038432"), 15),
    dwt("RDV2", DWV, "Lesen Teil 2", "Mach die Übungen von „Teil 2: Arbeitsschritte in der Prüfung“ bis „Teil 2: Teste dich!“. DW zeigt dir die Lösungen.", dw("teil-2-arbeitsschritte-in-der-prüfung", "73038072", "73039679"), 15),
    dwt("RDV3", DWV, "Lesen Teil 3", "Mach die Übungen von „Teil 3: Arbeitsschritte in der Prüfung“ bis „Teil 3: Teste dich!“. DW zeigt dir die Lösungen.", dw("teil-3-arbeitsschritte-in-der-prüfung", "73038072", "73090180"), 15),
    dwt("RDV4", DWV, "Sprachbausteine Teil 1", "Mach die Übungen von „Briefe: Grammatikstrukturen“ bis „Teil 1: Teste dich!“. DW zeigt dir die Lösungen.", dw("briefe-grammatikstrukturen", "73102270", "73105917"), 15),
    dwt("RDV5", DWV, "Sprachbausteine Teil 2", "Mach die Übungen von „Teil 2: Arbeitsschritte in der Prüfung“ bis „Teil 2: Teste dich!“. DW zeigt dir die Lösungen.", dw("teil-2-arbeitsschritte-in-der-prüfung", "73102270", "73107431"), 15),
]
dw_test = [
    dwt("RDT1", DWT, "Lesen Teil 1: kurze Meldungen", "Mach die Übung. DW zeigt dir danach die Lösungen.", dw("teil-1-kurze-meldungen-und-werbetexte", "73046126", "73046645"), 15),
    dwt("RDT2", DWT, "Lesen Teil 2: ein Artikel", "Mach die Übung. DW zeigt dir danach die Lösungen.", dw("teil-2-ein-artikel-aus-den-medien", "73046126", "73046898"), 20),
    dwt("RDT3", DWT, "Lesen Teil 3: Anzeigen", "Mach die Übung. DW zeigt dir danach die Lösungen.", dw("teil-3-anzeigen", "73046126", "73047435"), 15),
    dwt("RDT4", DWT, "Sprachbausteine Teil 1", "Mach die Übung. DW zeigt dir danach die Lösungen.", dw("teil-1-lückentext-mit-schwerpunkt-grammatik", "73101104", "73101426"), 10),
    dwt("RDT5", DWT, "Sprachbausteine Teil 2", "Mach die Übung. DW zeigt dir danach die Lösungen.", dw("teil-2-lückentext-mit-schwerpunkt-wortschatz", "73101104", "73101575"), 10),
]
TELC_B1 = telc("TB", "telc Deutsch B1 · Übungstest 1", "https://www.telc.net/sprachpruefungen/deutsch/zertifikat-deutsch-telc-deutsch-b1/", "https://www.telc.net/fileadmin/user_upload/mock_exams/Deutsch/telc_deutsch_b1.zip", "telc_deutsch_b1_zd_uebungstest_1.pdf", "43")
TELC_S = telc("TS", "telc Deutsch B1 Schule · Übungstest 1", "https://www.telc.net/sprachpruefungen/zertifikatspruefung/deutsch/telc-deutsch-b1-schule/", "https://www.telc.net/fileadmin/user_upload/mock_exams/Deutsch/telc_deutsch_b1_schule.zip", "telc_deutsch_b1-schule_uebungstest_1.pdf", "42")
OE = oesd("OE", "ÖSD Zertifikat Deutsch Österreich B1 · Modellsatz", "https://osd.at/wp-content/uploads/2026/08/ZDOe-B1_Modellsatz.zip", "ZDÖ B1 Modellsatz HP.pdf")
OJ = oesd("OJ", "ÖSD Zertifikat Deutsch Österreich B1 · Modellsatz Jugendliche", "https://osd.at/wp-content/uploads/2026/08/ZDOe-B1_Jugendliche_Modellsatz.zip", "ZDÖ B1 J Modellsatz HP.pdf")
G = {p: goethe(p, s, f) for p, s, f in GOETHE_SETS}
order = dw_prep + OE + G["G1E"] + TELC_S + OJ + dw_test + G["G2E"] + TELC_B1 + G["G1J"] + G["G2J"]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reading.json")
json.dump(order, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(order), "linked reading tasks:", ", ".join(f"{s}: {sum(1 for x in order if x['src'] == s)}" for s in ["dw", "osd", "goethe", "telc"]))
