/* =========================================================================
   Hidden Algorithm · item page renderer (v2, 2026-12-01)
   Reads window.DESK_ITEM (items/<ID>/data.js, generated from item.json).
   The route is fixed, and every item reads like a case:
     hero (case header + live scene + trailer + case-file facts) → trace roadmap
     00 the story in a minute → 01 where it hides → 02 intuition → 03 formal
     → 04 the real world → 05 the lab → 06 cross-examination → 07 rebuild it yourself
     → what I took away → documents → source
   Between stations: "thread" cards (what we found / the next question).
   Station bodies are lists of blocks (see README); item visuals live in
   items/<ID>/viz.js and register with HA.register(name, fn).
   A new item = a new folder; no engine code changes.
   v4 (2026-12-19): item.frontier may be a list (one // NEW box each); progress bar
   on a CSS scroll timeline when supported.
   v3 (2026-12-05): optional item.frontier → a "// NEW" terminal block under the
   case file (Tech Radar), and optional item.abbr → the first use of every Latin
   abbreviation in the page becomes a keyboard-accessible explanation
   (WCAG 3 draft, "Abbreviations explained").
   ========================================================================= */
(function(){
  "use strict";
  var h = Desk.h, HA = window.HA;
  var root = document.getElementById("item");
  var D = window.DESK_ITEM;
  if (!D){ root.innerHTML = ""; root.append(h("div", {class:"wrap loading"}, "לא הצלחנו לטעון את התיק (חסר data.js).")); return; }

  var STATIONS = [
    ["minute",    "00", "הסיפור בדקה",       "clock"],
    ["where",     "01", "איפה הוא מסתתר",     "lens"],
    ["intuition", "02", "אינטואיציה",         "eye"],
    ["formal",    "03", "פורמלי",             "code"],
    ["real",      "04", "בעולם האמיתי",       "store"],
    ["lab",       "05", "המעבדה",             "flask"],
    ["interview", "06", "חקירה נגדית",        "chat"],
    ["rebuild",   "07", "לשחזר לבד",          "cards"]
  ];
  function title(st){ return (D.stationTitles && D.stationTitles[st[0]]) || st[2]; }

  /* WCAG 3 (draft, Sep 2026) "Abbreviations explained": each abbreviation becomes a glossary entry */
  var ABBR = D.abbr || {};
  Object.keys(ABBR).forEach(function(k){ (D.glossary = D.glossary || {})["abbr-" + k] = {term:k, en:ABBR[k].en, def:ABBR[k].he}; });
  Desk.terms.init(D.glossary || {});
  document.title = D.title + " · Hidden Algorithm";

  function rich(t){ return Desk.rich(t); }
  function para(t, cls){ return h("p", cls ? {class:cls} : null, rich(t)); }
  function teach(key){
    var t = D.teach && D.teach[key]; if (!t) return null;
    function cell(k, label, icon){ return t[k] ? h("div", null, HA.icon(icon), h("span", null, h("b", null, label), h("span", null, rich(t[k])))) : null; }
    return h("div", {class:"teach rv"}, cell("what", "מה עושים כאן", "target"), cell("why", "למה עכשיו", "question"), cell("how", "איך עושים לבד", "check"));
  }
  /* "the investigation thread": what we found → the next question */
  function thread(t, cls){
    if (!t) return null;
    if (typeof t === "string") t = {next:t};
    return h("div", {class:"thread rv " + (cls || "")},
      h("span", {class:"thread-rail", "aria-hidden":"true"}, h("i")),
      h("div", {class:"thread-body"},
        t.found ? h("p", {class:"found"}, h("span", {class:"tag-m", dir:"ltr"}, "// FOUND"), h("span", null, rich(t.found))) : null,
        t.next ? h("p", {class:"next"}, h("span", {class:"tag-m", dir:"ltr"}, "// NEXT"), h("span", null, rich(t.next))) : null));
  }
  function head(st, t){
    return h("div", {class:"sec-head"}, h("span", {class:"no", dir:"ltr"}, "// " + st[1]), h("h2", {id:st[0] + "-h"}, t || st[2]), h("span", {class:"cursor", "aria-hidden":"true"}));
  }
  function plugin(name, spec){
    var fn = HA.plugins[name];
    if (!fn){ if (window.console) console.warn("HA: missing plugin", name); return h("div", {class:"empty"}, "רכיב חסר: " + name); }
    var host = h("div", {class:"plug plug-" + name});
    fn(host, spec || {}, D);
    return host;
  }
  function panel(b, body){
    return h("div", {class:"panel rv" + (b.wide ? " wide" : ""), id: b.id || null},
      b.title ? h("h3", null, b.icon ? HA.icon(b.icon) : null, rich(b.title)) : null,
      b.lead ? h("p", {class:"lead"}, rich(b.lead)) : null, body,
      b.after ? h("div", {class:"verdict"}, HA.icon("bulb"), h("span", null, rich(b.after))) : null);
  }

  /* ---------- blocks ---------- */
  var BLOCK = {
    p: function(b){ return h("div", {class:"prose rv"}, (b.text instanceof Array ? b.text : [b.text]).map(function(t){ return para(t); })); },
    callout: function(b){ return h("div", {class:"verdict rv" + (b.tone === "win" ? " win" : "")}, HA.icon(b.icon || "bulb"), h("span", null, rich(b.text))); },
    thread: function(b){ return thread(b, "inner"); },
    plugin: function(b){ return panel(b, plugin(b.name, b.spec)); },
    pipeline: function(b){ return panel(b, HA.pipeline(b)); },
    families: function(b){ return panel(b, HA.families(b)); },
    oneline: function(b){ return h("div", {class:"rv"}, HA.io(b)); },
    insights: function(b){
      return h("div", {class:"rv"}, b.intro ? para(b.intro, "insights-intro") : null, h("div", {class:"insights"}, b.items.map(function(it, i){
        return h("div", {class:"insight"}, h("h4", null, h("span", {class:"n", dir:"ltr"}, (b.label || "CLUE") + " " + (i + 1)), rich(it.t)),
          it.viz ? plugin(it.viz.name, it.viz.spec) : null, para(it.d), it.why ? h("p", {class:"why"}, h("b", null, "למה זה חשוב? "), rich(it.why)) : null);
      })));
    },
    walk: function(b){ return panel(b, HA.walk(b.code)); },
    growth: function(b){
      var spec = Object.assign({}, b);
      if (b.noteTpl) spec.note = function(n, vals){ return b.noteTpl.replace("{n}", HA.big(n)).replace("{ratio}", HA.big(Math.round(vals[0] / vals[1]))); };
      return panel(b, HA.growth(spec));
    },
    complexity: function(b){ return h("div", {class:"rv"}, HA.cx(b)); },
    sub: function(b){ return h("h3", {class:"sub-h rv"}, b.icon ? HA.icon(b.icon) : null, rich(b.text)); },
    chapters: function(b){ return h("div", {class:"rv in"}, HA.chapters(b, plugin)); },
    chain: function(b){ return h("div", {class:"rv"}, HA.chain(b)); },
    complic: function(b){
      return h("div", {class:"complic"}, b.items.map(function(c, i){
        return h("article", {class:"cpl rv"},
          h("div", {class:"cpl-h"}, HA.icon(c.icon), h("h3", null, rich(c.t)), h("span", {class:"n"}, "0" + (i + 1))),
          para(c.d), c.viz ? plugin(c.viz.name, c.viz.spec) : null,
          c.fix ? h("div", {class:"fix"}, HA.icon("shield"), h("span", null, h("b", null, "מה עושים: "), rich(c.fix))) : null);
      }));
    }
  };
  function blocks(list){ return (list || []).map(function(b){ var f = BLOCK[b.type]; if (!f){ console.warn("HA: unknown block", b.type); return null; } return f(b); }); }

  /* ---------- hero: case header, scene, trailer, case file ---------- */
  function hero(){
    var C = D.case || {};
    var lines = h("div", {class:"trailer", "aria-live":"off"}, D.hero.lines.map(function(l){ return h("p", null, rich(l)); }), h("p", {class:"q"}, rich(D.hero.question)));
    var scene = D.hero.viz ? plugin(D.hero.viz.name, D.hero.viz.spec) : HA.xray({head:D.headline.en, deck:D.headline.deck, mast:D.headline.mast, date:D.headline.date, code:D.headline.code, label:"כותרת מהעיתון, ומתחתיה האלגוריתם"});
    var file = h("dl", {class:"casefile"},
      h("div", null, h("dt", {dir:"ltr"}, "DIAGNOSIS"), h("dd", null, D.algo)),
      h("div", null, h("dt", {dir:"ltr"}, "TOOLS"), h("dd", {class:"chips-m"}, (D.techniques || []).map(function(t){ return h("span", null, t); }))),
      h("div", null, h("dt", {dir:"ltr"}, "TIME"), h("dd", null, D.readMin + " דקות קריאה")),
      h("div", null, h("dt", {dir:"ltr"}, "SOURCE"), h("dd", null, h("span", {dir:"ltr"}, "The Economist"), " · ", Desk.fmtDate(D.date))));
    var sec = h("header", {class:"banner wrap-wide"},
      h("div", {class:"casebar", dir:"ltr"},
        h("span", {class:"dot", "aria-hidden":"true"}), h("b", null, "CASE " + (C.no || D.id)), h("span", null, D.section), h("span", null, D.headline.en),
        h("span", {class:"status"}, (C.status || "OPEN"))),
      h("div", {class:"hero-pair"},
        h("div", {class:"hero-text"},
          h("div", {class:"meta"}, h("span", {class:"lvl", "data-l":D.lvl}, h("i", null, h("b")), D.level), h("span", {class:"tag"}, D.family)),
          h("h1", null, D.title), h("p", {class:"sub"}, rich(D.subtitle)), lines),
        h("div", {class:"hero-scene"}, scene)),
      file, frontier());
    var ps = lines.querySelectorAll("p");
    if (HA.reduced) ps.forEach(function(p){ p.classList.add("on"); });
    else ps.forEach(function(p, i){ setTimeout(function(){ p.classList.add("on"); }, 300 + i * 700); });
    return sec;
  }

  /* ---------- "what's new here": Tech Radar frontier as a terminal block ---------- */
  function frontier(){
    var F = D.frontier; if (!F) return null;
    var list = F instanceof Array ? F : [F];   /* v4: one box per Tech Radar item */
    return list.map(function(F, i){
      var what = F.what instanceof Array ? F.what : [F.what], hid = "newbox-h" + (i ? "-" + i : "");
      return h("aside", {class:"newbox rv", "aria-labelledby":hid},
        h("div", {class:"nb-bar", dir:"ltr"}, h("span", {class:"nb-tag"}, "// NEW" + (list.length > 1 ? " " + (i + 1) + "/" + list.length : "")), h("span", null, "$ cat whats-new.md"), h("span", {class:"cursor", "aria-hidden":"true"})),
        h("div", {class:"nb-body"},
          h("h2", {id:hid, class:"nb-h"}, h("span", {class:"tag-m", dir:"ltr"}, "WHAT'S NEW HERE"), rich(F.name)),
          h("p", {class:"nb-src", dir:"ltr"}, F.source),
          what.map(function(t){ return para(t, "nb-what"); }),
          h("p", {class:"nb-q"}, h("span", {class:"tag-m", dir:"ltr"}, "QUESTION"), h("span", null, rich(F.question)))));
    });
  }

  /* ---------- abbreviations: wrap the first use of each one in the page ---------- */
  var abbrLeft = {}; Object.keys(ABBR).forEach(function(k){ abbrLeft[k] = true; });
  function explainAbbr(scope){
    var keys = Object.keys(ABBR).filter(function(k){ return abbrLeft[k]; }); if (!keys.length) return;
    var re = new RegExp("(^|[^A-Za-z0-9])(" + keys.join("|") + ")(?![A-Za-z0-9])");
    var left = abbrLeft;
    var skip = "svg,code,pre,.codebox,.casebar,.tag-m,.tty,.term,.term-pop,.nb-bar,.nb-src,.io2,button,script,style,textarea,[dir=ltr],[hidden]";
    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {acceptNode:function(n){
      var p = n.parentElement; if (!p || p.closest(skip)) return NodeFilter.FILTER_REJECT;
      return re.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    }});
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function(n){
      var txt = n.nodeValue, frag = document.createDocumentFragment(), last = 0, m, rg = new RegExp(re.source, "g"), used = false;
      while ((m = rg.exec(txt))){
        var k = m[2], at = m.index + m[1].length;
        if (!left[k]) continue;
        left[k] = false; used = true;
        frag.append(document.createTextNode(txt.slice(last, at)));
        frag.append(h("span", {class:"term abbr-term", role:"button", tabindex:"0", lang:"en", "data-term":"abbr-" + k, "aria-expanded":"false", "aria-haspopup":"dialog"}, k));
        last = at + k.length;
      }
      if (!used) return;
      frag.append(document.createTextNode(txt.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }

  /* ---------- roadmap: an execution trace ---------- */
  function roadmap(){
    var ol = h("ol");
    STATIONS.concat([["takes", "✓", "מה לקחתי"]]).forEach(function(st){
      ol.append(h("li", null, h("a", {href:"#" + st[0], "data-s":st[0], title:title(st)}, h("span", {class:"node", dir:"ltr"}, st[1]), h("span", {class:"lbl"}, title(st)))));
    });
    return h("nav", {class:"roadmap", "aria-label":"התחנות בתיק"}, h("div", {class:"wrap-wide trace"}, h("span", {class:"rail", "aria-hidden":"true"}, h("i")), ol));
  }

  /* ---------- stations ---------- */
  function station(st, body){
    var intro = D[st[0]] && D[st[0]].intro;
    return h("section", {class:"sec wrap-wide", id:st[0], "aria-labelledby":st[0] + "-h"},
      head(st, title(st)), intro ? h("p", {class:"sec-intro rv"}, rich(intro)) : null, teach(st[0]), body);
  }
  function minute(){
    var M = D.minute;
    var list = h("div", {class:"minute-list"}, M.scenes.map(function(s, i){
      var viz = s.viz ? (HA.mini[s.viz.type] ? HA.mini[s.viz.type](s.viz) : plugin(s.viz.type, s.viz)) : null;
      return h("div", {class:"scene rv" + (s.wide ? " wide" : "")}, h("div", {class:"scene-txt"}, h("h3", null, h("span", {class:"n", dir:"ltr"}, String(i + 1).padStart(2, "0")), rich(s.title)), (s.text instanceof Array ? s.text : [s.text]).map(function(t){ return para(t); })), h("div", {class:"scene-viz"}, viz));
    }));
    var q = M.quote ? h("blockquote", {class:"bigquote rv"}, h("p", {class:"en"}, M.quote.text), h("p", {class:"he"}, M.quote.he), h("cite", null, M.quote.cite)) : null;
    var pv = M.chain ? h("div", {class:"rv"}, HA.chain(M.chain)) : (M.pivot ? h("div", {class:"pivot rv"}, HA.icon("lens"), para(M.pivot)) : null);
    return station(STATIONS[0], [list, q, pv]);
  }
  function generic(idx){ var st = STATIONS[idx], S = D[st[0]] || {}; return station(st, blocks(S.blocks)); }
  function lab(){
    var L = D.lab;
    var why = L.why ? h("details", {class:"why-js rv"}, h("summary", null, HA.icon("question"), rich(L.why.q)), h("div", null, L.why.a.map(function(t){ return para(t); }))) : null;
    return station(STATIONS[5], [why, h("div", {class:"rv in"}, HA.lab(L.problems, D.id))]);
  }
  function interview(){ var I = D.interview; return station(STATIONS[6], h("div", {class:"rv"}, HA.chat(I.qa, {asker:I.asker, you:I.you, tipLabel:I.tipLabel}))); }
  function rebuild(){
    var R = D.rebuild;
    return station(STATIONS[7], [h("div", {class:"rv"}, HA.cards(R.cheat)), h("h3", {class:"sub-h rv"}, HA.icon("check"), "בוחן קצר"), h("div", {class:"rv"}, HA.quiz(R.quiz))]);
  }
  function takes(){
    var ICON = {tech:"code", human:"people", pro:"teacher", sys:"layers"};
    return h("section", {class:"sec wrap-wide", id:"takes", "aria-labelledby":"takes-h"},
      h("div", {class:"sec-head"}, h("span", {class:"no", dir:"ltr"}, "// ✓"), h("h2", {id:"takes-h"}, "מה לקחתי מזה"), h("span", {class:"cursor", "aria-hidden":"true"})),
      h("div", {class:"takes"}, D.takes.map(function(t, i){
        return h("article", {class:"take rv k-" + (t.kind || "tech")},
          h("div", {class:"take-ico", "aria-hidden":"true"}, HA.icon(t.icon || ICON[t.kind] || "spark")),
          h("span", {class:"k", dir:"rtl"}, t.label),
          h("h3", null, rich(t.head || "")),
          para(t.text),
          t.life ? h("p", {class:"life"}, h("span", {class:"tag-m", dir:"ltr"}, "IRL"), h("span", null, rich(t.life))) : null);
      })));
  }
  function docs(){
    var X = D.docs; if (!X) return null;
    var list = h("div", {class:"doclist"}, X.files.map(function(f){
      return h("a", {class:"doc", href:f.href, download:""}, h("span", {class:"ext " + f.ext}, f.ext.toUpperCase()), h("span", {class:"t"}, f.label, h("small", null, f.note || "")), HA.icon("down"));
    }));
    return h("section", {class:"sec wrap-wide", id:"docs", "aria-labelledby":"docs-h"},
      h("div", {class:"sec-head"}, h("span", {class:"no", dir:"ltr"}, "// DOC"), h("h2", {id:"docs-h"}, X.title || "דף שיעור להורדה")),
      h("p", {class:"sec-intro"}, rich(X.intro)),
      h("div", {class:"docs-wrap rv"}, X.preview ? h("a", {class:"doc-prev", href:X.files[0].href, "aria-label":"תצוגה מקדימה של דף השיעור"}, h("img", {src:X.preview, alt:"העמוד הראשון של דף השיעור", loading:"lazy", width:400, height:566})) : null,
        h("div", null, list, X.contents ? h("div", {class:"doc-contents"}, h("b", null, "מה יש בפנים"), h("ol", null, X.contents.map(function(c){ return h("li", null, c); }))) : null)),
      h("p", {class:"source"}, rich(D.source.text)));
  }

  /* ---------- assemble ---------- */
  root.innerHTML = "";
  var B = D.bridges || {};
  var parts = [hero(), roadmap(), minute(), thread(B.where), generic(1), thread(B.intuition), generic(2), thread(B.formal), generic(3),
    thread(B.real), generic(4), thread(B.lab), lab(), thread(B.interview), interview(), thread(B.rebuild), rebuild(), thread(B.takes), takes(), docs()];
  parts.forEach(function(p){ if (p) root.append(p); });
  explainAbbr(root);
  /* content that appears later (chat answers, chapters, hints) may hold a first use too */
  if (Object.keys(ABBR).length && "MutationObserver" in window){
    var abbrMo = new MutationObserver(function(muts){
      if (!Object.keys(abbrLeft).some(function(k){ return abbrLeft[k]; })){ abbrMo.disconnect(); return; }
      muts.forEach(function(m){ Array.prototype.forEach.call(m.addedNodes, function(n){ if (n.nodeType === 1 && !(n.classList && n.classList.contains("abbr-term"))) explainAbbr(n); }); });
    });
    abbrMo.observe(root, {childList:true, subtree:true});
  }
  HA.reveal(root);

  /* roadmap + progress */
  /* v4 (Tech Radar R-008): the reading-progress bar runs on a scroll timeline in CSS when the browser has one */
  var SDA = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()"));
  document.documentElement.classList.toggle("sda", SDA);
  var links = root.querySelectorAll(".roadmap a"), bar = document.querySelector(".progress i"), rail = root.querySelector(".roadmap .rail i");
  var secs = STATIONS.map(function(s){ return document.getElementById(s[0]); }).concat([document.getElementById("takes")]).filter(Boolean);
  function onScroll(){
    var y = window.scrollY + 140, cur = null, idx = -1;
    secs.forEach(function(s, i){ if (s.offsetTop <= y){ cur = s.id; idx = i; } });
    links.forEach(function(a, i){
      var on = a.getAttribute("data-s") === cur;
      a.classList.toggle("done", i < idx);
      if (on && !a.classList.contains("on")){ a.classList.add("on"); var p = a.closest("ol"); p.scrollTo({left: a.offsetLeft - p.clientWidth / 2 + a.offsetWidth / 2, behavior: HA.reduced ? "auto" : "smooth"}); }
      else if (!on) a.classList.remove("on");
    });
    if (rail) rail.style.width = (idx < 0 ? 0 : 100 * idx / Math.max(1, links.length - 1)) + "%";
    if (bar && !SDA){ var d = document.documentElement; bar.style.width = (100 * window.scrollY / Math.max(1, d.scrollHeight - d.clientHeight)) + "%"; }
  }
  window.addEventListener("scroll", onScroll, {passive:true}); onScroll();
  if (location.hash){ var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function(){ t.scrollIntoView(); }, 50); }
})();
