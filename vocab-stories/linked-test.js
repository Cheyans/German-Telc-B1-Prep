async page => {
  const FILE = globalThis.B1_FILE;
  const K = "b1VocabStories_v1";
  const out = [];
  const ok = (name, cond, extra) => out.push((cond ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : ""));
  const skip = (name, why) => out.push("SKIP " + name + " | " + why);
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(FILE);
  await page.evaluate(() => { localStorage.clear(); return new Promise(r => { const q = indexedDB.deleteDatabase("b1Media"); q.onsuccess = q.onerror = q.onblocked = () => r(); }); });
  await page.reload();
  const D = await page.evaluate(() => { const d = JSON.parse(document.getElementById("data").textContent); return { built: d.hoeren.map(h => [h.id, h.items.length]), L: d.hlinked || [] }; });
  const byId = id => D.L.find(x => x.id === id);
  const tagOf = id => D.built.length + D.L.findIndex(x => x.id === id) + 1;
  const today = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); });
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const seed = done => page.evaluate(([k, built, done]) => {
    const S = { v: 2, read: {}, en: false, last: null, quiz: {}, syn: false, drill: {}, ver: {}, pread: {}, pq: {}, welcomed: true, srs: {}, look: {}, plan: {}, hres: {}, mails: {} };
    built.forEach(([id, n]) => { S.hres[id] = { r: Array(n).fill(1), d: "2026-11-01" }; });
    done.forEach(([id, n]) => { S.hres[id] = { r: Array(n).fill(1), d: "2026-11-02" }; });
    localStorage.setItem(k, JSON.stringify(S));
  }, [K, D.built, done]);
  const open = async h => { await page.goto("about:blank"); await page.goto(FILE + h); };
  const hRow = async () => { await open("#/heute"); return (await page.$eval('.task[data-t="h"]', e => e.textContent)).replace(/\s+/g, " "); };
  const media = () => page.$eval("#xmedia", e => ({ tag: e.tagName, src: e.src, t: e.currentTime, paused: e.paused, err: e.error && e.error.code, ready: e.readyState })).catch(() => null);
  const waitMeta = (ms) => page.evaluate(ms => new Promise(r => { const el = document.getElementById("xmedia"); if (!el) return r(false); if (el.readyState >= 1) return r(true); el.addEventListener("loadedmetadata", () => r(true)); el.addEventListener("error", () => r(false)); setTimeout(() => r(false), ms); }), ms);
  const answerAll = async () => { const n = await page.$$eval("#hq .qq", l => l.length); for (let i = 0; i < n; i++) await page.click(`#hq .qq[data-k="${i}"] .opt[data-rf="${i % 2}"]`); return n; };
  const kinds = D.L.reduce((a, x) => (a[x.src] = (a[x.src] || 0) + 1, a), {});

  ok("23 built-in tasks, then 110 linked ones: 34 exam parts and 76 Nicos Weg lessons", D.built.length === 23 && D.L.length === 110 && kinds.nicos === 76, JSON.stringify(kinds));
  ok("every linked task has its own statements and media in the page", D.L.every(x => Array.isArray(x.items) && x.items.length >= 5 && x.media && (x.media.url || x.media.file) && x.from && x.to), D.L.filter(x => !Array.isArray(x.items)).map(x => x.id).join(" "));
  ok("no DW tips day and no final course test among them", !D.L.some(x => /^DWV|^NW77$/.test(x.id)));
  const runs = []; let r = 0; D.L.forEach(x => { if (x.src === "nicos") r++; else { runs.push(r); r = 0; } });
  ok("exam parts are spread over the whole range, never more than 3 lessons apart", Math.max(...runs, r) <= 3 && D.L.slice(-12).some(x => x.src !== "nicos"), runs.join(","));
  ok("a new learner still starts with the built-in tasks", !/Nicos Weg|Deine Deutschprüfung|Goethe|ÖSD/.test(await hRow()));

  await seed([]);
  const first = D.L[0];
  let row = await hRow();
  ok("Tag " + (D.built.length + 1) + " goes on with the first linked task, with its number of statements", row.includes(first.part) && new RegExp((first.items || []).length + " Aussagen").test(row), row.slice(0, 140));

  const nw = D.L.find(x => x.src === "nicos");
  await open("#/hoeren/" + nw.id);
  let m = await media();
  ok("a Nicos Weg lesson plays only the sound of its DW video, like the exam", m && m.tag === "AUDIO" && !(await page.$("#xmediabox video")) && m.src === nw.media.url && /tvdownloaddw-a\.akamaihd\.net\/Events\/mp4\/nicosweg\/.+_sd\.mp4$/.test(m.src), JSON.stringify(m));
  ok("… with " + nw.items.length + " richtig/falsch statements", (await page.$$("#hq .qq.rq")).length === nw.items.length);
  const nwl = await page.$$eval("#xorig a", l => l.map(a => [a.textContent, a.href, a.target]));
  ok("the DW box links the lesson's own exercises, its manuscript and the lesson, in a new tab", nwl.length === 3 && nwl.every(x => x[2] === "_blank") && nwl[0][1] === nw.ex && /\/lm$/.test(nwl[1][1]) && nwl[2][1] === nw.url, JSON.stringify(nwl.map(x => x[1])));

  const g = D.L.find(x => x.src === "goethe" && x.texts);
  await open("#/hoeren/" + g.id);
  m = await media();
  ok("a Goethe part plays the Goethe audio in the page", m && m.tag === "AUDIO" && m.src === g.media.url, m && m.src);
  ok("the play button names its window", (await page.$eval("#xplay", b => b.textContent)).includes(g.from + " bis " + g.to));
  ok("a part with five texts has a button per text", (await page.$$eval(".xtext", l => l.map(b => +b.getAttribute("data-t")))).join() === "1,2,3,4,5");
  const gl = await page.$$eval("#xorig a", l => l.map(a => a.href));
  ok("the original tasks link to the exact PDF pages: tasks, answer key and transcript", gl.length === 3 && gl[0] === g.pdf.url + "#page=" + g.pdf.q && gl[1] === g.pdf.url + "#page=" + g.pdf.key && gl[2] === g.pdf.url + "#page=" + g.pdf.tr, gl.join(" "));

  const dw = byId("DWT1");
  await open("#/hoeren/DWT1");
  const dl = await page.$$eval("#xorig a", l => l.map(a => a.href));
  ok("a DW test part links its DW exercise, the transcripts and DW's tips for that part", dl.includes(dw.orig[0].url) && dl.includes(dw.trurl) && dl.includes(dw.tip.url) && /\/le$/.test(dw.trurl), dl.join(" "));

  const d2 = byId("DWT2");
  await open("#/hoeren/DWT2");
  const loaded = await waitMeta(10000);
  if (!loaded) skip("DW audio playback", "the DW audio did not load (offline?)");
  else {
    await page.click("#xplay");
    await page.waitForTimeout(1500);
    m = await media();
    const from = +d2.from.split(":")[0] * 60 + +d2.from.split(":")[1];
    ok("▶ plays the part from its first second", m.t >= from && m.t < from + 4 && !m.paused, m.t);
  }
  const n = await answerAll();
  await page.click("#hcheck");
  let S = await st();
  ok("checking saves every answer", S.hres.DWT2 && S.hres.DWT2.r.length === n && S.hres.DWT2.d === today, JSON.stringify(S.hres.DWT2));
  ok("checking shows the result and the Weiter bar", /Ergebnis: \d+ von /.test(await page.$eval(".checkbar .left", e => e.textContent)) && !!(await page.$(".nextbar")));
  const seek = await page.$$eval(".xseek", l => l.map(b => [b.disabled, b.getAttribute("data-at")]));
  ok("every answer has a ▶ button at its deciding second", seek.length === n && seek.every((x, i) => x[1] === d2.items[i].at) && (!loaded || seek.every(x => !x[0])), JSON.stringify(seek.slice(0, 3)));
  if (loaded) {
    await page.click('#hq .qq[data-k="4"] .xseek');
    await page.waitForTimeout(1500);
    m = await media();
    const at = d2.items[4].at.split(":"), want = +at[0] * 60 + +at[1] - 2;
    ok("▶ ab mm:ss jumps to two seconds before the deciding words", m.t >= want - 0.5 && m.t < want + 4, m.t + " want " + want);
    ok("the audio stays on screen while you scroll the answers", await page.$eval("#xmediabox", e => getComputedStyle(e).position === "sticky"));
    await page.evaluate(() => document.getElementById("xmedia").pause());
  }
  await open("#/tag/" + tagOf("DWT2"));
  row = (await page.$eval('.task[data-t="h"]', e => e.textContent)).replace(/\s+/g, " ");
  ok("its day shows Hören as done, with the score", (await page.$eval('.task[data-t="h"]', e => e.classList.contains("done"))) && new RegExp(total(S.hres.DWT2.r) + "/" + n).test(row), row.slice(0, 140));
  function total(a) { return a.reduce((x, y) => x + y, 0); }

  const tb = byId("TB1");
  await open("#/hoeren/TB1");
  await page.waitForSelector("#xfile", { timeout: 5000 }).catch(() => {});
  ok("a telc part asks once for the free ZIP and links it", !!(await page.$("#xfile")) && (await page.$eval(".getfiles a.btn", a => a.href)) === tb.get);
  ok("… and its original pages say where they are in the PDF", /Seite 16/.test(await page.$eval("#xorig", e => e.textContent)));
  const mp3 = tb.media.file, pdf = tb.pdf.name;
  await page.evaluate(async ([mp3, pdf]) => {
    const enc = new TextEncoder();
    async function deflate(bytes) { const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw")); return new Uint8Array(await new Response(s).arrayBuffer()); }
    const files = [["telc_deutsch_b1/" + mp3, new Uint8Array(30000).map((_, i) => (i * 7) % 251)], ["telc_deutsch_b1/" + pdf, enc.encode("%PDF-1.4\n% test\n")]];
    const parts = [], cds = []; let off = 0;
    for (const [name, data] of files) {
      const nb = enc.encode(name), comp = await deflate(data), lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(8, 8, true); lh.setUint32(18, comp.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true);
      parts.push(new Uint8Array(lh.buffer), nb, comp);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(10, 8, true); cd.setUint32(20, comp.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, nb.length, true); cd.setUint32(42, off, true);
      cds.push(new Uint8Array(cd.buffer), nb);
      off += 30 + nb.length + comp.length;
    }
    const cdSize = cds.reduce((a, b) => a + b.length, 0), eo = new DataView(new ArrayBuffer(22));
    eo.setUint32(0, 0x06054b50, true); eo.setUint16(8, files.length, true); eo.setUint16(10, files.length, true); eo.setUint32(12, cdSize, true); eo.setUint32(16, off, true);
    const dt = new DataTransfer();
    dt.items.add(new File([...parts, ...cds, new Uint8Array(eo.buffer)], "telc_deutsch_b1.zip", { type: "application/zip" }));
    const inp = document.getElementById("xfile");
    inp.files = dt.files;
    inp.dispatchEvent(new Event("change"));
  }, [mp3, pdf]);
  await page.waitForSelector("#xmedia", { timeout: 8000 }).catch(() => {});
  m = await media();
  ok("picking the ZIP unpacks the recording and plays it from this browser", m && m.tag === "AUDIO" && /^blob:/.test(m.src), JSON.stringify(m));
  const tl = await page.$$eval("#xorig a", l => l.map(a => a.href));
  ok("the original pages now open straight in the stored PDF", tl.length >= 3 && /^blob:.+#page=16$/.test(tl[0]) && /#page=43$/.test(tl[1]) && /#page=44$/.test(tl[2]), tl.join(" "));
  const size = await page.evaluate(([mp3]) => new Promise(r => { const q = indexedDB.open("b1Media", 1); q.onsuccess = () => { const g = q.result.transaction("files").objectStore("files").get(mp3.toLowerCase()); g.onsuccess = () => r(g.result ? g.result.size : -1); g.onerror = () => r(-2); }; q.onerror = () => r(-3); }), [mp3]);
  ok("the unpacked recording is the full file", size === 30000, String(size));
  await open("#/hoeren/" + D.L.find(x => x.src === "telc" && x.id !== "TB1" && x.media.file === mp3).id);
  await page.waitForSelector("#xmedia", { timeout: 5000 }).catch(() => {});
  ok("the other parts of the same test play at once, without asking again", !!(await page.$("#xmedia")) && !(await page.$("#xfile")));
  await page.evaluate(() => localStorage.clear());
  await open("#/hoeren/TB1");
  await page.waitForSelector("#xmedia", { timeout: 5000 }).catch(() => {});
  ok("the stored recording survives a reload", !!(await page.$("#xmedia")));
  await open("#/hoeren/OE1");
  await page.waitForSelector("#xfile", { timeout: 5000 }).catch(() => {});
  ok("another test still asks for its own ZIP", !!(await page.$("#xfile")) && /osd\.at/.test(await page.$eval(".getfiles", e => e.textContent)));
  await page.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(["x"], "falsch.mp3", { type: "audio/mpeg" })); const i = document.getElementById("xfile"); i.files = dt.files; i.dispatchEvent(new Event("change")); });
  await page.waitForTimeout(300);
  ok("a wrong file gets a clear message and no player", /passt nicht/.test(await page.$eval("#xfmsg", e => e.textContent)) && !(await page.$("#xmedia")));

  await seed(D.L.map(x => [x.id, (x.items || []).length || 5]));
  const tt = "TT-" + (D.built.length + D.L.length + 1);
  row = await hRow();
  ok("after all linked tasks, there is still a task: DW Top-Thema", /Top-Thema/.test(row), row.slice(0, 120));
  await page.click('.task[data-t="h"]');
  ok("it has the day's id (" + tt + ") and links to Top-Thema", (await page.evaluate(() => location.hash)) === "#/hoeren/" + tt && (await page.$eval("article.hz .lsteps a", a => a.href)).startsWith("https://learngerman.dw.com/de/top-thema/"));
  await page.click("#ldone");
  S = await st();
  ok("doing it marks today done", S.plan.log[today].h === tt && !!S.hres[tt]);
  await open("#/hoeren/" + D.L[5].id);
  const list = await page.$eval("article.hz", a => [...a.querySelectorAll("details.hlist summary")].map(x => x.textContent).join(" | "));
  ok("the list counts every linked task as done", new RegExp(D.L.length + " von " + D.L.length).test(list), list);

  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
