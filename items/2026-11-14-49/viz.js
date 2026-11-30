/* =========================================================================
   Item plugin · 2026-11-14-49 · "Price war" (personalised pricing)
   Registers item-specific visuals with HA.register(name, fn(host, spec, item)):
     price-guess   you are the seller: one price slider + revenue curve
     price-sweep   step-through player: sort, then scan (synced to pseudocode)
     shift-up      insight: the best price always touches someone's bar
     sorted-count  insight: after sorting, buyers at w[i] = i + 1
     tiers         k price tiers (DP), staircase, "discounts only" cap
     dp-table      the DP table best[j][i], cell by cell
     noisy         estimates with noise + a safety margin
     abtest        price experiment: sampling noise vs group size
     duel          two cinemas, location data, best-response rounds
   Also HA.figs[name](lang) → static SVGs for the lesson documents.
   ========================================================================= */
(function(){
  "use strict";
  var HA = window.HA, h = Desk.h, S = HA.S;
  var D = window.DESK_ITEM || window.FIG_ITEM;
  var W0 = D.data.w.slice(), NAMES = D.data.short, N = W0.length, UNI = D.data.uniform;
  var MAXV = 430, TICKS = [0, 100, 200, 300, 400];

  function narrow(){ return window.innerWidth < 640; }
  function responsive(host, build){
    var cur = null;
    function go(){ var nw = narrow(); if (nw === cur) return; cur = nw; host.innerHTML = ""; build(host, nw); }
    go(); window.addEventListener("resize", go);
  }
  function chart(nw, values, names, label){
    return HA.barsChart({values:values || W0, names: nw ? null : (names || NAMES), W: nw ? 400 : 720, H: nw ? 250 : 300, unit:"$", max:MAXV, ticks:TICKS, label:label});
  }
  function ro(label, cls){ var v = h("span", {class:"v"}, "–"); var el = h("div", {class:"ro " + (cls || "")}, v, h("span", {class:"l"}, label)); el.v = v; return el; }
  function sortedDesc(a){ return a.map(function(v, i){ return [v, i]; }).sort(function(x, y){ return y[0] - x[0] || x[1] - y[1]; }).map(function(p){ return p[1]; }); }
  function overlay(g, api, slot, w, paid){
    var bw = Math.min(46, api.cw * .72), x = api.xs(slot) + (api.cw - bw) / 2;
    if (paid == null) return;
    g.append(S("rect", {x:x, width:bw, y:api.y(paid), height:api.y(0) - api.y(paid), class:"rev", rx:3}));
    if (w > paid) g.append(S("rect", {x:x, width:bw, y:api.y(w), height:api.y(paid) - api.y(w), class:"cs", rx:3}));
  }
  function legend(items){ return h("div", {class:"legend"}, items.map(function(it){ return h("span", null, h("i", {class:it[0]}), it[1]); })); }
  var LEG = [["k-rev", "מה שהמוכר גובה"], ["k-cs", "מה שהלקוח חוסך (עודף צרכן)"], ["k-lost", "לא קונה"]];

  /* ---------- the algorithms (same as the lab solutions) ---------- */
  function bestPrice(w){
    var a = w.slice().sort(function(x, y){ return y - x; }), best = 0, bp = 0;
    for (var i = 0; i < a.length; i++){ var r = a[i] * (i + 1); if (r >= best){ best = r; bp = a[i]; } }
    return [bp, best];
  }
  /* k tiers: returns {rev, prices[], table, from} on ascending order */
  function tiers(w, k){
    var a = w.slice().sort(function(x, y){ return x - y; }), n = a.length;
    var best = [], from = [];
    for (var j = 0; j < k; j++){ best.push(new Array(n).fill(0)); from.push(new Array(n).fill(null)); }
    for (var i = 0; i < n; i++) best[0][i] = a[i] * (n - i);
    for (j = 1; j < k; j++) for (i = 0; i < n; i++){
      var b = a[i] * (n - i), c = null;
      for (var m = i + 1; m < n; m++){ var v = a[i] * (m - i) + best[j - 1][m]; if (v > b){ b = v; c = m; } }
      best[j][i] = b; from[j][i] = c;
    }
    var bj = 0, bi = 0, bv = -1;
    for (j = 0; j < k; j++) for (i = 0; i < n; i++) if (best[j][i] > bv){ bv = best[j][i]; bj = j; bi = i; }
    var prices = [], jj = bj, ii = bi;
    while (ii != null && jj >= 0){ prices.push(a[ii]); ii = from[jj][ii]; jj--; }
    return {rev:bv, prices:prices, best:best, from:from, a:a};
  }
  function assign(w, prices){ return w.map(function(v){ var p = null; prices.forEach(function(q){ if (q <= v && (p == null || q > p)) p = q; }); return p; }); }
  HA.pricing = {bestPrice:bestPrice, tiers:tiers, assign:assign};

  /* ================= price-guess ================= */
  HA.register("price-guess", function(host, spec){
    var price = spec.start || 60, bestSeen = 0;
    var out = h("output", null), sl = h("input", {type:"range", min:1, max:420, value:price, "aria-label":"המחיר"});
    var rP = ro("המחיר"), rB = ro("כמה קונים"), rR = ro("ההכנסה (מחיר × קונים)", "acc"), rBest = ro("השיא שלכם", "good");
    var verdict = h("div", {class:"verdict", "aria-live":"polite"}, HA.icon("bulb"), h("span"));
    var stage = h("div"), curve = h("div");
    var api = null, cv = null;
    var quick = h("div", {class:"seg", role:"group", "aria-label":"מחירים לנסות"}, (spec.quick || [99, 149, 180, 220, 299]).map(function(q){
      return h("button", {type:"button", "aria-pressed":"false", onclick:function(){ sl.value = q; upd(); }}, "$" + q);
    }));
    function revAt(p){ return p * W0.filter(function(v){ return v >= p; }).length; }
    function drawCurve(nw){
      var Wd = nw ? 400 : 720, Hd = 120, pad = 40, sv = HA.svg(Wd, Hd, "", "גרף ההכנסה לפי מחיר");
      var x = function(p){ return pad + (Wd - pad - 10) * p / 420; }, y = function(r){ return Hd - 22 - (Hd - 34) * r / 1000; };
      var d = "M" + x(0) + " " + y(0);
      for (var p = 1; p <= 420; p++){ d += " L" + x(p) + " " + y(revAt(p)); }
      sv.append(S("line", {x1:pad, x2:Wd - 10, y1:y(0), y2:y(0), class:"ax"}));
      sv.append(S("text", {x:pad - 6, y:y(900) + 4, "text-anchor":"end", class:"lbl", style:"font-size:11px", text:"$900"}), S("line", {x1:pad, x2:Wd - 10, y1:y(900), y2:y(900), class:"gridl"}));
      sv.append(S("path", {d:d, fill:"none", stroke:"var(--accent)", "stroke-width":2}));
      [100, 200, 300, 400].forEach(function(t){ sv.append(S("text", {x:x(t), y:Hd - 6, "text-anchor":"middle", class:"lbl", style:"font-size:11px", text:"$" + t})); });
      sv.append(HA.htext(pad + 70, 14, "הכנסה לפי מחיר", {class:"lbl", style:"font-size:11px"}));
      var dot = S("circle", {r:6, fill:"var(--accent)", stroke:"var(--surface)", "stroke-width":2});
      var vl = S("line", {y1:8, y2:y(0), stroke:"var(--accent)", "stroke-dasharray":"3 3"});
      sv.append(vl, dot);
      sv.mark = function(p){ dot.setAttribute("cx", x(p)); dot.setAttribute("cy", y(revAt(p))); vl.setAttribute("x1", x(p)); vl.setAttribute("x2", x(p)); };
      return sv;
    }
    function upd(){
      price = +sl.value; out.textContent = "$" + price;
      var buy = W0.filter(function(v){ return v >= price; }).length, rev = price * buy;
      bestSeen = Math.max(bestSeen, rev);
      var cls = {}; W0.forEach(function(v, i){ cls[i] = v >= price ? "buy" : "no"; });
      api.draw({cls:cls, line:{v:price, label:"$" + price}, extra:function(g){ W0.forEach(function(v, i){ if (v >= price) overlay(g, api, i, v, price); }); }});
      cv.mark(price);
      rP.v.textContent = "$" + price; rB.v.textContent = buy + "/" + N; rR.v.textContent = "$" + HA.fmt(rev); rBest.v.textContent = "$" + HA.fmt(bestSeen);
      quick.querySelectorAll("button").forEach(function(b){ b.setAttribute("aria-pressed", b.textContent === "$" + price ? "true" : "false"); });
      var opt = bestPrice(W0);
      var vt = verdict.lastChild; vt.innerHTML = "";
      verdict.classList.toggle("win", rev === opt[1]);
      if (rev === opt[1]) vt.append(Desk.rich("**מצאתם את המקסימום: $" + opt[1] + ".** המחיר $" + opt[0] + " נוגע בדיוק בראש העמודה של מעסיק. " + (N - buy) + " מעסיקים לא קונים בכלל."));
      else if (W0.indexOf(price) >= 0) vt.append(Desk.rich("המחיר נוגע בראש של עמודה, וזה סימן טוב. בגרף למטה: כל פסגה היא מחיר כזה. חפשו את הפסגה הגבוהה."));
      else vt.append(Desk.rich("נסו להעלות את המחיר לאט עד שהוא נוגע בראש העמודה הבאה: אותם קונים, יותר כסף."));
    }
    responsive(stage, function(el, nw){ api = chart(nw, W0, null, "12 מעסיקים, כמה כל אחד מוכן לשלם, וקו המחיר"); el.append(api.svg); curve.innerHTML = ""; cv = drawCurve(nw); curve.append(cv); if (sl.isConnected || true) upd(); });
    sl.addEventListener("input", upd);
    host.append(h("div", {class:"ctl-row"}, h("div", {class:"ctl"}, h("label", null, h("span", null, "המחיר החודשי"), out), sl), quick),
      stage, legend(LEG), curve, h("div", {class:"readouts"}, rP, rB, rR, rBest), verdict);
    upd();
  });

  /* ================= insights ================= */
  HA.register("shift-up", function(host){
    var v = [260, 200, 150, 100, 60], W = 300, H = 150, sv = HA.svg(W, H, "", "מחיר שעולה עד שהוא נוגע בעמודה");
    var y = function(p){ return 130 - p * .42; }, cw = 52;
    v.forEach(function(p, i){ sv.append(S("rect", {x:20 + i * cw + 8, width:36, y:y(p), height:130 - y(p), rx:3, class:"bar"})); });
    sv.append(S("line", {x1:14, x2:W - 6, y1:130, y2:130, class:"ax"}));
    var rect = S("rect", {x:28, y:y(110), width:3 * cw - 16, height:130 - y(110), class:"rev"});
    var line = S("line", {x1:14, x2:W - 6, y1:y(110), y2:y(110), class:"pline"});
    var txt = S("text", {x:W - 8, y:y(110) - 6, "text-anchor":"end", class:"ptxt", text:"$110 × 3 = $330"});
    txt.setAttribute("style", "font-size:11px"); sv.append(rect, line, txt);
    function set(p){ var yy = y(p); rect.setAttribute("y", yy); rect.setAttribute("height", 130 - yy); line.setAttribute("y1", yy); line.setAttribute("y2", yy); txt.setAttribute("y", yy - 6); txt.textContent = "$" + p + " × 3 = $" + (p * 3); }
    host.append(sv);
    if (HA.reduced){ set(150); return; }
    var p = 110, dir = 1, pause = 0;
    HA.onSeen(sv, function(){
      var it = setInterval(function(){
        if (!sv.isConnected) return clearInterval(it);
        if (pause > 0){ pause--; return; }
        p += 4 * dir;
        if (p >= 150){ p = 150; pause = 14; dir = -1; }
        if (p <= 110){ p = 110; pause = 6; dir = 1; }
        set(p);
      }, 60);
    });
  });
  HA.register("sorted-count", function(host){
    var v = [399, 299, 259, 220, 180, 149], W = 300, H = 162, sv = HA.svg(W, H, "", "אחרי מיון, הקונים במחיר w[i] הם i+1 הראשונים");
    var y = function(p){ return 128 - p * .27; }, cw = 46;
    var bars = v.map(function(p, i){ var r = S("rect", {x:16 + i * cw + 6, width:34, y:y(p), height:128 - y(p), rx:3, class:"bar"}); sv.append(r); return r; });
    sv.append(S("line", {x1:10, x2:W - 6, y1:128, y2:128, class:"ax"}));
    var br = S("path", {fill:"none", stroke:"var(--t-best)", "stroke-width":2}), bt = S("text", {class:"btxt", "text-anchor":"middle", y:156, style:"font-size:11px"});
    var line = S("line", {x1:10, x2:W - 6, class:"pline"});
    sv.append(line, br, bt);
    function set(i){
      bars.forEach(function(b, j){ b.setAttribute("class", "bar " + (j < i ? "buy" : j === i ? "cur" : "no")); });
      var yy = y(v[i]); line.setAttribute("y1", yy); line.setAttribute("y2", yy);
      var x0 = 22, x1 = 16 + i * cw + 6 + 34;
      br.setAttribute("d", "M" + x0 + " 134 v6 H" + x1 + " v-6");
      bt.setAttribute("x", (x0 + x1) / 2); bt.textContent = "i+1 = " + (i + 1);
    }
    host.append(sv); set(3);
    if (HA.reduced) return;
    var i = 0;
    HA.onSeen(sv, function(){ var it = setInterval(function(){ if (!sv.isConnected) return clearInterval(it); set(i); i = (i + 1) % v.length; }, 1000); });
  });

  /* ================= price-sweep (player) ================= */
  HA.register("price-sweep", function(host, spec){
    var order = sortedDesc(W0), a = order.map(function(i){ return W0[i]; });
    var frames = [], best = 0, bp = 0;
    var natural = W0.map(function(_, i){ return i; });
    frames.push({line:0, say:"הקלט: 12 מעסיקים, כל אחד עם הנכונות שלו לשלם. הם עוד לא מסודרים.", order:natural, vars:{n:N}});
    frames.push({line:1, say:"**ממיינים מהגבוה לנמוך.** אחרי זה, כל מי שמשמאל לעמודה מוכן לשלם לפחות כמוה.", order:order, vars:{n:N}});
    frames.push({line:2, say:"עוד לא ניסינו אף מחיר, אז השיא מתחיל באפס.", order:order, vars:{n:N, best:0, bestP:0}});
    for (var i = 0; i < N; i++){
      var r = a[i] * (i + 1), upd = r >= best;
      frames.push({line:6, i:i, say:"מנסים מחיר **$" + a[i] + "** (הנכונות של " + NAMES[order[i]] + "). כל " + (i + 1) + " השמאליים קונים: " + a[i] + " × " + (i + 1) + " = **$" + r + "**. זה שטח המלבן.", order:order, vars:{i:i, price:a[i], buyers:i + 1, revenue:r, best:best, bestP:bp}});
      if (upd){ best = r; bp = a[i]; }
      frames.push({line: upd ? 8 : 7, i:i, say: upd ? "**" + r + " ≥ " + (frames[frames.length - 1].vars.best) + "**, אז זה השיא החדש. הקו הירוק המקווקו עולה אליו." : r + " קטן מהשיא $" + best + ". לא מעדכנים, ממשיכים.", order:order, vars:{i:i, price:a[i], buyers:i + 1, revenue:r, best:best, bestP:bp}});
    }
    frames.push({line:9, say:"**הסוף: $" + bp + ", הכנסה $" + best + ".** בדקנו 12 מחירים, אחד לכל מעסיק, ולא היה צריך לנסות שום מחיר אחר.", order:order, i:order.indexOf(W0.indexOf(bp)), vars:{best:best, bestP:bp}, done:true});
    var api;
    var pl = HA.player({frames:frames, code:spec.code, title:"bestPrice · pseudocode", render:function(f){
      var cls = {};
      f.order.forEach(function(idx, slot){ cls[idx] = f.i == null ? "" : slot < f.i ? "buy" : slot === f.i ? (f.done ? "buy" : "cur") : "no"; });
      if (f.done) f.order.forEach(function(idx, slot){ cls[idx] = slot <= f.i ? "buy" : "no"; });
      var st = {order:f.order, cls:cls};
      if (f.i != null){
        var price = a[f.i];
        st.areas = [{from:0, to:f.i + 1, y0:0, y1:price, cls:"rev"}];
        st.line = {v:price, label:"$" + price, cls: f.done ? "best" : ""};
      }
      if (f.vars.best) st.line2 = {v:f.vars.bestP, cls:"best", label:"best $" + f.vars.best};
      if (f.done) st.line2 = null;
      api.draw(st);
    }});
    responsive(pl.stage, function(el, nw){ api = chart(nw, W0, null, "המעסיקים כעמודות, קו המחיר ומלבן ההכנסה"); el.append(api.svg); if (pl.go) setTimeout(function(){ pl.go(0); }, 0); });
    host.append(pl, legend([["k-rev", "הכנסה = מחיר × קונים (שטח המלבן)"], ["k-buy", "קונה במחיר הזה"], ["k-p", "קו המחיר שמנסים"]]));
  });

  /* ================= tiers ================= */
  HA.register("tiers", function(host, spec){
    var k = spec.k || 1, cap = !!spec.cap, CAP = spec.capAt || UNI;
    var out = h("output"), sl = h("input", {type:"range", min:1, max:N, value:k, "aria-label":"מספר המדרגות"});
    var quick = h("div", {class:"seg", role:"group", "aria-label":"מספר מדרגות"}, [1, 2, 3, N].map(function(q){
      return h("button", {type:"button", "aria-pressed":"false", onclick:function(){ sl.value = q; upd(); }}, q === 1 ? "מחיר אחד" : q === N ? "לכל אחד" : q + " מדרגות");
    }));
    var capBtn = spec.capToggle ? h("button", {type:"button", class:"chip", "aria-pressed": cap ? "true" : "false"}, "רק הנחות: אף מחיר מעל $" + CAP) : null;
    if (capBtn) capBtn.addEventListener("click", function(){ cap = !cap; capBtn.setAttribute("aria-pressed", cap ? "true" : "false"); upd(); });
    var rR = ro("הכנסה למוכר", "acc"), rS = ro("כמה קונים"), rL = ro("משלמים פחות מ-$" + UNI, "good"), rM = ro("משלמים יותר מ-$" + UNI, "bad");
    var chipsRow = h("div", {class:"mv-chips", style:{marginTop:"10px"}});
    var verdict = h("div", {class:"verdict", "aria-live":"polite"}, HA.icon("stairs"), h("span"));
    var stage = h("div"), api;
    var order = sortedDesc(W0);
    function upd(){
      k = +sl.value; out.textContent = k === N ? N + " (לכל אחד)" : String(k);
      var vals = cap ? W0.map(function(v){ return Math.min(v, CAP); }) : W0;
      var T = tiers(vals, k), paid = assign(vals, T.prices);
      var cls = {}, served = 0, less = 0, more = 0;
      W0.forEach(function(v, i){ cls[i] = paid[i] == null ? "no" : "buy"; if (paid[i] != null){ served++; if (paid[i] < UNI) less++; if (paid[i] > UNI) more++; } });
      api.draw({order:order, cls:cls, line2:{v:UNI, cls:"best", label:"מחיר אחיד $" + UNI}, extra:function(g){
        var pts = [];
        order.forEach(function(idx, slot){ overlay(g, api, slot, W0[idx], paid[idx]); if (paid[idx] != null) pts.push([api.xs(slot), api.xs(slot + 1), api.y(paid[idx])]); });
        if (pts.length){ var d = "M" + pts[0][0] + " " + pts[0][2]; pts.forEach(function(p){ d += " V" + p[2] + " H" + p[1]; }); g.append(S("path", {d:d, fill:"none", stroke:"var(--accent)", "stroke-width":2.5})); }
        if (cap) g.append(S("line", {x1:api.padL, x2:api.W - 10, y1:api.y(CAP), y2:api.y(CAP), stroke:"var(--t-warm)", "stroke-width":2, "stroke-dasharray":"2 3"}));
      }});
      rR.v.textContent = "$" + HA.fmt(T.rev); rS.v.textContent = served + "/" + N; rL.v.textContent = String(less); rM.v.textContent = String(more);
      chipsRow.innerHTML = ""; T.prices.slice().sort(function(x, y){ return y - x; }).forEach(function(p){ chipsRow.append(h("span", {class:"mv-chip info"}, h("b", null, "$" + p), h("span", null, W0.filter(function(v, i){ return paid[i] === p; }).length + " משלמים"))); });
      var base = bestPrice(W0)[1], diff = Math.round(100 * (T.rev - base) / base);
      var vt = verdict.lastChild; vt.innerHTML = "";
      var txt = k === 1 && !cap ? "מחיר אחד: $" + UNI + ". רק " + served + " מתוך " + N + " קונים, ו-" + (N - served) + " נשארים בחוץ."
        : (diff >= 0 ? "ההכנסה **עלתה ב-" + diff + "%**" : "ההכנסה **ירדה ב-" + (-diff) + "%**") + " לעומת מחיר אחד. **" + less + " מתוך " + N + "** משלמים פחות מ-$" + UNI + (more ? ", אבל " + more + " משלמים יותר." : ", ואף אחד לא משלם יותר.");
      if (k === N && !cap) txt += " זו [[price-discrimination|אפליית מחירים מושלמת]]: המוכר לוקח את כל העודף, הירוק נעלם.";
      if (cap) txt += " התקרה: כל ערך מעל $" + CAP + " נחשב כאילו הוא $" + CAP + ", ומריצים את אותו אלגוריתם.";
      vt.append(Desk.rich(txt));
      quick.querySelectorAll("button").forEach(function(b, j){ b.setAttribute("aria-pressed", [1, 2, 3, N][j] === k ? "true" : "false"); });
    }
    responsive(stage, function(el, nw){ api = chart(nw, W0, null, "מדרגות מחיר מעל המעסיקים הממוינים"); el.append(api.svg); upd(); });
    sl.addEventListener("input", upd);
    host.append(h("div", {class:"ctl-row"}, h("div", {class:"ctl"}, h("label", null, h("span", null, "כמה מחירים שונים מותר (k)"), out), sl), quick, capBtn),
      stage, legend(LEG.concat([["k-p", "המדרגות"]])), chipsRow, h("div", {class:"readouts"}, rR, rS, rL, rM), verdict);
    upd();
  });

  /* ================= dp-table ================= */
  HA.register("dp-table", function(host, spec){
    var K = spec.k || 3, T = tiers(W0, K), a = T.a, n = a.length;
    var values = T.best, from = T.from.map(function(row, j){ return row.map(function(m){ return m == null || j === 0 ? null : [j - 1, m]; }); });
    var bj = 0, bi = 0; values.forEach(function(row, j){ row.forEach(function(v, i){ if (v > values[bj][bi]) { bj = j; bi = i; } }); });
    host.append(HA.dptable({
      rows: values.map(function(_, j){ return "j=" + (j + 1); }), cols: a.map(function(v){ return "$" + v; }), corner:"tiers \\ start",
      values: values, from: from, best:[bj, bi], label:"טבלת best[j][i]",
      hint: "כל תא הוא best[j][i]: ההכנסה הכי גבוהה מהלקוחות מ-i והלאה (בסדר עולה), עם j מדרגות, כשהמדרגה הזולה מתחילה בלקוח i. לחצו על תא.",
      explain: function(j, i){
        var v = values[j][i];
        if (j === 0) return "מדרגה אחת שמתחילה ב-$" + a[i] + ": כל " + (n - i) + " הלקוחות מכאן והלאה משלמים $" + a[i] + ". " + a[i] + " × " + (n - i) + " = **$" + v + "**.";
        var m = T.from[j][i];
        if (m == null) return "עדיף לא לפצל: מדרגה אחת עד הסוף נותנת **$" + v + "**, יותר מכל פיצול.";
        return "המדרגה הזולה: $" + a[i] + " × " + (m - i) + " לקוחות = $" + (a[i] * (m - i)) + ". ואז " + j + " מדרגות שמתחילות ב-$" + a[m] + " (התא המקווקו, $" + values[j - 1][m] + "). סה״כ **$" + v + "**." + (j === bj && i === bi ? " **זה השיא של הטבלה.**" : "");
      }
    }));
  });

  /* ================= noisy estimates ================= */
  HA.register("noisy", function(host, spec){
    var Z = spec.z, s = spec.noise || 0, mg = spec.margin || 0;
    var sN = h("input", {type:"range", min:0, max:50, step:5, value:s, "aria-label":"גודל הטעות בהערכה"}), oN = h("output");
    var sM = h("input", {type:"range", min:0, max:40, step:5, value:mg, "aria-label":"מרווח ביטחון"}), oM = h("output");
    var rR = ro("הכנסה", "acc"), rX = ro("סירבו (המחיר גבוה מדי)", "bad"), rU = ro("לעומת מחיר אחיד $" + bestPrice(W0)[1]), rP = ro("לעומת ידיעה מושלמת $" + W0.reduce(function(x, y){ return x + y; }, 0));
    var verdict = h("div", {class:"verdict", "aria-live":"polite"}, HA.icon("gauge"), h("span"));
    var stage = h("div"), api;
    function upd(){
      s = +sN.value / 100; mg = +sM.value / 100; oN.textContent = "±" + Math.round(s * 100) + "%"; oM.textContent = Math.round(mg * 100) + "%";
      var rev = 0, ref = 0, prices = W0.map(function(v, i){ return Math.round(v * (1 + s * Z[i]) * (1 - mg)); });
      var cls = {};
      W0.forEach(function(v, i){ if (prices[i] <= v){ rev += prices[i]; cls[i] = "buy"; } else { ref++; cls[i] = "no"; } });
      api.draw({cls:cls, extra:function(g){
        W0.forEach(function(v, i){
          var bw = Math.min(46, api.cw * .72), x = api.xs(i) + (api.cw - bw) / 2;
          if (prices[i] <= v) overlay(g, api, i, v, prices[i]);
          else {
            g.append(S("line", {x1:x - 3, x2:x + bw + 3, y1:api.y(prices[i]), y2:api.y(prices[i]), stroke:"var(--t-no)", "stroke-width":3}));
            g.append(S("text", {x:x + bw / 2, y:api.y(prices[i]) - 5, "text-anchor":"middle", class:"val", style:"fill:var(--t-no);font-size:11px", text:"✗"}));
          }
        });
      }});
      var uni = bestPrice(W0)[1], perf = W0.reduce(function(x, y){ return x + y; }, 0);
      rR.v.textContent = "$" + HA.fmt(rev); rX.v.textContent = ref + "/" + N;
      rU.v.textContent = (rev >= uni ? "+" : "") + Math.round(100 * (rev - uni) / uni) + "%"; rP.v.textContent = Math.round(100 * rev / perf) + "%";
      rU.classList.toggle("good", rev >= uni); rU.classList.toggle("bad", rev < uni);
      var vt = verdict.lastChild; vt.innerHTML = "";
      vt.append(Desk.rich(rev < uni ? "**גרוע ממחיר אחד.** כשההערכה גבוהה מדי הלקוח פשוט לא קונה, והמכירה אובדת כולה. נסו להוסיף מרווח ביטחון."
        : s === 0 ? "בלי טעות, כל לקוח משלם בדיוק את מה שהוא מוכן. בעולם האמיתי אף אחד לא יודע את זה בדיוק."
        : "**מרווח הביטחון עובד:** מוותרים על קצת מכל לקוח, ומפסיקים לאבד לקוחות שלמים. " + (ref ? ref + " עדיין מסרבים." : "אף אחד לא מסרב.")));
    }
    responsive(stage, function(el, nw){ api = chart(nw, W0, null, "המחיר האישי מול הנכונות האמיתית"); el.append(api.svg); upd(); });
    sN.addEventListener("input", upd); sM.addEventListener("input", upd);
    host.append(h("div", {class:"ctl-row"},
      h("div", {class:"ctl"}, h("label", null, h("span", null, "כמה ההערכה טועה"), oN), sN),
      h("div", {class:"ctl"}, h("label", null, h("span", null, "מרווח ביטחון (הנחה מההערכה)"), oM), sM)),
      stage, legend([["k-rev", "המחיר האישי (נגבה)"], ["k-cs", "חיסכון ללקוח"], ["k-b", "מחיר גבוה מהנכונות: לא קונה"]]), h("div", {class:"readouts"}, rR, rX, rU, rP), verdict);
    upd();
  });

  /* ================= abtest ================= */
  function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function popWTP(r){ var u = 0; for (var i = 0; i < 6; i++) u += r(); u = (u - 3) / Math.sqrt(.5); return Math.max(10, Math.round(140 * Math.exp(.55 * u))); }
  HA.register("abtest", function(host, spec){
    var PR = spec.prices, n = spec.group || 40, seed = 1;
    var trueConv = PR.map(function(p){ var r = rng(424242), c = 0; for (var i = 0; i < 20000; i++) if (popWTP(r) >= p) c++; return c / 20000; });
    var trueBest = PR.reduce(function(b, p, i){ return p * trueConv[i] > PR[b] * trueConv[b] ? i : b; }, 0);
    var sl = h("input", {type:"range", min:10, max:200, step:10, value:n, "aria-label":"גודל כל קבוצה"}), out = h("output");
    var bRun = h("button", {type:"button", class:"btn primary"}, HA.icon("flask"), "להריץ ניסוי חדש");
    var stage = h("div"), verdict = h("div", {class:"verdict", "aria-live":"polite"}, HA.icon("flask"), h("span"));
    var wins = 0, runs = 0, pickWasRight = false, tally = h("div", {class:"readouts"}), rRuns = ro("ניסויים שהורצו"), rWin = ro("כמה מהם בחרו נכון", "good");
    tally.append(rRuns, rWin);
    function draw(){
      n = +sl.value; out.textContent = n + " לקוחות בכל קבוצה";
      var r = rng(seed * 977 + n), nw = narrow(), Wd = nw ? 400 : 720;
      var gw0 = (Wd - 20) / PR.length, cols0 = nw ? 6 : 10, dot0 = Math.min(gw0 / (cols0 + 1), 120 / Math.ceil(n / cols0)), Hd = 16 + Math.ceil(n / cols0) * dot0 + 34 + 150;
      var sv = HA.svg(Wd, Hd, "", "ניסוי מחירים: קבוצות, קונים והכנסה לכל לקוח");
      var gw = (Wd - 20) / PR.length, cols = nw ? 6 : 10, rows = Math.ceil(n / cols), dot = Math.min(gw / (cols + 1), 120 / rows);
      var obs = PR.map(function(p, gi){
        var buy = 0, x0 = 10 + gi * gw + (gw - cols * dot) / 2;
        for (var i = 0; i < n; i++){ var w = popWTP(r), b = w >= p; if (b) buy++;
          sv.append(S("circle", {cx:x0 + (i % cols) * dot + dot / 2, cy:16 + Math.floor(i / cols) * dot + dot / 2, r:Math.max(1.2, dot * .36), fill: b ? "var(--t-best)" : "var(--line-strong)"})); }
        return buy / n;
      });
      var top = 16 + Math.ceil(n / cols) * dot + 34, base = Hd - 34;
      sv.setAttribute("viewBox", "0 0 " + Wd + " " + Hd);
      var _u = 0, mx = Math.max.apply(null, PR.map(function(p, i){ return Math.max(p * obs[i], p * trueConv[i]); })) * 1.1;
      var pick = obs.reduce(function(b, c, i){ return PR[i] * c > PR[b] * obs[b] ? i : b; }, 0);
      PR.forEach(function(p, gi){
        var cx = 10 + gi * gw + gw / 2, v = p * obs[gi], tv = p * trueConv[gi], bh = (base - top) * v / mx;
        sv.append(S("rect", {x:cx - gw * .28, width:gw * .56, y:base - bh, height:bh, rx:4, fill: gi === pick ? "var(--accent)" : "color-mix(in srgb,var(--accent) 30%,transparent)"}));
        sv.append(S("line", {x1:cx - gw * .34, x2:cx + gw * .34, y1:base - (base - top) * tv / mx, y2:base - (base - top) * tv / mx, stroke:"var(--ink)", "stroke-width":2, "stroke-dasharray":"4 3"}));
        sv.append(S("text", {x:cx, y:base - bh - 6, "text-anchor":"middle", class:"val", text:"$" + Math.round(v)}));
        sv.append(S("text", {x:cx, y:Hd - 14, "text-anchor":"middle", class:"lbl", style:"font-weight:600", text:"$" + p}));
      });
      sv.append(S("line", {x1:10, x2:Wd - 10, y1:base, y2:base, class:"ax"}));
      stage.innerHTML = ""; stage.append(sv);
      runs++; pickWasRight = pick === trueBest; if (pickWasRight) wins++;
      rRuns.v.textContent = String(runs); rWin.v.textContent = Math.round(100 * wins / runs) + "%";
      var vt = verdict.lastChild; vt.innerHTML = "";
      vt.append(Desk.rich(pick === trueBest ? "הניסוי בחר את **$" + PR[pick] + "**, וזה באמת המחיר הטוב באוכלוסייה כולה (הקו המקווקו)."
        : "**הניסוי טעה:** הוא בחר $" + PR[pick] + ", אבל באוכלוסייה כולה $" + PR[trueBest] + " טוב יותר. עם " + n + " לקוחות בקבוצה, המזל משחק תפקיד. הגדילו את הקבוצות."));
    }
    sl.addEventListener("input", function(){ wins = 0; runs = 0; draw(); });
    bRun.addEventListener("click", function(){ seed++; draw(); });
    host.append(h("div", {class:"ctl-row"}, h("div", {class:"ctl"}, h("label", null, h("span", null, "גודל קבוצה"), out), sl), bRun),
      stage, legend([["k-buy", "קנה"], ["k-lost", "לא קנה"], ["k-p", "הכנסה ממוצעת ללקוח בניסוי"]]), h("p", {class:"small muted"}, "הקו המקווקו: ההכנסה האמיתית לכל לקוח באוכלוסייה כולה (מה שהניסוי מנסה לגלות)."), tally, verdict);
    draw(); var lastNw = narrow();
    window.addEventListener("resize", function(){ if (narrow() !== lastNw){ lastNw = narrow(); runs = Math.max(0, runs - 1); if (pickWasRight) wins = Math.max(0, wins - 1); draw(); } });
  });

  /* ================= duel: two cinemas ================= */
  function duelSim(m, c, t, pu, d){
    var xs = [], pA = [], pB = [], hist = [];
    for (var k = 0; k < m; k++){ xs.push(k / (m - 1)); pA.push(pu); pB.push(pu); }
    hist.push({pA:pA.slice(), pB:pB.slice()});
    for (var r = 0; r < 200; r++){
      var moved = 0;
      xs.forEach(function(x, k){
        var eA = pA[k] + t * x, eB = pB[k] + t * (1 - x), aw = eA < eB || (eA === eB && x <= .5), nw;
        if (aw){ nw = Math.max(c, eA - d - t * (1 - x)); if (nw < pB[k]){ pB[k] = nw; moved++; } }
        else { nw = Math.max(c, eB - d - t * x); if (nw < pA[k]){ pA[k] = nw; moved++; } }
      });
      if (!moved) break;
      hist.push({pA:pA.slice(), pB:pB.slice()});
    }
    return {xs:xs, hist:hist};
  }
  function duelPaid(xs, s, t){ return xs.map(function(x, k){ var eA = s.pA[k] + t * x, eB = s.pB[k] + t * (1 - x); return eA < eB || (eA === eB && x <= .5) ? {f:"A", p:s.pA[k]} : {f:"B", p:s.pB[k]}; }); }
  HA.duelSim = duelSim; HA.duelPaid = duelPaid;
  HA.register("duel", function(host, spec){
    var c = spec.cost, t = spec.travel, pu = c + t, m = 21, sim = duelSim(m, c, t, pu, spec.step || 1), xs = sim.xs;
    var mode = "off", r = 0, timer = null;
    var seg = h("div", {class:"seg", role:"group", "aria-label":"נתוני מיקום"});
    var bOff = h("button", {type:"button", "aria-pressed":"true"}, "בלי נתוני מיקום"), bOn = h("button", {type:"button", "aria-pressed":"false"}, "עם נתוני מיקום");
    seg.append(bOff, bOn);
    var bStep = h("button", {type:"button", class:"btn"}, "סיבוב", HA.icon("next")), bPlay = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "מלחמת מחירים"), bReset = h("button", {type:"button", class:"btn", "aria-label":"מההתחלה"}, HA.icon("reset"));
    var rAvg = ro("מחיר ממוצע ששולם", "acc"), rA = ro("רווח ממוצע לרשת לכל לקוח"), rR = ro("סיבוב"), rMax = ro("הכי יקר ששולם");
    var verdict = h("div", {class:"verdict", "aria-live":"polite"}, HA.icon("film"), h("span"));
    var stage = h("div");
    function state(){ if (mode === "off") return {pA:xs.map(function(){ return pu; }), pB:xs.map(function(){ return pu; })}; return sim.hist[Math.min(r, sim.hist.length - 1)]; }
    function draw(){
      var nw = narrow(), Wd = nw ? 400 : 720, Hd = nw ? 270 : 290, pl = 42, pr = 14, pt = 18, pb = 64;
      var X = function(x){ return pl + (Wd - pl - pr) * x; }, Y = function(p){ return pt + (Hd - pt - pb) * (1 - p / (pu + 6)); };
      var sv = HA.svg(Wd, Hd, "", "מחירי שתי הרשתות לאורך הרחוב");
      [0, c, pu].forEach(function(p){ sv.append(S("line", {x1:pl, x2:Wd - pr, y1:Y(p), y2:Y(p), class:"gridl"}), S("text", {x:pl - 6, y:Y(p) + 4, "text-anchor":"end", class:"lbl", style:"font-size:11px", text:"$" + p})); });
      sv.append(HA.htext(X(.5), Y(c) + 14, "עלות", {class:"lbl", style:"font-size:10px"}));
      var s = state(), paid = duelPaid(xs, s, t);
      function path(arr, f){ return arr.map(function(p, k){ return (k ? "L" : "M") + X(xs[k]) + " " + Y(f ? f(p) : p); }).join(" "); }
      sv.append(S("path", {d:path(s.pA), fill:"none", stroke:"var(--t-done)", "stroke-width":2, "stroke-dasharray": mode === "off" ? "6 4" : null, opacity:.9}));
      sv.append(S("path", {d:path(s.pB), fill:"none", stroke:"var(--t-no)", "stroke-width":2, "stroke-dasharray": mode === "off" ? "2 4" : null, opacity:.9}));
      sv.append(S("path", {d:path(paid, function(q){ return q.p; }), fill:"none", stroke:"var(--accent)", "stroke-width":4, "stroke-linejoin":"round", opacity:.75}));
      var sy = Hd - pb + 22;
      sv.append(S("rect", {x:pl, y:sy - 6, width:Wd - pl - pr, height:12, rx:6, fill:"var(--surface-2)"}));
      paid.forEach(function(q, k){ sv.append(S("circle", {cx:X(xs[k]), cy:sy, r:nw ? 4 : 5, fill: q.f === "A" ? "var(--t-done)" : "var(--t-no)"})); });
      sv.append(S("g", {style:"color:var(--t-done)"}, HA.sicon("film", X(0) + 2, sy + 24, 20)), S("g", {style:"color:var(--t-no)"}, HA.sicon("film", X(1) - 2, sy + 24, 20)));
      sv.append(HA.htext(X(0) + 30, sy + 29, "רשת א", {class:"lbl", style:"font-size:11px"}), HA.htext(X(1) - 30, sy + 29, "רשת ב", {class:"lbl", style:"font-size:11px"}));
      stage.innerHTML = ""; stage.append(sv);
      var avg = paid.reduce(function(x, q){ return x + q.p; }, 0) / m, mx = Math.max.apply(null, paid.map(function(q){ return q.p; }));
      rAvg.v.textContent = "$" + HA.fmt(avg, 1); rA.v.textContent = "$" + HA.fmt(avg - c, 1); rR.v.textContent = mode === "off" ? "–" : r + "/" + (sim.hist.length - 1); rMax.v.textContent = "$" + HA.fmt(mx);
      var vt = verdict.lastChild; vt.innerHTML = "";
      var done = mode === "on" && r >= sim.hist.length - 1;
      vt.append(Desk.rich(mode === "off" ? "בלי נתוני מיקום כל רשת גובה מחיר אחד, **$" + pu + "**, וכל לקוח הולך לקולנוע הקרוב. לחצו \"עם נתוני מיקום\"."
        : done ? "**שיווי משקל.** אף רשת לא יכולה להוריד עוד בלי להפסיד. הממוצע ירד מ-$" + pu + " ל-$" + HA.fmt(avg, 1) + ", ואף לקוח לא משלם יותר מבעבר. מי שעומד באמצע, ליד שתיהן, נהנה הכי הרבה. הרשתות מרוויחות פחות."
        : "סיבוב " + r + ": בכל נקודה ברחוב, הרשת שמפסידה את הלקוח מורידה את המחיר שלה **שם בלבד**, כדי לגנוב אותו. השנייה עונה בסיבוב הבא."));
      bStep.disabled = mode === "off" || done; bPlay.disabled = mode === "off";
      if (done) stop();
    }
    function stop(){ if (timer){ clearInterval(timer); timer = null; } bPlay.innerHTML = ""; bPlay.append(HA.icon("play"), "מלחמת מחירים"); }
    function setMode(mm){ mode = mm; r = 0; stop(); bOff.setAttribute("aria-pressed", mm === "off" ? "true" : "false"); bOn.setAttribute("aria-pressed", mm === "on" ? "true" : "false"); draw(); }
    bOff.addEventListener("click", function(){ setMode("off"); });
    bOn.addEventListener("click", function(){ setMode("on"); });
    bStep.addEventListener("click", function(){ stop(); r++; draw(); });
    bReset.addEventListener("click", function(){ stop(); r = 0; draw(); });
    bPlay.addEventListener("click", function(){
      if (timer) return stop();
      if (r >= sim.hist.length - 1) r = 0;
      bPlay.innerHTML = ""; bPlay.append(HA.icon("pause"), "עצירה");
      if (HA.reduced){ r = sim.hist.length - 1; draw(); return; }
      timer = setInterval(function(){ if (!stage.isConnected) return stop(); r++; draw(); }, 280);
    });
    var lastNw = narrow(); window.addEventListener("resize", function(){ if (narrow() !== lastNw){ lastNw = narrow(); draw(); } });
    host.append(h("div", {class:"ctl-row"}, seg, h("div", {class:"chips"}, bStep, bPlay, bReset)), stage,
      legend([["k-a", "המחיר של רשת א בכל נקודה"], ["k-b", "המחיר של רשת ב"], ["k-p", "המחיר שהלקוח משלם בפועל"]]),
      h("div", {class:"readouts"}, rAvg, rA, rMax, rR), verdict);
    draw();
  });

  /* =================================================================
     Static figures for the lesson documents (he / en)
     ================================================================= */
  var FL = {
    he:{price:"מחיר", rev:"הכנסה", buyers:"קונים", uni:"מחיר אחיד", best:"שיא", noise:"טעות בהערכה", margin:"מרווח", street:"מיקום ברחוב", a:"רשת א", b:"רשת ב", paid:"משולם בפועל", cost:"עלות", ops:"פעולות", naive:"נאיבי O(n²)", smart:"מיון O(n log n)", k:"מדרגות", n:"לקוחות (n)", none:"לא קונה"},
    en:{price:"Price", rev:"Revenue", buyers:"buyers", uni:"Uniform price", best:"best", noise:"Estimate error", margin:"margin", street:"Position on the street", a:"Chain A", b:"Chain B", paid:"Paid", cost:"cost", ops:"operations", naive:"naive O(n²)", smart:"sort O(n log n)", k:"tiers", n:"customers (n)", none:"does not buy"}
  };
  function txt(x, y, s, a){ return HA.htext(x, y, s, Object.assign({class:"lbl"}, a || {})); }
  function staticBars(lang, opts){
    var api = HA.barsChart({values:W0, names: lang === "he" ? NAMES : D.data.shortEn, W:720, H:300, unit:"$", max:MAXV, ticks:TICKS});
    api.draw(opts(api)); return api.svg;
  }
  HA.figs = {
    guess: function(lang){
      var p = UNI;
      return staticBars(lang, function(api){ var cls = {}; W0.forEach(function(v, i){ cls[i] = v >= p ? "buy" : "no"; });
        return {cls:cls, line:{v:p, label:"$" + p}, extra:function(g){ W0.forEach(function(v, i){ if (v >= p) overlay(g, api, i, v, p); }); }}; });
    },
    sweep: function(lang){
      var order = sortedDesc(W0), a = order.map(function(i){ return W0[i]; }), bi = 4;
      return staticBars(lang, function(api){ var cls = {}; order.forEach(function(idx, s){ cls[idx] = s <= bi ? "buy" : "no"; });
        return {order:order, cls:cls, areas:[{from:0, to:bi + 1, y0:0, y1:a[bi], cls:"rev"}], line:{v:a[bi], cls:"best", label:"$" + a[bi] + " × " + (bi + 1) + " = $" + a[bi] * (bi + 1)},
          extra:function(g){ g.append(S("rect", {x:api.xs(0), width:api.xs(8) - api.xs(0), y:api.y(a[7]), height:api.y(0) - api.y(a[7]), fill:"none", stroke:"var(--ink-2)", "stroke-dasharray":"5 4", "stroke-width":1.5})); g.append(S("text", {x:(api.xs(5) + api.xs(8)) / 2, y:api.y(a[7] / 2) + 4, "text-anchor":"middle", class:"lbl", style:"font-weight:600;fill:var(--ink);paint-order:stroke;stroke:#fff;stroke-width:4px", text:"$" + a[7] + " × 8 = $" + a[7] * 8})); }}; });
    },
    revcurve: function(lang){
      var L = FL[lang], Wd = 720, Hd = 260, pl = 54, pb = 34, sv = HA.svg(Wd, Hd);
      var x = function(p){ return pl + (Wd - pl - 14) * p / 420; }, y = function(r){ return Hd - pb - (Hd - pb - 16) * r / 1000; };
      [0, 300, 600, 900].forEach(function(r){ sv.append(S("line", {x1:pl, x2:Wd - 14, y1:y(r), y2:y(r), class:"gridl"}), S("text", {x:pl - 6, y:y(r) + 4, "text-anchor":"end", class:"lbl", text:"$" + r})); });
      var d = "M" + x(0) + " " + y(0);
      for (var p = 1; p <= 420; p++) d += " L" + x(p) + " " + y(p * W0.filter(function(v){ return v >= p; }).length);
      sv.append(S("path", {d:d, fill:"none", stroke:"var(--accent)", "stroke-width":2.5}));
      W0.forEach(function(v){ var r = v * W0.filter(function(q){ return q >= v; }).length; sv.append(S("circle", {cx:x(v), cy:y(r), r:4, fill: v === UNI ? "var(--t-best)" : "var(--accent)"})); });
      [0, 100, 200, 300, 400].forEach(function(t){ sv.append(S("text", {x:x(t), y:Hd - 12, "text-anchor":"middle", class:"lbl", text:"$" + t})); });
      sv.append(S("text", {x:x(UNI) + 8, y:y(900) - 8, class:"btxt", text:"$" + UNI + " → $900"}));
      sv.append(txt(Wd / 2, 14, L.rev + " = " + L.price + " × " + L.buyers, {style:"font-weight:600"}));
      return sv;
    },
    tiers: function(lang, k){
      return staticBars(lang, function(api){
        var order = sortedDesc(W0), T = tiers(W0, k), paid = assign(W0, T.prices), cls = {};
        W0.forEach(function(v, i){ cls[i] = paid[i] == null ? "no" : "buy"; });
        return {order:order, cls:cls, line2:{v:UNI, cls:"best", label:FL[lang].uni + " $" + UNI}, extra:function(g){
          var pts = []; order.forEach(function(idx, s){ overlay(g, api, s, W0[idx], paid[idx]); if (paid[idx] != null) pts.push([api.xs(s), api.xs(s + 1), api.y(paid[idx])]); });
          var d = "M" + pts[0][0] + " " + pts[0][2]; pts.forEach(function(p){ d += " V" + p[2] + " H" + p[1]; }); g.append(S("path", {d:d, fill:"none", stroke:"var(--accent)", "stroke-width":2.5}));
          g.append(S("text", {x:api.W - 14, y:24, "text-anchor":"end", class:"ptxt", text:"k = " + k + " · $" + T.rev}));
        }};
      });
    },
    growth: function(lang){
      var L = FL[lang], Wd = 720, Hd = 260, pl = 60, pb = 36, sv = HA.svg(Wd, Hd);
      var ns = [10, 100, 1e3, 1e4, 1e5, 1e6];
      var x = function(i){ return pl + (Wd - pl - 20) * i / (ns.length - 1); }, y = function(v){ return Hd - pb - (Hd - pb - 16) * Math.log10(v) / 12; };
      [1, 1e3, 1e6, 1e9, 1e12].forEach(function(v){ sv.append(S("line", {x1:pl, x2:Wd - 20, y1:y(v), y2:y(v), class:"gridl"}), S("text", {x:pl - 6, y:y(v) + 4, "text-anchor":"end", class:"lbl", text:"10^" + Math.log10(v)})); });
      ns.forEach(function(n, i){ sv.append(S("text", {x:x(i), y:Hd - 12, "text-anchor":"middle", class:"lbl", text:HA.big(n)})); });
      var line = function(f, col){ return S("path", {d:ns.map(function(n, i){ return (i ? "L" : "M") + x(i) + " " + y(f(n)); }).join(" "), fill:"none", stroke:col, "stroke-width":3}); };
      sv.append(line(function(n){ return n * n; }, "var(--t-no)"), line(function(n){ return n * Math.log2(n); }, "var(--t-best)"));
      sv.append(S("text", {x:x(2), y:y(1e6) - 14, "text-anchor":"middle", class:"lbl", style:"fill:var(--t-no);font-weight:600", text:L.naive}));
      sv.append(S("text", {x:x(3.2), y:y(2e5) + 24, "text-anchor":"middle", class:"lbl", style:"fill:var(--t-best);font-weight:600", text:L.smart}));
      sv.append(txt(Wd / 2, 14, L.ops + " / " + L.n, {style:"font-weight:600"}));
      return sv;
    },
    noisy: function(lang){
      var L = FL[lang], Z = D.real.noisyZ, Wd = 720, Hd = 260, pl = 56, pb = 36, sv = HA.svg(Wd, Hd);
      var x = function(s){ return pl + (Wd - pl - 120) * s / .5; }, y = function(r){ return Hd - pb - (Hd - pb - 16) * r / 2000; };
      [0, 500, 1000, 1500, 2000].forEach(function(r){ sv.append(S("line", {x1:pl, x2:Wd - 120, y1:y(r), y2:y(r), class:"gridl"}), S("text", {x:pl - 6, y:y(r) + 4, "text-anchor":"end", class:"lbl", text:"$" + r})); });
      [0, .1, .2, .3, .4, .5].forEach(function(s){ sv.append(S("text", {x:x(s), y:Hd - 12, "text-anchor":"middle", class:"lbl", text:"±" + Math.round(s * 100) + "%"})); });
      var u = bestPrice(W0)[1];
      sv.append(S("line", {x1:pl, x2:Wd - 120, y1:y(u), y2:y(u), stroke:"var(--ink-2)", "stroke-width":1.5, "stroke-dasharray":"6 4"}), S("text", {x:Wd - 114, y:y(u) + 4, class:"lbl", text:L.uni + " $" + u}));
      [[0, "var(--t-no)"], [.1, "var(--t-warm)"], [.2, "var(--t-best)"]].forEach(function(mc){
        var d = ""; for (var s = 0; s <= .5001; s += .05){ var rev = 0; W0.forEach(function(v, i){ var p = Math.round(v * (1 + s * Z[i]) * (1 - mc[0])); if (p <= v) rev += p; }); d += (d ? "L" : "M") + x(s) + " " + y(rev); }
        sv.append(S("path", {d:d, fill:"none", stroke:mc[1], "stroke-width":3}));
        var last = 0; W0.forEach(function(v, i){ var p = Math.round(v * (1 + .5 * Z[i]) * (1 - mc[0])); if (p <= v) last += p; });
        var li = [0, .1, .2].indexOf(mc[0]);
        sv.append(S("rect", {x:Wd - 112, y:40 + li * 20, width:16, height:4, fill:mc[1]}), S("text", {x:Wd - 90, y:46 + li * 20, class:"lbl", style:"fill:" + mc[1] + ";font-weight:600", text:L.margin + " " + Math.round(mc[0] * 100) + "%"}));
      });
      sv.append(txt((Wd - 120) / 2 + 30, 14, L.rev + " / " + L.noise, {style:"font-weight:600"}));
      return sv;
    },
    duel: function(lang){
      var L = FL[lang], c = D.real.duel.cost, t = D.real.duel.travel, pu = c + t, sim = duelSim(21, c, t, pu, 1), s = sim.hist[sim.hist.length - 1], paid = duelPaid(sim.xs, s, t);
      var Wd = 720, Hd = 260, pl = 50, pb = 40, sv = HA.svg(Wd, Hd);
      var X = function(x){ return pl + (Wd - pl - 20) * x; }, Y = function(p){ return 18 + (Hd - 18 - pb) * (1 - p / (pu + 5)); };
      [0, c, 20, pu].forEach(function(p){ sv.append(S("line", {x1:pl, x2:Wd - 20, y1:Y(p), y2:Y(p), class:"gridl"}), S("text", {x:pl - 6, y:Y(p) + 4, "text-anchor":"end", class:"lbl", text:"$" + p})); });
      sv.append(S("line", {x1:pl, x2:Wd - 20, y1:Y(pu), y2:Y(pu), stroke:"var(--ink-2)", "stroke-width":2, "stroke-dasharray":"6 4"}));
      sv.append(S("text", {x:X(.5), y:Y(pu) - 8, "text-anchor":"middle", class:"lbl", text:L.uni + " $" + pu}));
      var path = function(arr){ return arr.map(function(p, k){ return (k ? "L" : "M") + X(sim.xs[k]) + " " + Y(p); }).join(" "); };
      sv.append(S("path", {d:path(s.pA), fill:"none", stroke:"var(--t-done)", "stroke-width":2}), S("path", {d:path(s.pB), fill:"none", stroke:"var(--t-no)", "stroke-width":2}));
      sv.append(S("path", {d:path(paid.map(function(q){ return q.p; })), fill:"none", stroke:"var(--accent)", "stroke-width":5, opacity:.6}));
      sv.append(txt(X(0) + 34, Hd - 10, L.a, {style:"fill:var(--t-done);font-weight:600"}), txt(X(1) - 34, Hd - 10, L.b, {style:"fill:var(--t-no);font-weight:600"}), txt(X(.5), Hd - 10, L.street));
      sv.append(txt(X(.5), Y(c) + 16, L.paid + " (" + L.cost + " $" + c + ")", {style:"fill:var(--accent);font-weight:600"}));
      return sv;
    }
  };
})();
