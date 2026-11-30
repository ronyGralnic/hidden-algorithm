/* =========================================================================
   Hidden Algorithm · item page renderer
   Reads window.DESK_ITEM (items/<ID>/data.js, generated from item.json) and
   builds the fixed ALGO route:
     hero (headline under an X-ray lens + trailer) → roadmap
     00 the story in a minute → 01 where the algorithm hides → 02 intuition
     → 03 formal → 04 the real world → 05 the lab → 06 the interview
     → 07 rebuild it yourself → what I took away → documents → source
   Station bodies are lists of "blocks" (see README). Item-specific visuals
   live in items/<ID>/viz.js and register with HA.register(name, fn).
   A new item = a new folder; no engine code changes.
   ========================================================================= */
(function(){
  "use strict";
  var h = Desk.h, HA = window.HA;
  var root = document.getElementById("item");
  var D = window.DESK_ITEM;
  if (!D){ root.innerHTML = ""; root.append(h("div", {class:"wrap loading"}, "לא הצלחנו לטעון את הפריט (חסר data.js).")); return; }

  var STATIONS = [
    ["minute",    "00", "הסיפור בדקה",            "clock"],
    ["where",     "01", "איפה מסתתר האלגוריתם",    "lens"],
    ["intuition", "02", "אינטואיציה",              "eye"],
    ["formal",    "03", "פורמלי",                  "code"],
    ["real",      "04", "בעולם האמיתי",            "store"],
    ["lab",       "05", "המעבדה",                  "flask"],
    ["interview", "06", "מה המראיין ישאל",         "chat"],
    ["rebuild",   "07", "לשחזר לבד",              "cards"]
  ];
  var TEACH_ICONS = {what:"target", why:"question", how:"wrench"};

  Desk.terms.init(D.glossary || {});
  document.title = D.title + " · Hidden Algorithm";

  /* ---------- helpers ---------- */
  function rich(t){ return Desk.rich(t); }
  function para(t, cls){ return h("p", cls ? {class:cls} : null, rich(t)); }
  function teach(key){
    var t = D.teach && D.teach[key]; if (!t) return null;
    function cell(k, label, icon){ return t[k] ? h("div", null, HA.icon(icon), h("span", null, h("b", null, label), h("span", null, rich(t[k])))) : null; }
    return h("div", {class:"teach rv"}, cell("what", "מה עושים כאן", "target"), cell("why", "למה עכשיו", "question"), cell("how", "איך עושים לבד", "check"));
  }
  function bridge(key){ var b = D.bridges && D.bridges[key]; return b ? h("p", {class:"bridge rv"}, h("span", null, rich(b))) : null; }
  function head(st, title){
    return h("div", {class:"sec-head"}, h("span", {class:"no"}, st[1]), h("h2", {id:st[0] + "-h"}, title || st[2]));
  }
  function plugin(name, spec){
    var fn = HA.plugins[name];
    if (!fn){ if (window.console) console.warn("HA: missing plugin", name); return h("div", {class:"empty"}, "רכיב חסר: " + name); }
    var host = h("div", {class:"plug plug-" + name});
    fn(host, spec || {}, D);
    return host;
  }
  function panel(b, body){
    return h("div", {class:"panel rv", id: b.id || null},
      b.title ? h("h3", null, b.icon ? HA.icon(b.icon) : null, rich(b.title)) : null,
      b.lead ? h("p", {class:"lead"}, rich(b.lead)) : null, body,
      b.after ? h("div", {class:"verdict"}, HA.icon("bulb"), h("span", null, rich(b.after))) : null);
  }

  /* ---------- blocks ---------- */
  var BLOCK = {
    p: function(b){ return h("div", {class:"rv"}, (b.text instanceof Array ? b.text : [b.text]).map(function(t){ return para(t); })); },
    callout: function(b){ return h("div", {class:"verdict rv" + (b.tone === "win" ? " win" : "")}, HA.icon(b.icon || "bulb"), h("span", null, rich(b.text))); },
    plugin: function(b){ return panel(b, plugin(b.name, b.spec)); },
    pipeline: function(b){ return panel(b, HA.pipeline(b)); },
    families: function(b){ return panel(b, HA.families(b)); },
    oneline: function(b){
      return h("div", {class:"oneline rv"},
        h("div", {class:"io"}, h("b", null, "קלט"), h("span", null, rich(b.in)), b.inCode ? h("code", null, b.inCode) : null),
        h("div", {class:"arrow", "aria-hidden":"true"}, "←"),
        h("div", {class:"io"}, h("b", null, "פלט"), h("span", null, rich(b.out)), b.outCode ? h("code", null, b.outCode) : null));
    },
    insights: function(b){
      return h("div", {class:"insights rv"}, b.items.map(function(it, i){
        return h("div", {class:"insight"}, h("h4", null, h("span", {class:"n"}, String(i + 1)), rich(it.t)),
          it.viz ? plugin(it.viz.name, it.viz.spec) : null, para(it.d), it.why ? h("p", {class:"why"}, h("b", null, "למה? "), rich(it.why)) : null);
      }));
    },
    walk: function(b){ return panel(b, HA.walk(b.code)); },
    growth: function(b){
      var spec = Object.assign({}, b);
      if (b.noteTpl) spec.note = function(n, vals){ return b.noteTpl.replace("{n}", HA.big(n)).replace("{ratio}", HA.big(Math.round(vals[0] / vals[1]))); };
      return panel(b, HA.growth(spec));
    },
    complexity: function(b){
      return h("div", {class:"cx rv"}, b.tiles.map(function(t){
        return h("div", {class:"cx-tile"}, h("span", {class:"big"}, t.big), h("span", {class:"l"}, rich(t.l)), h("ul", null, t.pts.map(function(p){ return h("li", null, rich(p)); })));
      }));
    },
    sub: function(b){ return h("h3", {class:"sub-h rv"}, b.icon ? HA.icon(b.icon) : null, rich(b.text)); },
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

  /* ---------- hero ---------- */
  function hero(){
    var lines = h("div", {class:"trailer", "aria-live":"off"}, D.hero.lines.map(function(l){ return h("p", null, rich(l)); }), h("p", {class:"q"}, rich(D.hero.question)));
    var xr = HA.xray({head:D.headline.en, deck:D.headline.deck, mast:D.headline.mast, date:D.headline.date, code:D.headline.code,
      label:"כותרת מהעיתון, ומתחתיה האלגוריתם: " + D.headline.code.join(" "), tip:"העדשה חושפת את הקוד שמתחת לכותרת"});
    var techniques = (D.techniques || []).join(" · ");
    var sec = h("header", {class:"banner wrap-wide"},
      h("div", {class:"meta"}, h("span", {class:"lvl", "data-l":D.lvl}, h("i", null, h("b")), D.level), h("span", {class:"tag"}, D.family), h("span", {class:"tag"}, D.section), h("span", {class:"id", dir:"ltr"}, "ALGO/" + D.id)),
      h("h1", null, D.title), h("p", {class:"sub"}, rich(D.subtitle)),
      h("div", {class:"hero-pair"}, lines, xr),
      h("div", {class:"facts"}, h("span", null, "האלגוריתם: ", h("b", null, D.algo)), h("span", null, "טכניקות: ", h("b", null, techniques)),
        h("span", null, "זמן קריאה: ", h("b", null, D.readMin + " דק׳")), h("span", null, "מקור: ", h("b", {dir:"ltr"}, "The Economist, " + Desk.fmtDate(D.date)))));
    var ps = lines.querySelectorAll("p");
    if (HA.reduced) ps.forEach(function(p){ p.classList.add("on"); });
    else ps.forEach(function(p, i){ setTimeout(function(){ p.classList.add("on"); }, 250 + i * 650); });
    return sec;
  }

  /* ---------- roadmap ---------- */
  function roadmap(){
    var ol = h("ol");
    STATIONS.concat([["takes", "✓", "מה לקחתי"]]).forEach(function(st){
      ol.append(h("li", null, h("a", {href:"#" + st[0], "data-s":st[0]}, h("span", {class:"n", dir:"ltr"}, st[1]), (D.stationTitles && D.stationTitles[st[0]]) || st[2])));
    });
    return h("nav", {class:"roadmap", "aria-label":"התחנות בפריט"}, ol);
  }

  /* ---------- stations ---------- */
  function station(st, body, wide){
    var t = D.stationTitles && D.stationTitles[st[0]];
    var intro = D[st[0]] && D[st[0]].intro;
    return h("section", {class:"sec " + (wide === false ? "wrap" : "wrap-wide"), id:st[0], "aria-labelledby":st[0] + "-h"},
      head(st, t), intro ? h("p", {class:"sec-intro rv"}, rich(intro)) : null, teach(st[0]), body);
  }
  function minute(){
    var M = D.minute;
    var list = h("div", {class:"minute-list"}, M.scenes.map(function(s, i){
      var viz = s.viz ? (HA.mini[s.viz.type] ? HA.mini[s.viz.type](s.viz) : plugin(s.viz.type, s.viz)) : null;
      return h("div", {class:"scene rv"}, h("div", {class:"scene-txt"}, h("h3", null, h("span", {class:"n", dir:"ltr"}, String(i + 1).padStart(2, "0")), rich(s.title)), para(s.text)), h("div", {class:"scene-viz"}, viz));
    }));
    var q = M.quote ? h("blockquote", {class:"bigquote rv"}, h("p", {class:"en"}, M.quote.text), h("p", {class:"he"}, M.quote.he), h("cite", null, M.quote.cite)) : null;
    var pv = M.pivot ? h("div", {class:"pivot rv"}, HA.icon("lens"), para(M.pivot)) : null;
    return station(STATIONS[0], [list, q, pv]);
  }
  function generic(idx){ var st = STATIONS[idx], S = D[st[0]] || {}; return station(st, blocks(S.blocks)); }
  function lab(){ return station(STATIONS[5], h("div", {class:"rv in"}, HA.lab(D.lab.problems, D.id))); }
  function interview(){ return station(STATIONS[6], h("div", {class:"rv"}, HA.chat(D.interview.qa))); }
  function rebuild(){
    var R = D.rebuild;
    return station(STATIONS[7], [h("div", {class:"rv"}, HA.cards(R.cheat)), h("h3", {class:"sub-h rv"}, HA.icon("check"), "בוחן קצר"), h("div", {class:"rv"}, HA.quiz(R.quiz))]);
  }
  function takes(){
    var ICON = {tech:"code", human:"people", pro:"teacher", sys:"layers"};
    return h("section", {class:"sec wrap-wide", id:"takes", "aria-labelledby":"takes-h"},
      h("div", {class:"sec-head"}, h("span", {class:"no"}, "✓"), h("h2", {id:"takes-h"}, "מה לקחתי מזה")),
      h("div", {class:"takes"}, D.takes.map(function(t){
        return h("div", {class:"take rv"}, h("span", {class:"k"}, HA.icon(t.icon || ICON[t.kind] || "spark"), t.label), para(t.text));
      })));
  }
  function docs(){
    var X = D.docs; if (!X) return null;
    var list = h("div", {class:"doclist"}, X.files.map(function(f){
      return h("a", {class:"doc", href:f.href, download:""}, h("span", {class:"ext " + f.ext}, f.ext.toUpperCase()), h("span", {class:"t"}, f.label, h("small", null, f.note || "")), HA.icon("down"));
    }));
    return h("section", {class:"sec wrap-wide", id:"docs", "aria-labelledby":"docs-h"},
      h("div", {class:"sec-head"}, h("span", {class:"no"}, HA.icon("doc")), h("h2", {id:"docs-h"}, X.title || "דף שיעור להורדה")),
      h("p", {class:"sec-intro"}, rich(X.intro)),
      h("div", {class:"docs-wrap rv"}, X.preview ? h("a", {class:"doc-prev", href:X.files[0].href, "aria-label":"תצוגה מקדימה של דף השיעור"}, h("img", {src:X.preview, alt:"העמוד הראשון של דף השיעור", loading:"lazy", width:400, height:566})) : null,
        h("div", null, list, X.contents ? h("div", {class:"doc-contents"}, h("b", null, "מה יש בפנים"), h("ol", null, X.contents.map(function(c){ return h("li", null, c); }))) : null)),
      h("p", {class:"source"}, rich(D.source.text)));
  }

  /* ---------- assemble ---------- */
  root.innerHTML = "";
  var parts = [hero(), roadmap(), minute(), bridge("where"), generic(1), bridge("intuition"), generic(2), bridge("formal"), generic(3),
    bridge("real"), generic(4), bridge("lab"), lab(), bridge("interview"), interview(), bridge("rebuild"), rebuild(), bridge("takes"), takes(), docs()];
  parts.forEach(function(p){ if (p) root.append(p); });
  HA.reveal(root);

  /* roadmap + progress */
  var links = root.querySelectorAll(".roadmap a"), bar = document.querySelector(".progress i");
  var secs = STATIONS.map(function(s){ return document.getElementById(s[0]); }).concat([document.getElementById("takes")]).filter(Boolean);
  function onScroll(){
    var y = window.scrollY + 140, cur = null;
    secs.forEach(function(s){ if (s.offsetTop <= y) cur = s.id; });
    links.forEach(function(a){
      var on = a.getAttribute("data-s") === cur;
      if (on && !a.classList.contains("on")){ a.classList.add("on"); var p = a.parentNode.parentNode; p.scrollTo({left: a.offsetLeft - p.clientWidth / 2 + a.offsetWidth / 2, behavior: HA.reduced ? "auto" : "smooth"}); }
      else if (!on) a.classList.remove("on");
    });
    if (bar){ var d = document.documentElement; bar.style.width = (100 * window.scrollY / Math.max(1, d.scrollHeight - d.clientHeight)) + "%"; }
  }
  window.addEventListener("scroll", onScroll, {passive:true}); onScroll();
  if (location.hash){ var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function(){ t.scrollIntoView(); }, 50); }
})();
