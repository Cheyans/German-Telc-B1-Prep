async page => {
  const FILE = globalThis.B1_FILE;
  const out = [], errors = [];
  const ok = (name, cond, extra) => out.push((cond ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : ""));
  page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(FILE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const D = await page.evaluate(() => { const d = JSON.parse(document.getElementById("data").textContent); return { off: d.offlist || [], words: Object.keys(d.words).length, alias: d.alias || {}, wordIds: Object.keys(d.words) }; });
  ok("the data has the words that are not on the list, each with a place where it appears", D.off.length > 500 && D.off.every(o => o.s.length + o.p.length + o.t.length > 0), D.off.length + " words");
  ok("duplicate cards are merged: no alias id is still a card", Object.keys(D.alias).every(id => !D.wordIds.includes(id)));
  await page.click("#bIdx");
  const cnt = await page.$eval("#cnt", e => e.textContent);
  ok("the Wortliste counts list words and the others", new RegExp((D.words + D.off.length) + " Wörter").test(cnt) && /nicht auf der B1-Liste/.test(cnt), cnt.slice(0, 120));
  const T = D.off.find(o => o.t.some(r => r.startsWith("l:")) && o.d.length > 5 && !/[()]/.test(o.d));
  await page.fill("#search", T.d);
  const row = await page.$$eval("#idx li", l => l.map(x => x.textContent));
  const mine = row.find(r => r.includes(T.d)) || "";
  ok("searching finds a word from a task, with the badge and its meaning", /nicht auf der Liste/.test(mine) && mine.includes(T.g), mine.slice(0, 140));
  const link = await page.$('#idx li a.tref[href^="#/lesen/"]');
  ok("it links to the task of the day where it appears", !!link && /Tag \d+/.test(await link.textContent()));
  if (link) {
    const href = await link.getAttribute("href");
    await link.click();
    await page.waitForTimeout(200);
    ok("the link opens that task", (await page.evaluate(() => location.hash)) === href, href);
  }
  await page.goBack();
  await page.waitForTimeout(200);
  ok("Back returns to the Wortliste", (await page.evaluate(() => location.hash)) === "#/wortliste" && !!(await page.$("#search")));
  const S = D.off.find(o => o.s.length);
  await page.fill("#search", S.d);
  const sl = await page.$('#idx li a[data-n="' + S.s[0] + '"][data-ver="l"]');
  ok("a word from a story links to the story", !!sl);
  if (sl) { await sl.click(); await page.waitForTimeout(200); ok("… and opens it", /^#\/story\//.test(await page.evaluate(() => location.hash))); }
  await page.goto("about:blank"); await page.goto(FILE + "#/wortliste");
  await page.fill("#search", "");
  ok("the list stays inside the phone screen", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2));
  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
