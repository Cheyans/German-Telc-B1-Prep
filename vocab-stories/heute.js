  var DAY_SIZES = [
    { lab: "50 Min", tip: "Alle vier: Wörter, Hören, Lesen, Schreiben", t: ["w", "h", "l", "s"] },
    { lab: "30 Min", tip: "Wörter, Hören, Schreiben", t: ["w", "h", "s"] },
    { lab: "15 Min", tip: "Wörter und Hören", t: ["w", "h"] },
    { lab: "5 Min", tip: "Nur Wörter üben", t: ["w"] }
  ];
  var TASK_NAMES = { w: "Wörter üben", h: "Hören", l: "Lesen", s: "Schreiben" };
  var TASK_DONE = { w: "wd", h: "h", l: "l", s: "s" };
  var BOX_DAYS = [0, 1, 3, 7, 14, 30, 60];
  var WORDS_PER_TAG = 5, EXTRA_PER_DAY = 3, MAX_REVIEWS = 30, NO_NEW_ABOVE = 40, LETTERS = "abcdefghijklmno";
  var TRAPS = {
    when: "plan or done? which day or time?",
    who: "who says or does it?",
    number: "a number, time, price or place",
    change: "a correction or a change of plan",
    flip: "aber, trotzdem, doch: the sentence turns",
    overstate: "immer, nur, alle, vor allem",
    negation: "nicht or kein comes late in the sentence",
    paraphrase: "the same meaning in other words",
    "same-word": "the same word as in the audio: check what is claimed"
  };
  var fromDay = false, sess = null, ctxTag = 0, TAGS = null, TW = null;

  function ymd(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function todayStr() { return ymd(new Date()); }
  function dayNum(s) { var p = s.split("-"); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function today() { return dayNum(todayStr()); }
  function plan() {
    if (!state.plan || typeof state.plan !== "object") state.plan = {};
    if (!state.plan.log) state.plan.log = {};
    if (typeof state.plan.size !== "number" || !DAY_SIZES[state.plan.size]) state.plan.size = 0;
    return state.plan;
  }
  function logOf(d) { var p = plan(); if (!p.log[d]) p.log[d] = {}; return p.log[d]; }
  function markDone(t, val) { var L = logOf(todayStr()); L[TASK_DONE[t]] = val; L.size = plan().size; save(); askPersist(); }
  function tagData() {
    if (TAGS) return TAGS;
    var H = (DATA.hoeren || []).concat(hLinked()), P = [], M = DATA.mail || [], hi = {}, pi = {}, mi = {};
    DATA.stories.forEach(function (st) { (DATA.pq[st.n] || []).forEach(function (q, j) { P.push({ n: st.n, part: j ? "B" : "A" }); }); });
    H.forEach(function (x, i) { hi[x.id] = i + 1; });
    P.forEach(function (x, i) { pi[x.n + x.part] = i + 1; });
    M.forEach(function (x, i) { mi[x.id] = i + 1; });
    var LX = (DATA.lx || []).map(function (id) { return { id: id, t: /^S\d/.test(id) ? "sb" : /^L\d/.test(id) ? "lv" : "rl" }; }), xi = {};
    LX.forEach(function (x, i) { xi[x.id] = P.length + i + 1; });
    TAGS = { H: H, P: P, M: M, LX: LX, hi: hi, pi: pi, mi: mi, xi: xi, last: Math.max(H.length, P.length + LX.length, M.length, 1) };
    return TAGS;
  }
  function tagItem(k, t) {
    var D = tagData();
    if (t === "h") return k <= D.H.length ? D.H[k - 1] : hLinked().length ? topThema("TT-" + k) : null;
    if (t === "l") return D.P[k - 1] || (k > D.P.length ? D.LX[k - 1 - D.P.length] : null) || null;
    if (t === "s") return D.M[k - 1] || null;
    if (t === "w") return tagWords(k);
    return null;
  }
  function learned(id) { var e = state.srs[id]; return !!e && e[0] >= 1; }
  function itemDone(t, x) {
    if (!x) return false;
    if (t === "w") return x.every(learned);
    if (t === "h") return !!state.hres[x.id];
    if (t === "l") return x.t ? !!state.rres[x.id] : !!(state.pq[x.n] || {})[x.part];
    return !!(state.mails[x.id] || {}).done;
  }
  function tagStat(k) {
    var n = 0, d = 0;
    ["w", "h", "l", "s"].forEach(function (t) { var x = tagItem(k, t); if (x) { n++; if (itemDone(t, x)) d++; } });
    return { n: n, d: d };
  }
  function tagComplete(k) { var st = tagStat(k); return st.n > 0 && st.d === st.n; }
  function tagOfH(id) { var m = /^TT-(\d+)$/.exec(id || ""); return tagData().hi[id] || (m ? +m[1] : 0); }
  function tagOfL(n, part) { return tagData().pi[n + part] || 0; }
  function tagOfS(id) { return tagData().mi[id] || 0; }
  function tagOfX(id) { return tagData().xi[id] || 0; }
  function wordStart() { var w = plan().w0; return typeof w === "number" && w >= 1 ? w : Infinity; }
  function setWordStart(k) { var p = plan(); if (typeof p.w0 !== "number" || p.w0 < 1) { p.w0 = k; TW = null; save(); } }
  function canonId(id) { return (DATA.alias || {})[id] || id; }
  function tagWordsAll() {
    var w0 = wordStart();
    if (TW && TW.w0 === w0) return TW.map;
    var D = tagData(), G = DATA.wfreq || [], PW = DATA.partwords || {}, used = {}, map = {}, gi = 0;
    for (var k = w0; w0 !== Infinity && k < w0 + 1000; k++) {
      var out = [], x = D.P[k - 1], pw = x ? PW[x.n + x.part] || [] : [];
      for (var i = 0; i < pw.length && out.length < WORDS_PER_TAG; i++) if (!used[pw[i]]) { used[pw[i]] = 1; out.push(pw[i]); }
      while (out.length < WORDS_PER_TAG && gi < G.length) { var id = G[gi++]; if (!used[id]) { used[id] = 1; out.push(id); } }
      if (!out.length) break;
      map[k] = out.map(canonId).filter(function (id, j, a) { return a.indexOf(id) === j; });
    }
    TW = { w0: w0, map: map };
    return map;
  }
  function tagWords(k) { return k >= wordStart() ? tagWordsAll()[k] || null : null; }
  function initialCur() {
    var t = todayStr(), L = plan().log[t] || {}, j = L.h ? tagOfH(L.h) : 0, k = 1;
    if (j) return { d: t, k: j, w: true };
    while (k < 5000 && itemDone("h", tagItem(k, "h"))) k++;
    return { d: t, k: k, w: false };
  }
  function rollTag(c) {
    var k = c.k;
    if (c.w) { k++; while (k < 5000 && tagComplete(k)) k++; }
    return k;
  }
  function validCur(c) { return !!c && typeof c.k === "number" && c.k >= 1 && typeof c.d === "string"; }
  function heuteTag() {
    var p = plan(), t = todayStr(), c = p.cur;
    if (!validCur(c)) { p.cur = initialCur(); save(); return p.cur.k; }
    if (c.d === t) return c.k;
    p.cur = { d: t, k: rollTag(c), w: false };
    save();
    return p.cur.k;
  }
  function mergeCur(b, w0) {
    var p = plan(), a = p.cur, t = todayStr();
    function eff(c) { return c.d === t ? c.k : rollTag(c); }
    var ahead = validCur(b) && (!validCur(a) || eff(b) >= eff(a));
    if (typeof w0 === "number" && w0 >= 1 && w0 !== p.w0 && (typeof p.w0 !== "number" || p.w0 < 1 || ahead)) { p.w0 = w0; TW = null; }
    if (!validCur(b)) return;
    var ea = validCur(a) ? eff(a) : 0, eb = eff(b);
    if (!validCur(a) || eb > ea) p.cur = { d: b.d, k: b.k, w: !!b.w };
    else if (eb === ea && b.d === t && b.w && !(a.d === t && a.w)) p.cur = { d: t, k: eb, w: true };
    else if (a.d === b.d && a.k === b.k && b.w) a.w = true;
  }
  function taskFinished(t, val, tags) {
    if (!(plan().log[todayStr()] || {})[TASK_DONE[t]]) markDone(t, val); else save();
    var k = heuteTag(), c = plan().cur;
    if (!c.w && (tags || []).indexOf(k) >= 0) { c.w = true; save(); }
  }
  function backLink() {
    if (ctxTag && ctxTag !== heuteTag()) return '<div class="dayback"><a href="#" class="toTag" data-k="' + ctxTag + '">← Tag ' + ctxTag + "</a></div>";
    return '<div class="dayback"><a href="#" class="toDay">← Heute</a></div>';
  }
  function wireBack() {
    each(main.querySelectorAll(".toDay:not([data-w])"), function (a) { a.setAttribute("data-w", "1"); a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showDay(); }); });
    each(main.querySelectorAll(".toTag:not([data-w])"), function (a) { a.setAttribute("data-w", "1"); a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showTag(+a.getAttribute("data-k")); }); });
  }
  var TASK_MIN = { w: "5 bis 10 Min", h: "10 bis 15 Min", l: "10 bis 15 Min" };
  function taskMin(t, k) {
    var x = tagItem(k || heuteTag(), t);
    if (t === "s") return x && x.kind === "full" ? "30 Min" : "10 Min";
    if (t === "l" && x && x.t === "sb") return "10 Min";
    if (t === "l" && x && x.t === "lv") { var V = lvById(x.id); return V && V.kind === "lv2" ? "20 Min" : "15 Min"; }
    if (t === "h" && x && x.min) return x.min + " Min";
    if (t === "l" && x && x.t === "rl") { var R = rlById(x.id); return R ? R.min + " Min" : TASK_MIN.l; }
    return TASK_MIN[t];
  }
  function rowDone(t, k) {
    if (t !== "w") return itemDone(t, tagItem(k, t));
    var tw = tagItem(k, "w");
    if (k !== heuteTag()) return itemDone("w", tw);
    return !!(plan().log[todayStr()] || {}).wd && (!tw || itemDone("w", tw));
  }
  function hasTask(t, k) { return t === "w" ? k === heuteTag() || !!tagItem(k, "w") : !!tagItem(k, t); }
  function nextTaskFor(k) {
    var ts = k === heuteTag() ? DAY_SIZES[plan().size].t : ["w", "h", "l", "s"];
    for (var i = 0; i < ts.length; i++) if (hasTask(ts[i], k) && !rowDone(ts[i], k)) return ts[i];
    return null;
  }
  function openBefore(k) { var n = 0; for (var j = 1; j < k; j++) { var st = tagStat(j); n += st.n - st.d; } return n; }
  function firstOpenBefore(k) { for (var j = 1; j < k; j++) { var st = tagStat(j); if (st.d < st.n) return j; } return 0; }
  function openTask(t, k) {
    k = k || heuteTag();
    if (t === "w") { startWords(k); return; }
    var x = tagItem(k, t);
    if (!x) showTag(k);
    else if (t === "h") showHoeren(x.id);
    else if (t === "l") { if (x.t) showReadTask(x.id); else { fromDay = true; showStory(x.n, "p", x.part); } }
    else showMail(x.id);
  }
  function nextBar(top, k) {
    var cur = heuteTag(), t, today;
    k = k || ctxTag || cur;
    t = nextTaskFor(k);
    today = k === cur;
    if (!t) {
      var b = today ? firstOpenBefore(cur) : 0;
      var more = !today ? "" : b ? ' <a href="#" class="toTag" data-k="' + b + '">Nachholen: Tag ' + b + " ›</a>" : ' <a href="#" class="toTag" data-k="' + (cur + 1) + '">Noch Zeit? Tag ' + (cur + 1) + " ›</a>";
      return '<div class="nextbar"><span class="alldone">' + (today ? "Heute alles geschafft ✓" : "Tag " + k + " geschafft ✓") + "</span>" + more + (top && today ? "" : ' <a href="#" class="toDay">Zurück zu Heute</a>') + "</div>";
    }
    return '<div class="nextbar"><button class="primary goNext" data-t="' + t + '" data-k="' + k + '">Weiter: ' + TASK_NAMES[t] + " (" + taskMin(t, k) + ") →</button>" + (top ? "" : ' <a href="#" class="toDay">' + (today ? "Schluss für heute" : "Zurück zu Heute") + "</a>") + "</div>";
  }
  function wireNext() { each(main.querySelectorAll(".goNext:not([data-w])"), function (b) { b.setAttribute("data-w", "1"); b.addEventListener("click", function (ev) { ev.stopPropagation(); openTask(b.getAttribute("data-t"), +b.getAttribute("data-k") || 0); }); }); wireBack(); }
  function addNextBar(after) { var d = document.createElement("div"); d.innerHTML = nextBar(false); var el = d.firstChild; if (after && after.parentNode) after.parentNode.insertBefore(el, after.nextSibling); else main.querySelector("article").appendChild(el); wireNext(); }

  function cardInfo(key) {
    if (key.indexOf("o:") === 0) {
      var o = (DATA.off || {})[key.slice(2)];
      return o ? { de: o.d, head: o.d, en: o.g, lvl: "" } : null;
    }
    var w = DATA.words[key];
    return w ? { de: w.d, head: w.d.split(",")[0], en: w.g, lvl: w.l } : null;
  }
  var HIDE_SKIP = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|sich|etw|etwas|jdn|jdm|jemand|jemanden|jemandem|mit|für|von|auf|über|und|oder)$/i;
  function hideAnswer(en, head) {
    var toks = (head.match(/[A-Za-zÄÖÜäöüß]{3,}/g) || []).filter(function (t) { return !HIDE_SKIP.test(t); });
    var cut = en.search(/[(;]/);
    if (!toks.length || cut < 0) return en;
    var re = new RegExp("(^|[^A-Za-zÄÖÜäöüß])(" + toks.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(?![A-Za-zÄÖÜäöüß])", "gi");
    return en.slice(0, cut) + en.slice(cut).replace(re, "$1…");
  }
  function offKey(form) {
    var O = DATA.off || {}, c = [form, form.toLowerCase(), form.charAt(0).toUpperCase() + form.slice(1)];
    for (var i = 0; i < c.length; i++) if (O[c[i]]) return c[i];
    return null;
  }
  function srsKeyFor(el, form) {
    if (el.classList.contains("p") || el.classList.contains("gw") || el.hasAttribute("data-k")) return null;
    if (el.classList.contains("n")) {
      var k = offKey(form), o = k ? DATA.off[k] : null;
      if (!o) return null;
      if (o.id && DATA.words[o.id]) return o.id;
      return o.k === "word" ? "o:" + k : null;
    }
    var ids = el.getAttribute("data-id");
    if (!ids || el.getAttribute("data-f") === "c") return null;
    var id = ids.split(",")[0];
    return DATA.words[id] ? id : null;
  }
  function starLabel(k) { var e = state.srs[k]; return !e ? "☆ Merken" : e[0] === 0 ? "★ Gemerkt" : "★ Wird geübt"; }
  function starHtml(k) { return '<div class="starrow"><button class="small star' + (state.srs[k] ? " on" : "") + '" data-sk="' + esc(k) + '">' + starLabel(k) + "</button></div>"; }
  function noteLookup(k) { if (!state.srs[k]) { state.look[k] = today(); save(); } }
  function wireStar(box) {
    var b = box.querySelector(".star");
    if (!b) return;
    b.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var k = b.getAttribute("data-sk"), e = state.srs[k], t = today();
      if (!e) state.srs[k] = [0, t, t];
      else if (e[0] === 0) delete state.srs[k];
      save();
      b.textContent = starLabel(k);
      b.classList.toggle("on", !!state.srs[k]);
    });
  }

  var exCache = {};
  var ABBR_RE = /(?:^|[\s(„])(?:z\.\s?B|d\.\s?h|u\.\s?a|bzw|usw|ca|Nr|Dr|Hr|Fr|Str|Tel|inkl|evtl|ggf|vgl|etc|Mio|Mrd)$/;
  var ORD_NEXT = /^(?:Januar|Jänner|Februar|Feber|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jahrhunderts?|OG|UG|EG|Stock|Stockwerk|Etage|Klasse|Platz|Mal|Lektion|Kapitel|Geburtstag|Semester|Liga|Reihe|Teil|Modul|Woche|Monat|Tag)\b/;
  var ORD_PREV = /(?:^|[\s(„])(?:am|zum|vom|im|ab|der|die|das|dem|den|des|ein|eine|einem|einen|einer|jeden|jedem|jeder|jede|seinem|seinen|seiner|ihrem|ihren|ihrer|unserem|unseren|unserer|meinem|meinen|meiner)\s+\d{1,2}$/i;
  function ordinalDot(text, i, j) {
    var num = /(\d+)$/.exec(text.slice(Math.max(0, i - 12), i));
    if (!num || num[1].length > 2 || j >= text.length) return false;
    var next = text.slice(j).replace(/^[\s„"«(]+/, "");
    return !/^[A-ZÄÖÜ]/.test(next) || ORD_NEXT.test(next) || ORD_PREV.test(text.slice(Math.max(0, i - 24), i));
  }
  function sentEnd(text, i) {
    var c = text.charAt(i), j = i + 1;
    if (c !== "." && c !== "!" && c !== "?") return 0;
    if (c === "." && (/(^|[\s(„.])[A-Za-zÄÖÜäöü]$/.test(text.slice(Math.max(0, i - 3), i)) || ABBR_RE.test(text.slice(Math.max(0, i - 8), i)))) return 0;
    while (/[“”«»"')]/.test(text.charAt(j))) j++;
    if (!(j >= text.length || /\s/.test(text.charAt(j)))) return 0;
    if (c === "." && j === i + 1 && /\d/.test(text.charAt(i - 1)) && ordinalDot(text, i, j)) return 0;
    return j;
  }
  function sentenceAround(text, at, len) {
    var s = 0, e = text.length, i, j, cs = false, ce = false;
    for (i = at - 1; i > 0; i--) if ((j = sentEnd(text, i))) { s = j; while (/\s/.test(text.charAt(s))) s++; break; }
    for (i = at + len; i < text.length; i++) if ((j = sentEnd(text, i))) { e = j; break; }
    if (e - s > 240) {
      if (at - s > 100) { s = at - 100; while (s < at && !/\s/.test(text.charAt(s - 1))) s++; cs = true; }
      if (e - at - len > 100) { e = at + len + 100; while (e > at + len && !/\s/.test(text.charAt(e))) e--; ce = true; }
    }
    return [s, e, cs, ce];
  }
  function exampleFor(key) {
    if (exCache[key] !== undefined) return exCache[key];
    var off = key.indexOf("o:") === 0, form = off ? key.slice(2) : "", res = "";
    var re = off ? new RegExp("(^|[^A-Za-zÄÖÜäöüß])(" + form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![A-Za-zÄÖÜäöüß])", "i") : null;
    search:
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < DATA.stories.length; i++) {
        var ps = DATA.stories[i].p;
        for (var j = 0; j < ps.length; j++) {
          var text = "", at = -1, len = 0;
          ps[j].forEach(function (sg) {
            if (typeof sg === "string") {
              if (off && at < 0) { var m = re.exec(sg); if (m) { at = text.length + m.index + m[1].length; len = m[2].length; } }
              text += sg;
            } else {
              var weak = sg[2] === "c" || sg[2] === "v";
              if (!off && at < 0 && sg[1] && (pass || !weak) && sg[1].split(",").indexOf(key) >= 0) { at = text.length; len = sg[0].length; }
              text += sg[0];
            }
          });
          if (at >= 0) {
            var r = sentenceAround(text, at, len);
            var snip = text.slice(r[0], r[1]), open = (snip.match(/„/g) || []).length - (snip.match(/“/g) || []).length;
            res = (r[2] ? "… " : "") + esc(text.slice(r[0], at)) + "<b>" + esc(text.slice(at, at + len)) + "</b>" + esc(text.slice(at + len, r[1])) + (r[3] || open > 0 ? " …" : "") + (open > 0 ? "“" : "");
            break search;
          }
        }
      }
      if (off) break;
    }
    exCache[key] = res;
    return res;
  }

  function srsDue(t) {
    return Object.keys(state.srs).filter(function (k) { var e = state.srs[k]; return e[0] >= 1 && e[1] <= t && cardInfo(k); })
      .sort(function (a, b) { return state.srs[a][1] - state.srs[b][1] || state.srs[a][0] - state.srs[b][0]; });
  }
  function extraCandidates(limit, skip) {
    var out = [], seen = {};
    skip.forEach(function (id) { seen[id] = 1; });
    function add(id) { if (out.length < limit && !seen[id] && cardInfo(id)) { seen[id] = 1; out.push(id); } }
    Object.keys(state.srs).filter(function (id) { return state.srs[id][0] === 0; })
      .sort(function (a, b) { return state.srs[a][2] - state.srs[b][2]; }).forEach(add);
    Object.keys(state.look).filter(function (id) { return !state.srs[id]; })
      .sort(function (a, b) { return state.look[b] - state.look[a]; }).forEach(add);
    return out;
  }
  function wordsPlan(k) {
    var t = today(), L = plan().log[todayStr()] || {}, due = srsDue(t), tw = tagWords(k) || [];
    var fresh = tw.filter(function (id) { return !learned(id) && cardInfo(id); });
    var room = k === heuteTag() && due.length <= NO_NEW_ABOVE ? Math.max(0, EXTRA_PER_DAY - (L.wx || 0)) : 0;
    return { due: due.slice(0, MAX_REVIEWS), dueAll: due.length, fresh: fresh, extra: extraCandidates(room, tw) };
  }
  function wordsFinished(tag, val) {
    var L = plan().log[todayStr()] || {}, c, k;
    if (L.wd && typeof L.wd === "object") val = { r: (L.wd.r || 0) + val.r, n: (L.wd.n || 0) + val.n };
    markDone("w", val);
    k = heuteTag(); c = plan().cur;
    if (tag === k && !c.w && itemDone("w", tagWords(tag) || [])) { c.w = true; save(); }
  }

  function startWords(k) {
    k = k || heuteTag();
    var wp = wordsPlan(k);
    sess = { tag: k, q: wp.due.map(function (id) { return { k: id, m: "rev" }; }).concat(wp.extra.map(function (id) { return { k: id, m: "new", x: 1 }; }), wp.fresh.map(function (id) { return { k: id, m: "new" }; })), i: 0, open: false, r: 0, ok: 0, n: 0, again: {} };
    showWords();
  }
  function wordsSummary() {
    var h = '<div class="wsum"><b>Fertig für heute.</b> ' + (sess.r ? sess.r + " wiederholt (" + sess.ok + " gewusst)" : "Keine Wiederholungen fällig") + (sess.n ? ", " + sess.n + (sess.n === 1 ? " neues Wort." : " neue Wörter.") : ".") + "</div>";
    var total = Object.keys(state.srs).filter(function (k) { return state.srs[k][0] < 6 || state.srs[k][1] - today() < 365; }).length;
    h += '<p class="hint">Du übst jetzt ' + total + (total === 1 ? " Wort." : " Wörter.") + " Jeder Tag bringt 5 neue Wörter, am Anfang aus seinem Lesetext. Dazu kommen Wörter, die du mit ☆ Merken markierst oder beim Lesen nachschlägst.</p>";
    if (total) h += '<p><button class="small" id="anki">Für Anki exportieren</button></p>';
    return h;
  }
  function showWords() {
    var tag = sess && sess.tag ? sess.tag : heuteTag();
    setRoute("#/woerter" + (tag !== heuteTag() ? "/" + tag : ""));
    current = null; hideCard(); setNav("bDay"); ctxTag = tag;
    var h = '<article class="wz">' + backLink() + "<h2>Wörter üben</h2>", done = false;
    if (!sess || !sess.q.length) {
      h += '<p class="hint">Heute gibt es nichts zu wiederholen und keine neuen Wörter. Tippe beim Lesen auf Wörter oder klicke auf einer Wortkarte auf ☆ Merken. Dann kommen sie hierher.</p>';
      wordsFinished(tag, { r: 0, n: 0 });
      h += wordsSummary(); done = true;
    } else if (sess.i >= sess.q.length) {
      if (!sess.fin) { sess.fin = true; wordsFinished(tag, { r: sess.r, n: sess.n }); }
      h += wordsSummary(); done = true;
    } else {
      var c = sess.q[sess.i], info = cardInfo(c.k), e = state.srs[c.k], prod = c.m === "rev" && e && e[0] >= 3;
      if (sess.undo) h += '<div class="undo">„' + esc(sess.undo.head) + '“ wird nicht mehr geübt. <a href="#" id="wUndo">Rückgängig</a></div>';
      h += '<div class="sub">Karte ' + (sess.i + 1) + " von " + sess.q.length + (c.m === "new" ? " · neues Wort" : c.m === "again" ? " · noch einmal" : " · Wiederholung") + "</div>";
      h += '<div class="wcard"><div class="wfront">' + esc(prod ? hideAnswer(info.en, info.head) : info.head) + "</div>";
      if (!sess.open) h += '<div class="wask">' + (prod ? "Wie heißt das auf Deutsch? Mit Artikel und Plural, wenn es ein Nomen ist." : "Was bedeutet das? Denk zuerst nach.") + '</div><div class="wbtns"><button id="wShow">Zeigen</button></div>';
      else {
        var ex = exampleFor(c.k);
        h += '<div class="wback">' + (info.lvl ? '<span class="lvl lvl-' + info.lvl + '">' + lvlName(info.lvl) + "</span> " : "") + '<span class="dict">' + esc(info.de) + '</span><div class="en">' + esc(info.en) + "</div>" + (ex ? '<div class="wex">' + ex + "</div>" : "") + "</div>";
        h += '<div class="wbtns">' + (c.m === "new"
          ? '<button id="wBad">Neu für mich <span class="key">1</span></button><button id="wGood">Kenne ich schon <span class="key">2</span></button>'
          : c.m === "again" ? '<button id="wGood">Weiter <span class="key">2</span></button>'
          : '<button id="wBad">Nicht gewusst <span class="key">1</span></button><button id="wGood">Gewusst <span class="key">2</span></button>') + "</div>";
      }
      h += "</div>";
      h += '<p class="hint"><span class="keys">Tasten: Leertaste zeigt, 1 und 2 antworten. </span>' + (c.m === "rev" || c.m === "new" ? '<a href="#" id="wDrop">Dieses Wort nicht mehr üben</a>' : "") + "</p>";
    }
    h += "</article>";
    main.innerHTML = h;
    wireBack();
    if (done) addNextBar(main.querySelector(".wsum"));
    var a = document.getElementById("anki");
    if (a) a.addEventListener("click", function (ev) { ev.stopPropagation(); exportAnki(); });
    var sh = document.getElementById("wShow");
    if (sh) sh.addEventListener("click", function (ev) { ev.stopPropagation(); sess.open = true; showWords(); });
    var g = document.getElementById("wGood"), bd = document.getElementById("wBad"), dr = document.getElementById("wDrop"), un = document.getElementById("wUndo");
    if (g) g.addEventListener("click", function (ev) { ev.stopPropagation(); gradeWord(true); });
    if (bd) bd.addEventListener("click", function (ev) { ev.stopPropagation(); gradeWord(false); });
    if (dr) dr.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var c = sess.q[sess.i];
      sess.undo = { k: c.k, m: c.m, prev: state.srs[c.k], look: state.look[c.k], head: (cardInfo(c.k) || {}).head || c.k, i: sess.i };
      state.srs[c.k] = [6, today() + 3650, today()]; delete state.look[c.k]; save();
      sess.i++; sess.open = false; showWords();
    });
    if (un) un.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var u = sess.undo; sess.undo = null;
      if (u.prev) state.srs[u.k] = u.prev; else delete state.srs[u.k];
      if (u.look !== undefined) state.look[u.k] = u.look;
      save();
      sess.i = u.i; sess.open = false; showWords();
    });
  }
  document.addEventListener("keydown", function (ev) {
    if (!sess || !main.querySelector(".wz") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") return;
    var map = { " ": "wShow", Enter: "wShow", "1": "wBad", "2": "wGood" }, id = map[ev.key];
    var el = id && document.getElementById(id);
    if (el) { ev.preventDefault(); el.click(); }
  });
  function gradeWord(good) {
    var c = sess.q[sess.i], t = today(), e = state.srs[c.k] || [0, t, t], L = logOf(todayStr());
    if (c.m === "new") {
      state.srs[c.k] = good ? [4, t + BOX_DAYS[4], e[2] || t] : [1, t + 1, e[2] || t];
      if (!good) sess.q.push({ k: c.k, m: "again" });
      delete state.look[c.k];
      sess.n++; L.wn = (L.wn || 0) + 1; if (c.x) L.wx = (L.wx || 0) + 1;
    } else if (c.m === "rev") {
      var nb = good ? Math.min(6, e[0] + 1) : 1;
      state.srs[c.k] = [nb, t + BOX_DAYS[nb], e[2] || t];
      if (!good) sess.q.push({ k: c.k, m: "again" });
      sess.r++; if (good) sess.ok++;
    }
    save();
    sess.i++; sess.open = false; sess.undo = null;
    showWords();
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || "text/plain" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportAnki() {
    var rows = Object.keys(state.srs).map(function (k) {
      var c = cardInfo(k);
      if (!c) return null;
      var ex = exampleFor(k);
      return [c.de, esc(c.en) + (ex ? "<br><i>" + ex + "</i>" : ""), "b1-geschichten"].join("\t").replace(/\n/g, " ");
    }).filter(Boolean);
    download("b1-meine-woerter-" + todayStr() + ".txt", "#separator:tab\n#html:true\n#tags column:3\n" + rows.join("\n") + "\n");
  }

  var TT_URL = "https://learngerman.dw.com/de/top-thema/s-55861562";
  function hLinked() { return DATA.hlinked || []; }
  function isLinked(T) { return !!T && !!T.set && !!T.part; }
  function topThema(id) { return { id: id, src: "dw", set: "DW: Top-Thema mit Vokabeln", part: "Die neueste Folge", what: "Nachrichten mit Fragen", do: "Hör die neueste Folge, oder eine, die du noch nicht kennst, und mach die Fragen dazu.", url: TT_URL, go: "Top-Thema öffnen", min: 10 }; }
  function hoerenById(id) {
    var H = (DATA.hoeren || []).concat(hLinked());
    for (var i = 0; i < H.length; i++) if (H[i].id === id) return H[i];
    return hLinked().length && /^TT-(\d+|\d{4}-\d\d-\d\d)$/.test(id || "") ? topThema(id) : null;
  }
  function hTitle(T) { return T.head; }
  function hEv(it) {
    var tr = TRAPS[it.trap] ? '<div class="trap">Falle: ' + esc(TRAPS[it.trap]) + "</div>" : "";
    var w = (it.w || []).length ? '<div class="hw">' + it.w.map(function (x) { return "<b>" + esc(x[0]) + "</b> = " + esc(x[1]); }).join(" · ") + "</div>" : "";
    return '<div class="ev">' + (it.tr ? "Track " + esc(it.tr) + ", bei " : "Bei ") + "<b>" + esc(it.at) + "</b> im Audio: „" + esc(String(it.ev).replace(/^„|“$/g, "")) + "“</div>" + '<div class="why">' + esc(it.why) + "</div>" + tr + w;
  }
  function audioBtn(a, lab) { return '<a class="btn audio" href="' + esc(a.url) + '" target="_blank" rel="noopener">▶ ' + esc(lab) + " ↗</a>"; }
  function showHoeren(id) {
    var T = (id && hoerenById(id)) || tagItem(heuteTag(), "h");
    setRoute("#/hoeren" + (T ? "/" + T.id : ""));
    current = null; hideCard(); setNav("bDay"); ctxTag = T ? tagOfH(T.id) : 0;
    if (isLinked(T)) { showLinked(T, "h"); return; }
    var h = '<article class="hz">' + backLink();
    if (!T) {
      main.innerHTML = h + '<h2>Hören</h2><p class="hint">' + ((DATA.hoeren || []).length ? "Du hast alle Hörübungen gemacht. Sehr gut! Mach sie nach ein paar Wochen noch einmal, oder hör die Texte ohne Aufgaben, nur zum Verstehen." : "Noch keine Hörübungen in dieser Version.") + "</p>" + hoerenList() + "</article>";
      wireBack(); wireHList();
      return;
    }
    var prev = state.hres[T.id], U = T.book === "U";
    var read = U ? "Lies zuerst die Aussagen." : T.teil === 1 ? "Lies zuerst die Aussagen (in der Prüfung: 30 Sekunden)." : T.teil === 2 ? "Lies zuerst die Aussagen (in der Prüfung: eine Minute)." : "Lies vor jedem Text seine Aussagen.";
    var play = U ? "Dann hör jeden Track einmal ganz." : "Dann hör das Audio von <b>" + esc(T.from) + "</b> bis <b>" + esc(T.to) + "</b>" + (T.teil === 1 ? ", nur einmal und ohne Pause." : T.teil === 2 ? ". Das Gespräch kommt zweimal: Entscheide beim ersten Hören." : ". Jeder Text kommt zweimal: Entscheide beim ersten Hören.");
    h += "<h2>Hören · " + esc(T.head) + '</h2><div class="sub">' + esc(T.title) + (U ? "" : " · Testbuch S. " + T.page) + "</div>";
    h += '<div class="task"><p>' + esc(T.intro) + "</p></div>";
    h += '<p class="howto">' + read + " " + play + "</p>";
    if (!U) h += '<p class="abtns">' + audioBtn(T.audios[0], "Audio " + T.audios[0].n + " anhören") + "</p>";
    h += '<details class="pbox"><summary>So geht der Audio-Player</summary><p class="hint">Der Knopf öffnet allango.net in einem neuen Tab. Schließ dort zuerst das Cookie-Fenster, dann startest du mit ▶. Die Pfeile neben ▶ springen 10 Sekunden zurück oder vor, und rechts steht die Zeit. Das Audio gehört zu deinem Buch <i>' + (U ? "Mit Erfolg zum Zertifikat Deutsch B1, Übungsbuch" : "Mit Erfolg zu telc Deutsch B1, Testbuch") + "</i> (Klett). " + (U ? "Die Aussagen hier sind neu, nicht die Übungen aus dem Buch." : "Hast du diesen Hörtext im Buch noch nicht gemacht? Dann mach zuerst die Aufgaben im Buch, wie in der echten Prüfung. Die Aussagen hier sind neu und schwieriger.") + "</p></details>";
    h += '<section class="quiz" id="hq"><h3>Richtig oder falsch?</h3><p class="hint">' + EXAM_HINT + " Das Wichtige steht oft am Satzende.</p>" + lastHtml(prev && prev.r, T.items.length);
    var lastG = null;
    T.items.forEach(function (it, k) {
      var g = U ? it.tr : it.t;
      if (g && g !== lastG) {
        var a = U ? T.audios.filter(function (x) { return x.n === it.tr; })[0] : null;
        h += '<h4 class="htext">' + (U ? "Track " + esc(it.tr) + (a && a.name ? ": " + esc(a.name) : "") + (a ? " " + audioBtn(a, "Anhören" + (a.len ? " (" + a.len + ")" : "")) : "") : "Text " + g) + "</h4>";
        lastG = g;
      }
      h += '<div class="qq rq" data-k="' + k + '"><div class="qt"><b>' + (k + 1) + ".</b> " + esc(it.s) + '</div><div class="rfb"><button class="opt" data-rf="1">richtig</button><button class="opt" data-rf="0">falsch</button></div><div class="fb"></div></div>';
    });
    h += '<div class="score"></div></section>' + checkBar("hcheck") + hoerenList(T.id) + "</article>";
    main.innerHTML = h;
    wireBack(); wireHList();
    examQuiz(T.id, [{ sec: document.getElementById("hq"), kind: "rf", items: T.items, lab: "" }], document.getElementById("hcheck"), function (res) {
      state.hres[T.id] = { r: res[0], d: todayStr() };
      taskFinished("h", T.id, [tagOfH(T.id)]);
      addNextBar(main.querySelector(".checkbar"));
    }, { ev: hEv, again: function () { showHoeren(T.id); } });
    window.scrollTo(0, 0);
  }
  function hoerenList(cur) {
    var H = DATA.hoeren || [], X = hLinked(), h = "";
    if (H.length) {
      h += '<details class="hlist"><summary>Hörübungen mit dem Klett-Audio (' + H.filter(function (T) { return state.hres[T.id]; }).length + " von " + H.length + " gemacht)</summary><ul>";
      H.forEach(function (T) {
        var r = state.hres[T.id];
        h += '<li><a href="#" data-h="' + T.id + '"' + (T.id === cur ? ' class="cur"' : "") + ">" + esc(hTitle(T)) + ": " + esc(T.title) + "</a>" + (r && r.r ? ' <span class="meta">' + total(r.r) + "/" + r.r.length + "</span>" : "") + "</li>";
      });
      h += "</ul></details>";
    }
    if (X.length) {
      var groups = [], done = function (T) { return !!state.hres[T.id]; };
      X.forEach(function (T) { var g = groups.filter(function (x) { return x.set === T.set; })[0]; if (!g) groups.push(g = { set: T.set, items: [] }); g.items.push(T); });
      h += '<details class="hlist"' + (X.some(function (T) { return T.id === cur; }) ? " open" : "") + "><summary>Mehr Hören von telc, ÖSD, Goethe und DW (" + X.filter(done).length + " von " + X.length + " gemacht)</summary>";
      groups.forEach(function (g) {
        h += '<details class="hgroup"' + (g.items.some(function (T) { return T.id === cur; }) ? " open" : "") + "><summary>" + esc(g.set) + ' <span class="meta">' + g.items.filter(done).length + "/" + g.items.length + "</span></summary><ul>"
          + g.items.map(function (T) { var r = state.hres[T.id]; return '<li><a href="#" data-h="' + T.id + '"' + (T.id === cur ? ' class="cur"' : "") + ">" + esc(T.part) + '</a> <span class="meta">Tag ' + tagOfH(T.id) + "</span>" + (r ? ' <span class="meta">' + (r.r ? total(r.r) + "/" + r.r.length : r.s != null && r.n ? r.s + "/" + r.n : "✓") + "</span>" : "") + "</li>"; }).join("") + "</ul></details>";
      });
      h += "</details>";
    }
    return h;
  }
  function linkA(url, lab) { return '<a class="btn audio" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(lab) + " ↗</a>"; }
  function mmssSecs(x) { var p = String(x).split(":"); return +p[0] * 60 + +p[1]; }
  function doneText(r) { return "✓ Gemacht" + (r.s != null && r.n ? ": " + r.s + " von " + r.n + " (" + Math.round(100 * r.s / r.n) + " %)" : "") + "."; }
  function showLinked(T, kind) {
    var isL = kind === "l", res = isL ? state.rres : state.hres, prev = res[T.id];
    if (!isL && Array.isArray(T.items) && T.media) { showXHoeren(T); return; }
    var first = !T.get || !hLinked().concat(DATA.rlinked || []).some(function (x) { return x.get === T.get && x.id !== T.id && (state.hres[x.id] || state.rres[x.id]); });
    var h = '<article class="hz' + (isL ? " lz" : "") + '">' + backLink();
    h += "<h2>" + (isL ? "Lesen" : "Hören") + " · " + esc(T.set) + '</h2><div class="sub">' + esc(T.part) + (T.what ? " · " + esc(T.what) : "") + " · etwa " + T.min + " Minuten</div>";
    if (T.task) h += '<div class="task"><p>' + esc(T.task) + "</p></div>";
    var st = [];
    if (T.url) st.push(linkA(T.url, T.go || "Öffnen") + " " + esc(T.do || ""));
    else if (!T.pdf) st.push(esc(T.do || T.task || ""));
    else {
      var pg = T.pdf.pages ? (/\D/.test(T.pdf.pages) ? "Seiten " : "Seite ") + esc(T.pdf.pages) : "Seite " + T.pdf.q;
      st.push(T.pdf.url ? linkA(T.pdf.url + "#page=" + parseInt(T.pdf.pages || T.pdf.q, 10), "PDF öffnen") + " Aufgaben " + esc(T.onum || T.items) + " auf <b>" + pg + "</b>." : "Aufgaben " + esc(T.onum || T.items) + " im PDF „" + esc(T.pdf.name) + "“ auf <b>" + pg + "</b>.");
      if (T.audio) {
        var a = T.audio, au = a.url ? linkA(a.url + "#t=" + mmssSecs(a.from) + "," + mmssSecs(a.to), "Audio öffnen") + " " : "Audio „" + esc(a.file) + "“ ";
        st.push(au + "von <b>" + esc(a.from) + "</b> bis <b>" + esc(a.to) + "</b>. " + (a.note ? esc(a.note) + " " : "") + (T.plays === 2 ? "Die Aufnahme spielt alles zweimal: Entscheide beim ersten Hören, prüf beim zweiten." : "Du hörst alles nur einmal, also ohne Pause durchhören.") + " Die Zeit zum Lesen ist schon in der Aufnahme.");
      } else st.push("Nimm dir dafür etwa " + T.min + " Minuten, wie in der Prüfung. Schreib deine Lösungen auf ein Blatt.");
      st.push("Danach vergleichen: " + (T.pdf.url ? aOut(T.pdf.url + "#page=" + T.pdf.key, "die Lösungen auf <b>Seite " + esc(String(T.pdf.key)) + "</b>") : "die Lösungen auf <b>Seite " + esc(String(T.pdf.key)) + "</b>") + (T.pdf.tr ? ", die Hörtexte zum Nachlesen auf Seite " + T.pdf.tr : "") + ".");
    }
    h += '<ol class="lsteps">' + st.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>";
    if (T.get) h += '<details class="pbox"' + (first && !prev ? " open" : "") + "><summary>Zuerst: die Dateien holen (nur einmal)</summary><p class=\"hint\">" + linkA(T.get, T.getlab || "Herunterladen") + " Entpacke die ZIP-Datei. Darin sind das PDF und " + (T.src === "osd" ? "drei MP3-Dateien, eine für jede Aufgabe" : "eine MP3-Datei") + '. Die Dateien sind gratis und kommen direkt von <a href="' + esc(T.page) + '" target="_blank" rel="noopener">' + (T.src === "telc" ? "telc.net" : "osd.at") + "</a>.</p></details>";
    else if (T.src === "goethe") h += '<p class="hint">Gratis vom Goethe-Institut (<a href="' + esc(T.page) + '" target="_blank" rel="noopener">goethe.de</a>). ' + (T.audio ? "Das PDF und das Audio öffnen sich in einem neuen Tab, das Audio gleich an der richtigen Stelle." : "Das PDF öffnet sich in einem neuen Tab.") + "</p>";
    h += '<div class="lscore">' + (T.n ? '<label>Wie viele hast du richtig? <input type="number" id="lsc" min="0" max="' + T.n + '" inputmode="numeric"' + (prev && prev.s != null ? ' value="' + prev.s + '"' : "") + "> von " + T.n + "</label> " : "")
      + '<button class="primary" id="ldone">' + (prev ? "Speichern" : "Fertig") + '</button> <span class="hint" id="lmsg" role="status">' + (prev ? doneText(prev) : "") + "</span></div>";
    h += (isL ? "" : hoerenList(T.id)) + "</article>";
    main.innerHTML = h;
    wireBack(); wireHList();
    if (T.pdf && !T.pdf.url) mediaGet(T.pdf.name, function (b) {
      var ol = main.querySelector(".lsteps");
      if (!b || !ol || !document.body.contains(ol)) return;
      var li = document.createElement("li");
      li.innerHTML = aOut(blobUrl(fileKey(T.pdf.name), b) + "#page=" + parseInt(T.pdf.pages || T.pdf.q, 10), "PDF öffnen") + " Das PDF ist schon in diesem Browser gespeichert. " + aOut(blobUrl(fileKey(T.pdf.name), b) + "#page=" + T.pdf.key, "Lösungen, Seite " + T.pdf.key);
      ol.insertBefore(li, ol.firstChild);
    });
    document.getElementById("ldone").addEventListener("click", function (ev) {
      ev.stopPropagation();
      var inp = document.getElementById("lsc"), v = inp && inp.value !== "" ? Math.round(+inp.value) : null;
      if (v !== null && (isNaN(v) || !T.n)) v = null;
      if (v !== null) v = Math.max(0, Math.min(T.n, v));
      if (inp && v !== null) inp.value = v;
      res[T.id] = { s: v, n: T.n || null, d: todayStr(), x: 1 };
      taskFinished(isL ? "l" : "h", T.id, [isL ? tagOfX(T.id) : tagOfH(T.id)]);
      document.getElementById("lmsg").textContent = doneText(res[T.id]);
      this.textContent = "Speichern";
      if (!main.querySelector(".nextbar")) addNextBar(main.querySelector(".lscore"));
    });
    window.scrollTo(0, 0);
  }
  function sbById(id) { return (DATA.sb || {})[id] || null; }
  function rlById(id) { var R = DATA.rlinked || []; for (var i = 0; i < R.length; i++) if (R[i].id === id) return R[i]; return null; }
  function showReadTask(id) {
    var R = rlById(id), S = sbById(id), V = lvById(id);
    if (!R && !S && !V) { showDay(); return; }
    setRoute("#/lesen/" + id);
    current = null; hideCard(); setNav("bDay"); ctxTag = tagOfX(id) || tagOfX((DATA.rlp || {})[id] || "");
    if (R) showLinked(R, "l"); else if (S) showSB(S); else showLV(V);
  }
  function sbTextHtml(S) {
    return esc(S.text).split(/\n\s*\n/).map(function (para) { return "<p>" + para.replace(/\n/g, "<br>").replace(/\{(\d+)\}/g, function (m, n) { return '<span class="gap" data-n="' + n + '">' + n + "</span>"; }) + "</p>"; }).join("");
  }
  function upperFirst(w) { return w ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
  function sbCaps(S) {
    var caps = {};
    S.text.split(/\n\s*\n/).forEach(function (para) {
      var re = /\{(\d+)\}/g, m;
      while ((m = re.exec(para))) { var before = para.slice(0, m.index).replace(/\s+$/, ""); if (!before || /[.!?][“”"»«)]*$/.test(before)) caps[m[1]] = true; }
    });
    return caps;
  }
  function showSB(S) {
    var sb1 = S.kind === "sb1", prev = state.rres[S.id], caps = sbCaps(S);
    var h = '<article class="sbz">' + backLink() + "<h2>Lesen · Sprachbausteine Teil " + (sb1 ? 1 : 2) + '</h2><div class="sub">' + esc(S.title) + " · " + esc(S.theme) + " · etwa 10 Minuten</div>";
    h += '<div class="task"><p>' + (sb1 ? "Lesen Sie den Text und schließen Sie die Lücken 21 bis 30. Welche Lösung (a, b oder c) ist jeweils richtig?" : "Lesen Sie den Text und schließen Sie die Lücken 31 bis 40. Benutzen Sie die Wörter a bis o. Jedes Wort passt nur einmal in den Text.") + "</p></div>";
    h += '<div class="sbtext">' + sbTextHtml(S) + "</div>";
    if (!sb1) h += '<ul class="wbank">' + S.words.map(function (w, i) { return "<li><b>" + LETTERS.charAt(i) + ")</b> " + esc(w) + "</li>"; }).join("") + "</ul>";
    h += '<section class="quiz" id="sbq"><h3>' + (sb1 ? "Welche Lösung passt?" : "Welches Wort passt?") + '</h3><p class="hint">' + EXAM_HINT + "</p>" + lastHtml(prev && prev.r, S.gaps.length);
    S.gaps.forEach(function (g, k) {
      h += '<div class="qq' + (sb1 ? "" : " mq") + '" data-k="' + k + '"><div class="qt"><b>Lücke ' + g.n + "</b></div>";
      if (sb1) h += '<div class="opts">' + g.o.map(function (o, j) { return '<button class="opt" data-j="' + j + '"><b>' + "abc".charAt(j) + ')</b> <span class="ot">' + esc(caps[g.n] ? upperFirst(o) : o) + "</span></button>"; }).join("") + "</div>";
      else h += '<div class="lets">' + S.words.map(function (w, i) { return '<button class="opt let" data-l="' + LETTERS.charAt(i) + '" title="' + esc(w) + '">' + LETTERS.charAt(i) + "</button>"; }).join("") + "</div>";
      h += '<div class="fb"></div></div>';
    });
    h += '<div class="score"></div></section>' + checkBar("sbcheck") + moreHtml(S.id) + "</article>";
    main.innerHTML = h;
    wireBack(); wireMore();
    if (!sb1) pickNames(document.getElementById("sbq"));
    var items = S.gaps.map(function (g) { return sb1 ? { a: g.a, o: g.o.map(function (o) { return [caps[g.n] ? upperFirst(o) : o]; }), why: g.why } : { a: LETTERS.charAt(g.a), w: S.words[g.a], why: g.why }; });
    examQuiz(S.id, [{ sec: document.getElementById("sbq"), kind: sb1 ? "abc" : "match", items: items, lab: "" }], document.getElementById("sbcheck"), function (r) {
      state.rres[S.id] = { r: r[0], d: todayStr() };
      taskFinished("l", S.id, [tagOfX(S.id)]);
      var fill = {};
      S.gaps.forEach(function (g) { var w = sb1 ? g.o[g.a] : S.words[g.a]; fill[g.n] = caps[g.n] ? upperFirst(w) : w; });
      each(main.querySelectorAll(".sbtext .gap"), function (sp) { sp.textContent = fill[sp.getAttribute("data-n")]; sp.classList.add("filled"); });
      addNextBar(main.querySelector(".checkbar"));
    }, { ev: function (it) { return '<div class="why">' + (it.w ? "<b>" + esc(it.a + ") " + it.w) + "</b>: " : "") + esc(it.why) + "</div>"; }, again: function () { showReadTask(S.id); } });
    window.scrollTo(0, 0);
  }
  function wireHList() { each(main.querySelectorAll(".hlist a[data-h]"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showHoeren(a.getAttribute("data-h")); }); }); }

  var PL = null, mediaMem = {}, blobUrls = {};
  var SRC_NAME = { telc: "telc", osd: "ÖSD", goethe: "Goethe-Institut", dw: "DW", nicos: "DW" };
  function fileKey(n) { return String(n || "").split("/").pop().toLowerCase().replace(/[^a-z0-9_.]/g, ""); }
  function once(cb) { var d = false; return function (x) { if (!d) { d = true; cb(x); } }; }
  function idb(cb) {
    var r;
    cb = once(cb);
    try { if (!window.indexedDB) return cb(null); r = indexedDB.open("b1Media", 1); } catch (e) { return cb(null); }
    r.onupgradeneeded = function () { try { r.result.createObjectStore("files"); } catch (e) {} };
    r.onsuccess = function () { cb(r.result); };
    r.onerror = r.onblocked = function () { cb(null); };
  }
  function mediaGet(name, cb) {
    var k = fileKey(name);
    cb = once(cb);
    if (mediaMem[k]) return cb(mediaMem[k]);
    idb(function (db) {
      if (!db) return cb(null);
      try {
        var g = db.transaction("files", "readonly").objectStore("files").get(k);
        g.onsuccess = function () { if (g.result) mediaMem[k] = g.result; cb(g.result || null); };
        g.onerror = function () { cb(null); };
      } catch (e) { cb(null); }
    });
  }
  function mediaPut(files, cb) {
    cb = once(cb);
    Object.keys(files).forEach(function (k) { mediaMem[k] = files[k]; });
    idb(function (db) {
      if (!db) return cb(false);
      try {
        var tx = db.transaction("files", "readwrite"), st = tx.objectStore("files");
        Object.keys(files).forEach(function (k) { st.put(files[k], k); });
        tx.oncomplete = function () { cb(true); };
        tx.onerror = tx.onabort = function () { cb(false); };
      } catch (e) { cb(false); }
    });
    if (navigator.storage && navigator.storage.persist) try { navigator.storage.persist(); } catch (e) {}
  }
  function blobUrl(k, b) { return blobUrls[k] || (blobUrls[k] = URL.createObjectURL(b)); }
  function readZip(file, cb) {
    var fr = new FileReader();
    fr.onerror = function () { cb("read"); };
    fr.onload = function () {
      var jobs = [];
      try {
        var buf = fr.result, dv = new DataView(buf), n = buf.byteLength, e = -1, i;
        for (i = n - 22; i >= Math.max(0, n - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
        if (e < 0) return cb("nozip");
        var cnt = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true);
        for (i = 0; i < cnt && off + 46 <= n && dv.getUint32(off, true) === 0x02014b50; i++) {
          var meth = dv.getUint16(off + 10, true), csz = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lo = dv.getUint32(off + 42, true);
          var raw = new Uint8Array(buf, off + 46, nl), name = "";
          for (var j = 0; j < raw.length; j++) name += String.fromCharCode(raw[j]);
          off += 46 + nl + xl + cl;
          var k = fileKey(name);
          if (!/\.(mp3|pdf)$/.test(k) || /(^|\/)(__macosx|\._)/i.test(name)) continue;
          var ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
          jobs.push({ k: k, m: meth, d: new Uint8Array(buf, ds, csz), t: /\.mp3$/.test(k) ? "audio/mpeg" : "application/pdf" });
        }
      } catch (err) { return cb("nozip"); }
      var out = {}, left = jobs.length, bad = false;
      if (!left) return cb(null, out);
      jobs.forEach(function (x) {
        function put(b) { if (b) out[x.k] = b; if (--left === 0) cb(bad ? "inflate" : null, out); }
        if (x.m === 0) return put(new Blob([x.d], { type: x.t }));
        if (x.m !== 8 || typeof DecompressionStream === "undefined") { bad = true; return put(null); }
        try {
          new Response(new Blob([x.d]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob().then(function (b) { put(new Blob([b], { type: x.t })); }, function () { bad = true; put(null); });
        } catch (err) { bad = true; put(null); }
      });
    };
    fr.readAsArrayBuffer(file);
  }
  function fmtT(s) { s = Math.max(0, Math.floor(s || 0)); return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2); }
  function makePlayer(el, pos) {
    var stopAt = null, startAt = 0, want = null;
    el.addEventListener("timeupdate", function () {
      var t = el.currentTime;
      if (pos) pos.textContent = fmtT(t) + (stopAt !== null ? " · bis " + fmtT(stopAt) : "");
      if (stopAt === null || el.seeking || want !== null) return;
      if (t < startAt - 2 || t > stopAt + 3) stopAt = null;
      else if (t >= stopAt) { el.pause(); stopAt = null; if (pos) pos.textContent = fmtT(t); }
    });
    el.addEventListener("loadedmetadata", function () {
      if (want === null) return;
      if (Math.abs(el.currentTime - want) > 1) try { el.currentTime = want; } catch (e) {}
      want = null;
    });
    return {
      play: function (a, b) {
        startAt = a; stopAt = b; want = el.readyState >= 1 ? null : a;
        try { el.currentTime = a; } catch (e) {}
        var p = el.play();
        if (p && p.catch) p.catch(function () {});
      }
    };
  }
  function textWin(T, t) {
    var x = (T.texts || []).filter(function (y) { return y.t === t; })[0];
    return x ? [mmssSecs(x.from), mmssSecs(x.to)] : null;
  }
  function xHowto(T) {
    var multi = !!(T.texts && T.texts.length), off = T.src !== "nicos" ? " Die Aufnahme nennt dazwischen die Nummern der Originalaufgaben. Hier gelten die Aussagen unten." : "";
    if (T.src === "nicos") return "Wie in der Prüfung hörst du nur den Ton, ohne Bild. Lies zuerst die Aussagen. Dann hör die ganze Folge einmal, ohne Pause, und entscheide dabei. Prüf erst danach.";
    if (multi) return "Lies zuerst alle Aussagen. " + (T.plays === 2 ? "Jeder Text kommt zweimal: Entscheide beim ersten Hören, prüf beim zweiten." : "Dann hör die fünf Texte ohne Pause, jeden nur einmal, wie in der Prüfung. Entscheide beim Hören.") + off;
    return "Lies zuerst alle Aussagen. " + (T.plays === 2 ? "Die Aufnahme kommt zweimal: Entscheide beim ersten Hören, prüf beim zweiten." : "Du hörst alles nur einmal, also ohne Pause durchhören.") + off;
  }
  function getFilesHtml(T) {
    var site = T.src === "telc" ? "telc.net" : "osd.at";
    return '<div class="getfiles"><p><b>Einmal einrichten:</b> Die Aufnahme ist in einer ZIP-Datei von <a href="' + esc(T.page) + '" target="_blank" rel="noopener">' + site + "</a> (gratis, " + T.zipmb + " MB).</p><ol>"
      + "<li>" + linkA(T.get, "ZIP herunterladen") + "</li>"
      + '<li><label class="btn filebtn">ZIP-Datei wählen<input type="file" id="xfile" accept=".zip,.mp3,application/zip,audio/mpeg"></label> Die Seite holt die Aufnahme heraus und speichert sie in diesem Browser. Entpacken musst du nichts.</li></ol>'
      + '<p class="hint">Die Datei heißt <i>' + esc(T.zip) + "</i>. Auf dem Handy liegt sie meist unter „Downloads“ (iPhone: App „Dateien“). Du kannst auch die entpackte MP3-Datei <i>" + esc(T.media.file) + "</i> wählen. Auf jedem Gerät brauchst du das nur einmal.</p>"
      + '<p class="hint" id="xfmsg" role="status"></p></div>';
  }
  function mountPlayer(T, src) {
    var box = document.getElementById("xmediabox"), tag = T.media.kind === "video" ? "video" : "audio";
    if (!box) return;
    box.innerHTML = "<" + tag + ' id="xmedia" controls preload="metadata" playsinline src="' + esc(src) + '"></' + tag + ">"
      + '<div class="pbar"><button class="primary" id="xplay">' + (tag === "video" ? "▶ Video abspielen (" + esc(T.to) + ")" : "▶ Abspielen: " + esc(T.from) + " bis " + esc(T.to)) + '</button><span class="hint ppos" id="xpos"></span></div><p class="hint" id="xmsg" role="status"></p>';
    if (tag === "audio") { var hd = document.querySelector("header"); box.classList.add("sticky"); box.style.top = (hd ? hd.offsetHeight : 0) + "px"; }
    var el = document.getElementById("xmedia");
    PL = makePlayer(el, document.getElementById("xpos"));
    el.addEventListener("error", function () {
      var m = document.getElementById("xmsg");
      if (m) m.innerHTML = "Die Aufnahme lädt nicht. Prüf die Internetverbindung" + (T.media.url ? ' oder öffne sie direkt: <a href="' + esc(T.media.url) + "#t=" + mmssSecs(T.from) + '" target="_blank" rel="noopener">Datei öffnen ↗</a>' : "") + ".";
    });
    document.getElementById("xplay").addEventListener("click", function (ev) { ev.stopPropagation(); PL.play(mmssSecs(T.from), mmssSecs(T.to)); });
    each(main.querySelectorAll(".xtext, .xseek"), function (b) { b.disabled = false; });
  }
  function xMediaBox(T) {
    var box = document.getElementById("xmediabox"), m = T.media;
    if (m.url) { mountPlayer(T, m.url); return; }
    mediaGet(m.file, function (b) {
      if (!box || !document.body.contains(box)) return;
      if (b) { mountPlayer(T, blobUrl(fileKey(m.file), b)); return; }
      box.innerHTML = getFilesHtml(T);
      var inp = document.getElementById("xfile"), msg = document.getElementById("xfmsg"), want = fileKey(m.file);
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0];
        if (!f) return;
        msg.textContent = "Einen Moment …";
        function keep(files) {
          mediaPut(files, function (ok) {
            if (!document.body.contains(box)) return;
            mountPlayer(T, blobUrl(want, files[want]));
            fillOrig(T);
            var xm = document.getElementById("xmsg");
            if (xm) xm.textContent = ok ? "Gespeichert. Ab jetzt spielt die Aufnahme hier direkt." : "Die Aufnahme spielt, aber der Browser konnte sie nicht dauerhaft speichern. Beim nächsten Mal wählst du die Datei noch einmal.";
          });
        }
        if (/\.mp3$/i.test(f.name)) {
          if (fileKey(f.name) !== want) { msg.textContent = "Diese Datei passt nicht zu dieser Aufgabe. Gesucht: " + m.file + " oder die ZIP-Datei " + T.zip + "."; return; }
          var one = {}; one[want] = f; keep(one); return;
        }
        readZip(f, function (err, files) {
          if (!document.body.contains(box)) return;
          if (files && files[want]) { keep(files); return; }
          msg.textContent = err === "inflate" ? "Dein Browser kann diese ZIP-Datei nicht öffnen. Entpacke sie und wähle dann die MP3-Datei " + m.file + "." : err ? "Das ist keine ZIP-Datei, die die Seite lesen kann. Gesucht: " + T.zip + "." : "In dieser ZIP-Datei ist die Aufnahme nicht. Gesucht: " + T.zip + ".";
        });
      });
    });
  }
  function aOut(url, lab) { return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + lab + " ↗</a>"; }
  function fillOrig(T) {
    var box = document.getElementById("xorig");
    if (!box) return;
    function render(pdfUrl) {
      var L = [], P = T.pdf;
      if (P) {
        var at = function (p, lab) { return pdfUrl ? aOut(pdfUrl + "#page=" + p, lab) : lab; };
        L.push(at(P.q, "Die Aufgaben " + esc(T.onum) + " auf Seite " + P.q) + (T.otask ? ": " + esc(T.otask) : ""));
        L.push(at(P.key, "Die Lösungen auf Seite " + P.key));
        if (P.tr) L.push(at(P.tr, "Die Hörtexte zum Nachlesen auf Seite " + P.tr));
        if (!pdfUrl) L.push("Das PDF " + esc(P.name) + " ist in der ZIP-Datei. " + (T.get ? aOut(T.get, "ZIP herunterladen") + " " : "") + "Wenn du die ZIP-Datei oben wählst, öffnen sich die Seiten hier mit einem Klick.");
      }
      (T.orig || []).forEach(function (o) { L.push(aOut(o.url, esc(o.lab)) + ": die Originalaufgaben, DW zeigt dir die Lösungen"); });
      if (T.trurl) L.push(aOut(T.trurl, "Transkripte bei DW") + " unter „Extras“");
      if (T.ex) L.push(aOut(T.ex, "Die Übungen von DW zu dieser Folge"));
      if (T.ms) L.push(aOut(T.ms, "Das Manuskript zur Folge") + ": der ganze Text zum Nachlesen");
      if (T.src === "nicos" && T.url) L.push(aOut(T.url, "Die ganze Lektion bei DW") + ": dort siehst du die Folge auch als Video");
      if (T.tip) L.push(aOut(T.tip.url, esc(T.tip.lab)) + ": kurze Übungen, wie man die Aufgabe löst");
      var nic = T.src === "nicos";
      box.innerHTML = '<details class="pbox orig"><summary>' + (nic ? "Mehr von DW zu dieser Folge" : "Die Originalaufgaben (" + SRC_NAME[T.src] + ")") + '</summary><p class="hint">' + (nic ? "DW hat zu jeder Folge eigene Übungen und den Text zum Nachlesen." : "Zur gleichen Aufnahme gibt es im Original eigene Aufgaben. Mach sie zusätzlich, wenn du willst: Der Knopf oben spielt den richtigen Teil.") + "</p><ul>" + L.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></details>";
    }
    if (T.pdf && T.pdf.url) render(T.pdf.url);
    else if (T.pdf) mediaGet(T.pdf.name, function (b) { if (document.body.contains(box)) render(b ? blobUrl(fileKey(T.pdf.name), b) : null); });
    else render(null);
  }
  function xEv(it) {
    var tr = TRAPS[it.trap] ? '<div class="trap">Falle: ' + esc(TRAPS[it.trap]) + "</div>" : "";
    var w = (it.w || []).length ? '<div class="hw">' + it.w.map(function (x) { return "<b>" + esc(x[0]) + "</b> = " + esc(x[1]); }).join(" · ") + "</div>" : "";
    return '<div class="ev"><button class="small xseek" data-at="' + esc(it.at) + '"' + (it.t ? ' data-t="' + it.t + '"' : "") + (PL ? "" : " disabled") + ">▶ ab " + esc(it.at) + "</button> „" + esc(String(it.ev).replace(/^„|“$/g, "")) + "“</div>" + '<div class="why">' + esc(it.why) + "</div>" + tr + w;
  }
  function xSeek(T, b) {
    if (!PL) return;
    var at = mmssSecs(b.getAttribute("data-at")), t = +b.getAttribute("data-t") || 0, w = t ? textWin(T, t) : null, end = w ? w[1] : mmssSecs(T.to);
    PL.play(Math.max(mmssSecs(T.from), at - 2), Math.min(end, at + 25));
    var box = document.getElementById("xmediabox");
    if (box && T.media.kind === "video" && box.getBoundingClientRect().bottom < 60) box.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function showXHoeren(T) {
    var prev = state.hres[T.id], multi = !!(T.texts && T.texts.length), lastG = null;
    var h = '<article class="hz xz">' + backLink();
    h += "<h2>Hören · " + esc(T.set) + '</h2><div class="sub">' + esc(T.part) + (T.title ? " · " + esc(T.title) : "") + " · etwa " + T.min + " Minuten</div>";
    h += '<div class="task"><p><b>' + esc(T.task) + "</b> " + esc(T.intro || "") + "</p></div>";
    h += '<p class="howto">' + xHowto(T) + "</p>";
    h += '<div id="xmediabox" class="player"><p class="hint">Die Aufnahme lädt …</p></div>';
    h += '<section class="quiz" id="hq"><h3>Richtig oder falsch?</h3><p class="hint">' + EXAM_HINT + " Das Wichtige steht oft am Satzende.</p>" + lastHtml(prev && prev.r, T.items.length);
    T.items.forEach(function (it, k) {
      if (multi && it.t !== lastG) { h += '<h4 class="htext">Text ' + it.t + ' <button class="small xtext" data-t="' + it.t + '" disabled>▶ Text ' + it.t + "</button></h4>"; lastG = it.t; }
      h += '<div class="qq rq" data-k="' + k + '"><div class="qt"><b>' + (k + 1) + ".</b> " + esc(it.s) + '</div><div class="rfb"><button class="opt" data-rf="1">richtig</button><button class="opt" data-rf="0">falsch</button></div><div class="fb"></div></div>';
    });
    h += '<div class="score"></div></section>' + checkBar("hcheck") + '<div id="xorig"></div>' + hoerenList(T.id) + "</article>";
    main.innerHTML = h;
    wireBack(); wireHList();
    PL = null;
    xMediaBox(T);
    fillOrig(T);
    each(main.querySelectorAll(".xtext"), function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); var w = textWin(T, +b.getAttribute("data-t")); if (PL && w) PL.play(w[0], w[1]); }); });
    examQuiz(T.id, [{ sec: document.getElementById("hq"), kind: "rf", items: T.items, lab: "" }], document.getElementById("hcheck"), function (res) {
      state.hres[T.id] = { r: res[0], d: todayStr() };
      taskFinished("h", T.id, [tagOfH(T.id)]);
      each(main.querySelectorAll(".xseek"), function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); xSeek(T, b); }); });
      addNextBar(main.querySelector(".checkbar"));
    }, { ev: xEv, again: function () { showHoeren(T.id); } });
    window.scrollTo(0, 0);
  }

  var LV_NAME = { lv1: "Leseverstehen Teil 1", lv2: "Leseverstehen Teil 2", lv3: "Leseverstehen Teil 3" };
  var LV_TASK = {
    lv1: "Lesen Sie die Überschriften a bis j und die Texte 1 bis 5. Finden Sie für jeden Text die passende Überschrift. Sie können jede Überschrift nur einmal benutzen.",
    lv2: "Lesen Sie den Text und die Aufgaben 6 bis 10. Welche Lösung (a, b oder c) ist jeweils richtig?",
    lv3: "Lesen Sie die Situationen 11 bis 20 und die Anzeigen a bis l. Finden Sie für jede Situation die passende Anzeige. Sie können jede Anzeige nur einmal benutzen. Wenn keine Anzeige passt, wählen Sie x."
  };
  function lvById(id) { return (DATA.lv || {})[id] || null; }
  function evMarks(p, items) {
    var hits = [];
    items.forEach(function (q, k) { var i = q.ev ? p.indexOf(q.ev) : -1; if (i >= 0 && !hits.some(function (x) { return i < x.e && i + q.ev.length > x.s; })) hits.push({ s: i, e: i + q.ev.length, k: k }); });
    hits.sort(function (a, b) { return a.s - b.s; });
    var out = "", at = 0;
    hits.forEach(function (x) { out += esc(p.slice(at, x.s)) + '<span class="evs" id="ev' + x.k + '">' + esc(p.slice(x.s, x.e)) + "</span>"; at = x.e; });
    return out + esc(p.slice(at));
  }
  function pickNames(sec) {
    each(sec.querySelectorAll(".qq.mq"), function (box) {
      var d = document.createElement("div");
      d.className = "pickname hint";
      box.insertBefore(d, box.querySelector(".fb"));
      each(box.querySelectorAll(".opt.let"), function (b) { b.addEventListener("click", function () { if (!b.classList.contains("locked")) d.textContent = b.getAttribute("data-l") + ") " + (b.getAttribute("title") || ""); }); });
    });
  }
  function flashEl(el) {
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("flash");
    setTimeout(function () { el.classList.remove("flash"); }, 2600);
  }
  function moreHtml(id) {
    var R = ((DATA.rlx || {})[id] || []).map(rlById).filter(Boolean);
    if (!R.length) return "";
    return '<div class="more pbox"><b>Mehr üben:</b> ' + (R.length === 1 ? "eine Originalaufgabe" : "Originalaufgaben") + " vom gleichen Typ. " + R.map(function (r) { var d = state.rres[r.id]; return '<a href="#" class="toRL" data-r="' + r.id + '">' + esc(r.set) + " · " + esc(r.part) + " ›</a>" + (d ? ' <span class="meta">✓</span>' : ""); }).join(" ") + "</div>";
  }
  function wireMore() { each(main.querySelectorAll(".toRL"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showReadTask(a.getAttribute("data-r")); }); }); }
  function letBtns(n, titles, x) {
    var h = "";
    for (var j = 0; j < n; j++) h += '<button class="opt let" data-l="' + LETTERS.charAt(j) + '" title="' + esc(titles[j]) + '">' + LETTERS.charAt(j) + "</button>";
    return h + (x ? '<button class="opt let" data-l="x" title="keine Anzeige passt">x</button>' : "");
  }
  function showLV(V) {
    var k = V.kind, prev = state.rres[V.id], items, kind, paras = [];
    var h = '<article class="lvz">' + backLink() + "<h2>Lesen · " + LV_NAME[k] + '</h2><div class="sub">' + esc(V.title) + " · " + esc(V.theme) + " · etwa " + (k === "lv2" ? 20 : 15) + " Minuten</div>";
    h += '<div class="task"><p>' + LV_TASK[k] + "</p></div>";
    if (k === "lv1") {
      h += '<ul class="heads lvheads">' + V.heads.map(function (x, i) { return "<li><b>" + LETTERS.charAt(i) + ")</b> " + esc(x) + "</li>"; }).join("") + "</ul>";
      h += '<section class="quiz" id="lvq"><h3>Welche Überschrift passt?</h3><p class="hint">' + EXAM_HINT + " Fünf Überschriften bleiben übrig.</p>" + lastHtml(prev && prev.r, V.texts.length);
      V.texts.forEach(function (t, i) { h += '<div class="qq mq" data-k="' + i + '"><div class="qt lvtext"><b>Text ' + (i + 1) + ".</b> " + esc(t.text) + '</div><div class="lets">' + letBtns(V.heads.length, V.heads) + '</div><div class="fb"></div></div>'; });
      items = V.texts.map(function (t) { return { a: LETTERS.charAt(t.a), w: V.heads[t.a], why: t.why }; });
      kind = "match";
    } else if (k === "lv2") {
      paras = V.text.split(/\n\s*\n/);
      h += '<div class="sbtext lvart"><h3>' + esc(V.title) + "</h3>" + paras.map(function (p) { return "<p>" + evMarks(p, V.items) + "</p>"; }).join("") + "</div>";
      h += '<section class="quiz" id="lvq"><h3>Welche Lösung passt?</h3><p class="hint">' + EXAM_HINT + "</p>" + lastHtml(prev && prev.r, V.items.length);
      V.items.forEach(function (q, i) { h += '<div class="qq" data-k="' + i + '"><div class="qt"><b>' + (i + 6) + ".</b> " + esc(q.q) + '</div><div class="opts">' + q.o.map(function (o, j) { return '<button class="opt" data-j="' + j + '"><b>' + "abc".charAt(j) + ')</b> <span class="ot">' + esc(o) + "</span></button>"; }).join("") + '</div><div class="fb"></div></div>'; });
      items = V.items.map(function (q, i) { return { a: q.a, o: q.o.map(function (o) { return [o]; }), why: q.why, ev: q.ev, k: i }; });
      kind = "abc";
    } else {
      h += '<div class="ads">' + V.ads.map(function (a, i) { return '<div class="ad" id="ad-' + LETTERS.charAt(i) + '"><b>' + LETTERS.charAt(i) + ") " + esc(a.t) + "</b><div>" + esc(a.text) + "</div></div>"; }).join("") + "</div>";
      h += '<section class="quiz" id="lvq"><h3>Welche Anzeige passt?</h3><p class="hint">' + EXAM_HINT + " Prüfe alle Details: Tag, Uhrzeit, Preis, Ort, Alter.</p>" + lastHtml(prev && prev.r, V.items.length);
      V.items.forEach(function (s, i) { h += '<div class="qq mq" data-k="' + i + '"><div class="qt"><b>' + (i + 11) + ".</b> " + esc(s.s) + '</div><div class="lets">' + letBtns(V.ads.length, V.ads.map(function (a) { return a.t; }), true) + '</div><div class="fb"></div></div>'; });
      items = V.items.map(function (s) { return { a: s.a < 0 ? "x" : LETTERS.charAt(s.a), w: s.a < 0 ? "" : V.ads[s.a].t, why: s.why }; });
      kind = "match";
    }
    h += '<div class="score"></div></section>' + checkBar("lvcheck") + moreHtml(V.id) + "</article>";
    main.innerHTML = h;
    wireBack(); wireMore();
    pickNames(document.getElementById("lvq"));
    examQuiz(V.id, [{ sec: document.getElementById("lvq"), kind: kind, items: items, lab: "" }], document.getElementById("lvcheck"), function (r) {
      state.rres[V.id] = { r: r[0], d: todayStr() };
      taskFinished("l", V.id, [tagOfX(V.id)]);
      each(main.querySelectorAll(".showev, .showad"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); flashEl(document.getElementById(a.getAttribute("data-to"))); }); });
      addNextBar(main.querySelector(".checkbar"));
    }, { ev: function (it) {
      var link = it.ev ? '<a class="showev" href="#" data-to="ev' + it.k + '">Stelle im Text zeigen</a>' : k === "lv3" && it.a !== "x" ? '<a class="showad" href="#" data-to="ad-' + it.a + '">Anzeige ' + it.a + " zeigen</a>" : "";
      return (it.ev ? '<div class="ev">„' + esc(it.ev) + "“</div>" : "") + '<div class="why">' + (it.w ? "<b>" + esc(it.a + ") " + it.w) + "</b>: " : "") + esc(it.why) + "</div>" + link;
    }, again: function () { showReadTask(V.id); } });
    window.scrollTo(0, 0);
  }

  var GR_GROUPS = ["Satzbau", "Verben", "Nomen und Pronomen", "Adjektive und Adverbien", "Präpositionen", "Wörter und Zahlen", "Schreiben"];
  function grList() { return DATA.gram || []; }
  function grById(id) { var G = grList(); for (var i = 0; i < G.length; i++) if (G[i].id === id) return G[i]; return null; }
  function grRes(id) { return (state.gram || {})[id]; }
  function grLink(T) {
    var r = grRes(T.id);
    return '<li><a href="#" class="toGr" data-g="' + esc(T.id) + '">' + esc(T.title) + '</a> <span class="lvl lvl-' + esc(T.level) + '">' + esc(T.level) + "</span>" + (r && r.r ? ' <span class="meta">✓ ' + total(r.r) + "/" + r.r.length + "</span>" : "") + "</li>";
  }
  function wireGr() {
    each(main.querySelectorAll(".toGr"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showGrammar(a.getAttribute("data-g")); }); });
    each(main.querySelectorAll(".toSyn"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showSyntax(); }); });
    each(main.querySelectorAll(".toGrIdx"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showGrammar(); }); });
  }
  function showGrammar(id) {
    var T = id ? grById(id) : null;
    setRoute("#/grammatik" + (T ? "/" + T.id : ""));
    current = null; hideCard(); setNav("bSyn");
    if (T) { showGrTopic(T); return; }
    var G = grList(), done = G.filter(function (t) { return grRes(t.id); }).length;
    var h = '<article class="gram"><h2>Grammatik</h2><p class="hint">Die ganze Grammatik bis B1 für die telc-Prüfung. Jedes Thema hat die Regel, Tabellen, Beispiele, typische Fehler, einen Tipp für die Prüfung und einen kurzen Test mit 6 Aufgaben wie in den Sprachbausteinen.' + (G.length ? " " + done + " von " + G.length + " Themen getestet." : "") + "</p>";
    h += '<input id="grq" type="search" placeholder="Thema suchen, zum Beispiel Perfekt, weil, Dativ …" aria-label="Thema suchen"><div id="grlist">';
    GR_GROUPS.forEach(function (g) {
      var items = G.filter(function (t) { return t.group === g; });
      if (!items.length && g !== "Satzbau") return;
      h += '<section class="grgroup" data-group="' + esc(g) + '"><h3>' + esc(g) + '</h3><ul class="grtopics">' + items.map(grLink).join("");
      if (g === "Satzbau") h += '<li><a href="#" class="toSyn">Konnektoren-Liste mit Beispielen und Übung (20 Lücken)</a> <span class="lvl lvl-B1">B1</span></li>';
      h += "</ul></section>";
    });
    h += "</div></article>";
    main.innerHTML = h;
    wireGr();
    var q = document.getElementById("grq");
    q.addEventListener("input", function () {
      var t = q.value.trim().toLowerCase();
      each(main.querySelectorAll(".grtopics li"), function (li) {
        var a = li.querySelector("a"), T = a.getAttribute("data-g") ? grById(a.getAttribute("data-g")) : null;
        var hay = (a.textContent + " " + (T ? T.summary + " " + T.sections.map(function (s) { return s.h + " " + (s.p || []).join(" ") + " " + ((s.table || {}).rows || []).map(function (r) { return r.join(" "); }).join(" "); }).join(" ") : "Konnektoren weil deshalb obwohl trotzdem denn Verbposition")).toLowerCase();
        li.style.display = !t || hay.indexOf(t) >= 0 ? "" : "none";
      });
      each(main.querySelectorAll(".grgroup"), function (s) { s.style.display = [].some.call(s.querySelectorAll("li"), function (li) { return li.style.display !== "none"; }) ? "" : "none"; });
    });
    window.scrollTo(0, 0);
  }
  function grTable(tb) {
    return '<div class="gtwrap"><table class="gt"><tr>' + tb.head.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>" + tb.rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div>";
  }
  function showGrTopic(T) {
    var G = grList(), i = G.indexOf(T), prev = state.gram && state.gram[T.id];
    var h = '<article class="gram gtopic"><div class="dayback"><a href="#" class="toGrIdx">← Grammatik</a></div><h2>' + esc(T.title) + '</h2><div class="sub">' + esc(T.group) + ' · <span class="lvl lvl-' + esc(T.level) + '">' + esc(T.level) + "</span></div>";
    h += '<p class="gsum">' + esc(T.summary) + "</p>";
    T.sections.forEach(function (s) {
      h += '<section class="gsec"><h3>' + esc(s.h) + "</h3>" + (s.p || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") + (s.table ? grTable(s.table) : "") + ((s.ex || []).length ? '<ul class="gex">' + s.ex.map(function (e) { return "<li><b>" + esc(e[0]) + '</b><span class="en">' + esc(e[1]) + "</span></li>"; }).join("") + "</ul>" : "") + "</section>";
    });
    if ((T.mistakes || []).length) h += '<section class="gsec"><h3>Typische Fehler</h3><ul class="gmis">' + T.mistakes.map(function (m) { return '<li><span class="gno">✗ ' + esc(m[0]) + '</span><span class="gyes">✓ ' + esc(m[1]) + '</span><span class="gnote">' + esc(m[2]) + "</span></li>"; }).join("") + "</ul></section>";
    if (T.exam) h += '<div class="pbox gexam"><b>In der Prüfung:</b> ' + esc(T.exam) + "</div>";
    h += '<section class="quiz" id="grq"><h3>Kurz testen</h3><p class="hint">' + EXAM_HINT + "</p>" + lastHtml(prev && prev.r, T.items.length);
    T.items.forEach(function (it, k) {
      h += '<div class="qq" data-k="' + k + '"><div class="qt"><b>' + (k + 1) + ".</b> " + esc(it.q).replace("___", '<span class="gap">…</span>') + '</div><div class="opts">' + it.o.map(function (o, j) { return '<button class="opt" data-j="' + j + '"><b>' + "abc".charAt(j) + ')</b> <span class="ot">' + esc(o) + "</span></button>"; }).join("") + '</div><div class="fb"></div></div>';
    });
    h += '<div class="score"></div></section>' + checkBar("grcheck");
    h += '<div class="daynav grnav">' + (i > 0 ? '<button class="small toGr" data-g="' + esc(G[i - 1].id) + '">‹ ' + esc(G[i - 1].title) + "</button>" : "<span></span>") + '<a href="#" class="toGrIdx">Alle Themen</a>' + (i >= 0 && i < G.length - 1 ? '<button class="small toGr" data-g="' + esc(G[i + 1].id) + '">' + esc(G[i + 1].title) + " ›</button>" : "<span></span>") + "</div></article>";
    main.innerHTML = h;
    wireGr();
    var items = T.items.map(function (it) { return { a: it.a, o: it.o.map(function (o) { return [o]; }), why: it.why }; });
    examQuiz(T.id, [{ sec: document.getElementById("grq"), kind: "abc", items: items, lab: "" }], document.getElementById("grcheck"), function (r) {
      if (!state.gram) state.gram = {};
      state.gram[T.id] = { r: r[0], d: todayStr() };
      save();
      each(main.querySelectorAll("#grq .qq"), function (box) { var it = T.items[+box.getAttribute("data-k")], g = box.querySelector(".gap"); if (g && it) { g.textContent = it.o[it.a]; g.classList.add("filled"); } });
    }, { ev: function (it) { return '<div class="why">' + esc(it.why) + "</div>"; }, again: function () { showGrammar(T.id); } });
    window.scrollTo(0, 0);
  }

  function mailById(id) { var M = DATA.mail || []; for (var i = 0; i < M.length; i++) if (M[i].id === id) return M[i]; return null; }
  function mailNext(kind) { var M = DATA.mail || []; for (var i = 0; i < M.length; i++) { var x = state.mails[M[i].id]; if ((!kind || M[i].kind === kind) && !(x && x.done)) return M[i]; } return null; }
  function mailTask(M) {
    return "Aufgabe (" + (M.kind === "full" ? "telc Deutsch B1, Schreiben, 30 Minuten" : "Mini-Übung, 10 Minuten") + ")\n" + M.from + ":\n„" + M.mail.replace(/^„|“$/g, "") + "“\n"
      + (M.kind === "full" ? "Antworten Sie auf die E-Mail. Schreiben Sie etwas zu allen vier Punkten. Überlegen Sie sich vor dem Schreiben eine passende Reihenfolge der Punkte, eine passende Anrede, Einleitung und einen passenden Schluss." : "Schreiben Sie eine kurze E-Mail (3 bis 5 Sätze).")
      + " Register: " + (M.reg === "du" ? "du (informell)" : "Sie") + ".\n" + M.points.map(function (p) { return "- " + p; }).join("\n");
  }
  function graderPrompt(M, text, flag) {
    var G = DATA.grader || {}, g = (M.kind === "full" ? G.full : G.mini) || "";
    var focus = (M.focus || []).length ? "\n\nCheck these typical B1 errors for this task in particular:\n" + M.focus.map(function (f) { return "- " + f; }).join("\n") : "";
    return g.replace("{{FLAG}}", flag ? G.flag || "" : "") + focus + "\n---\n" + mailTask(M) + "\n---\nMeine E-Mail:\n\n" + text.trim() + "\n";
  }
  function copyText(text, done) {
    var ok = false, ta = document.createElement("textarea");
    function onCopy(e) { if (e.clipboardData) { e.clipboardData.setData("text/plain", text); e.preventDefault(); ok = true; } }
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "absolute"; ta.style.left = "-9999px"; ta.style.top = window.scrollY + "px";
    document.body.appendChild(ta); ta.select();
    document.addEventListener("copy", onCopy, true);
    try { document.execCommand("copy"); } catch (e) {}
    document.removeEventListener("copy", onCopy, true);
    ta.remove();
    if (ok || !(navigator.clipboard && navigator.clipboard.writeText)) return done(ok);
    try { navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
  }
  function wordCount(t) { var m = t.match(/[A-Za-zÄÖÜäöüß]+/g); return m ? m.length : 0; }
  var mailTimer = null, MIN_WORDS = 15;
  var CHECKS = ["Ein Register bis zur letzten Zeile (du: kein höfliches Sie, Ihnen, Ihr. Sie: kein du, dir, dein).", "Nach weil, dass, wenn, ob steht das konjugierte Verb am Ende.", "Im Hauptsatz: Modalverb … Infinitiv am Ende, haben oder sein … Partizip am Ende.", "Jeder Punkt der Aufgabe hat mindestens einen Satz.", "Die meisten Sätze beginnen nicht mit „Ich“ oder „Wir“ (besser: Leider, Am Samstag, Deshalb …).", "Anrede mit Komma, danach klein weiter. Gruß ohne Komma (Viele Grüße)."];
  function showMail(id) {
    var M = (id && mailById(id)) || tagItem(heuteTag(), "s") || mailNext(), h;
    ctxTag = M ? tagOfS(M.id) : 0;
    h = '<article class="mz">' + backLink();
    setRoute("#/schreiben" + (M ? "/" + M.id : ""));
    current = null; hideCard(); setNav("bDay");
    if (mailTimer) { clearInterval(mailTimer); mailTimer = null; }
    if (!M) { main.innerHTML = h + '<h2>Schreiben</h2><p class="hint">' + ((DATA.mail || []).length ? "Du hast alle E-Mail-Aufgaben geschrieben. Schreib sie nach ein paar Wochen noch einmal und vergleiche." : "Noch keine E-Mail-Aufgaben in dieser Version.") + "</p></article>"; wireBack(); return; }
    var full = M.kind === "full", mins = full ? 30 : 10, saved = state.mails[M.id] || {};
    h += "<h2>Schreiben · " + (full ? "Prüfungs-E-Mail" : "Mini-E-Mail") + '</h2><div class="sub">' + esc(M.theme) + " · " + (M.reg === "du" ? "informell (du)" : "Sie") + " · " + mins + " Minuten" + (saved.done ? " · ✓ geschrieben" : "") + "</div>";
    h += '<div class="task"><div class="from">' + esc(M.from) + ':</div><blockquote>' + esc(M.mail).replace(/\n/g, "<br>") + "</blockquote><p>"
      + (full ? "Antworten Sie auf die E-Mail. Schreiben Sie etwas zu allen vier Punkten. Überlegen Sie sich vor dem Schreiben eine passende Reihenfolge der Punkte, eine passende Anrede, Einleitung und einen passenden Schluss." : "Schreiben Sie eine kurze E-Mail (3 bis 5 Sätze).")
      + "</p><ul>" + M.points.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></div>";
    if (full && !saved.done && ctxTag) h += '<p class="hint">Heute keine Zeit für 30 Minuten? Lass die E-Mail aus. Sie bleibt bei Tag ' + ctxTag + " offen, und du schreibst sie, wenn du Zeit hast.</p>";
    h += '<textarea id="mtext" rows="' + (full ? 14 : 8) + '" spellcheck="false" placeholder="' + (M.reg === "du" ? "Liebe … / Lieber … / Hallo …," : "Liebe Frau … / Sehr geehrte Damen und Herren,") + '">' + esc(saved.t || "") + "</textarea>";
    h += '<div class="mrow"><span class="hint" id="mcount"></span><button class="small" id="tStart">Timer (' + mins + " Min)</button> <span id=\"tLeft\" class=\"hint\"></span></div>";
    h += '<details class="selfcheck"><summary>Checkliste vor dem Feedback</summary><ul>' + CHECKS.map(function (x) { return '<li><label><input type="checkbox"> ' + esc(x) + "</label></li>"; }).join("") + "</ul></details>";
    h += '<div class="fbox"><div class="fhead">Feedback</div><label class="hint"><input type="checkbox" id="flagFirst"> Erst nur die Fehler markieren lassen, ich verbessere selbst</label>'
      + '<div class="fbtns"><button id="toClaude">Feedback mit Claude</button><button id="toGpt">Feedback mit ChatGPT</button></div>'
      + '<div class="cmsg" id="cmsg" role="status"></div>'
      + '<p class="hint">Ab ' + MIN_WORDS + ' Wörtern kopieren die Knöpfe deine E-Mail mit der Aufgabe und einer Korrektur-Anleitung nach den telc-Kriterien. Im neuen Tab einfügen (Strg+V, am Mac Cmd+V) und abschicken. <a href="#" id="mDone">Fertig ohne Feedback</a></p>'
      + '<details class="pbox" id="pboxWrap"><summary>Einfügen klappt nicht?</summary><p class="hint">Du brauchst ein eigenes Konto bei Claude oder ChatGPT. Wenn das Einfügen nicht klappt, kopiere den Text hier unten selbst.</p><p><button class="small" id="copyOnly">Nur kopieren</button></p><textarea id="pbox" rows="8" readonly></textarea></details></div>';
    h += '<div id="mtraps">' + (saved.done ? trapsHtml(M) : "") + "</div>";
    h += mailList(M.id) + "</article>";
    main.innerHTML = h;
    wireBack();
    var ta = document.getElementById("mtext"), cnt = document.getElementById("mcount"), cmsg = document.getElementById("cmsg");
    function note(text, warn) { cmsg.textContent = text; cmsg.className = "cmsg" + (warn ? " warn" : ""); }
    function upd() { var n = wordCount(ta.value); cnt.textContent = n + (n === 1 ? " Wort" : " Wörter") + " (Richtwert: " + (full ? "100 bis 120" : "40 bis 60") + ")"; }
    ta.addEventListener("input", function () { var s = state.mails[M.id] || {}; s.t = ta.value; state.mails[M.id] = s; save(); upd(); if (cmsg.classList.contains("warn") && wordCount(ta.value) >= MIN_WORDS) note("", false); });
    upd();
    document.getElementById("tStart").addEventListener("click", function (ev) {
      ev.stopPropagation();
      var end = Date.now() + mins * 60000, left = document.getElementById("tLeft");
      if (mailTimer) clearInterval(mailTimer);
      mailTimer = setInterval(function () {
        var s = Math.max(0, Math.round((end - Date.now()) / 1000));
        if (!document.getElementById("tLeft")) { clearInterval(mailTimer); mailTimer = null; return; }
        left.textContent = s ? "Noch " + Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2) : "Die Zeit ist um. Schreib den Satz zu Ende und geh die Checkliste durch.";
        if (!s) { clearInterval(mailTimer); mailTimer = null; }
      }, 1000);
      left.textContent = "Noch " + mins + ":00";
    });
    function finish() {
      var s = state.mails[M.id] || {}; s.t = ta.value; s.done = true; s.d = todayStr(); state.mails[M.id] = s;
      taskFinished("s", M.id, [tagOfS(M.id)]);
      document.getElementById("mtraps").innerHTML = trapsHtml(M);
      if (!main.querySelector(".nextbar")) addNextBar(document.getElementById("mtraps"));
    }
    function tooShort() {
      var n = wordCount(ta.value);
      if (n >= MIN_WORDS) return false;
      note(n ? "Noch zu kurz: erst " + n + (n === 1 ? " Wort" : " Wörter") + ". Schreib mindestens " + MIN_WORDS + " Wörter." : "Schreib zuerst deine E-Mail (mindestens " + MIN_WORDS + " Wörter).", true);
      return true;
    }
    function send(site) {
      if (tooShort()) return;
      var text = graderPrompt(M, ta.value, document.getElementById("flagFirst").checked);
      document.getElementById("pbox").value = text;
      copyText(text, function (ok) {
        if (!document.body.contains(cmsg)) return;
        note(ok ? (site ? "Kopiert. Füge den Text im neuen Tab ein und schick ihn ab." : "Kopiert.") : "Kopieren hat nicht geklappt. Öffne „Einfügen klappt nicht?“ und kopiere den Text dort.", !ok);
        if (!ok) document.getElementById("pboxWrap").open = true;
      });
      if (site) window.open(site === "claude" ? "https://claude.ai/new" : "https://chatgpt.com/", "_blank", "noopener");
      finish();
    }
    document.getElementById("toClaude").addEventListener("click", function (ev) { ev.stopPropagation(); send("claude"); });
    document.getElementById("toGpt").addEventListener("click", function (ev) { ev.stopPropagation(); send("gpt"); });
    document.getElementById("copyOnly").addEventListener("click", function (ev) { ev.stopPropagation(); send(null); });
    document.getElementById("mDone").addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); if (tooShort()) return; finish(); note("Erledigt. Gut gemacht!", false); });
    wireMList();
    window.scrollTo(0, 0);
  }
  function trapsHtml(M) {
    if (!(M.focus || []).length) return "";
    return '<details class="selfcheck" open><summary>Typische Fallen bei dieser Aufgabe</summary><ul>' + M.focus.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul><p class="hint">Vergleiche mit deiner E-Mail. Das Feedback von Claude oder ChatGPT achtet auch darauf.</p></details>';
  }
  function mailList(cur) {
    var M = DATA.mail || [], done = M.filter(function (x) { return (state.mails[x.id] || {}).done; });
    if (!done.length) return "";
    return '<details class="hlist"><summary>Deine E-Mails (' + done.length + ")</summary><ul>" + done.map(function (x) {
      var s = state.mails[x.id];
      return '<li><a href="#" data-m="' + x.id + '"' + (x.id === cur ? ' class="cur"' : "") + ">" + esc(x.theme) + " (" + esc(x.reg) + ", " + (x.kind === "full" ? "Prüfung" : "mini") + ")</a> <span class=\"meta\">" + esc((s.d || "").split("-").reverse().join(".")) + " · " + wordCount(s.t || "") + " Wörter</span></li>";
    }).join("") + "</ul></details>";
  }
  function wireMList() { each(main.querySelectorAll(".hlist a[data-m]"), function (a) { a.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showMail(a.getAttribute("data-m")); }); }); }

  function partLabel(n, part) {
    var Q = DATA.pq[n];
    if (part === "A") return "Teil A: Artikel mit 5 Fragen";
    var B = Q && Q[1];
    return "Teil B: " + (!B ? "" : B.t === "rf" ? "Meinungen oder Interview, richtig/falsch" : B.kind === "headlines" ? "Kurznachrichten und Überschriften" : "Anzeigen und Situationen");
  }
  function taskInfo(t, k) {
    if (t === "w") {
      var tw = tagWords(k) || [], open = tw.filter(function (id) { return !learned(id); });
      var names = tw.slice(0, 3).map(function (id) { return (cardInfo(id) || {}).head || id; }).join(", ") + (tw.length > 3 ? " …" : "");
      if (k === heuteTag()) {
        var L = plan().log[todayStr()] || {}, wp = wordsPlan(k);
        if (L.wd && !open.length) return "Heute: " + (L.wd.r || 0) + " wiederholt, " + (L.wd.n || 0) + " neue";
        return (wp.dueAll ? wp.dueAll + " zum Wiederholen" : "nichts zum Wiederholen") + " · " + (open.length ? open.length + " neue: " + names : "neue Wörter gelernt");
      }
      return !tw.length ? "" : open.length ? open.length + " von " + tw.length + " neuen Wörtern offen: " + names : "Alle " + tw.length + " neuen Wörter gelernt: " + names;
    }
    var x = tagItem(k, t);
    if (t === "h") {
      var r = state.hres[x.id];
      if (isLinked(x)) return x.set + ": " + x.part + (Array.isArray(x.items) ? " · " + x.items.length + " Aussagen" : "") + (r && r.r ? " · " + total(r.r) + "/" + r.r.length : r && r.s != null && r.n ? " · " + r.s + "/" + r.n : "");
      return hTitle(x) + ": " + x.title + " · " + x.items.length + " Aussagen" + (r && r.r ? " · " + total(r.r) + "/" + r.r.length : "");
    }
    if (t === "l") {
      var q = x.t ? state.rres[x.id] : null;
      if (x.t === "sb") { var S = sbById(x.id); return "Sprachbausteine Teil " + (S.kind === "sb1" ? 1 : 2) + ": " + S.title + (q && q.r ? " · " + total(q.r) + "/" + q.r.length : ""); }
      if (x.t === "lv") { var V = lvById(x.id); return LV_NAME[V.kind] + ": " + V.title + (q && q.r ? " · " + total(q.r) + "/" + q.r.length : ""); }
      if (x.t === "rl") { var R = rlById(x.id); return R.set + ": " + R.part + (q && q.s != null && q.n ? " · " + q.s + "/" + q.n : ""); }
      return x.n + " " + DATA.stories[byNum(x.n)].t + " · Prüfung " + partLabel(x.n, x.part);
    }
    return (x.kind === "full" ? "Prüfungs-E-Mail" : "Mini-E-Mail") + " (" + x.reg + "): " + x.theme;
  }
  function daySummary(k) {
    var ts = DAY_SIZES[plan().size].t.filter(function (t) { return t === "w" || tagItem(k, t); }), done = ts.filter(function (t) { return rowDone(t, k); }).length;
    return done >= ts.length ? "Heute alles geschafft ✓" : done + " von " + ts.length + (ts.length === 1 ? " Aufgabe" : " Aufgaben") + " erledigt";
  }
  function tracker(k) {
    var cur = heuteTag(), last = Math.max(tagData().last, cur + 6), cols = Math.ceil(last / 7);
    var h = '<section class="tracker"><h3>Deine Tage</h3><div class="tscroll"><div class="tgrid">';
    for (var c = 0; c < cols; c++) {
      h += '<div class="tcol">';
      for (var r = 0; r < 7; r++) {
        var j = c * 7 + r + 1;
        if (j > last) { h += '<span class="tcell none"></span>'; continue; }
        var st = tagStat(j), lv = !st.d ? 0 : st.d >= st.n ? 3 : 3 * st.d <= st.n ? 1 : 2, lab = "Tag " + j + ": " + st.d + " von " + st.n + " erledigt";
        h += '<button class="tcell l' + lv + (j === cur ? " cur" : "") + (j === k && j !== cur ? " sel" : "") + (j > cur && !st.d ? " fut" : "") + '" data-k="' + j + '" title="' + lab + '" aria-label="' + lab + '">' + j + "</button>";
      }
      h += "</div>";
    }
    var nb = openBefore(cur), fb = firstOpenBefore(cur);
    h += '</div></div><div class="tlegend">offen <span class="tcell l0"></span><span class="tcell l1"></span><span class="tcell l2"></span><span class="tcell l3"></span> alles gemacht <span class="tcell l0 cur"></span> heute</div>';
    h += '<p class="hint">' + (nb ? "Offen aus früheren Tagen: " + nb + (nb === 1 ? " Aufgabe" : " Aufgaben") + '. <a href="#" class="toTag" data-k="' + fb + '">Erster offener Tag: Tag ' + fb + " ›</a>" : "Ein Quadrat pro Tag. Tippe auf einen Tag, um ihn zu öffnen: zum Nachholen oder um schon weiterzumachen.") + "</p>";
    return h + "</section>";
  }
  function dayNav(k) {
    var cur = heuteTag(), max = Math.max(tagData().last, cur) + 28;
    return '<div class="daynav">' + (k > 1 ? '<button class="small toTag" data-k="' + (k - 1) + '">‹ Tag ' + (k - 1) + "</button>" : "<span></span>")
      + (k !== cur ? '<a href="#" class="toDay">Heute: Tag ' + cur + "</a>" : "")
      + (k < max ? '<button class="small toTag" data-k="' + (k + 1) + '">Tag ' + (k + 1) + " ›</button>" : "<span></span>") + "</div>";
  }
  function showDay() { showTagView(heuteTag(), true); }
  function showTag(k) {
    k = Math.max(1, Math.floor(+k) || 1);
    if (k === heuteTag()) showDay(); else showTagView(k, false);
  }
  function showTagView(k, today) {
    setRoute(today ? "#/heute" : "#/tag/" + k);
    current = null; hideCard(); fromDay = false; sess = null; ctxTag = 0; setNav("bDay");
    setWordStart(heuteTag());
    var p = plan(), size = DAY_SIZES[p.size], cur = heuteTag(), st = tagStat(k), D = tagData(), h = '<article class="day">';
    if (today && !state.welcomed) h += '<div class="welcome line"><b>Neu hier?</b> <a href="#" id="openHelp">Kurze Anleitung (Englisch) ›</a> <button class="small" id="hideWelcome">Ausblenden</button></div>';
    var sub = today ? new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) + " · " + daySummary(k)
      : !st.n ? "Für diesen Tag gibt es keine Aufgaben." : st.d === st.n ? "✓ Alles gemacht" : (k < cur ? "Nachholen: " : "Vorschau: ") + (st.n - st.d) + " von " + st.n + (st.n === 1 ? " Aufgabe" : " Aufgaben") + " offen";
    h += "<h2>" + (today ? "Heute · Tag " + k : "Tag " + k) + "</h2>" + dayNav(k) + '<div class="sub">' + esc(sub) + "</div>";
    if (today) h += '<div class="sizes"><span class="lbl">Wie viel Zeit hast du heute?</span>' + DAY_SIZES.map(function (z, i) { return '<button class="small' + (i === p.size ? " on" : "") + '" data-size="' + i + '" title="' + esc(z.tip) + '" aria-pressed="' + (i === p.size) + '">' + z.lab + "</button>"; }).join("") + "</div>";
    h += nextBar(true, k) + '<ul class="tasks">';
    ["w", "h", "l", "s"].filter(function (t) { return hasTask(t, k); }).forEach(function (t, i) {
      var inPlan = !today || size.t.indexOf(t) >= 0, done = rowDone(t, k);
      h += '<li class="task' + (done ? " done" : "") + (inPlan ? "" : " off") + '" data-t="' + t + '" role="button" tabindex="0"><span class="tick">' + (done ? "✓" : i + 1) + '</span><span class="tt"><b>' + TASK_NAMES[t] + (inPlan ? "" : ' <span class="opt-l">(heute frei)</span>') + '</b><span class="meta">' + esc(taskInfo(t, k)) + (done ? "" : " · " + taskMin(t, k)) + '</span></span><span class="chev" aria-hidden="true">›</span></li>';
    });
    h += "</ul>";
    var miss = ["l", "s"].filter(function (t) { return !tagItem(k, t); });
    if (st.n && miss.length) h += '<p class="hint">' + (miss.indexOf("l") >= 0 ? "Lesen gibt es bis Tag " + (D.P.length + D.LX.length) + ". " : "") + (miss.indexOf("s") >= 0 ? "Schreiben gibt es bis Tag " + D.M.length + ". " : "") + "Ältere Aufgaben findest du unter „Deine Tage“ und unter „Themen“.</p>";
    h += tracker(k);
    if (today) h += shareHtml() + '<p class="hint">An einem müden Tag reichen 5 Minuten: nur die Wörter. Was du auslässt, bleibt offen: Unter „Deine Tage“ holst du es nach, wann du willst. Sprechen übst du am besten mit einer Partnerin oder einem Partner.</p>';
    main.innerHTML = h + "</article>";
    if (today) wireShare();
    each(main.querySelectorAll(".sizes button"), function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); plan().size = +b.getAttribute("data-size"); save(); showDay(); }); });
    each(main.querySelectorAll(".task"), function (li) {
      function go(ev) { ev.stopPropagation(); openTask(li.getAttribute("data-t"), k); }
      li.addEventListener("click", go);
      li.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(ev); } });
    });
    each(main.querySelectorAll(".tracker button.tcell"), function (b) { b.addEventListener("click", function (ev) { ev.stopPropagation(); showTag(+b.getAttribute("data-k")); }); });
    wireNext();
    var oh = document.getElementById("openHelp"), hw = document.getElementById("hideWelcome");
    if (oh) oh.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); showHelp(); });
    if (hw) hw.addEventListener("click", function (ev) { ev.stopPropagation(); state.welcomed = true; save(); showDay(); });
    window.scrollTo(0, 0);
    var sc = main.querySelector(".tscroll"), on = main.querySelector('.tcell[data-k="' + k + '"]');
    if (sc && on) { var ra = sc.getBoundingClientRect(), rb = on.getBoundingClientRect(); sc.scrollLeft += rb.left - ra.left - (ra.width - rb.width) / 2; }
  }
  document.getElementById("bDay").addEventListener("click", showDay);
