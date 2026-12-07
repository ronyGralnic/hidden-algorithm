/* =========================================================================
   Item plugin · 2026-11-28-58 · "Prime time" (proof checking, Riemann hypothesis)
   Registers item visuals with HA.register(name, fn(host, spec, item)):
     hero-kernel     a giant proof streams into a tiny kernel; ticks come out
     zeta-strip      primes up to 100 + the first zeros of zeta on the line Re = 1/2
     scale           199 pages · 250,000+ pages · 17,000,000 lines (log scale)
     two-checkers    one proof, two independent checks, one day apart
     concept-unlock  2 − 3 on a calculator, before and after negative numbers
     fuzzy-literal   a language model guesses; the kernel matches shapes
     proofcheck      modes: you (reader is the checker) · run (player + code) · trace (sorry hunt)
     clue            insight visuals: local check / cite only backwards
     ledger          the auditor analogy
     soundness       the induction proof, frame by frame
     sudoku          checking vs finding, counted
     depgraph        modes: prereq · kahn (± cycle) · cut (day 2) · unlock (day 5)
     crosscheck      three kernels, one bug (day 3)
     spec            which translation says what Noa meant (day 4)
   Plugins read data only from their third parameter (item); never window.DESK_ITEM.
   HA.figs[name](lang) builds static figures for the lesson sheet (tools/figs.html).
   ========================================================================= */
(function(){
  "use strict";
  var HA = window.HA, h = Desk.h, S = HA.S;

  /* ---------- helpers ---------- */
  function F(f){ if (typeof f === "string") return f; var a = f[1], b = f[2]; return (typeof a === "string" ? a : "(" + F(a) + ")") + "→" + (typeof b === "string" ? b : "(" + F(b) + ")"); }
  function K(f){ return JSON.stringify(f); }
  function narrow(){ return window.innerWidth < 640; }
  function responsive(host, build){
    var cur = null;
    function go(){ var nw = narrow(); if (nw === cur) return; cur = nw; host.innerHTML = ""; build(host, nw); }
    go(); window.addEventListener("resize", go);
  }
  /* run fn(k) every ms while el is on screen and not touched; reduced motion → fn(-1) once */
  function loop(el, ms, fn, isTouched){
    if (HA.reduced){ fn(-1); return; }
    var k = 0, vis = false, it = null;
    function tick(){ if (!el.isConnected){ clearInterval(it); return; } if (vis && !(isTouched && isTouched())) fn(k++); }
    if ("IntersectionObserver" in window){
      new IntersectionObserver(function(es){ vis = es[0].isIntersecting; }, {threshold:.15}).observe(el);
    } else vis = true;
    fn(k++); it = setInterval(tick, ms);
  }
  /* requestAnimationFrame loop that only runs while visible */
  function raf(el, frame){
    if (HA.reduced){ frame(null); return; }
    var vis = false, on = false, t0 = performance.now();
    function step(now){ if (!el.isConnected){ on = false; return; } if (!vis){ on = false; return; } frame((now - t0) / 1000); requestAnimationFrame(step); }
    if ("IntersectionObserver" in window){
      new IntersectionObserver(function(es){ vis = es[0].isIntersecting; if (vis && !on){ on = true; requestAnimationFrame(step); } }, {threshold:.05}).observe(el);
    } else { vis = true; on = true; requestAnimationFrame(step); }
  }
  function ro(label, cls){ var v = h("span", {class:"v"}, "–"); var el = h("div", {class:"ro " + (cls || "")}, v, h("span", {class:"l"}, label)); el.v = v; return el; }
  function proofOf(item, name){ return item.data[name] || item.data.bad; }
  function legend(item, keys){
    return h("div", {class:"pc-legend", "aria-label":"מקרא האותיות"}, item.data.legend.filter(function(l){ return !keys || keys.indexOf(l.k) >= 0; }).map(function(l){
      return h("span", null, h("b", {dir:"ltr"}, l.k), l.t);
    }));
  }
  function usedLetters(lines){ var s = {}; lines.forEach(function(l){ (function walk(f){ if (typeof f === "string") s[f] = 1; else { walk(f[1]); walk(f[2]); } })(l.f); }); return Object.keys(s); }
  function person(g, x, y, s, tone){
    g.append(S("circle", {cx:x, cy:y - s * .55, r:s * .3, fill:"var(--" + tone + ")"}),
      S("path", {d:"M" + (x - s * .5) + " " + (y + s * .45) + "c" + (s * .08) + " -" + (s * .5) + " " + (s * .92) + " -" + (s * .5) + " " + s + " 0", fill:"var(--" + tone + ")"}));
  }

  /* the kernel, line by line: returns {i, why, kind} for the first bad line, or null */
  function kernel(hyps, lines, goal, opt){
    opt = opt || {};
    var ok = {}; hyps.forEach(function(x){ ok[K(x)] = 1; });
    var trace = [];
    for (var i = 0; i < lines.length; i++){
      var L = lines[i], bad = null, kind = L.by;
      if (L.by === "hyp"){ if (!ok[K(L.f)]) bad = "הנוסחה " + F(L.f) + " לא ברשימת ההנחות."; }
      else if (L.by === "mp"){
        var a = L.from[0], b = L.from[1];
        if (!opt.skipOrder && !(a >= 0 && b >= 0 && a < i && b < i)) { bad = "השורה מצטטת את שורה " + (Math.max(a, b) + 1) + ", שנמצאת מתחתיה. מותר לצטט רק אחורה."; kind = "order"; }
        else if (K(lines[b].f) !== K(["->", lines[a].f, L.f])) {
          var B = lines[b].f;
          bad = (typeof B === "string" || B[0] !== "->") ? "שורה " + (b + 1) + " היא " + F(B) + ", ולא ״אם… אז…״." :
                K(B[1]) !== K(lines[a].f) ? "שורה " + (b + 1) + " היא " + F(B) + ", ולכן MP דורש ששורה " + (a + 1) + " תהיה " + F(B[1]) + ". היא " + F(lines[a].f) + "." :
                "מ-" + F(lines[a].f) + " ומ-" + F(B) + " נובע " + F(B[2]) + ", ולא " + F(L.f) + ".";
        }
      } else bad = "״" + L.by + "״ הוא לא כלל מוכר. הבודק לא מקבל צעד בלי הוכחה.";
      trace.push({i:i, ok:!bad, why:bad, kind:kind});
      if (bad) return {bad:i, why:bad, trace:trace};
    }
    var last = lines.length ? lines[lines.length - 1].f : null;
    if (!lines.length || K(last) !== K(goal)) return {bad:lines.length, why:"כל השורות תקינות, אבל ההוכחה לא מגיעה ליעד.", trace:trace};
    return {bad:-1, trace:trace};
  }
  HA.kernel58 = kernel; /* exposed for tools/check */

  function ruleChip(L){
    if (L.by === "hyp") return h("span", {class:"pc-rule hyp"}, "נתון");
    if (L.by === "mp") return h("span", {class:"pc-rule mp", dir:"ltr"}, "MP " + (L.from[0] + 1) + "·" + (L.from[1] + 1));
    return h("span", {class:"pc-rule bad", dir:"ltr"}, L.by);
  }
  function lineList(lines, onPick){
    var rows = lines.map(function(L, i){
      var b = h("button", {type:"button", class:"pc-row", "data-i":i, "aria-label":"שורה " + (i + 1) + ": " + F(L.f)},
        h("span", {class:"pc-n", dir:"ltr"}, String(i + 1).padStart(2, "0")), h("span", {class:"pc-f", dir:"ltr"}, F(L.f)), ruleChip(L), h("span", {class:"pc-st", "aria-hidden":"true"}));
      if (onPick) b.addEventListener("click", function(){ onPick(i); }); else b.disabled = true;
      return b;
    });
    var ol = h("div", {class:"pc-list", role:"list"}, rows.map(function(r){ return h("div", {role:"listitem"}, r); }));
    ol.rows = rows;
    ol.mark = function(i, cls){ rows[i].classList.remove("ok", "no", "cur", "ref", "dim", "reach"); if (cls) cls.split(" ").forEach(function(c){ rows[i].classList.add(c); }); };
    ol.clear = function(){ rows.forEach(function(r){ r.classList.remove("ok", "no", "cur", "ref", "dim", "reach"); }); };
    return ol;
  }
  /* DAG of a proof: layered by depth, edges from cited line to citing line */
  function proofDag(lines, opt){
    opt = opt || {};
    var depth = lines.map(function(){ return 0; });
    lines.forEach(function(L, i){ if (L.from) depth[i] = 1 + Math.max(depth[L.from[0]] || 0, depth[L.from[1]] || 0); });
    var maxD = Math.max.apply(null, depth), layers = [];
    for (var d = 0; d <= maxD; d++) layers.push([]);
    lines.forEach(function(_, i){ layers[depth[i]].push(i); });
    var W = opt.W || 360, H = opt.H || 300, pos = [];
    layers.forEach(function(Ls, d){ Ls.forEach(function(i, k){ pos[i] = [W - (W / Ls.length) * (k + .5), 26 + d * ((H - 52) / Math.max(1, maxD))]; }); });
    var sv = HA.svg(W, H, "pc-dag", opt.label || "גרף ההפניות בין השורות");
    sv.append(S("defs", null, S("marker", {id:"pc-ar" + (opt.id || ""), viewBox:"0 0 10 10", refX:9, refY:5, markerWidth:7, markerHeight:7, orient:"auto-start-reverse"}, S("path", {d:"M0 0L10 5L0 10z", class:"pc-arh"}))));
    var edges = [], nodes = [];
    lines.forEach(function(L, i){ (L.from || []).forEach(function(j){
      if (j < 0 || j >= lines.length) return;
      var p = pos[j], q = pos[i], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
      var e = S("line", {x1:p[0] + dx / len * 15, y1:p[1] + dy / len * 15, x2:q[0] - dx / len * 17, y2:q[1] - dy / len * 17, class:"pc-edge", "marker-end":"url(#pc-ar" + (opt.id || "") + ")"});
      e.from = j; e.to = i; edges.push(e); sv.append(e); }); });
    lines.forEach(function(L, i){
      var g = S("g", {class:"pc-node" + (L.by === "hyp" ? " hyp" : L.by === "mp" ? "" : " bad")});
      g.append(S("circle", {cx:pos[i][0], cy:pos[i][1], r:14}), S("text", {x:pos[i][0], y:pos[i][1] + 4, "text-anchor":"middle", text:String(i + 1)}));
      nodes.push(g); sv.append(g);
    });
    sv.focus = function(i){
      nodes.forEach(function(g, j){ g.classList.toggle("on", j === i); g.classList.toggle("ref", i != null && lines[i].from && lines[i].from.indexOf(j) >= 0); });
      edges.forEach(function(e){ e.classList.toggle("on", e.to === i); });
    };
    sv.state = function(i, cls){ nodes[i].classList.remove("ok", "no", "reach"); if (cls) nodes[i].classList.add(cls); };
    return sv;
  }

  /* ============ hero: a giant proof, a tiny kernel ============ */
  HA.register("hero-kernel", function(host, spec){
    var W = 640, H = 420, sv = HA.svg(W, H, "hk-svg", spec.label);
    var A = spec.a, B = spec.b;
    var gA = S("g", {class:"hk-who"}), gB = S("g", {class:"hk-who"});
    person(gA, W - 64, 310, 62, "t-done"); person(gB, 64, 310, 62, "t-done");
    gA.append(HA.htext(W - 64, 378, A.name, {class:"nm"}), HA.htext(W - 64, 397, A.role, {class:"rl"}));
    gB.append(HA.htext(64, 378, B.name, {class:"nm"}), HA.htext(64, 397, B.role, {class:"rl"}));
    sv.append(gA, gB);
    /* the proof: a tall scrolling document */
    var dx = 452, dy = 40, dw = 120, dh = 210;
    sv.append(S("defs", null, S("clipPath", {id:"hk-clip"}, S("rect", {x:dx, y:dy, width:dw, height:dh, rx:8}))));
    sv.append(S("rect", {x:dx, y:dy, width:dw, height:dh, rx:8, class:"hk-doc"}));
    var docG = S("g", {"clip-path":"url(#hk-clip)"}), bars = [];
    for (var i = 0; i < 26; i++){ var r = S("rect", {x:dx + 10 + (i % 3) * 6, height:4, rx:2, class:"hk-line"}); bars.push(r); docG.append(r); }
    sv.append(docG);
    sv.append(S("text", {x:dx + dw / 2, y:dy - 12, "text-anchor":"middle", class:"hk-cnt", text:"17,000,000 LINES"}));
    /* the kernel */
    var kx = 250, ky = 104, kw = 136, kh = 118;
    sv.append(S("rect", {x:kx, y:ky, width:kw, height:kh, rx:14, class:"hk-kernel"}));
    sv.append(S("text", {x:kx + kw / 2, y:ky - 12, "text-anchor":"middle", class:"hk-lab", text:"KERNEL"}));
    sv.append(S("text", {x:kx + 16, y:ky + 34, class:"hk-rule", text:"hyp ∈ allowed"}), S("text", {x:kx + 16, y:ky + 56, class:"hk-rule", text:"P, P→Q ⊢ Q"}), S("text", {x:kx + 16, y:ky + 78, class:"hk-rule", text:"cite < i"}));
    var gate = S("rect", {x:kx + 10, y:ky + 92, width:kw - 20, height:12, rx:6, class:"hk-gate"}); sv.append(gate);
    /* flying lines in, ticks out */
    var inL = [], outT = [];
    for (var j = 0; j < 7; j++){ var l = S("rect", {width:26, height:5, rx:2.5, class:"hk-fly"}); inL.push(l); sv.append(l); }
    for (var k = 0; k < 6; k++){ var t = S("g", {class:"hk-tick"}); t.append(S("circle", {r:9}), S("path", {d:"M-4 0l3 3 5-6", fill:"none"})); outT.push(t); sv.append(t); }
    var done = S("text", {x:150, y:92, "text-anchor":"middle", class:"hk-done", text:"0"}); sv.append(done);
    sv.append(S("text", {x:150, y:74, "text-anchor":"middle", class:"hk-small", text:"checked"}));
    var q = HA.htext(W / 2, H - 14, spec.q || "", {class:"hk-q"}); sv.append(q);
    function frame(t){
      if (t == null) t = 7.3;
      var sc = (t * 34) % 8;
      bars.forEach(function(r, i){ var y = dy + 8 + i * 8 - sc; r.setAttribute("y", y); r.setAttribute("width", 40 + ((i * 37) % 60)); });
      inL.forEach(function(l, i){ var p = ((t * .7) + i / inL.length) % 1, x = dx - 6 - p * (dx - 6 - (kx + kw - 14)); l.setAttribute("x", x - 26); l.setAttribute("y", 150 + Math.sin((p + i) * 6) * 18); l.setAttribute("opacity", .35 + .65 * (1 - p * .5)); });
      outT.forEach(function(g, i){ var p = ((t * .55) + i / outT.length) % 1, x = kx + 4 - p * (kx - 96); g.setAttribute("transform", "translate(" + x + "," + (165 + Math.cos((p + i) * 5) * 14) + ")"); });
      gate.setAttribute("opacity", .55 + .45 * Math.abs(Math.sin(t * 3)));
      done.textContent = HA.fmt(Math.min(17e6, Math.floor((t % 12) / 12 * 17e6)));
      q.setAttribute("opacity", HA.reduced || (t % 12) > 6 ? 1 : .35);
    }
    host.append(sv); frame(null);
    raf(sv, frame);
  });

  /* ============ minute 01: primes and zeros ============ */
  HA.register("zeta-strip", function(host, spec){
    var P = [], Z = [14.135, 21.022, 25.011, 30.425, 32.935, 37.586, 40.919, 43.327, 48.005, 49.774];
    for (var n = 2; n <= 100; n++){ var pr = true; for (var d = 2; d * d <= n; d++) if (n % d === 0){ pr = false; break; } if (pr) P.push(n); }
    responsive(host, function(host, nw){
      var W = nw ? 360 : 620, H = nw ? 486 : 400, sv = HA.svg(W, H, "zs-svg", spec.label);
      /* primes: number line 1..100 (math convention: left to right) */
      var x0 = 24, x1 = W - 24, y0 = 46, xs = function(v){ return x0 + (v - 1) / 99 * (x1 - x0); };
      sv.append(S("text", {x:x0, y:18, class:"zs-h", text:"PRIMES ≤ 100"}));
      sv.append(S("line", {x1:x0, x2:x1, y1:y0, y2:y0, class:"zs-ax"}));
      [1, 25, 50, 75, 100].forEach(function(v){ sv.append(S("text", {x:xs(v), y:y0 + 20, "text-anchor":"middle", class:"zs-t", text:v})); });
      var ticks = P.map(function(p){ var r = S("rect", {x:xs(p) - 1.6, y:y0 - 14, width:3.2, height:14, rx:1, class:"zs-p"}); sv.append(r); return r; });
      var pc = S("text", {x:x1, y:18, "text-anchor":"end", class:"zs-c", text:""}); sv.append(pc);
      /* zeros: the critical strip 0 < Re(s) < 1, height = t; labels alternate sides */
      var top = 112, bot = H - (nw ? 46 : 30), sx0 = W / 2 - (nw ? 46 : 70), sx1 = W / 2 + (nw ? 46 : 70);
      var ty = function(t){ return bot - (t - 10) / 42 * (bot - top); };
      sv.append(S("text", {x:x0, y:top - 18, class:"zs-h", text:"ZEROS OF ζ(s)"}));
      sv.append(S("rect", {x:sx0, y:top - 10, width:sx1 - sx0, height:bot - top + 10, class:"zs-strip"}));
      var mid = (sx0 + sx1) / 2;
      sv.append(S("line", {x1:mid, x2:mid, y1:top - 10, y2:bot, class:"zs-crit"}));
      sv.append(S("text", {x:mid, y:bot + (nw ? 36 : 20), "text-anchor":"middle", class:"zs-h", text:"Re(s) = 1/2"}));
      sv.append(S("text", {x:sx0, y:bot + 20, "text-anchor":"middle", class:"zs-t", text:"0"}), S("text", {x:sx1, y:bot + 20, "text-anchor":"middle", class:"zs-t", text:"1"}));
      var zs = Z.map(function(t, i){
        var g = S("g", {class:"zs-z"}), yy = ty(t), right = i % 2 === 0, lx = right ? sx1 + 10 : sx0 - 10;
        g.append(S("line", {x1:mid, x2:right ? sx1 + 6 : sx0 - 6, y1:yy, y2:yy, class:"zs-lead"}), S("circle", {cx:mid, cy:yy, r:5.5}),
          S("text", {x:lx, y:yy + 4, "text-anchor":right ? "start" : "end", class:"zs-zt", text:"½ + " + t.toFixed(2) + "i"}));
        sv.append(g); return g; });
      var cap = h("p", {class:"zs-cap small muted", "aria-live":"polite"});
      host.append(sv, h("div", {class:"zs-legend"}, h("span", null, h("i", {class:"p"}), "25 ראשוניים עד 100: נראים מפוזרים בלי סדר"), h("span", null, h("i", {class:"z"}), "עשרת האפסים הראשונים של זטא (ידועים מחישוב), כולם על הקו ½")), cap);
      function set(k){
        var np = k < 0 ? P.length : Math.min(P.length, k * 2), nz = k < 0 ? Z.length : Math.max(0, Math.min(Z.length, k - 12));
        ticks.forEach(function(r, i){ r.classList.toggle("on", i < np); });
        zs.forEach(function(g, i){ g.classList.toggle("on", i < nz); });
        pc.textContent = np + " / 25";
        cap.textContent = nz ? "ההשערה: לא רק אלה. כל האפסים ״המעניינים״, עד אינסוף, יושבים על הקו הזה." : "";
      }
      loop(sv, 380, function(k){ set(k < 0 ? -1 : k % 30); });
    });
  });

  /* ============ minute 02: how big is big ============ */
  HA.register("scale", function(host, spec){
    var rows = [
      {v:199, unit:"עמודים", t:"המאמר של OpenAI על quasi-Riemann", c:"t-done"},
      {v:250000, unit:"עמודים ויותר", t:"ההסבר המילולי ש-Claude כתב, ולא פורסם", c:"t-cur"},
      {v:17000000, unit:"שורות Lean", t:"ההוכחה עצמה, שמחשב בדק", c:"t-best"}];
    var max = Math.log10(17000000);
    var list = h("div", {class:"sc-rows", role:"list"}, rows.map(function(r){
      var bar = h("i", {style:{background:"var(--" + r.c + ")"}});
      var el = h("div", {class:"sc-row", role:"listitem"}, h("span", {class:"sc-v", dir:"ltr"}, HA.fmt(r.v)), h("span", {class:"sc-u"}, r.unit), h("span", {class:"sc-bar"}, bar), h("span", {class:"sc-t"}, r.t));
      el.bar = bar; el.w = 100 * Math.log10(r.v) / max; return el;
    }));
    var reader = h("div", {class:"sc-reader"}, HA.icon("person"), h("span", null, h("b", null, "קורא אנושי, עמוד בדקה, 8 שעות ביום: "), "רבע מיליון עמודים הם יותר מ-520 ימי עבודה. ", h("small", {class:"muted"}, "(החישוב שלנו: 250,000 ÷ 480)")));
    host.append(list, h("p", {class:"small muted sc-note"}, "הפסים בסקאלה לוגריתמית: כל שנתה פי 10. עמודים ושורות הן לא אותה יחידה, ולכן זו השוואה של סדרי גודל."), reader);
    function grow(){ Array.prototype.forEach.call(list.children, function(el){ el.bar.style.width = el.w + "%"; }); host.classList.add("on"); }
    HA.onSeen(list, grow);
  });

  /* ============ minute 03: two checks, one day ============ */
  HA.register("two-checkers", function(host, spec){
    var W = 600, H = 230, sv = HA.svg(W, H, "tc-svg", spec.label);
    sv.append(S("rect", {x:W - 140, y:60, width:110, height:110, rx:10, class:"tc-doc"}));
    for (var i = 0; i < 9; i++) sv.append(S("rect", {x:W - 128, y:74 + i * 10, width:50 + (i * 13) % 36, height:4, rx:2, class:"tc-line"}));
    sv.append(S("text", {x:W - 85, y:190, "text-anchor":"middle", class:"tc-lab", text:"PROOF · 20.11"}));
    var boxes = [["GROUP A", 50], ["GROUP B", 140]].map(function(b){
      var g = S("g", {class:"tc-box"});
      g.append(S("rect", {x:60, y:b[1], width:200, height:58, rx:12}), S("text", {x:160, y:b[1] + 22, "text-anchor":"middle", class:"tc-lab", text:b[0]}));
      var bar = S("rect", {x:76, y:b[1] + 34, width:0, height:8, rx:4, class:"tc-bar"}); g.append(S("rect", {x:76, y:b[1] + 34, width:168, height:8, rx:4, class:"tc-track"}), bar);
      var ok = S("g", {class:"tc-ok"}); ok.append(S("circle", {cx:280, cy:b[1] + 29, r:14}), S("path", {d:"M273 " + (b[1] + 29) + "l5 5 9-10", fill:"none"})); g.append(ok);
      sv.append(g); g.bar = bar; g.ok = ok; return g;
    });
    sv.append(S("path", {d:"M" + (W - 140) + " 115 C 380 115 380 79 300 79", class:"tc-wire"}), S("path", {d:"M" + (W - 140) + " 115 C 380 115 380 169 300 169", class:"tc-wire"}));
    var stamp = S("text", {x:160, y:28, "text-anchor":"middle", class:"tc-stamp", text:"21.11 · FULL CONFIDENCE"}); sv.append(stamp);
    host.append(sv, h("div", {class:"tc-legend"}, h("span", null, h("b", {dir:"ltr"}, "20.11"), " ההכרזה, וקובץ remark.pdf"), h("span", null, h("b", {dir:"ltr"}, "21.11"), " הצהרה משותפת של שתי קבוצות עצמאיות"), h("span", null, h("b", null, "Lean FRO"), " הריץ את הקוד בבודק של Lean")));
    function set(p){ boxes.forEach(function(g, i){ var q = Math.max(0, Math.min(1, p * 1.3 - i * .15)); g.bar.setAttribute("width", 168 * q); g.ok.setAttribute("opacity", q >= 1 ? 1 : .15); }); stamp.setAttribute("opacity", p >= .95 ? 1 : .2); }
    loop(sv, 120, function(k){ set(k < 0 ? 1 : Math.min(1, (k % 50) / 36)); });
  });

  /* ============ minute 05: a concept unlocks an answer ============ */
  HA.register("concept-unlock", function(host, spec){
    var W = 560, H = 120, sv = HA.svg(W, H, "cu-svg", spec.label);
    var axis = S("line", {y1:70, y2:70, class:"cu-ax"}); sv.append(axis);
    var ticks = [];
    for (var v = -3; v <= 5; v++){ var x = W / 2 + 40 + v * 50; if (v < 0) x = W / 2 + 40 + v * 50;
      var g = S("g", {class:"cu-tick" + (v < 0 ? " neg" : "")}); g.append(S("line", {x1:x, x2:x, y1:62, y2:78}), S("text", {x:x, y:100, "text-anchor":"middle", text:String(v)})); ticks.push(g); sv.append(g); }
    var dot = S("circle", {r:8, cy:70, class:"cu-dot"}); sv.append(dot);
    var arc = S("path", {class:"cu-arc", fill:"none"}); sv.append(arc);
    var disp = h("div", {class:"cu-calc", dir:"ltr", "aria-live":"polite"}, h("span", {class:"cu-exp"}, "2 − 3 = "), h("b", {class:"cu-res"}, "?"));
    var note = h("p", {class:"cu-note"});
    var btn = h("div", {class:"seg"}, ["לפני המושג", "אחרי המושג"].map(function(t, i){ return h("button", {type:"button", "aria-pressed":"false", onclick:function(){ touched = true; set(i); }}, t); }));
    var touched = false;
    host.append(h("div", {class:"cu-top"}, disp, btn), sv, note);
    function X(v){ return W / 2 + 40 + v * 50; }
    function set(m){
      btn.querySelectorAll("button").forEach(function(b, j){ b.setAttribute("aria-pressed", j === m ? "true" : "false"); });
      ticks.forEach(function(g){ if (g.classList.contains("neg")) g.setAttribute("opacity", m ? 1 : 0.12); });
      axis.setAttribute("x1", m ? X(-3) - 20 : X(0) - 10); axis.setAttribute("x2", X(5) + 20);
      dot.setAttribute("cx", m ? X(-1) : X(0)); dot.setAttribute("class", "cu-dot" + (m ? " ok" : " err"));
      arc.setAttribute("d", "M" + X(2) + " 60 Q " + ((X(2) + (m ? X(-1) : X(0))) / 2) + " 18 " + (m ? X(-1) : X(0)) + " 60");
      disp.querySelector(".cu-res").textContent = m ? "−1" : "ERROR";
      disp.classList.toggle("err", !m);
      note.innerHTML = ""; note.append(Desk.rich(m ? "**אחרי:** כשיש מושג של מספר שלילי, יש תשובה: ‎−1. המושג הוא שפתח את הדלת." : "**לפני:** בציר שמתחיל ב-0 אין לאן ללכת שלוש צעדים שמאלה מ-2. המחשבון נתקע."));
    }
    set(0);
    loop(sv, 2800, function(k){ set(k < 0 ? 1 : k % 2); }, function(){ return touched; });
  });

  /* ============ minute 06: fuzzy vs literal ============ */
  HA.register("fuzzy-literal", function(host, spec){
    var cands = [["V→K", .62], ["S", .21], ["K", .09], ["W→K", .05]];
    var bars = cands.map(function(c){ var i = h("i"); return h("div", {class:"fl-c"}, h("span", {dir:"ltr", class:"fl-f"}, c[0]), h("span", {class:"fl-b"}, i), h("span", {dir:"ltr", class:"fl-p"}, "0.00")); });
    var left = h("div", {class:"fl-pane fuzzy"}, h("span", {class:"tag-m", dir:"ltr"}, "LANGUAGE MODEL"), h("b", null, "מנחש: מה הצעד הבא, ובאיזו הסתברות"), h("div", {class:"fl-cands"}, bars), h("small", null, "גמיש, יצירתי, ויכול לטעות. (ההסתברויות להמחשה.)"));
    var checks = [
      {a:"S", b:"S→(V→K)", c:"V→K", ok:true}, {a:"V", b:"S→(V→K)", c:"V→K", ok:false}, {a:"N", b:"N→V", c:"V", ok:true}];
    var gate = h("div", {class:"fl-gate", dir:"ltr", "aria-live":"polite"});
    var right = h("div", {class:"fl-pane literal"}, h("span", {class:"tag-m", dir:"ltr"}, "KERNEL"), h("b", null, "בודק: האם הצורה מתאימה, בדיוק"), gate,
      h("div", {class:"fl-vers"}, [1, 2, 3].map(function(n){ return h("span", null, "גרסה " + n); })), h("small", null, "כמה גרסאות של הליבה, בשפות תכנות שונות."));
    host.append(h("div", {class:"fl"}, left, right));
    function set(k){
      bars.forEach(function(b, i){ var p = Math.max(.01, cands[i][1] + (k < 0 ? 0 : Math.sin(k * 1.7 + i * 2) * .06)); b.querySelector("i").style.width = (p * 100) + "%"; b.querySelector(".fl-p").textContent = p.toFixed(2); });
      var c = checks[k < 0 ? 1 : k % checks.length]; gate.innerHTML = "";
      gate.append(h("span", null, c.a), h("span", null, " , "), h("span", null, c.b), h("span", {class:"fl-arrow"}, " ⊢ "), h("span", null, c.c), h("b", {class:c.ok ? "ok" : "no"}, c.ok ? " ✓ PASS" : " ✗ FAIL"));
    }
    loop(left, 1600, set);
  });

  /* ============ the proof checker: you / run / trace ============ */
  HA.register("proofcheck", function(host, spec, item){
    var lines = proofOf(item, spec.proof), hyps = item.data.hyps, goal = item.data.goal;
    if (spec.mode === "run") return runMode(host, lines, hyps, goal, item);
    if (spec.mode === "trace") return traceMode(host, lines, item);
    var res = kernel(hyps, lines, goal), bad = res.bad;
    var cur = null, answered = {}, right = 0, found = false;
    var list = lineList(lines, pick), dag = proofDag(lines, {id:"y", label:"גרף ההפניות: כל חץ יוצא משורה מצוטטת אל השורה שמצטטת אותה"});
    var view = h("div", {class:"pc-kv", "aria-live":"polite"}), q = h("div", {class:"pc-q"});
    var bYes = h("button", {type:"button", class:"btn"}, HA.icon("check"), "עוברת"), bNo = h("button", {type:"button", class:"btn"}, HA.icon("x"), "נכשלת");
    var fb = h("p", {class:"pc-fb", "aria-live":"polite"});
    var score = h("div", {class:"readouts"}, ro("שורות שבדקתם"), ro("החלטות נכונות"), ro("השורה השבורה", "acc"));
    var solBtn = h("button", {type:"button", class:"btn primary"}, HA.icon("bulb"), "הראו לי את הפתרון, ולמה");
    var sol = h("div", {class:"solution-box", hidden:true});
    bYes.addEventListener("click", function(){ answer(true); }); bNo.addEventListener("click", function(){ answer(false); });
    solBtn.addEventListener("click", solve);
    function verdictOf(i){ var r = res.trace[i]; return r ? r.ok : true; }
    function pick(i){
      cur = i; list.rows.forEach(function(r, j){ r.classList.toggle("cur", j === i); r.classList.toggle("ref", !!(lines[i].from && lines[i].from.indexOf(j) >= 0)); });
      dag.focus(i);
      var L = lines[i]; view.innerHTML = ""; fb.textContent = "";
      view.append(h("span", {class:"tag-m", dir:"ltr"}, "KERNEL VIEW · LINE " + (i + 1)));
      if (L.by === "hyp") view.append(h("p", null, Desk.rich("השורה טוענת שהיא **נתון**. בודקים: האם " ), h("b", {dir:"ltr"}, F(L.f)), Desk.rich(" מופיעה ברשימת ההנחות?")),
        h("div", {class:"pc-hyps", dir:"ltr"}, hyps.map(function(x){ return h("span", {class: K(x) === K(L.f) ? "hit" : ""}, F(x)); })));
      else {
        var a = L.from[0], b = L.from[1];
        view.append(h("p", null, Desk.rich("השורה טוענת: **MP** משורות " + (a + 1) + " ו-" + (b + 1) + ". הכלל: מ-P ומ-P→Q כותבים Q.")),
          h("div", {class:"pc-tpl", dir:"ltr"},
            h("span", null, h("small", null, "line " + (a + 1) + " (P)"), h("b", null, F(lines[a].f))),
            h("span", null, h("small", null, "line " + (b + 1) + " (P→Q)"), h("b", null, F(lines[b].f))),
            h("span", {class:"res"}, h("small", null, "line " + (i + 1) + " (Q)"), h("b", null, F(L.f)))));
      }
      q.innerHTML = ""; q.append(h("span", null, "האם שורה " + (i + 1) + " עומדת בכלל?"), bYes, bNo);
    }
    function answer(yes){
      if (cur == null) return;
      var truth = verdictOf(cur), i = cur;
      if (!answered[i]){ answered[i] = true; if (yes === truth) right++; }
      fb.innerHTML = "";
      fb.className = "pc-fb " + (yes === truth ? "good" : "bad");
      fb.append(Desk.rich(yes === truth ? (truth ? "**נכון.** השורה עוברת." : "**נכון!** זו השורה השבורה. " + res.why) : (truth ? "**לא בדיוק.** בדקו שוב: השורה כן עומדת בכלל." : "**לא בדיוק.** הסתכלו שוב על שתי השורות המצוטטות.")));
      list.mark(i, (truth ? "ok" : "no") + " cur"); dag.state(i, truth ? "ok" : "no");
      if (!truth && !yes) found = true;
      update();
    }
    function update(){
      var n = Object.keys(answered).length;
      score.children[0].v.textContent = n + "/" + lines.length; score.children[1].v.textContent = right;
      score.children[2].v.textContent = found ? String(bad + 1) : "?";
      HA.emit(host, {checked:n, correct:right, found:found});
    }
    function solve(){
      sol.hidden = false; sol.innerHTML = "";
      list.clear(); var k = 0;
      function step(){
        if (k >= res.trace.length){ return; }
        var r = res.trace[k]; list.mark(k, r.ok ? "ok" : "no"); dag.state(k, r.ok ? "ok" : "no"); k++;
        if (r.ok) setTimeout(step, HA.reduced ? 0 : 160);
      }
      step(); if (HA.reduced) while (k < res.trace.length) step();
      var L = lines[bad];
      sol.append(h("div", {class:"sol-row"}, h("span", {class:"tag-m", dir:"ltr"}, "SOLUTION"), h("b", null, "שורה " + (bad + 1) + ": " ), h("span", {dir:"ltr"}, F(L.f) + "  ·  MP " + (L.from[0] + 1) + "·" + (L.from[1] + 1))),
        h("p", null, Desk.rich(res.why)),
        h("p", null, Desk.rich("**למה היא נראתה תקינה?** היא מצטטת את V, וגם V מופיע במסקנה V→K. אבל MP לא שואל ״מה מופיע איפשהו״. הוא שואל אם השורה הראשונה **שווה בדיוק** לחלק השמאלי של השנייה. החלק השמאלי של S→(V→K) הוא S.")),
        h("p", null, Desk.rich("**התיקון:** לצטט את שורה 5 (S) במקום שורה 8. ושימו לב: אף שורה אחרת לא השתנתה, והבודק לא היה צריך לקרוא אותן שוב.")));
      found = true; update();
    }
    var fig1 = h("figure", {class:"fig"}, list, h("figcaption", {class:"small muted"}, "ההוכחה של נועה (בדויה). המקרא:"), legend(item, usedLetters(lines)));
    var fig2 = h("figure", {class:"fig"}, dag, h("figcaption", {class:"small muted"}, "כל חץ: שורה שמצטטת שורה קודמת. השורה שבחרתם מודגשת, והשורות שהיא מצטטת מסומנות."));
    host.append(h("div", {class:"side2"}, fig1, fig2), h("div", {class:"pc-panel"}, view, q, fb), score, h("div", {class:"sol-ctl"}, solBtn), sol);
    pick(0); update();
  });

  function runMode(host, lines, hyps, goal, item){
    var res = kernel(hyps, lines, goal), list = lineList(lines, null);
    var walk = item.formal.blocks.filter(function(b){ return b.docKey === "check"; })[0].code;
    var frames = [{line:1, say:"מתחילים: ההנחות נכנסות לקבוצה, כדי לבדוק כל הנחה בצעד אחד.", vars:{i:"–", verdict:"…"}, upto:-1}];
    res.trace.forEach(function(r){
      var L = lines[r.i];
      var cl = L.by === "hyp" ? 5 : (r.ok ? 9 : (r.kind === "order" ? 8 : 9));
      frames.push({line:cl, upto:r.i, ok:r.ok, say:r.ok ? (L.by === "hyp" ? "שורה " + (r.i + 1) + ": ‏" + F(L.f) + " ברשימת ההנחות. עוברת." : "שורה " + (r.i + 1) + ": ‏MP משורות " + (L.from[0] + 1) + " ו-" + (L.from[1] + 1) + ". הצורה מתאימה. עוברת.") : "שורה " + (r.i + 1) + ": " + r.why + " הבודק מחזיר " + r.i + " ונעצר.",
        vars:{i:r.i, "line.by":L.by, verdict: r.ok ? "ok" : "return " + r.i}});
    });
    if (res.bad === -1) frames.push({line:12, upto:lines.length - 1, say:"השורה האחרונה היא היעד. הבודק מחזיר ‎-1: ההוכחה תקינה.", vars:{verdict:"-1"}});
    var p = HA.player({frames:frames, code:walk.lines.map(function(l){ return l.c; }), title:walk.title, render:function(f){
      list.clear(); for (var k = 0; k <= f.upto; k++){ var r = res.trace[k]; list.mark(k, (r && !r.ok ? "no" : "ok") + (k === f.upto ? " cur" : "")); }
    }});
    p.stage.append(list);
    host.append(p);
  }

  function traceMode(host, lines, item){
    var list = lineList(lines, onPick), dag = proofDag(lines, {id:"t", label:"גרף ההפניות של ההוכחה עם sorry"});
    var traced = false, reach = {}, say = h("div", {class:"pc-kv", "aria-live":"polite"}, h("p", null, "ההוכחה עוברת, עם אזהרה: יש בה sorry. הריצו מעקב אחורה מהשורה האחרונה."));
    var btn = h("button", {type:"button", class:"btn primary"}, HA.icon("arrowL"), "מעקב אחורה מהשורה האחרונה");
    var sum = h("div", {class:"readouts"}, ro("שורות שהמשפט נשען עליהן"), ro("הנחות בשימוש"), ro("sorry בשימוש", "acc"));
    btn.addEventListener("click", run);
    function run(){
      reach = {}; var stack = [lines.length - 1], order = [];
      while (stack.length){ var v = stack.pop(); if (reach[v]) continue; reach[v] = true; order.push(v); (lines[v].from || []).forEach(function(j){ stack.push(j); }); }
      list.clear(); lines.forEach(function(_, i){ list.mark(i, "dim"); dag.state(i, null); });
      var k = 0;
      (function step(){
        if (k >= order.length){ finish(); return; }
        var v = order[k++]; list.mark(v, "reach"); dag.state(v, "reach");
        setTimeout(step, HA.reduced ? 0 : 140);
      })();
    }
    function finish(){
      traced = true;
      var used = Object.keys(reach).map(Number), hy = used.filter(function(i){ return lines[i].by === "hyp"; }).length, so = used.filter(function(i){ return lines[i].by === "sorry"; }).length;
      sum.children[0].v.textContent = used.length + "/" + lines.length; sum.children[1].v.textContent = hy; sum.children[2].v.textContent = so;
      say.innerHTML = ""; say.append(h("p", null, Desk.rich("המעקב הגיע ל-" + used.length + " שורות. העלים שלו (שורות בלי הפניות): " + hy + " הנחות ו-" + so + " sorry. לחצו על ה-sorry שהמשפט **באמת** נשען עליו.")));
      HA.emit(host, {traced:true});
    }
    function onPick(i){
      var L = lines[i]; say.innerHTML = "";
      if (L.by !== "sorry"){ say.append(h("p", null, Desk.rich("שורה " + (i + 1) + " היא " + (L.by === "hyp" ? "הנחה מותרת." : "MP. היא לא עלה: היא נשענת על שורות אחרות.")))); return; }
      if (!traced){ say.append(h("p", null, Desk.rich("זה sorry. אבל האם המשפט תלוי בו? קודם הריצו את המעקב."))); return; }
      if (reach[i]){ list.mark(i, "no reach"); say.append(h("p", {class:"pc-fb bad"}, Desk.rich("**מצאתם.** שורה " + (i + 1) + " (" + F(L.f) + ") היא sorry, והמשפט K נשען עליה דרך שורה 5. עד שמישהו יוכיח אותה, ההוכחה לא שלמה."))); HA.emit(host, {traced:true, found:"sorry"}); }
      else { say.append(h("p", {class:"pc-fb"}, Desk.rich("שורה " + (i + 1) + " היא sorry, אבל **אף שורה בדרך ל-K לא מגיעה אליה**. היא לא מזיקה למשפט הזה."))); HA.emit(host, {traced:true, found:"unused"}); }
    }
    host.append(h("div", {class:"side2"}, h("figure", {class:"fig"}, list, legend(item, usedLetters(lines))), h("figure", {class:"fig"}, dag)), h("div", {class:"player-ctl"}, btn), say, sum);
  }

  /* ============ insight visuals ============ */
  HA.register("clue", function(host, spec, item){
    var lines = item.data.bad, W = 300, H = 250, sv = HA.svg(W, H, "cl-svg", spec.kind === "local" ? "שורה אחת ושתי השורות שהיא מצטטת" : "כל ההפניות מצביעות למעלה");
    var rowH = 20, y = function(i){ return 14 + i * rowH; };
    var rows = lines.map(function(L, i){
      var g = S("g", {class:"cl-row"});
      g.append(S("rect", {x:40, y:y(i) - 8, width:W - 60, height:16, rx:4}), S("text", {x:30, y:y(i) + 4, "text-anchor":"end", class:"cl-n", text:String(i + 1)}), S("text", {x:52, y:y(i) + 4, class:"cl-f", text:F(L.f)}));
      sv.append(g); return g;
    });
    var arrows = S("g"); sv.append(arrows);
    function arc(from, to, cls){ var x = W - 22, d = "M" + x + " " + y(from) + " C " + (x + 16) + " " + y(from) + " " + (x + 16) + " " + y(to) + " " + (x - 2) + " " + y(to); arrows.append(S("path", {d:d, class:"cl-arc " + cls, fill:"none"})); }
    var cap = h("p", {class:"small muted cl-cap", "aria-live":"polite"});
    host.append(sv, cap);
    var mp = lines.map(function(L, i){ return L.from ? i : -1; }).filter(function(i){ return i >= 0; });
    function set(k){
      arrows.innerHTML = "";
      if (spec.kind === "local"){
        var i = k < 0 ? 9 : mp[k % mp.length], L = lines[i];
        rows.forEach(function(g, j){ g.setAttribute("class", "cl-row" + (j === i ? " cur" : L.from.indexOf(j) >= 0 ? " ref" : " dim")); });
        L.from.forEach(function(j){ arc(i, j, "ok"); });
        cap.textContent = "שורה " + (i + 1) + ": מסתכלים רק על " + (L.from[0] + 1) + " ו-" + (L.from[1] + 1) + ". " + (lines.length - 3) + " שורות אחרות לא משנות.";
      } else {
        var bad = k < 0 ? true : (k % 3 === 2);
        rows.forEach(function(g){ g.setAttribute("class", "cl-row"); });
        mp.forEach(function(i){ lines[i].from.forEach(function(j){ arc(i, j, "ok faint"); }); });
        if (bad){ arc(2, 4, "no"); arrows.append(S("text", {x:W - 8, y:(y(2) + y(4)) / 2 + 4, "text-anchor":"end", class:"cl-x", text:"✗"})); rows[2].setAttribute("class", "cl-row cur"); }
        cap.textContent = bad ? "חץ אדום: שורה 3 מנסה לצטט את שורה 5, שמתחתיה. הבודק פוסל." : "כל החיצים עולים: כל שורה נשענת רק על שורות שכבר נבדקו.";
      }
    }
    loop(sv, 1500, set);
  });

  HA.register("ledger", function(host, spec){
    var rows = [
      {n:1, t:"פתיחת חשבון", ref:[], ok:true}, {n:2, t:"הפקדה", ref:[1], ok:true}, {n:3, t:"תשלום לספק", ref:[2], ok:true},
      {n:4, t:"החזר מהספק", ref:[3], ok:true}, {n:5, t:"העברה", ref:[7], ok:false}, {n:6, t:"סגירת חודש", ref:[2, 4], ok:true}];
    var tb = h("div", {class:"lg", role:"table", "aria-label":"ספר חשבונות בדוי"},
      h("div", {class:"lg-h", role:"row"}, h("span", {role:"columnheader"}, "#"), h("span", {role:"columnheader"}, "רשומה"), h("span", {role:"columnheader"}, "מפנה ל-"), h("span", {role:"columnheader"}, "ביקורת")),
      rows.map(function(r){ return h("div", {class:"lg-r", role:"row"}, h("span", {role:"cell", dir:"ltr"}, "#" + r.n), h("span", {role:"cell"}, r.t), h("span", {role:"cell", dir:"ltr"}, r.ref.map(function(x){ return "#" + x; }).join(", ") || "—"), h("span", {role:"cell", class:"lg-v"}, "")); }));
    var cap = h("p", {class:"small muted", "aria-live":"polite"});
    host.append(tb, cap);
    function set(k){
      var upto = k < 0 ? rows.length : k % (rows.length + 3);
      Array.prototype.forEach.call(tb.querySelectorAll(".lg-r"), function(el, i){
        var r = rows[i], seen = i < upto; el.className = "lg-r" + (i === upto - 1 ? " cur" : "") + (seen ? (r.ok ? " ok" : " no") : "");
        el.querySelector(".lg-v").textContent = seen ? (r.ok ? "✓ מתאים" : "✗ מפנה לרשומה שעוד לא קיימת") : "";
      });
      cap.textContent = upto >= 5 ? "רשומה #5 מפנה ל-#7, שעוד לא נרשמה. רואה החשבון פוסל, בלי לדעת מה העסק עושה." : "רואה החשבון עובר רשומה אחר רשומה, ובודק רק את ההפניות שלה.";
    }
    loop(tb, 1100, set);
  });

  /* ============ the induction proof, frame by frame ============ */
  HA.register("soundness", function(host, spec, item){
    var lines = item.data.good, F_ = spec.frames, i = 0;
    var W = 360, H = 270, sv = HA.svg(W, H, "sn-svg", "ההוכחה באינדוקציה: שורות שהוכחו נצבעות");
    var rowH = 22, y = function(k){ return 18 + k * rowH; };
    var rows = lines.map(function(L, k){ var g = S("g", {class:"sn-row"}); g.append(S("rect", {x:44, y:y(k) - 9, width:W - 70, height:18, rx:5}), S("text", {x:34, y:y(k) + 4, "text-anchor":"end", class:"sn-n", text:String(k + 1)}), S("text", {x:56, y:y(k) + 4, class:"sn-f", text:F(L.f) + (L.from ? "   MP " + (L.from[0] + 1) + "·" + (L.from[1] + 1) : "   hyp")})); sv.append(g); return g; });
    var arrows = S("g"); sv.append(arrows);
    var cap = h("div", {class:"proof-cap sn-cap", "aria-live":"polite"}), dots = h("div", {class:"proof-dots"});
    function arc(from, to, cls){ var x = W - 22; arrows.append(S("path", {d:"M" + x + " " + y(from) + " C " + (x + 18) + " " + y(from) + " " + (x + 18) + " " + y(to) + " " + (x - 2) + " " + y(to), class:"sn-arc " + cls, fill:"none"})); }
    function go(k){
      i = Math.max(0, Math.min(F_.length - 1, k)); var f = F_[i];
      arrows.innerHTML = "";
      rows.forEach(function(g, j){ g.setAttribute("class", "sn-row" + (j <= f.upto ? " ok" : "") + (j === f.cur ? " cur" : "") + (f.refs && f.refs.indexOf(j) >= 0 ? " ref" : "")); });
      (f.refs || []).forEach(function(j){ arc(f.cur, j, "ok"); });
      if (f.back){ arc(f.back[0], f.back[1], "no"); rows[f.back[1]].setAttribute("class", "sn-row bad"); }
      cap.innerHTML = ""; cap.append(h("span", {class:"tag-m", dir:"ltr"}, f.tag + " · " + (i + 1) + "/" + F_.length), h("p", null, Desk.rich(f.say)));
      Array.prototype.forEach.call(dots.children, function(d, j){ d.classList.toggle("on", j === i); d.setAttribute("aria-pressed", j === i ? "true" : "false"); });
      bp.disabled = i === 0; bn.disabled = i === F_.length - 1;
    }
    F_.forEach(function(_, j){ dots.append(h("button", {type:"button", "aria-label":"פריים " + (j + 1), onclick:function(){ go(j); }})); });
    var bp = h("button", {type:"button", class:"btn"}, HA.icon("prev"), "אחורה"), bn = h("button", {type:"button", class:"btn primary"}, "הצעד הבא", HA.icon("next"));
    bp.addEventListener("click", function(){ go(i - 1); }); bn.addEventListener("click", function(){ go(i + 1); });
    host.append(h("div", {class:"proof sn"}, sv, h("div", {class:"proof-side"}, cap, h("div", {class:"player-ctl"}, bp, bn), dots)));
    go(0);
  });

  /* ============ sudoku: checking vs finding ============ */
  function sdSolveCount(giv){
    var g = giv.map(function(r){ return r.slice(); }), tries = 0, solved = null;
    var row = [], col = [], box = [];
    for (var k = 0; k < 9; k++){ row.push({}); col.push({}); box.push({}); }
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++) if (g[r][c]){ row[r][g[r][c]] = col[c][g[r][c]] = box[(r / 3 | 0) * 3 + (c / 3 | 0)][g[r][c]] = 1; }
    (function rec(k){
      if (solved) return; if (k === 81){ solved = g.map(function(x){ return x.slice(); }); return; }
      var r = k / 9 | 0, c = k % 9; if (g[r][c]) return rec(k + 1);
      var b = (r / 3 | 0) * 3 + (c / 3 | 0);
      for (var v = 1; v <= 9 && !solved; v++){
        tries++;
        if (row[r][v] || col[c][v] || box[b][v]) continue;
        g[r][c] = v; row[r][v] = col[c][v] = box[b][v] = 1; rec(k + 1);
        if (solved) return;
        g[r][c] = 0; row[r][v] = col[c][v] = box[b][v] = 0;
      }
    })(0);
    return {tries:tries, sol:solved};
  }
  function sdGroups(){ var G = [], r, c, k; for (r = 0; r < 9; r++){ var a = []; for (c = 0; c < 9; c++) a.push([r, c]); G.push(a); } for (c = 0; c < 9; c++){ var b = []; for (r = 0; r < 9; r++) b.push([r, c]); G.push(b); } for (k = 0; k < 9; k++){ var x = []; for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) x.push([(k / 3 | 0) * 3 + r, (k % 3) * 3 + c]); G.push(x); } return G; }
  HA.sdSolve58 = sdSolveCount;
  function sdGrid(g, giv){
    var el = h("div", {class:"sd-grid", dir:"ltr", role:"img", "aria-label":"סודוקו 9 על 9"});
    var cells = [];
    for (var r = 0; r < 9; r++) for (var c = 0; c < 9; c++){ var d = h("span", {class:"sd-c" + (giv && giv[r][c] ? " giv" : "") + (c % 3 === 2 && c < 8 ? " br" : "") + (r % 3 === 2 && r < 8 ? " bb" : "")}, g[r][c] ? String(g[r][c]) : ""); cells.push(d); el.append(d); }
    el.cells = cells; return el;
  }
  HA.register("sudoku", function(host, spec, item){
    var giv = item.data.sudoku.givens, full = sdSolveCount(giv);
    var gA = sdGrid(giv, giv), gB = sdGrid(full.sol, giv);
    var rA = ro("ספרות שהפותר ניסה", "acc"), rB = ro("תאים שהבודק קרא"), rC = ro("פי כמה יותר עבודה");
    var bA = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "פתרו (חיפוש)"), bB = h("button", {type:"button", class:"btn primary"}, HA.icon("check"), "בדקו את הפתרון");
    var vA = 0, vB = 0;
    function ratio(){ rC.v.textContent = vA && vB ? "×" + HA.fmt(Math.round(vA / vB)) : "–"; HA.emit(host, {tries:vA, reads:vB}); }
    bA.addEventListener("click", function(){
      bA.disabled = true; var target = full.tries, t0 = performance.now(), dur = HA.reduced ? 0 : 2600;
      (function step(now){
        var p = dur ? Math.min(1, ((now || performance.now()) - t0) / dur) : 1, n = Math.round(target * p);
        rA.v.textContent = HA.fmt(n);
        gA.cells.forEach(function(d, k){ var r = k / 9 | 0, c = k % 9; if (!giv[r][c]) d.textContent = p >= 1 ? String(full.sol[r][c]) : (Math.random() < p ? String(full.sol[r][c]) : String(1 + ((k * 7 + n) % 9))); d.classList.toggle("try", p < 1 && !giv[r][c]); });
        if (p < 1) requestAnimationFrame(step); else { vA = target; bA.disabled = false; ratio(); }
      })();
    });
    bB.addEventListener("click", function(){
      bB.disabled = true; var G = sdGroups(), k = 0, reads = 0;
      (function step(){
        gB.cells.forEach(function(d){ d.classList.remove("chk"); });
        if (k >= G.length){ vB = reads; rB.v.textContent = HA.fmt(reads); bB.disabled = false; ratio(); return; }
        var grp = G[k++], seen = {}; grp.forEach(function(rc){ reads++; seen[full.sol[rc[0]][rc[1]]] = 1; gB.cells[rc[0] * 9 + rc[1]].classList.add("chk"); });
        rB.v.textContent = HA.fmt(reads);
        if (HA.reduced) step(); else setTimeout(step, 70);
      })();
    });
    host.append(h("div", {class:"side2 sd"},
      h("figure", {class:"fig"}, h("figcaption", {class:"sd-cap"}, h("b", null, "למצוא"), " · ניסוי וטעייה, תא אחר תא, ספרות 1 עד 9"), gA, h("div", {class:"player-ctl"}, bA)),
      h("figure", {class:"fig"}, h("figcaption", {class:"sd-cap"}, h("b", null, "לבדוק"), " · 27 קבוצות (שורות, עמודות, ריבועים), 9 תאים בכל אחת"), gB, h("div", {class:"player-ctl"}, bB))),
      h("div", {class:"readouts"}, rA, rB, rC),
      h("p", {class:"small muted"}, "הסודוקו בדוי (26 רמזים, פתרון יחיד). הפותר כאן הוא החיפוש הכי פשוט: שורה אחר שורה, ספרות 1 עד 9, וחזרה אחורה כשנתקעים. המספרים מחושבים בדפדפן."));
  });

  /* ============ dependency graphs: prereq · kahn · cut · unlock ============ */
  function layers(n, deps){ /* longest path from sources, ignoring edges that close cycles */
    var L = new Array(n).fill(0), changed = true, guard = 0;
    while (changed && guard++ < n + 2){ changed = false; deps.forEach(function(d){ if (L[d[0]] < L[d[1]] + 1 && L[d[1]] + 1 < n){ L[d[0]] = L[d[1]] + 1; changed = true; } }); }
    return L;
  }
  function graphModel(spec, item){
    if (spec.mode === "prereq") return {names:spec.nodes, deps:spec.deps, mono:false};
    if (spec.mode === "unlock"){
      var R = item.data.results, ids = R.nodes.map(function(x){ return x.id; }), deps = [];
      Object.keys(R.deps).forEach(function(a){ R.deps[a].forEach(function(b){ deps.push([ids.indexOf(a), ids.indexOf(b)]); }); });
      return {names:R.nodes.map(function(x){ return x.t; }), ids:ids, kinds:R.nodes.map(function(x){ return x.kind || "res"; }), deps:deps, mono:false};
    }
    var deps2 = item.data.fdeps.slice(), extra = null;
    if (spec.cycle){ extra = item.data.fcycle; deps2.push(extra); }
    return {names:item.data.files, deps:deps2, extra:extra, mono:true};
  }
  function drawGraph(G, nw, label, id){
    var n = G.names.length, lay = layers(n, G.extra ? G.deps.filter(function(d){ return d !== G.extra; }) : G.deps), maxL = Math.max.apply(null, lay);
    var per = []; for (var k = 0; k <= maxL; k++) per.push([]);
    lay.forEach(function(l, i){ per[l].push(i); });
    /* fewer crossings: order each layer by the mean slot of what its nodes depend on (barycenter) */
    var slot = []; per[0].forEach(function(i, k){ slot[i] = k; });
    for (var l2 = 1; l2 <= maxL; l2++){
      var bc = {}; per[l2].forEach(function(i){ var ds = G.deps.filter(function(d){ return d[0] === i && lay[d[1]] < l2; }).map(function(d){ return slot[d[1]] / Math.max(1, per[lay[d[1]]].length - 1); }); bc[i] = ds.length ? ds.reduce(function(a, b){ return a + b; }, 0) / ds.length : .5; });
      per[l2].sort(function(a, b){ return bc[a] - bc[b] || a - b; }); per[l2].forEach(function(i, k){ slot[i] = k; });
    }
    var W = nw ? 360 : 720, H = nw ? 110 + maxL * 92 : 70 + Math.max.apply(null, per.map(function(p){ return p.length; })) * 78, pos = [];
    per.forEach(function(ids, l){ ids.forEach(function(i, k){
      if (nw) pos[i] = [W - (W / ids.length) * (k + .5), 44 + l * 92];
      else pos[i] = [W - 70 - l * ((W - 140) / Math.max(1, maxL)), (H / ids.length) * (k + .5)];
    }); });
    var sv = HA.svg(W, H, "dg-svg", label);
    sv.append(S("defs", null, S("marker", {id:"dg-ar" + id, viewBox:"0 0 10 10", refX:9, refY:5, markerWidth:7, markerHeight:7, orient:"auto-start-reverse"}, S("path", {d:"M0 0L10 5L0 10z", class:"dg-arh"})),
      S("marker", {id:"dg-arx" + id, viewBox:"0 0 10 10", refX:9, refY:5, markerWidth:7, markerHeight:7, orient:"auto-start-reverse"}, S("path", {d:"M0 0L10 5L0 10z", class:"dg-arh x"}))));
    var bh = 40, edges = [], nodes = [], bws = [];
    per.forEach(function(ids){ ids.forEach(function(i){ bws[i] = nw ? Math.min(112, W / ids.length - 8) : 116; }); });
    function clip(i, ux, uy){ var bw = bws[i]; return Math.min(Math.abs((bw / 2) / (ux || 1e-9)), Math.abs((bh / 2) / (uy || 1e-9))) + 3; }
    G.deps.forEach(function(d){
      var a = pos[d[0]], b = pos[d[1]], dx = a[0] - b[0], dy = a[1] - b[1], len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len;
      var tb = clip(d[1], ux, uy), ta = clip(d[0], ux, uy);
      var x1 = b[0] + ux * tb, y1 = b[1] + uy * tb, x2 = a[0] - ux * ta, y2 = a[1] - uy * ta;
      var isX = G.extra && d === G.extra, span = Math.abs(lay[d[0]] - lay[d[1]]), off = isX ? 64 : span > 1 ? 34 * (span - 1) + 16 : 0;
      /* long edges and the cycle edge bend away from the boxes they would cross */
      var mx = (x1 + x2) / 2 + (nw ? off : 0), my = (y1 + y2) / 2 - (nw ? 0 : off) * (isX ? -1 : 1);
      var path = off ? "M" + x1 + " " + y1 + " Q " + mx + " " + my + " " + x2 + " " + y2 : "M" + x1 + " " + y1 + " L" + x2 + " " + y2;
      var e = S("path", {d:path, class:"dg-edge" + (isX ? " x" : ""), fill:"none", "marker-end":"url(#dg-ar" + (isX ? "x" : "") + id + ")"});
      e.d = d; edges.push(e); sv.append(e);
    });
    G.names.forEach(function(name, i){
      var g = S("g", {class:"dg-node" + (G.kinds ? " k-" + G.kinds[i] : "")}), x = pos[i][0], y = pos[i][1], bw = bws[i];
      g.append(S("rect", {x:x - bw / 2, y:y - bh / 2, width:bw, height:bh, rx:10}));
      g.append(G.mono ? S("text", {x:x, y:y + 5, "text-anchor":"middle", class:"dg-t mono", text:name}) : HA.htext(x, y + 5, name, {class:"dg-t"}));
      var badge = S("g", {class:"dg-badge"}); badge.append(S("circle", {cx:x + bw / 2 - 2, cy:y - bh / 2 + 2, r:10}), S("text", {x:x + bw / 2 - 2, y:y - bh / 2 + 6, "text-anchor":"middle", text:""}));
      g.append(badge); g.badge = badge.lastChild; g.ord = S("text", {x:x - bw / 2 + 4, y:y - bh / 2 - 5, class:"dg-ord", text:""}); g.append(g.ord);
      nodes.push(g); sv.append(g);
    });
    sv.nodes = nodes; sv.edges = edges; sv.pos = pos;
    return sv;
  }
  HA.register("depgraph", function(host, spec, item){
    var G = graphModel(spec, item), n = G.names.length;
    if (spec.mode === "unlock") return unlockMode(host, spec, item, G);
    var sv = null, waiting, users, queue, done, order, removed = false, semester = 0, stuckN = 0;
    var qv = h("div", {class:"dg-q", "aria-live":"polite"}), say = h("p", {class:"dg-say", "aria-live":"polite"});
    var bStep = h("button", {type:"button", class:"btn primary"}, HA.icon("next"), spec.mode === "prereq" ? "הסמסטר הבא" : "צעד");
    var bAll = h("button", {type:"button", class:"btn"}, HA.icon("play"), "עד הסוף"), bReset = h("button", {type:"button", class:"btn", "aria-label":"מההתחלה"}, HA.icon("reset"), "איפוס");
    var cutBtn = spec.mode === "cut" ? h("button", {type:"button", class:"btn dg-cut"}, HA.icon("x"), "מחקו את ההפניה Zeros → Strip") : null;
    var rDone = ro(spec.mode === "prereq" ? "קורסים שעברתם" : "קבצים שנבדקו", "acc"), rLeft = ro("מחכים");
    var wrap = h("div", {class:"dg-stage"});
    function deps(){ return G.deps.filter(function(d){ return !(removed && d === G.extra); }); }
    function reset(){
      waiting = new Array(n).fill(0); users = []; for (var i = 0; i < n; i++) users.push([]);
      deps().forEach(function(d){ waiting[d[0]]++; users[d[1]].push(d[0]); });
      queue = []; for (var v = 0; v < n; v++) if (!waiting[v]) queue.push(v);
      done = 0; order = []; semester = 0; draw(null); say.textContent = spec.mode === "prereq" ? "בתחילת הדרך: רק קורסים בלי דרישות קדם פתוחים." : "המספר על כל קובץ: כמה הפניות שלו עוד לא נבדקו. בתור: מי שהמספר שלו 0.";
    }
    function draw(justDone){
      if (!sv) return;
      sv.nodes.forEach(function(g, i){
        var st = order.indexOf(i) >= 0 ? "done" : queue.indexOf(i) >= 0 ? "ready" : "wait";
        g.setAttribute("class", "dg-node " + st + (justDone && justDone.indexOf(i) >= 0 ? " now" : "") + (stuckN && st === "wait" ? " stuck" : ""));
        g.badge.textContent = st === "done" ? "✓" : String(waiting[i]);
        g.ord.textContent = order.indexOf(i) >= 0 ? (spec.mode === "prereq" ? "" : "#" + (order.indexOf(i) + 1)) : "";
      });
      sv.edges.forEach(function(e){ e.style.display = removed && e.d === G.extra ? "none" : ""; e.classList.toggle("used", order.indexOf(e.d[1]) >= 0); });
      qv.innerHTML = "";
      qv.append(h("span", {class:"tag-m", dir:"ltr"}, spec.mode === "prereq" ? "OPEN NOW" : "QUEUE"), h("span", {dir: G.mono ? "ltr" : "rtl", class: G.mono ? "" : "he"}, queue.length ? queue.slice().sort(function(a, b){ return a - b; }).map(function(i){ return G.names[i]; }).join(G.mono ? ", " : " · ") : "—"));
      rDone.v.textContent = done + "/" + n; rLeft.v.textContent = String(n - done - queue.length);
      bStep.disabled = !queue.length; bAll.disabled = !queue.length;
      HA.emit(host, {done:done, stuck: !queue.length ? n - done : 0, cycle: !!(G.extra && !removed)});
    }
    function step(){
      if (!queue.length) return;
      var take;
      if (spec.mode === "prereq"){ take = queue.slice(); queue = []; semester++; }
      else { queue.sort(function(a, b){ return a - b; }); take = [queue.shift()]; }
      take.forEach(function(v){ done++; order.push(v); users[v].forEach(function(u){ if (--waiting[u] === 0) queue.push(u); }); });
      stuckN = !queue.length && done < n ? n - done : 0;
      draw(take);
      var names = take.map(function(i){ return G.names[i]; });
      if (spec.mode === "prereq") say.textContent = "סמסטר " + semester + ": " + names.join(", ") + "." + (queue.length ? " עכשיו נפתחו: " + queue.map(function(i){ return G.names[i]; }).join(", ") + "." : done === n ? " סיימתם את כל המסלול." : "");
      else if (stuckN) say.textContent = "התור ריק, ועדיין " + stuckN + " קבצים לא נבדקו: " + G.names.filter(function(_, i){ return order.indexOf(i) < 0; }).join(", ") + ". המונים שלהם לא יגיעו לאפס לעולם. יש מעגל.";
      else if (done === n) say.textContent = "כל " + n + " הקבצים נבדקו. הסדר: " + order.map(function(i){ return G.names[i]; }).join(", ") + ".";
      else say.textContent = "נבדק " + names[0] + ". כל מי שמצטט אותו ירד ב-1.";
    }
    function all(){ var k = 0; (function go(){ if (!queue.length || k++ > 3 * n) return; step(); if (HA.reduced) go(); else setTimeout(go, 260); })(); }
    bStep.addEventListener("click", step); bAll.addEventListener("click", all); bReset.addEventListener("click", function(){ stuckN = 0; reset(); });
    if (cutBtn) cutBtn.addEventListener("click", function(){ removed = true; cutBtn.disabled = true; stuckN = 0; reset(); say.textContent = "ההפניה נמחקה. נועה תוכיח את הלמה בלי Strip. הריצו שוב."; });
    responsive(wrap, function(w, nw){
      sv = drawGraph(G, nw, spec.label || "", spec.mode + (spec.cycle ? "c" : ""));
      if (cutBtn) sv.edges.forEach(function(e){ if (e.d === G.extra){ e.style.cursor = "pointer"; e.addEventListener("click", function(){ cutBtn.click(); }); } });
      w.append(sv); if (waiting) draw(null);
    });
    host.append(wrap, h("div", {class:"dg-legend"}, h("span", null, h("i", {class:"wait"}), spec.mode === "prereq" ? "מחכה לדרישות קדם" : "מחכה"), h("span", null, h("i", {class:"ready"}), "מוכן (בתור)"), h("span", null, h("i", {class:"done"}), spec.mode === "prereq" ? "עברתם" : "נבדק"), G.extra ? h("span", null, h("i", {class:"x"}), "ההפניה שסוגרת מעגל") : null,
      h("span", null, "חץ: ", h("span", {dir:"ltr"}, "A → B"), " = ״B מחכה ל-A״")),
      qv, h("div", {class:"player-ctl"}, bStep, bAll, bReset, cutBtn), say, h("div", {class:"readouts"}, rDone, rLeft));
    reset();
  });
  function unlockMode(host, spec, item, G){
    var n = G.names.length, proven = {}, sv = null, cur = null;
    var say = h("p", {class:"dg-say", "aria-live":"polite"}, "שלוש השערות בשורה הראשונה. סמנו השערה כמוכחת, וראו מה נפתח.");
    var toggles = h("div", {class:"seg"}, ["RH", "GRH"].map(function(id){ var b = h("button", {type:"button", "aria-pressed":"false"}, id === "RH" ? "השערת רימן הוכחה" : "GRH הוכחה"); b.addEventListener("click", function(){ proven[id] = !proven[id]; b.setAttribute("aria-pressed", proven[id] ? "true" : "false"); update(true); }); return b; }));
    var rU = ro("תוצאות שנפתחו", "acc"), rL = ro("עדיין נעולות");
    var wrap = h("div", {class:"dg-stage"});
    function status(){
      var ok = {}; Object.keys(proven).forEach(function(k){ if (proven[k]) ok[k] = true; });
      var changed = true; while (changed){ changed = false; G.ids.forEach(function(id){ if (ok[id] || G.kinds[G.ids.indexOf(id)] !== "res") return; var ds = item.data.results.deps[id]; if (ds.every(function(d){ return ok[d]; })){ ok[id] = true; changed = true; } }); }
      return ok;
    }
    function update(animate){
      var ok = status(), u = G.ids.filter(function(id, i){ return G.kinds[i] === "res" && ok[id]; }).length;
      if (sv) sv.nodes.forEach(function(g, i){ var id = G.ids[i]; g.setAttribute("class", "dg-node k-" + G.kinds[i] + (ok[id] ? " done" + (animate ? " now" : "") : G.kinds[i] === "res" ? " wait" : "") + (cur === i ? " sel" : "")); g.badge.textContent = ok[id] ? "✓" : G.kinds[i] === "open" ? "?" : ""; });
      if (sv) sv.edges.forEach(function(e){ e.classList.toggle("used", !!ok[G.ids[e.d[1]]]); });
      rU.v.textContent = u + "/8"; rL.v.textContent = String(8 - u);
      HA.emit(host, {unlocked:u, inspect: cur != null ? G.ids[cur] : null});
    }
    function inspect(i){
      cur = i; var id = G.ids[i], ok = status();
      if (G.kinds[i] !== "res"){ say.textContent = G.names[i] + (G.kinds[i] === "open" ? ": השערה פתוחה. אף אחד לא הוכיח אותה, ולכן אי אפשר לסמן אותה." : ": השערה. סמנו אותה בכפתורים."); update(false); return; }
      var miss = item.data.results.deps[id].filter(function(d){ return !ok[d]; }).map(function(d){ return G.names[G.ids.indexOf(d)]; });
      say.textContent = ok[id] ? G.names[i] + " נפתחה: כל מה שהיא נשענת עליו הוכח." : G.names[i] + " עדיין נעולה. חסר: " + miss.join(", ") + "." + (miss.indexOf("השערה פתוחה אחרת") >= 0 ? " גם אם כל השאר יוכח, היא תחכה להשערה הפתוחה." : "");
      update(false);
    }
    responsive(wrap, function(w, nw){
      sv = drawGraph(G, nw, spec.label || "", "u");
      sv.nodes.forEach(function(g, i){ g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", G.names[i]);
        g.addEventListener("click", function(){ inspect(i); }); g.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); inspect(i); } }); });
      w.append(sv); update(false);
    });
    host.append(toggles, wrap, h("div", {class:"dg-legend"}, h("span", null, h("i", {class:"conj"}), "השערה"), h("span", null, h("i", {class:"wait"}), "תוצאה נעולה"), h("span", null, h("i", {class:"done"}), "נפתחה"), h("span", null, "לחצו על צומת כדי לראות למה")), say, h("div", {class:"readouts"}, rU, rL));
  }

  /* ============ day 3: three kernels ============ */
  HA.register("crosscheck", function(host, spec, item){
    var lines = proofOf(item, spec.proof), hyps = item.data.hyps, goal = item.data.goal, ran = 0, blamed = null;
    var list = lineList(lines, null);
    var cards = spec.kernels.map(function(kd){
      var out = h("div", {class:"xc-out", "aria-live":"polite"}, "טרם הורץ");
      var run = h("button", {type:"button", class:"btn"}, HA.icon("play"), "הרצה"), blame = h("button", {type:"button", class:"btn xc-blame", "aria-pressed":"false"}, "הוא טועה");
      var card = h("div", {class:"xc-card"}, h("div", {class:"xc-h"}, h("b", {dir:"ltr"}, "KERNEL " + kd.id), h("span", {class:"chip", dir:"ltr"}, kd.lang)), out, h("div", {class:"xc-btns"}, run, blame));
      card.kd = kd; card.ran = false;
      run.addEventListener("click", function(){ doRun(card); });
      blame.addEventListener("click", function(){ blamed = kd.id; cards.forEach(function(c){ c.querySelector(".xc-blame").setAttribute("aria-pressed", c === card ? "true" : "false"); c.classList.toggle("blamed", c === card); }); verdict(); });
      card.out = out; return card;
    });
    var say = h("p", {class:"dg-say", "aria-live":"polite"}, "שלוש גרסאות של הליבה (בדויות) על אותה הוכחה. הריצו את כולן.");
    var bAll = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "הריצו את שלושתם");
    bAll.addEventListener("click", function(){ cards.forEach(doRun); });
    function doRun(card){
      var r = kernel(hyps, lines, goal, {skipOrder: card.kd.skip === "order"});
      card.res = r; card.out.innerHTML = "";
      card.out.append(r.bad === -1 ? h("span", {class:"ok"}, "✓ ACCEPT") : h("span", {class:"no"}, "✗ REJECT · line " + (r.bad + 1)));
      card.out.setAttribute("dir", "ltr");
      if (!card.ran){ card.ran = true; ran++; }
      if (ran === cards.length){ var acc = cards.filter(function(c){ return c.res.bad === -1; }).length; say.textContent = "מחלוקת: " + acc + " אישר, " + (cards.length - acc) + " פסלו בשורה 2. סמנו את מי שלא מסכים עם הרוב."; list.mark(1, "no cur"); }
      HA.emit(host, {ran:ran, blamed:blamed});
    }
    function verdict(){
      var c = cards.filter(function(x){ return x.kd.id === blamed; })[0];
      if (ran < cards.length){ say.textContent = "קודם הריצו את שלושתם."; HA.emit(host, {ran:ran, blamed:null}); return; }
      say.innerHTML = ""; say.append(Desk.rich(c.kd.skip ? "**נכון.** Kernel " + c.kd.id + " אישר את שורה 2, שמצטטת את שורה 3 שמתחתיה. הבאג: הוא דילג על הבדיקה ״מצטטים רק אחורה״. שני האחרים תפסו את זה." : "**לא.** Kernel " + c.kd.id + " פסל את שורה 2, כמו הרוב. חפשו את מי שאישר."));
      HA.emit(host, {ran:ran, blamed:blamed});
    }
    host.append(h("div", {class:"side2"}, h("figure", {class:"fig"}, list, h("figcaption", {class:"small muted"}, "שורה 2 מצטטת את שורה 3. האם זה בסדר?")), h("div", {class:"xc-cards"}, cards)), h("div", {class:"player-ctl"}, bAll), say);
  });

  /* ============ day 4: which statement did we prove? ============ */
  HA.register("spec", function(host, spec){
    var picked = 0, right = false;
    var say = h("div", {class:"sp-say", "aria-live":"polite"});
    var opts = h("div", {class:"sp-opts", role:"group", "aria-label":"שלושה תרגומים לקוד"}, spec.options.map(function(o, i){
      var b = h("button", {type:"button", class:"sp-opt", "aria-pressed":"false"}, h("span", {class:"tag-m", dir:"ltr"}, "OPTION " + (i + 1)), h("b", {dir:"ltr"}, "theorem : " + F(o.f)));
      b.addEventListener("click", function(){
        picked++; opts.querySelectorAll("button").forEach(function(x, j){ x.setAttribute("aria-pressed", j === i ? "true" : "false"); x.classList.toggle("ok", j === i && o.ok); x.classList.toggle("no", j === i && !o.ok); });
        if (o.ok) right = true;
        say.innerHTML = ""; say.append(h("p", null, h("b", null, o.ok ? "✓ " : "✗ "), Desk.rich(o.say)));
        HA.emit(host, {picked:picked, right:o.ok});
      });
      return b;
    }));
    host.append(h("div", {class:"sp-want"}, h("span", {class:"tag-m", dir:"ltr"}, "NOA MEANT"), h("b", null, "״" + spec.want + "״")), opts, say,
      h("p", {class:"small muted"}, "R = יורד גשם, N = לילה, K = מאטים. הבודק יאשר הוכחה של כל אחד מהם, אם היא נכונה. הוא לא יודע איזה מהם נועה התכוונה."));
  });

  /* ============ static figures for the lesson sheet ============ */
  function FD(){ return window.DESK_ITEM; }
  var T = {
    he:{lines:"שורות ההוכחה", dag:"גרף ההפניות", solve:"למצוא: 80,474 ניסיונות", check:"לבדוק: 243 קריאות", rh:"הוכחו: RH, GRH"},
    en:{lines:"Proof lines", dag:"Citation graph", solve:"Find: 80,474 tries", check:"Check: 243 reads", rh:"Proved: RH, GRH"}};
  function figBox(title){ return h("div", {class:"fx", dir:"ltr"}, title ? h("div", {class:"fx-t"}, title) : null); }
  function staticList(lines, marks){
    var W = 330, rowH = 22, H = 14 + lines.length * rowH, sv = HA.svg(W, H, "fx-list");
    lines.forEach(function(L, i){
      var y = 10 + i * rowH, m = marks ? marks[i] : null;
      sv.append(S("rect", {x:2, y:y, width:W - 4, height:18, rx:4, class:"fx-row " + (m || "")}), S("text", {x:12, y:y + 13, class:"fx-n", text:String(i + 1).padStart(2, "0")}),
        S("text", {x:42, y:y + 13, class:"fx-f", text:F(L.f)}), S("text", {x:W - 12, y:y + 13, "text-anchor":"end", class:"fx-r", text:L.by === "mp" ? "MP " + (L.from[0] + 1) + "·" + (L.from[1] + 1) : L.by}));
    });
    return sv;
  }
  function staticGraph(G, label){ var sv = drawGraph(G, false, label, "f" + Math.random().toString(36).slice(2, 6)); return sv; }
  HA.figs = {
    proof: function(lang){
      var D = FD(), lines = D.data.bad, res = kernel(D.data.hyps, lines, D.data.goal), marks = lines.map(function(_, i){ return i < res.bad ? "ok" : i === res.bad ? "no" : ""; });
      var box = figBox(); var row = h("div", {class:"fx-2"}, h("div", null, h("div", {class:"fx-t"}, T[lang].lines), staticList(lines, marks)), h("div", null, h("div", {class:"fx-t"}, T[lang].dag), proofDag(lines, {id:"f", W:330, H:300})));
      box.append(row, h("div", {class:"fx-leg"}, D.data.legend.slice(0, 6).map(function(l){ return h("span", null, h("b", null, l.k), " = " + (lang === "he" ? l.t : ({R:"it rains", W:"road is wet", S:"road is slippery", N:"night", V:"low visibility", K:"slow down"})[l.k])); })));
      return box;
    },
    induction: function(lang){
      var D = FD(), lines = D.data.good, steps = [[0, null, "BASE"], [2, [0, 1], "STEP"], [9, [4, 8], "ANY i"], [10, [7, 9], "DONE"], [1, null, "✗ FORWARD", [2, 4]]];
      var box = figBox(), row = h("div", {class:"fx-5"});
      steps.forEach(function(s){
        var W = 150, rowH = 15, H = 26 + lines.length * rowH, sv = HA.svg(W, H, "fx-mini");
        sv.append(S("text", {x:W / 2, y:12, "text-anchor":"middle", class:"fx-tag", text:s[2]}));
        lines.forEach(function(L, i){ var y = 20 + i * rowH, cls = i <= s[0] ? "ok" : ""; if (s[1] && s[1].indexOf(i) >= 0) cls += " ref"; if (s[3] && i === s[3][1]) cls = "no"; if (s[3] && i === s[3][0]) cls = "cur";
          sv.append(S("rect", {x:2, y:y, width:W - 22, height:12, rx:3, class:"fx-row " + cls}), S("text", {x:8, y:y + 9.5, class:"fx-f sm", text:(i + 1) + "  " + F(L.f)})); });
        if (s[3]){ var a = 20 + s[3][0] * rowH + 6, b = 20 + s[3][1] * rowH + 6; sv.append(S("path", {d:"M" + (W - 20) + " " + a + " C " + (W - 4) + " " + a + " " + (W - 4) + " " + b + " " + (W - 20) + " " + b, class:"fx-arc no", fill:"none"})); }
        row.append(sv);
      });
      box.append(row); return box;
    },
    sudoku: function(lang){
      var D = FD(), giv = D.data.sudoku.givens, full = sdSolveCount(giv);
      var box = figBox(); box.classList.add("fx-sd");
      box.append(h("div", {class:"fx-2"}, h("div", null, h("div", {class:"fx-t"}, T[lang].solve), sdGrid(giv, giv)), h("div", null, h("div", {class:"fx-t"}, T[lang].check), sdGrid(full.sol, giv))));
      return box;
    },
    files: function(lang){ var D = FD(), G = graphModel({mode:"kahn"}, D), sv = staticGraph(G, ""); var ord = [0, 1, 2, 3, 4, 5, 6]; sv.nodes.forEach(function(g, i){ g.setAttribute("class", "dg-node done"); g.badge.textContent = "✓"; g.ord.textContent = "#" + (ord.indexOf(i) + 1); }); var b = figBox(); b.append(sv); return b; },
    cycle: function(lang){ var D = FD(), G = graphModel({mode:"kahn", cycle:true}, D), sv = staticGraph(G, ""); sv.nodes.forEach(function(g, i){ var ok = i <= 3; g.setAttribute("class", "dg-node " + (ok ? "done" : "wait stuck")); g.badge.textContent = ok ? "✓" : ""; g.ord.textContent = ok ? "#" + (i + 1) : ""; }); var b = figBox(); b.append(sv); return b; },
    unlock: function(lang){
      var D = FD(), G = graphModel({mode:"unlock"}, D); if (lang === "en") G.names = G.ids.map(function(id){ return id === "X" ? "Open conj." : id; });
      var sv = staticGraph(G, ""), ok = {RH:1, GRH:1, T1:1, T2:1, T3:1, T4:1, T5:1, T6:1, T8:1};
      sv.nodes.forEach(function(g, i){ var id = G.ids[i]; g.setAttribute("class", "dg-node k-" + G.kinds[i] + (ok[id] ? " done" : " wait")); g.badge.textContent = ok[id] ? "✓" : G.kinds[i] === "open" ? "?" : ""; });
      var b = figBox(T[lang].rh); b.append(sv); return b;
    }
  };
})();
