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
  const G = await page.evaluate(() => JSON.parse(document.getElementById("data").textContent).gram || []);
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const groups = [...new Set(G.map(t => t.group))];
  ok("the grammar has topics in several groups, each with 6 practice items", G.length >= 1 && G.every(t => t.items.length === 6 && t.sections.length >= 2), G.length + " topics in " + groups.join(", "));
  ok("the menu button is called Grammatik", (await page.$eval("#bSyn", b => b.textContent)) === "Grammatik");
  await page.click("#bSyn");
  ok("it opens the topic list at #/grammatik", (await page.evaluate(() => location.hash)) === "#/grammatik" && (await page.$$(".grtopics li")).length === G.length + 1);
  ok("the groups are shown in order, Satzbau first", (await page.$$eval(".grgroup h3", l => l.map(x => x.textContent)))[0] === "Satzbau");
  const T = G[0];
  await page.click('.toGr[data-g="' + T.id + '"]');
  ok("a topic opens with its own address", (await page.evaluate(() => location.hash)) === "#/grammatik/" + T.id);
  ok("it shows the summary, every section, the mistakes and the exam tip", (await page.$$(".gsec")).length === T.sections.length + ((T.mistakes || []).length ? 1 : 0) && !!(await page.$(".gexam")));
  const tables = T.sections.filter(s => s.table).length;
  ok("its tables are drawn as tables", (await page.$$("table.gt")).length === tables, tables + " tables");
  ok("checking is off until all 6 are answered", await page.$eval("#grcheck", b => b.disabled));
  for (let i = 0; i < 6; i++) {
    const it = T.items[i], pick = i === 0 ? (it.a + 1) % 3 : it.a;
    await page.click('#grq .qq[data-k="' + i + '"] .opt[data-j="' + pick + '"]');
  }
  await page.click("#grcheck");
  ok("the score counts the one wrong answer", /Ergebnis: 5 von 6/.test(await page.$eval(".checkbar .left", e => e.textContent)));
  const fb = await page.$eval('#grq .qq[data-k="0"] .fb', e => e.textContent);
  ok("a wrong answer shows the right one and why", /Richtig ist/.test(fb) && fb.includes(T.items[0].why.slice(0, 20)), fb.slice(0, 100));
  ok("the gap now shows the right word", (await page.$eval('#grq .qq[data-k="0"] .gap', e => e.textContent)) === T.items[0].o[T.items[0].a]);
  const S = await st();
  ok("the result is saved", S.gram && S.gram[T.id] && S.gram[T.id].r.length === 6);
  await page.click(".gtopic .toGrIdx");
  ok("the list shows the result", (await page.$eval('.toGr[data-g="' + T.id + '"]', a => a.parentNode.textContent)).includes("5/6"));
  await page.fill("#grq", T.title.split(" ")[0]);
  const vis = await page.$$eval(".grtopics li", l => l.filter(x => x.style.display !== "none").length);
  ok("the search finds the topic", vis >= 1 && vis <= G.length, vis + " shown");
  await page.fill("#grq", "");
  await page.click(".toSyn");
  ok("the connector list is still there, under Satzbau", (await page.evaluate(() => location.hash)) === "#/satzbau" && !!(await page.$("#drillGo")));
  await page.click(".syn .toGrIdx");
  ok("…with a way back to Grammatik", (await page.evaluate(() => location.hash)) === "#/grammatik");
  if (G.length > 1) {
    await page.goto("about:blank"); await page.goto(FILE + "#/grammatik/" + G[1].id);
    ok("an address opens its topic directly, with links to the topics before and after", (await page.$eval("h2", e => e.textContent)) === G[1].title && (await page.$$(".grnav .toGr")).length >= 1);
  }
  await page.goto("about:blank"); await page.goto(FILE + "#/grammatik/gibt-es-nicht");
  ok("an unknown topic address falls back to the list", !!(await page.$(".grtopics")));
  await page.setViewportSize({ width: 390, height: 844 });
  const badTopics = [];
  for (const t of G) {
    await page.goto("about:blank"); await page.goto(FILE + "#/grammatik/" + t.id);
    const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth > window.innerWidth + 2, items: document.querySelectorAll("#grq .qq").length, junk: /\bundefined\b|\bNaN\b|\[object Object\]/.test(document.getElementById("main").innerText), h2: (document.querySelector("h2") || {}).textContent || "" }));
    if (r.wide || r.items !== 6 || r.junk || r.h2 !== t.title) badTopics.push(t.id + ":" + JSON.stringify(r));
  }
  ok("every topic opens on a phone screen with its 6 gaps, nothing wider than the screen", badTopics.length === 0, G.length + " topics " + badTopics.slice(0, 4).join(" "));
  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
