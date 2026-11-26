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
    return { H: d.hoeren.map(h => ({ id: h.id, n: h.items.length })).concat((d.hlinked || []).map(x => ({ id: x.id, n: 0 }))), P: d.stories.map(s => s.n).filter(n => d.pq[n]).flatMap(n => d.pq[n].map((q, j) => ({ n, part: j ? "B" : "A" }))), wfreq: d.wfreq, partwords: d.partwords, head: Object.fromEntries(Object.entries(d.words).map(([k, w]) => [k, w.d.split(",")[0].trim()])) };
  });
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
  const day = new Date(), t0 = Math.round(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000);
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const put = s => page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [K, s]);
  const open = async h => { await page.goto("about:blank"); await page.goto(FILE + (h || "#/heute")); };
  const blank = () => ({ v: 2, welcomed: true, read: {}, pread: {}, quiz: {}, pq: {}, srs: {}, look: {}, plan: { size: 0, log: {} }, hres: {}, mails: {} });
  const learnAll = async () => {
    for (let i = 0; i < 20 && await page.$("#wShow"); i++) { await page.click("#wShow"); await page.click("#wGood"); }
    const S = await st();
    return Object.keys(S.srs).filter(id => S.srs[id][2] === t0);
  };
  const A1 = assign(1);

  await open();
  let row = await page.$eval('.task[data-t="w"]', e => e.textContent.replace(/\s+/g, " "));
  ok("a new learner's Heute has the 5 new words of Tag 1", /5 neue/.test(row) && row.includes(D.head[A1[1][0]]), row);
  ok("Tag 1's words come from Tag 1's reading text", A1[1].every(id => D.partwords[D.P[0].n + D.P[0].part].includes(id)), A1[1].join(" "));
  await page.click('.task[data-t="w"]');
  let got = await learnAll();
  ok("the session teaches exactly those 5 words", got.length === 5 && got.every(id => A1[1].includes(id)), got.join(" "));
  await open();
  ok("…and Heute's Wörter row shows ✓", await page.$eval('.task[data-t="w"]', e => e.classList.contains("done")));
  let S = await st();
  ok("learning today's words counts as work on today's day", S.plan.cur.w === true, JSON.stringify(S.plan.cur));

  await open("#/tag/2");
  row = await page.$eval('.task[data-t="w"]', e => e.textContent.replace(/\s+/g, " "));
  ok("every day has its own word task: Tag 2 shows its 5 words", /5 von 5 neuen Wörtern offen/.test(row) && row.includes(D.head[A1[2][0]]), row);
  await page.click('.task[data-t="w"]');
  ok("the words of another day open with their own address", (await page.evaluate(() => location.hash)) === "#/woerter/2");
  got = await learnAll();
  ok("learning ahead teaches that day's 5 words", got.filter(id => A1[2].includes(id)).length === 5, got.join(" "));
  S = await st();
  ok("learning ahead does not move today", S.plan.cur.k === 1);

  await open("#/tag/60");
  row = await page.$eval('.task[data-t="w"]', e => e.textContent.replace(/\s+/g, " ")).catch(() => "");
  ok("a day after the reading parts still has 5 words (the most common B1 words left)", /5 von 5 neuen Wörtern offen/.test(row) && row.includes(D.head[A1[60][0]]), row);

  const S2 = blank(), early = Object.values(A1).slice(0, 5).flat();
  const [star, own] = D.wfreq.filter(id => !early.includes(id)).slice(-2);
  S2.srs[star] = [0, t0, t0];
  S2.look[own] = t0;
  await put(S2);
  await open();
  await page.click('.task[data-t="w"]');
  const first = await page.$eval(".wfront", e => e.textContent).catch(() => "");
  ok("a word you starred comes first", first === D.head[star], first);
  got = await learnAll();
  ok("your own looked-up words come too, on top of the day's words", got.includes(own) && A1[1].every(id => got.includes(id)), got.length + " words");

  const old = blank();
  for (let k = 1; k <= 12; k++) { const h = D.H[k - 1]; old.hres[h.id] = h.n ? { r: Array(h.n).fill(1), d: "2026-11-01" } : { s: null, n: null, d: "2026-11-01", x: 1 }; }
  await put(old);
  await open();
  S = await st();
  ok("progress from before day words: word tasks start at today's day (Tag 13)", S.plan.w0 === 13, String(S.plan.w0));
  await open("#/tag/5");
  ok("earlier days have no word task, so nothing old turns open", !(await page.$('.task[data-t="w"]')));
  await open("#/tag/13");
  const A13 = assign(13);
  row = await page.$eval('.task[data-t="w"]', e => e.textContent.replace(/\s+/g, " ")).catch(() => "");
  ok("Tag 13 starts with the most useful words of its reading text", row.includes(D.head[A13[13][0]]), row);
  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
