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
    const P = d.stories.map(s => s.n).filter(n => d.pq[n]).reduce((a, n) => a + d.pq[n].length, 0);
    return { sb: d.sb || {}, lv: d.lv || {}, rl: d.rlinked || [], rlx: d.rlx || {}, rlp: d.rlp || {}, lx: d.lx || [], P, mails: d.mail.length };
  });
  const st = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || "{}"), K);
  const open = async h => { await page.goto("about:blank"); await page.goto(FILE + h); };
  const tagOf = id => D.P + D.lx.indexOf(id) + 1;
  const LET = "abcdefghijklmno";
  const nsb = Object.keys(D.sb).length, nlv = Object.keys(D.lv).length;
  ok("reading goes on after the Prüfung parts, alternating Sprachbausteine and Leseverstehen", D.lx.length === nsb + nlv && nsb >= 42 && nlv >= 42 && D.lx.every((id, i) => (i % 2 ? /^L\d/ : /^S\d/).test(id)), D.lx.length + " tasks after Tag " + D.P + ", until Tag " + (D.P + D.lx.length));
  ok("writing goes on to Tag " + D.mails, D.mails >= 140);
  ok("every official reading task is offered once, under Mehr üben of a task of the same type", D.rl.every(r => D.rlp[r.id] && (D.rlx[D.rlp[r.id]] || []).includes(r.id)) && Object.values(D.rlx).flat().length === D.rl.length, Object.keys(D.rlp).length + " of " + D.rl.length);

  for (const kind of ["sb1", "sb2"]) {
    const S = Object.values(D.sb).find(x => x.kind === kind);
    const k = tagOf(S.id);
    await open("#/tag/" + k);
    const meta = await page.$eval('.task[data-t="l"] .meta', e => e.textContent).catch(() => "");
    ok(kind + ": Tag " + k + " lists the set as its Lesen task", meta.includes("Sprachbausteine Teil " + (kind === "sb1" ? 1 : 2)), meta);
    await page.click('.task[data-t="l"]');
    ok(kind + ": it opens with its own address and a way back to its day", (await page.evaluate(() => location.hash)) === "#/lesen/" + S.id && /Tag/.test(await page.$eval(".dayback", e => e.textContent)));
    const gaps = await page.$$eval(".sbtext .gap", l => l.map(x => x.textContent));
    ok(kind + ": the text shows the 10 numbered gaps", gaps.length === 10 && gaps[0] === String(S.gaps[0].n), gaps.join(","));
    if (kind === "sb2") ok("sb2: the 15 words are listed a to o", (await page.$$("ul.wbank li")).length === 15);
    ok(kind + ": checking is off until every gap has an answer", await page.$eval("#sbcheck", b => b.disabled));
    for (let i = 0; i < S.gaps.length; i++) {
      const g = S.gaps[i], right = kind === "sb1" ? g.a : LET.charAt(g.a);
      const pick = i === 0 ? (kind === "sb1" ? (g.a + 1) % 3 : LET.charAt((g.a + 1) % 15 === S.gaps[1].a ? (g.a + 2) % 15 : (g.a + 1) % 15)) : right;
      await page.click('#sbq .qq[data-k="' + i + '"] ' + (kind === "sb1" ? '.opt[data-j="' + pick + '"]' : '.opt[data-l="' + pick + '"]'));
    }
    ok(kind + ": nothing shows right or wrong before checking", (await page.$$("#sbq .opt.yes, #sbq .opt.no")).length === 0);
    await page.click("#sbcheck");
    const sc = await page.$eval(".checkbar .left", e => e.textContent);
    ok(kind + ": the score counts the one wrong gap", /Ergebnis: 9 von 10/.test(sc), sc);
    const fb = await page.$eval('#sbq .qq[data-k="0"] .fb', e => e.textContent);
    ok(kind + ": a wrong gap shows the right answer and the reason", /Richtig ist/.test(fb) && fb.includes(S.gaps[0].why.slice(0, 25)), fb.slice(0, 120));
    const filled = await page.$eval('.sbtext .gap[data-n="' + S.gaps[0].n + '"]', e => e.textContent);
    ok(kind + ": the text now shows the right words in the gaps", filled.toLowerCase() === (kind === "sb1" ? S.gaps[0].o[S.gaps[0].a] : S.words[S.gaps[0].a]).toLowerCase(), filled);
    const S1 = await st();
    ok(kind + ": the result is saved", !!S1.rres[S.id] && S1.rres[S.id].r.length === 10);
    ok(kind + ": Weiter leads on within the day", !!(await page.$(".nextbar")));
    await open("#/tag/" + k);
    ok(kind + ": the day's Lesen is now done", await page.$eval('.task[data-t="l"]', e => e.classList.contains("done")));
  }

  for (const kind of ["lv1", "lv2", "lv3"]) {
    const V = Object.values(D.lv).find(x => x.kind === kind);
    const k = tagOf(V.id), n = kind === "lv1" ? 5 : kind === "lv2" ? 5 : 10;
    await open("#/tag/" + k);
    const meta = await page.$eval('.task[data-t="l"] .meta', e => e.textContent).catch(() => "");
    ok(kind + ": Tag " + k + " lists it as Leseverstehen Teil " + kind.slice(2), meta.includes("Leseverstehen Teil " + kind.slice(2) + ": " + V.title), meta);
    await page.click('.task[data-t="l"]');
    ok(kind + ": it opens with its own address", (await page.evaluate(() => location.hash)) === "#/lesen/" + V.id);
    if (kind === "lv1") ok("lv1: the 10 headlines are listed a to j", (await page.$$eval(".lvheads li", l => l.map(x => x.textContent.slice(0, 2)))).join("") === "a)b)c)d)e)f)g)h)i)j)");
    if (kind === "lv3") ok("lv3: the 12 ads are shown a to l, and each situation also offers x", (await page.$$(".ads .ad")).length === 12 && (await page.$$('#lvq .qq[data-k="0"] .opt')).length === 13);
    const key = kind === "lv1" ? V.texts.map(t => LET.charAt(t.a)) : kind === "lv2" ? V.items.map(q => q.a) : V.items.map(s => s.a < 0 ? "x" : LET.charAt(s.a));
    ok(kind + ": " + n + " questions, numbered like the exam", (await page.$$("#lvq .qq")).length === n && (await page.$eval("#lvq .qq .qt b", b => b.textContent)) === (kind === "lv1" ? "Text 1." : kind === "lv2" ? "6." : "11."));
    for (let i = 0; i < n; i++) {
      const right = key[i];
      if (kind === "lv2") await page.click('#lvq .qq[data-k="' + i + '"] .opt[data-j="' + (i === 0 ? (right + 1) % 3 : right) + '"]');
      else { const wrong = right === "a" ? "b" : "a"; await page.click('#lvq .qq[data-k="' + i + '"] .opt[data-l="' + (i === 0 ? wrong : right) + '"]'); }
    }
    await page.click("#lvcheck");
    const sc = await page.$eval(".checkbar .left", e => e.textContent);
    ok(kind + ": the score counts the one wrong answer", new RegExp("Ergebnis: " + (n - 1) + " von " + n).test(sc), sc);
    const fb = await page.$eval('#lvq .qq[data-k="0"] .fb', e => e.textContent);
    const why0 = kind === "lv1" ? V.texts[0].why : V.items[0].why;
    ok(kind + ": a wrong answer shows the right one and why", /Richtig ist/.test(fb) && fb.includes(why0.slice(0, 25)), fb.slice(0, 140));
    if (kind === "lv1") ok("lv1: … with the text of the right headline", fb.includes(V.heads[V.texts[0].a]));
    if (kind === "lv2") {
      await page.click('#lvq .qq[data-k="0"] .showev');
      await page.waitForTimeout(300);
      const hl = await page.$eval("#ev0", e => [e.classList.contains("flash"), e.textContent]).catch(() => [false, ""]);
      ok("lv2: Stelle im Text zeigen lights up the exact sentence in the article", hl[0] && hl[1] === V.items[0].ev, hl[1].slice(0, 80));
    }
    if (kind === "lv3") {
      const i = V.items.findIndex(s => s.a >= 0);
      await page.click('#lvq .qq[data-k="' + i + '"] .showad');
      await page.waitForTimeout(300);
      ok("lv3: Anzeige zeigen lights up the right ad", await page.$eval("#ad-" + LET.charAt(V.items[i].a), e => e.classList.contains("flash")).catch(() => false));
    }
    const S1 = await st();
    ok(kind + ": the result is saved", !!S1.rres[V.id] && S1.rres[V.id].r.length === n);
    await open("#/tag/" + k);
    ok(kind + ": the day's Lesen is now done, with the score", await page.$eval('.task[data-t="l"]', (e, n) => e.classList.contains("done") && new RegExp((n - 1) + "/" + n).test(e.textContent), n));
  }

  const own = D.rlp.RTB2, R = D.rl.find(x => x.id === "RTB2");
  await open("#/lesen/" + own);
  const links = await page.$$eval(".more a.toRL", l => l.map(a => a.getAttribute("data-r")));
  ok("the task of the same type offers the telc original under Mehr üben", links.includes("RTB2"), own + ": " + links.join(" "));
  await page.click('.more a.toRL[data-r="RTB2"]');
  ok("it opens the official task with its own address", (await page.evaluate(() => location.hash)) === "#/lesen/RTB2");
  ok("… and a way back to the day it came from", new RegExp("Tag " + tagOf(own)).test(await page.$eval(".dayback", e => e.textContent)));
  const steps = await page.$eval("article.lz .lsteps", e => e.textContent).catch(() => "");
  ok("an official reading task names the pages of its PDF and of the answer key", /Seiten 10 und 11/.test(steps) && /Seite 43/.test(steps) && /Aufgaben 6 bis 10/.test(steps), steps.slice(0, 160));
  ok("it says how long to take, like in the exam", new RegExp("etwa " + R.min + " Minuten").test(steps));
  ok("it links to the free telc download", (await page.$eval("article.lz details.pbox a.btn", a => a.href).catch(() => "")) === R.get);
  await page.fill("#lsc", "4");
  await page.click("#ldone");
  const S2 = await st();
  ok("the score is saved for that reading task", S2.rres.RTB2 && S2.rres.RTB2.s === 4 && S2.rres.RTB2.n === 5, JSON.stringify(S2.rres.RTB2));
  ok("doing an extra does not count as a day's task", !(S2.plan && S2.plan.cur && S2.plan.cur.k > 1));
  await open("#/lesen/" + own);
  ok("the extra shows ✓ under Mehr üben afterwards", /✓/.test(await page.$eval(".more", e => e.textContent)));
  const G = D.rl.find(x => x.id === "RG1E2");
  await open("#/lesen/RG1E2");
  const gl = await page.$$eval("article.lz .lsteps a", l => l.map(a => a.href));
  ok("a Goethe reading task opens its PDF at the task page and at the key page", gl.includes(G.pdf.url + "#page=" + parseInt(G.pdf.pages, 10)) && gl.includes(G.pdf.url + "#page=" + G.pdf.key), gl.join(" "));
  await open("#/lesen/RDT2");
  const dw = await page.$eval("article.lz .lsteps a", a => a.href).catch(() => "");
  ok("a DW reading test links straight to the DW exercise", dw.startsWith("https://learngerman.dw.com/de/teil-2-ein-artikel-aus-den-medien/l-73046126/e-73046898"), dw);
  ok("no page errors", errors.length === 0, errors.join(" | "));
  return out.join("\n");
}
