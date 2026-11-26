async page => {
  const FILE = globalThis.B1_FILE;
  const K = "b1VocabStories_v1";
  const out = [], errors = [];
  const ok = (name, cond, extra) => out.push((cond ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : ""));
  page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(FILE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const T = await page.evaluate(() => { const d = new Date(), s = [d.getFullYear(), d.getMonth() + 1, d.getDate()]; return { t: Math.round(Date.UTC(s[0], s[1] - 1, s[2]) / 86400000), ymd: s[0] + "-" + String(s[1]).padStart(2, "0") + "-" + String(s[2]).padStart(2, "0") }; });
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const evil = '<img src=x onerror="window.__pwn=(window.__pwn||0)+1">';
  const bad = { hres: { U1: { r: [evil, 1], s: evil, n: 5 } }, rres: { L01: { s: evil, n: evil } }, quiz: { "01": { r: [evil] } }, gram: { perfekt: { r: [evil, 1, 1] } }, pq: { "01": { A: [evil] } }, drill: { 0: { r: [evil] } }, lastSave: evil, last: evil, ver: { "01": evil }, plan: { log: { [T.ymd]: { wd: { r: evil, n: evil } } } } };
  const pages = ["#/hoeren", "#/themen", "#/grammatik", "#/lesen/L01", "#/heute", "#/satzbau", "#/story/01"];
  async function scan(label) {
    let hits = 0, html = 0;
    for (const h of pages) {
      await page.goto("about:blank"); await page.goto(FILE + h); await page.waitForTimeout(150);
      hits += await page.evaluate(() => window.__pwn || 0);
      html += await page.evaluate(() => document.querySelectorAll('img[src="x"]').length);
    }
    ok(label, hits === 0 && html === 0, hits + " runs, " + html + " injected images");
  }
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [K, bad]);
  await scan("saved progress with HTML in it is shown as plain values, never run (load)");
  await page.goto("about:blank"); await page.goto(FILE + "#/themen");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.setInputFiles("#loadProg", "/tmp/b1-js/evil-backup.json");
  await page.waitForTimeout(400);
  await scan("a backup file with HTML in it is cleaned when loaded (Fortschritt laden)");
  const S1 = await st();
  ok("… and the cleaned values are what gets saved", JSON.stringify(S1).indexOf("<img") < 0, JSON.stringify(S1).slice(0, 160));

  await page.goto("about:blank"); await page.goto(FILE);
  await page.evaluate(() => localStorage.clear());
  await page.goto("about:blank"); await page.goto(FILE + "#/heute");
  await page.click('.task[data-t="w"]');
  for (let i = 0; i < 12 && !(await page.$(".wsum")); i++) {
    if (await page.$("#wShow")) await page.click("#wShow");
    if (await page.$("#wGood")) await page.click("#wGood");
  }
  const n1 = ((await st()).plan.log[T.ymd] || {}).wd;
  ok("finishing Wörter üben counts the new words once", n1 && n1.n === 5, JSON.stringify(n1));
  const nb = await page.$(".nextbar button, .nextbar a");
  if (nb) { await nb.click(); await page.waitForTimeout(150); }
  await page.goBack(); await page.waitForTimeout(150);
  await page.goForward(); await page.waitForTimeout(150);
  await page.goBack(); await page.waitForTimeout(150);
  const n2 = ((await st()).plan.log[T.ymd] || {}).wd;
  ok("going Back and Forward to the finished session does not count it again", n2 && n2.n === 5, JSON.stringify(n2));

  async function card(id, box) {
    await page.goto("about:blank"); await page.goto(FILE);
    await page.evaluate(([k, id, box, t]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify({ srs: { [id]: [box, t, t - 20] } })); }, [K, id, box, T.t]);
    await page.goto("about:blank"); await page.goto(FILE + "#/woerter");
    const front = await page.$eval(".wfront", e => e.textContent).catch(() => "");
    await page.click("#wShow").catch(() => {});
    const ex = await page.$eval(".wex", e => e.textContent).catch(() => "");
    return { front, ex };
  }
  let c = await card("W0302", 3);
  ok("a reverse card does not show the German answer in its hint", /zum …/.test(c.front) && !/Beispiel/.test(c.front), c.front);
  c = await card("G301", 1);
  ok("a date in the example is not cut: der 3. Oktober, der Nationalfeiertag", /3\. Oktober, der Nationalfeiertag/.test(c.ex), c.ex);
  c = await card("W0249", 1);
  ok("the bench card shows a bench, not a bank account", /Frau Krüger|Bank vor dem Haus/.test(c.ex) && !/Konto/.test(c.ex), c.ex);
  c = await card("W1224", 1);
  ok("je (each, per) shows its own use, not je … desto", c.ex && !/desto|umso/.test(c.ex), c.ex);
  c = await card("W0925", 1);
  ok("geben does not take its example from the separable verb eingeben", c.ex && !/gibt die Antworten direkt am Computer ein/.test(c.ex), c.ex);

  await page.goto("about:blank"); await page.goto(FILE + "#/story/01/l");
  const sv = await page.$("[data-sv]");
  if (sv) { await sv.click(); await page.waitForTimeout(150); }
  ok("a verb that is part of a separable verb says so in its card", !!sv && /trennbaren Verbs/.test(await page.$eval("#card", e => e.textContent).catch(() => "")));
  ok("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  return out.join("\n");
}
