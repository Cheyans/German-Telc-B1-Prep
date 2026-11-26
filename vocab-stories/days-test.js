async page => {
  const FILE = globalThis.B1_FILE;
  const out = [], bad = [], errors = [];
  const ok = (name, cond, extra) => out.push((cond ? "PASS " : "FAIL ") + name + (extra ? " | " + extra : ""));
  page.on("pageerror", e => errors.push(String(e)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(FILE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const last = await page.evaluate(() => { const d = JSON.parse(document.getElementById("data").textContent); const P = d.stories.reduce((a, s) => a + (d.pq[s.n] || []).length, 0); return Math.max(d.hoeren.length + (d.hlinked || []).length, P + (d.lx || []).length, d.mail.length); });
  const junk = /\bundefined\b|\bNaN\b|\[object Object\]/;
  const check = async (where) => {
    const t = await page.evaluate(() => { const m = document.getElementById("main"); return m ? m.innerText : ""; });
    if (junk.test(t)) bad.push(where + ": shows " + t.match(junk)[0]);
    if (t.trim().length < 40) bad.push(where + ": nearly empty");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (wide) bad.push(where + ": wider than the phone screen");
  };
  let tasks = 0;
  for (let k = 1; k <= last; k++) {
    await page.goto("about:blank");
    await page.goto(FILE + "#/tag/" + k);
    await check("Tag " + k);
    const ts = await page.$$eval(".tasks .task", l => l.map(e => e.getAttribute("data-t")));
    if (k <= last && !["h", "l", "s"].every(t => ts.includes(t))) bad.push("Tag " + k + ": tasks " + ts.join(""));
    for (const t of ts) {
      await page.goto("about:blank");
      await page.goto(FILE + "#/tag/" + k);
      await page.click('.task[data-t="' + t + '"]');
      await page.waitForTimeout(60);
      tasks++;
      await check("Tag " + k + " " + t + " (" + (await page.evaluate(() => location.hash)) + ")");
      const need = t === "h" ? "#hq, .lsteps" : t === "l" ? "#sbq, #lvq, .lsteps, .quiz" : t === "s" ? "#mtext" : ".wcard, .wsum, .hint";
      if (!(await page.$(need))) bad.push("Tag " + k + " " + t + ": no " + need);
      if (t === "h") {
        const dup = await page.$$eval("#hq .qq", l => { const s = l.map(x => x.querySelector(".qt").textContent); return s.length - new Set(s).size; }).catch(() => 0);
        if (dup) bad.push("Tag " + k + " Hören: " + dup + " repeated statements");
      }
    }
  }
  for (const h of ["#/themen", "#/wortliste", "#/grammatik", "#/satzbau", "#/satzbau/uebung", "#/hilfe", "#/zuruecksetzen", "#/heute"]) {
    await page.goto("about:blank");
    await page.goto(FILE + h);
    await check(h);
  }
  ok("every day 1 to " + last + " has Hören, Lesen and Schreiben, and every task (" + tasks + ") opens cleanly on a phone screen", bad.length === 0, bad.slice(0, 12).join(" || "));
  ok("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
  return out.join("\n");
}
