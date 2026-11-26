async page => {
  const FILE = globalThis.B1_FILE;
  const K = "b1VocabStories_v1";
  const out = [];
  const ok = (name, cond, extra) => out.push((cond ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : ""));
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(FILE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const D = await page.evaluate(() => {
    const d = JSON.parse(document.getElementById("data").textContent);
    return {
      wfreq: d.wfreq, partwords: d.partwords,
      H: d.hoeren.map(h => ({ id: h.id, n: h.items.length })).concat((d.hlinked || []).map(x => ({ id: x.id, n: 0 }))),
      P: d.stories.map(s => s.n).filter(n => d.pq[n]).flatMap(n => d.pq[n].map((q, j) => ({ n, part: j ? "B" : "A", len: q.items.length }))),
      M: d.mail.map(m => m.id),
      site: d.site
    };
  });
  const ymd = d => d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  const today = ymd(new Date()), yesterday = ymd(new Date(Date.now() - 86400000)), past = ymd(new Date(Date.now() - 20 * 86400000));
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const put = s => page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [K, s]);
  const blank = () => ({ v: 2, welcomed: true, read: {}, pread: {}, quiz: {}, pq: {}, srs: {}, look: {}, plan: { size: 0, log: {} }, hres: {}, mails: {} });
  const H = (S, k) => { const h = D.H[k - 1]; S.hres[h.id] = h.n ? { r: Array(h.n).fill(1), d: past } : { s: null, n: null, d: past, x: 1 }; };
  const L = (S, k) => { const p = D.P[k - 1]; (S.pq[p.n] = S.pq[p.n] || {})[p.part] = Array(p.len).fill(1); };
  const assign = w0 => {
    const used = {}, map = {};
    let gi = 0;
    for (let k = w0; k < w0 + 1000; k++) {
      const o = [], x = D.P[k - 1], pw = x ? D.partwords[x.n + x.part] || [] : [];
      for (let i = 0; i < pw.length && o.length < 5; i++) if (!used[pw[i]]) { used[pw[i]] = 1; o.push(pw[i]); }
      while (o.length < 5 && gi < D.wfreq.length) { const id = D.wfreq[gi++]; if (!used[id]) { used[id] = 1; o.push(id); } }
      if (!o.length) break;
      map[k] = o;
    }
    return map;
  };
  const WD = (S, k) => { (assign(S.plan.w0 || 1)[k] || []).forEach(id => { S.srs[id] = [3, 30000, 20000]; }); };
  const W = (S, k) => { S.mails[D.M[k - 1]] = { t: "Liebe Lena, vielen Dank.", done: true, d: past }; };
  const open = async h => { await page.goto("about:blank"); await page.goto(FILE + (h || "#/heute")); };
  const head = () => page.$eval("article.day h2", e => e.textContent).catch(() => "");
  const rows = async () => JSON.stringify(await page.$$eval(".tasks .task", l => l.map(x => x.getAttribute("data-t"))));
  const cell = k => page.$eval('.tracker .tcell[data-k="' + k + '"]', e => e.className).catch(() => "");
  const sub = () => page.$eval("article.day .sub", e => e.textContent).catch(() => "");
  const hash = () => page.evaluate(() => location.hash);

  ok("a new learner starts on Heute · Tag 1", (await head()) === "Heute · Tag 1", await head());
  ok("the day tracker is at the bottom, with Tag 1 marked as today", /\bcur\b/.test(await cell(1)) && /\bl0\b/.test(await cell(1)), await cell(1));
  ok("Heute lists the words plus the three tasks of Tag 1", (await rows()) === '["w","h","l","s"]', await rows());

  await page.click('.daynav .toTag[data-k="2"]');
  ok("› opens Tag 2 with its own address", (await hash()) === "#/tag/2" && (await head()) === "Tag 2", (await hash()) + " " + (await head()));
  ok("another day shows its four tasks, with its own new words", (await rows()) === '["w","h","l","s"]', await rows());
  const l2 = await page.$eval('.task[data-t="l"] .meta', e => e.textContent);
  ok("Tag 2 has its own reading part (Teil B of set 01)", l2.includes(D.P[1].n) && /Teil B/.test(l2), l2);
  ok("a later day says it is a preview", /Vorschau/.test(await sub()), await sub());
  await page.goBack();
  ok("the browser's Back button returns to Heute", (await head()) === "Heute · Tag 1", await head());
  await page.click('.tracker .tcell[data-k="9"]');
  ok("tapping a square in the tracker opens that day", (await hash()) === "#/tag/9" && (await head()) === "Tag 9");
  ok("the open day is outlined in the tracker", /\bsel\b/.test(await cell(9)), await cell(9));
  await page.click(".daynav .toDay");
  ok("„Heute“ in the day bar goes back to today", (await hash()) === "#/heute");

  const old = blank();
  for (let k = 1; k <= 12; k++) { H(old, k); old.plan.log[ymd(new Date(Date.now() - (14 - k) * 86400000))] = { wd: { r: 3, n: 5 }, h: D.H[k - 1].id }; }
  for (let k = 1; k <= 10; k++) L(old, k);
  for (let k = 1; k <= 6; k++) W(old, k);
  await put(old);
  await open();
  ok("progress from the old version (12 days of listening) continues at Tag 13", (await head()) === "Heute · Tag 13", await head());
  ok("days with everything done are full squares", /\bl3\b/.test(await cell(1)) && /\bl3\b/.test(await cell(6)), (await cell(1)) + " / " + (await cell(6)));
  ok("days with skipped tasks are part-filled", /\bl2\b/.test(await cell(7)) && /\bl1\b/.test(await cell(11)), (await cell(7)) + " / " + (await cell(11)));
  ok("future days are faint", /\bfut\b/.test(await cell(20)), await cell(20));
  const cu = await page.$eval(".tracker .hint", e => e.textContent);
  ok("the tracker counts what is left to catch up and names the first open day", /8 Aufgaben/.test(cu) && /Tag 7/.test(cu), cu);

  await page.click(".tracker .hint a.toTag");
  ok("the catch-up link opens Tag 7", (await hash()) === "#/tag/7" && /Nachholen/.test(await sub()), (await hash()) + " " + (await sub()));
  ok("Weiter on Tag 7 leads to its open task (Schreiben)", /^Weiter: Schreiben/.test(await page.$eval(".nextbar .goNext", e => e.textContent)));
  await page.click(".nextbar .goNext");
  ok("the email of Tag 7 opens, with a way back to Tag 7", (await hash()) === "#/schreiben/" + D.M[6] && /Tag 7/.test(await page.$eval(".dayback", e => e.textContent)), await hash());
  await page.fill("#mtext", "Liebe Lena, vielen Dank für deine Einladung. Leider kann ich am Samstag nicht kommen, weil ich arbeiten muss. Viele Grüße");
  await page.click("#mDone");
  let S = await st();
  ok("the email is saved as done", !!(S.mails[D.M[6]] || {}).done);
  const nb = await page.$eval(".nextbar", e => e.textContent).catch(() => "");
  ok("after it, Tag 7 is complete", /Tag 7 geschafft/.test(nb), nb);
  ok("catching up does not move today", S.plan.cur.k === 13 && !S.plan.cur.w, JSON.stringify(S.plan.cur));
  await page.click(".nextbar .toDay");
  ok("Tag 7 is now a full square", /\bl3\b/.test(await cell(7)), await cell(7));
  ok("the catch-up count went down by one", /7 Aufgaben/.test(await page.$eval(".tracker .hint", e => e.textContent)));

  await page.click('.task[data-t="h"]');
  for (const q of await page.$$("#hq .qq")) await (await q.$(".opt")).click();
  await page.click("#hcheck");
  S = await st();
  ok("finishing a task of today's day marks the day as worked on", S.plan.cur.k === 13 && S.plan.cur.w === true, JSON.stringify(S.plan.cur));
  const nb2 = await page.$eval(".nextbar .goNext", e => e.textContent).catch(() => "");
  ok("…and the Weiter bar continues with today's tasks", /^Weiter: (Wörter üben|Lesen)/.test(nb2), nb2);
  S.plan.cur.d = yesterday; await put(S); await open();
  ok("the next day, Heute is Tag 14", (await head()) === "Heute · Tag 14", await head());
  S = await st(); S.plan.cur = { d: yesterday, k: 14, w: false }; await put(S); await open();
  ok("after a day with only words (or nothing), Heute stays on Tag 14", (await head()) === "Heute · Tag 14", await head());
  S = await st(); H(S, 15); L(S, 15); W(S, 15); WD(S, 15); S.plan.cur = { d: yesterday, k: 14, w: true }; await put(S); await open();
  ok("a day already done ahead is skipped: Heute jumps to Tag 16", (await head()) === "Heute · Tag 16", await head());

  const sender = blank();
  for (let k = 1; k <= 12; k++) H(sender, k);
  for (let k = 1; k <= 4; k++) L(sender, k);
  sender.plan.cur = { d: today, k: 13, w: false };
  await put(sender); await open();
  await page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
  await page.click(".sharerow button.share");
  await page.waitForFunction(() => window.__shared, null, { timeout: 8000 });
  const link = await page.evaluate(() => window.__shared.url);
  const base = /^https?:/.test(FILE) ? FILE : D.site;
  const recv = blank(); H(recv, 1); L(recv, 1); recv.plan.cur = { d: today, k: 2, w: false };
  await put(recv);
  await page.goto("about:blank"); await page.goto(link.replace(base, FILE));
  await page.waitForFunction(() => !location.hash.startsWith("#/sync/"), null, { timeout: 8000 }).catch(() => {});
  S = await st();
  ok("a transfer keeps both parts of a set when this device had only one", !!(S.pq[D.P[0].n] || {}).B && !!(S.pq[D.P[2].n] || {}).B, JSON.stringify(S.pq[D.P[0].n] ? Object.keys(S.pq[D.P[0].n]) : null));
  ok("after a transfer, Heute is the day the other device was on", (await head()) === "Heute · Tag 13", await head());
  const note = await page.$eval("#syncNote", d => d.textContent).catch(() => "no note");
  ok("the note says which day it is", /Tag 13/.test(note), note);

  await page.evaluate(() => localStorage.clear()); await open("#/themen");
  await page.click("details.pastelink summary");
  await page.fill("details.pastelink input.pasteIn", "hallo");
  await page.click("details.pastelink button.pasteGo");
  ok("pasting something else says it is not a progress link", /kein Link/.test(await page.$eval("details.pastelink .pasteMsg", e => e.textContent)));
  await page.fill("details.pastelink input.pasteIn", "  " + link.slice(0, 40) + "\n" + link.slice(40) + " ");
  await page.click("details.pastelink button.pasteGo");
  await page.waitForFunction(() => !!document.getElementById("syncNote"), null, { timeout: 8000 }).catch(() => {});
  S = await st();
  ok("pasting the link (even with a line break) brings the progress here, for the downloaded file or a Home Screen app", Object.keys(S.hres || {}).length === 12 && (await head()) === "Heute · Tag 13", Object.keys(S.hres || {}).length + " " + (await head()));

  await open("#/hoeren/TT-2026-11-20");
  ok("an old Top-Thema address still opens", /Top-Thema/.test(await page.$eval("article.hz h2", e => e.textContent).catch(() => "")));
  await open("#/tag/160");
  const r160 = await rows();
  ok("a day after the reading and writing tasks still has words and listening (Top-Thema)", r160 === '["w","h"]' && /Top-Thema/.test(await page.$eval('.task[data-t="h"] .meta', e => e.textContent).catch(() => "")), r160);

  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  const fit = await page.evaluate(() => { const sc = document.querySelector(".tscroll"); return { doc: document.documentElement.scrollWidth, win: window.innerWidth, scrolls: !!sc && sc.scrollWidth > sc.clientWidth }; });
  ok("on a phone the tracker scrolls sideways inside its box, and the page does not", fit.doc <= fit.win + 1 && fit.scrolls, JSON.stringify(fit));
  const vis = await page.evaluate(() => { const sc = document.querySelector(".tscroll"), c = document.querySelector(".tcell.cur"); if (!sc || !c) return false; const a = sc.getBoundingClientRect(), b = c.getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1; });
  ok("the tracker scrolls so today's square is visible", vis);
  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
