/* =========================================================================
   Item plugin · 2026-12-12-56 · "RIP BTC" (elliptic-curve signatures, double-and-add)
   Registers item visuals with HA.register(name, fn(host, spec, item)):
     hero-wallets   sleeping wallets wake and move behind a hash (Tamar and Gil, fictional)
     ledger-scroll  a hash chain that builds as you scroll (Tech Radar R-008); tamper a block
     obit           peak vs now, 477 obituaries, two years down
     dormant        120 dots = 1,200 wallets waking with the scroll (R-008)
     locks          P2PK shows the key, P2PKH shows a hash until the first spend
     stranded       leave or freeze: the fork
     keyhunt        modes: thief (walk +G) · owner (double-and-add by bits) · run (with code)
                    the moving point is positioned with CSS Typed OM (HA.setVar, R-012)
     clue56         insight visuals: double (jumps) · scatter (no order)
     paper          folding paper: ×2 and +1 to reach 23
     dproof         the invariant, frame by frame
     signlab        Schnorr sign / verify, tamper the message
     lamport        modes: sign · forge (day 4)
     sizes          signature and key sizes, log scale
     exposure       modes: mark (day 1) · policy (day 5)
     migrate        day 2: move the coins; cracking time vs confirmation time
     nonce          day 3: two signatures with the same R → the key
   Plugins read data only from their third parameter (item); never window.DESK_ITEM.
   Toy crypto: curve y² = x³ + 7 mod 43 (n = 31), FNV-1a as the hash. Illustration only.
   HA.figs[name](lang) builds static figures for the lesson sheet (tools/figs.html).
   ========================================================================= */
(function(){
  "use strict";
  var HA = window.HA, h = Desk.h, S = HA.S;

  /* ---------- toy crypto (mirrors tools/items/2026-12-12-56.py) ---------- */
  function fnv(s){ var x = 0x811c9dc5; for (var i = 0; i < s.length; i++){ x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x >>> 0; }
  function md(v, p){ return ((v % p) + p) % p; }
  function inv(a, p){ a = md(a, p); var r = 1, e = p - 2; while (e > 0){ if (e % 2) r = r * a % p; a = a * a % p; e = Math.floor(e / 2); } return r; }
  function C(item){ return item.data.curve; }
  function eq(P, Q){ return P === Q || (P && Q && P[0] === Q[0] && P[1] === Q[1]); }
  function add(P, Q, c){
    if (!P) return Q; if (!Q) return P;
    var p = c.p;
    if (P[0] === Q[0] && md(P[1] + Q[1], p) === 0) return null;
    var m = eq(P, Q) ? md(md(3 * P[0] * P[0] + c.a, p) * inv(2 * P[1], p), p) : md(md(Q[1] - P[1], p) * inv(Q[0] - P[0], p), p);
    var x = md(m * m - P[0] - Q[0], p); return [x, md(m * (P[0] - x) - P[1], p)];
  }
  function mul(k, P, c){ var R = null; k.toString(2).split("").forEach(function(b){ R = add(R, R, c); if (b === "1") R = add(R, P, c); }); return k ? R : null; }
  /* non-trivial double-and-add steps: [{op:"D"|"A", j, R, bit}] starting from R = P (first bit) */
  function daddSteps(k, P, c){
    var bits = k.toString(2), R = P, j = 1, out = [{op:"S", j:1, R:P, bit:0}];
    for (var i = 1; i < bits.length; i++){
      R = add(R, R, c); j *= 2; out.push({op:"D", j:j, R:R, bit:i});
      if (bits[i] === "1"){ R = add(R, P, c); j += 1; out.push({op:"A", j:j, R:R, bit:i}); }
    }
    return out;
  }
  function points(c){ var o = []; for (var x = 0; x < c.p; x++) for (var y = 0; y < c.p; y++) if (md(y * y - (x * x * x + c.a * x + c.b), c.p) === 0) o.push([x, y]); return o; }
  function multiples(c){ var o = [], R = c.G; for (var k = 1; k < c.n; k++){ o.push(R); R = add(R, c.G, c); } return o; }
  function challenge(R, Pk, m, n){ return fnv(R[0] + "," + R[1] + "|" + Pk[0] + "," + Pk[1] + "|" + m) % n; }
  function pt(P){ return P ? "(" + P[0] + ", " + P[1] + ")" : "O"; }
  function hex(n){ return ("00000000" + (n >>> 0).toString(16)).slice(-8); }
  /* Lamport, 8-bit digests */
  var BITS = 8;
  function lamKeys(seed){ var sk = [], pk = []; for (var i = 0; i < BITS; i++){ sk.push([0, 1].map(function(b){ return hex(fnv("sk|" + seed + "|" + i + "|" + b)); })); pk.push(sk[i].map(function(s){ return hex(fnv("pk|" + s)); })); } return {sk:sk, pk:pk}; }
  function digest(m){ return fnv(m) & 0xff; }
  function dbits(d){ var o = []; for (var i = 0; i < BITS; i++) o.push((d >> (BITS - 1 - i)) & 1); return o; }
  function bstr(m){ return dbits(digest(m)).join(""); }

  /* exposed for tools/items/2026-12-12-56.py (page math = Python model) */
  HA.ec56 = {fnv:fnv, add:add, mul:mul, daddSteps:daddSteps, points:points, challenge:challenge, digest:digest};

  /* ---------- small helpers ---------- */
  function narrow(){ return window.innerWidth < 640; }
  function ro(label, cls){ var v = h("span", {class:"v", dir:"ltr"}, "–"); var el = h("div", {class:"ro " + (cls || "")}, v, h("span", {class:"l"}, label)); el.v = v; return el; }
  function btn(txt, cls, fn, icon){ var b = h("button", {type:"button", class:"btn " + (cls || "")}, icon ? HA.icon(icon) : null, txt); b.addEventListener("click", fn); return b; }
  /* math inside Hebrew sentences is wrapped in a bidi isolate (LRI … PDI), like the generator does for item.json */
  var MATH = /[0-9A-Za-z(][0-9A-Za-z·=+−\-()\/,‖^⁻¹₁₂√ ]*[0-9A-Za-z)⁻¹₁₂]/g;
  function iso(t){ return /[\u0590-\u05ff]/.test(t) ? t.replace(MATH, function(x){ return /[·=‖]/.test(x) && x.length > 2 ? "\u2066" + x + "\u2069" : x; }) : t; }
  function say(el, html){ el.innerHTML = ""; el.append(h("p", null, Desk.rich(iso(html)))); }
  function seen(el, fn){ if (HA.onSeen) HA.onSeen(el, fn); else fn(); }
  function person(g, x, y, s, tone){
    g.append(S("circle", {cx:x, cy:y - s * .55, r:s * .3, fill:"var(--" + tone + ")"}),
      S("path", {d:"M" + (x - s * .5) + " " + (y + s * .45) + "c" + (s * .08) + " -" + (s * .5) + " " + (s * .92) + " -" + (s * .5) + " " + s + " 0", fill:"var(--" + tone + ")"}));
  }

  /* ---------- the board: points of the toy curve on a 43 × 43 grid ---------- */
  function board(c, opt){
    opt = opt || {};
    var cell = opt.cell || 8, pad = 26, W = pad + c.p * cell + 8, H = 8 + c.p * cell + 22;
    var sv = HA.svg(W, H, "kh-board " + (opt.cls || ""), opt.label || "העקום y² = x³ + 7 במודולו 43: שלושים נקודות על רשת");
    function X(x){ return pad + x * cell + cell / 2; } function Y(y){ return 8 + (c.p - 1 - y) * cell + cell / 2; }
    sv.append(S("rect", {x:pad, y:8, width:c.p * cell, height:c.p * cell, class:"kh-bg", rx:4}));
    [0, 10, 20, 30, 40].forEach(function(v){
      sv.append(S("line", {x1:X(v), y1:8, x2:X(v), y2:8 + c.p * cell, class:"kh-grid"}), S("line", {x1:pad, y1:Y(v), x2:pad + c.p * cell, y2:Y(v), class:"kh-grid"}),
        S("text", {x:X(v), y:H - 6, "text-anchor":"middle", class:"kh-ax", text:String(v)}), S("text", {x:pad - 5, y:Y(v) + 4, "text-anchor":"end", class:"kh-ax", text:String(v)}));
    });
    var layer = S("g"), dots = {};
    points(c).forEach(function(P){ var d = S("circle", {cx:X(P[0]), cy:Y(P[1]), r:cell * .32, class:"kh-pt"}); dots[P[0] + "," + P[1]] = d; layer.append(d); });
    sv.append(layer);
    return {sv:sv, X:X, Y:Y, cell:cell, dot:function(P){ return P ? dots[P[0] + "," + P[1]] : null; }, W:W, H:H};
  }
  /* a marker positioned with CSS Typed OM (Tech Radar R-012): --kx/--ky are numbers, not strings */
  function marker(B, cls){
    var g = S("g", {class:"kh-mk " + (cls || "")});
    g.append(S("circle", {cx:0, cy:0, r:B.cell * .95, class:"kh-mk-ring"}), S("circle", {cx:0, cy:0, r:B.cell * .45, class:"kh-mk-dot"}));
    g.moveTo = function(P){
      if (!P){ g.setAttribute("opacity", "0"); return; }
      g.setAttribute("opacity", "1"); HA.setVar(g, "--kx", B.X(P[0])); HA.setVar(g, "--ky", B.Y(P[1]));
    };
    return g;
  }
  function tag(B, P, txt, cls){ var right = P[0] > 21; return S("text", {x:B.X(P[0]) + (right ? -1 : 1) * B.cell * 1.1, y:B.Y(P[1]) - B.cell * .7, "text-anchor":right ? "end" : "start", class:"kh-tag " + (cls || ""), text:txt}); }

  /* ============ hero: wallets wake and move behind a hash ============ */
  HA.register("hero-wallets", function(host, spec, item){
    var W = 460, H = 300, sv = HA.svg(W, H, "hw-svg", spec.label);
    var cols = 10, rows = 6, dots = [];
    sv.append(S("text", {x:120, y:24, "text-anchor":"middle", class:"hw-h", text:"DORMANT · 7+ YEARS"}), S("text", {x:372, y:24, "text-anchor":"middle", class:"hw-h c", text:"HASH(KEY)"}));
    for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++){
      var x = 30 + k * 20, y = 44 + r * 20, d = S("rect", {x:x - 6, y:y - 6, width:12, height:12, rx:3, class:"hw-w"});
      d.home = [x, y]; dots.push(d); sv.append(d);
    }
    var vault = S("g", {class:"hw-vault"});
    vault.append(S("rect", {x:318, y:40, width:108, height:118, rx:12, class:"hw-v"}), S("path", {d:"M352 82v-12a20 20 0 0 1 40 0v12", class:"hw-lock", fill:"none"}), S("rect", {x:344, y:82, width:56, height:42, rx:6, class:"hw-lockb"}),
      S("text", {x:372, y:146, "text-anchor":"middle", class:"hw-hash", text:"a91c…e07"}));
    sv.append(vault);
    var arrow = S("path", {d:"M230 100 C 260 100 280 100 312 100", class:"hw-arrow", fill:"none", "marker-end":"url(#hwa)"});
    var defs = S("defs"); defs.append(S("marker", {id:"hwa", viewBox:"0 0 10 10", refX:8, refY:5, markerWidth:6, markerHeight:6, orient:"auto"}, S("path", {d:"M0 0L10 5L0 10z", class:"hw-ah"})));
    sv.append(defs, arrow);
    var ppl = S("g");
    person(ppl, 380, 236, 34, "t-done"); person(ppl, 70, 236, 34, "t-best");
    ppl.append(HA.htext(380, 280, spec.a.name, {class:"hw-nm"}), HA.htext(380, 296, spec.a.role, {class:"hw-rl"}),
      HA.htext(70, 280, spec.b.name, {class:"hw-nm"}), HA.htext(70, 296, spec.b.role, {class:"hw-rl"}));
    sv.append(ppl, HA.htext(225, 236, spec.q, {class:"hw-q"}));
    host.append(sv);
    /* one pass, about four seconds, then it stays: WCAG 3 "No visual motion" */
    var order = [3, 17, 42, 8, 55, 29, 11, 36, 50, 21, 47, 5];
    function wake(i){ var d = dots[i]; d.classList.add("on"); setTimeout(function(){ d.classList.add("gone"); }, 450); }
    if (HA.reduced){ order.forEach(function(i){ dots[i].classList.add("on", "gone"); }); return; }
    seen(host, function(){ order.forEach(function(i, k){ setTimeout(function(){ wake(i); }, 300 + k * 300); }); });
  });

  /* ============ minute 01 · a hash chain that builds as you scroll (R-008) ============ */
  HA.register("ledger-scroll", function(host, spec, item){
    var txs = [["+50 לתמר", "+50 לכורה"], ["3 מתמר לגיל", "+12 לדוד"], ["1 מגיל לנועם", "+5 לאלון"], ["+30 לבורסה", "+20 לשירה"], ["2 מנועם לבורסה", "+2 לגיל"], ["6 מתמר לקופה", "+4 לנועם"]];
    var tampered = -1;
    var wrap = h("div", {class:"lsc", role:"group", "aria-label":spec.label});
    var row = h("ol", {class:"lsc-row"}), live = h("p", {class:"lsc-say", "aria-live":"polite"});
    var origCache = {};
    function prevOrig(i){ if (i in origCache) return origCache[i]; var v = i ? fnv(i - 1 + "|" + txs[i - 1].join(";") + "|" + hex(prevOrig(i - 1))) : 0; origCache[i] = v; return v; }
    /* stored prev of block i = hash of the ORIGINAL block i-1; recomputed prev uses the current content */
    function rebuild(){
      row.innerHTML = "";
      txs.forEach(function(t, i){
        var stored = i ? hex(fnv((i - 1) + "|" + txs[i - 1].join(";") + "|" + hex(prevOrig(i - 1)))) : "00000000";
        var now = i ? hex(fnv((i - 1) + "|" + txs[i - 1].join(";") + (i - 1 === tampered ? "|edited" : "") + "|" + hex(prevOrig(i - 1)))) : "00000000";
        var ok = stored === now;
        row.append(h("li", {class:"lsc-blk" + (ok ? "" : " bad") + (i === tampered ? " edited" : ""), style:"--i:" + i},
          h("div", {class:"lsc-top", dir:"ltr"}, h("b", null, "#" + (i + 1)), h("span", {class:"lsc-ok", "aria-label":ok ? "תקין" : "שבור"}, ok ? "✓" : "✗")),
          h("div", {class:"lsc-prev", dir:"ltr"}, "prev " + stored),
          h("ul", {class:"lsc-tx", dir:"rtl"}, t.map(function(x, k){ return h("li", null, i === tampered && k === 0 ? "30 מתמר לגיל" : x); }))));
      });
      say(live, tampered < 0 ? "כל בלוק שומר את ה[[hash|גיבוב]] של הבלוק שלפניו (prev). נסו לשנות העברה בבלוק 3." :
        "שיניתם העברה בבלוק 3 מ-3 ל-30. הגיבוב שלו השתנה, ובלוק 4 כבר לא מצביע עליו (✗). כדי להסתיר את השינוי צריך לבנות מחדש את כל הבלוקים שאחריו, מהר יותר מכל הרשת.");
    }
    var b = btn("שנו העברה בבלוק 3", "", function(){ tampered = tampered < 0 ? 2 : -1; b.setAttribute("aria-pressed", tampered < 0 ? "false" : "true"); b.lastChild.textContent = tampered < 0 ? "שנו העברה בבלוק 3" : "החזירו"; rebuild(); });
    b.setAttribute("aria-pressed", "false");
    wrap.append(row, h("div", {class:"lsc-ctl"}, b, h("span", {class:"tag-m", dir:"ltr"}, "SCROLL-DRIVEN")), live);
    host.append(wrap);
    rebuild();
    /* fallback when the browser has no scroll timelines: reveal on view */
    if (!(window.CSS && CSS.supports && CSS.supports("animation-timeline: view()"))) seen(wrap, function(){ wrap.classList.add("in"); });
  });

  /* ============ minute 02 · obituaries ============ */
  HA.register("obit", function(host, spec, item){
    var R = item.data.report, W = 420, H = 200, sv = HA.svg(W, H, "ob-svg", spec.label);
    var base = 160, s = 120 / R.peak;
    sv.append(S("line", {x1:40, y1:base, x2:300, y2:base, class:"ob-ax"}));
    [[80, R.peak, "OCT 2025", "ob-peak"], [210, R.now, "DEC 2026", "ob-now"]].forEach(function(b){
      var hgt = b[1] * s;
      sv.append(S("rect", {x:b[0] - 34, y:base - hgt, width:68, height:hgt, rx:6, class:"ob-bar " + b[3]}),
        S("text", {x:b[0], y:base - hgt - 8, "text-anchor":"middle", class:"ob-v", text:(b[3] === "ob-now" ? "< $" : "$") + HA.fmt(b[1])}),
        S("text", {x:b[0], y:base + 18, "text-anchor":"middle", class:"ob-l", text:b[2]}));
    });
    sv.append(S("text", {x:362, y:84, "text-anchor":"middle", class:"ob-big", text:String(R.obits)}), S("text", {x:362, y:106, "text-anchor":"middle", class:"ob-s", text:"OBITUARIES"}), S("text", {x:362, y:122, "text-anchor":"middle", class:"ob-s", text:"SINCE 2010"}));
    host.append(sv, h("div", {class:"ob-chips"},
      h("span", {class:"ob-chip"}, h("b", {dir:"ltr"}, "−" + R.drop + "%"), "מאז האזהרה"),
      h("span", {class:"ob-chip"}, h("b", {dir:"ltr"}, "2"), "שנים ברציפות בירידה, לראשונה"),
      h("span", {class:"ob-chip"}, h("b", {dir:"ltr"}, "~10%"), "תזוזה יומית, פעם־פעמיים בחודש"),
      h("span", {class:"ob-chip"}, h("b", null, "שליש"), "פחות השקעות בסטארט־אפים של קריפטו")));
  });

  /* ============ minute 04 · dormant wallets wake with the scroll (R-008) ============ */
  HA.register("dormant", function(host, spec, item){
    var R = item.data.report, n = 120, grid = h("div", {class:"dm-grid", role:"img", "aria-label":spec.label});
    for (var i = 0; i < n; i++){ var d = h("i", {class:"dm-d", style:"--i:" + i + ";--r:" + ((i * 37) % n)}); grid.append(d); }
    var miner = h("div", {class:"dm-miner"}, h("i", {class:"dm-big", "aria-hidden":"true"}), h("div", null, h("b", {dir:"ltr"}, "DEC 2009"), h("span", null, "כורה אחד: יותר מ-" + HA.fmt(R.minerTokens) + " מטבעות, $" + R.minerM + " מיליון")));
    host.append(h("div", {class:"dm"}, grid, h("div", {class:"dm-side"},
      h("div", {class:"dm-k"}, h("b", {dir:"ltr"}, "1,200+"), h("span", null, "ארנקים התעוררו מאז 3 בדצמבר")),
      h("div", {class:"dm-k"}, h("b", {dir:"ltr"}, "$1bn+"), h("span", null, "הועברו מהם")),
      h("div", {class:"dm-k"}, h("b", {dir:"ltr"}, "7+"), h("span", null, "שנים בלי תזוזה, לפחות")), miner)),
      h("p", {class:"small muted"}, "כל נקודה: עשרה ארנקים. הסדר להמחשה. גללו לאט."));
    if (!(window.CSS && CSS.supports && CSS.supports("animation-timeline: view()"))) seen(grid, function(){ grid.classList.add("in"); });
  });

  /* ============ minute 05 · locks ============ */
  HA.register("locks", function(host, spec, item){
    var P = item.data.tamar.P, hashed = hex(fnv("pk|" + P[0] + "," + P[1])), spent = false;
    var hidden = h("code", {class:"lk-val", dir:"ltr"}, "hash: " + hashed);
    var stat = h("span", {class:"lk-st c"}, "מוסתר");
    var b = btn("הוציאו מהכתובת החדשה", "", function(){
      spent = !spent; b.setAttribute("aria-pressed", spent ? "true" : "false");
      hidden.textContent = spent ? "hash: " + hashed + "  ·  key: (" + P.join(", ") + ")" : "hash: " + hashed;
      stat.textContent = spent ? "נחשף בהוצאה" : "מוסתר"; stat.className = "lk-st " + (spent ? "r" : "c");
      say(note, spent ? "כדי להוציא, חייבים לפרסם את המפתח ואת החתימה. מעכשיו גם הכתובת הזו חשופה." : "בכתובת החדשה רואים רק גיבוב. את המפתח עצמו אי אפשר לשחזר ממנו.");
    }, "lock");
    b.setAttribute("aria-pressed", "false");
    var note = h("p", {class:"lk-note", "aria-live":"polite"});
    host.append(h("div", {class:"lk"},
      h("div", {class:"lk-card old"}, h("div", {class:"lk-h"}, HA.icon("doc"), h("b", null, "כתובת ישנה"), h("span", {class:"tag-m", dir:"ltr"}, "P2PK · 2011")), h("code", {class:"lk-val", dir:"ltr"}, "key: (" + P.join(", ") + ")"), h("span", {class:"lk-st r"}, "המפתח גלוי לכולם")),
      h("div", {class:"lk-card new"}, h("div", {class:"lk-h"}, HA.icon("shield"), h("b", null, "כתובת חדשה"), h("span", {class:"tag-m", dir:"ltr"}, "P2PKH")), hidden, stat)),
      h("div", {class:"lk-ctl"}, b), note);
    say(note, "בכתובת החדשה רואים רק גיבוב. את המפתח עצמו אי אפשר לשחזר ממנו.");
  });

  /* ============ minute 06 · stranded: the fork ============ */
  HA.register("stranded", function(host, spec, item){
    var R = item.data.report, pick = null;
    var pile = h("div", {class:"sr-pile"}, h("b", null, "מטבעות שאף אחד לא יזיז"),
      h("ul", null, h("li", null, "מפתחות שאבדו"), h("li", null, "בעלים שנפטרו"), h("li", null, "סאטושי: אולי $" + R.satoshiBn + " מיליארד, לא זזו מעולם")));
    var opts = [
      {k:"leave", t:"להשאיר", d:"מי שיפרוץ מפתח חשוף, לוקח. הרשת תראה בו את הבעלים החוקי.", end:"מכירה של ערימה כזו תמוטט את המחיר"},
      {k:"freeze", t:"להקפיא", d:"אחרי תאריך יעד הרשת מסרבת לחתימה הישנה. אף אחד לא יכול להזיז, גם לא הבעלים.", end:"הרוב מחליט על כסף של מישהו אחר"}];
    var row = h("div", {class:"sr-opts"}), out = h("p", {class:"sr-out", "aria-live":"polite"});
    opts.forEach(function(o){
      var b = h("button", {type:"button", class:"sr-opt k-" + o.k, "aria-pressed":"false"}, h("b", null, o.t), h("span", null, o.d), h("em", null, "← " + o.end));
      b.addEventListener("click", function(){ pick = o.k; row.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); say(out, o.k === "leave" ? "**להשאיר** פוגע במחיר של כולם. ובעיקר: גנב הופך לבעלים." : "**להקפיא** פוגע ברוח של המערכת: היא נבנתה בדיוק כדי שאף אחד לא ישלוט בכסף של אחר."); });
      row.append(b);
    });
    host.append(h("div", {class:"sr"}, pile, h("div", {class:"sr-fork", "aria-hidden":"true"}, HA.icon("down")), row, out));
    say(out, "בחרו הצעה. אין אחת בלי מחיר.");
  });

  /* ============ keyhunt: thief · owner · run ============ */
  HA.register("keyhunt", function(host, spec, item){
    var c = C(item), T = item.data.tamar, G = c.G, P = T.P;
    var B = board(c, {cls:"kh-" + spec.mode});
    var trail = S("g", {class:"kh-trail"}); B.sv.insertBefore(trail, B.sv.lastChild);
    var mk = marker(B); B.sv.append(mk);
    B.sv.append(tag(B, G, "G", "g"), tag(B, P, "P", "p"));
    B.dot(G).classList.add("g"); B.dot(P).classList.add("p");
    var say_ = h("div", {class:"kh-say", "aria-live":"polite"});
    var rk = ro("k", "kh-k"), rr = ro("R = k·G"), rops = ro(spec.mode === "thief" ? "צעדים" : "פעולות");
    var side = h("div", {class:"kh-side"}), wrap = h("div", {class:"kh"}, h("div", {class:"kh-b"}, B.sv), side);
    function line(A, Bp, cls){ if (!A || !Bp) return; trail.append(S("line", {x1:B.X(A[0]), y1:B.Y(A[1]), x2:B.X(Bp[0]), y2:B.Y(Bp[1]), class:"kh-l " + (cls || "")})); }
    function show(k, R, ops){ rk.v.textContent = String(k); rr.v.textContent = pt(R); rops.v.textContent = String(ops); mk.moveTo(R); }

    if (spec.mode === "thief"){
      var k = 1, R = G, steps = 1, done = false;
      var bAdd = btn("+G  (נחשו k + 1)", "primary", function(){
        if (done) return;
        var nx = add(R, G, c); line(R, nx); R = nx; k++; steps++;
        show(k, R, steps);
        if (eq(R, P)){ done = true; bAdd.disabled = true; B.dot(P).classList.add("hit");
          say(say_, "**נמצא!** k = " + k + ". המפתח הפרטי של תמר הוא " + k + ", אחרי " + steps + " צעדים. בביטקוין היו צריכים בממוצע 2^255 צעדים כאלה.");
          HA.emit(host, {found:true, steps:steps}); }
        else say(say_, "k = " + k + ": הגעתם ל-" + pt(R) + ". זה לא P. אין שום רמז אם התקרבתם.");
      }, "next");
      var bRun = btn("רוצו עד הסוף", "", function(){ while (!done) bAdd.click(); });
      var bReset = btn("מההתחלה", "", function(){ trail.innerHTML = ""; k = 1; R = G; steps = 1; done = false; bAdd.disabled = false; B.dot(P).classList.remove("hit"); show(k, R, steps); say(say_, "אתם ב-G, כלומר k = 1. כל לחיצה מוסיפה G. מתי תגיעו ל-P?"); }, "prev");
      side.append(h("div", {class:"readouts"}, rk, rr, rops), say_, h("div", {class:"kh-ctl"}, bAdd, bRun, bReset),
        h("details", {class:"kh-sol"}, h("summary", null, "הפתרון, ולמה"), h("p", null, Desk.rich("**k = 23, אחרי 23 צעדים.** אין דרך לדעת מראש: הנקודות לא מסודרות, ולכן כל צעד הוא ניחוש. בעקום עם n נקודות הגנב צריך בממוצע n/2 צעדים. בעקום שלנו n = 31, ובביטקוין n ≈ 2^256."))));
      show(k, R, steps); say(say_, "אתם ב-G, כלומר k = 1. כל לחיצה מוסיפה G. מתי תגיעו ל-P?");
    } else {
      var seq = daddSteps(T.x, G, c), bits = T.x.toString(2), idx = 0;
      var bitRow = h("div", {class:"kh-bits", dir:"ltr", "aria-label":"הביטים של 23"}, bits.split("").map(function(b, i){ return h("span", {class:"kh-bit" + (i === 0 ? " on" : "")}, b); }));
      var code = spec.mode === "run" ? h("ol", {class:"kh-code", dir:"ltr"}, ["R = O", "for bit in bits(k), from the top:", "    R = R + R", "    if bit == 1:", "        R = R + P", "return R"].map(function(t){ return h("li", null, h("span", null, t)); })) : null;
      var bNext = btn("", "primary", function(){ go(idx + 1); }, "next"), bPrev = btn("אחורה", "", function(){ go(idx - 1); }, "prev");
      function label(i){ var s = seq[i + 1]; return !s ? "סיימתם" : s.op === "D" ? "הכפילו: R + R" : "הוסיפו G: R + G"; }
      function go(i){
        idx = Math.max(0, Math.min(seq.length - 1, i)); var s = seq[idx];
        trail.innerHTML = ""; for (var j = 1; j <= idx; j++) line(seq[j - 1].R, seq[j].R, seq[j].op === "D" ? "d" : "a");
        show(s.j, s.R, idx);
        Array.prototype.forEach.call(bitRow.children, function(el, j){ el.classList.toggle("on", j <= s.bit); el.classList.toggle("cur", j === s.bit); });
        if (code) Array.prototype.forEach.call(code.children, function(li, j){ li.classList.toggle("on", (s.op === "S" && j === 1) || (s.op === "D" && j === 2) || (s.op === "A" && j === 4) || (idx === seq.length - 1 && j === 5)); });
        bNext.lastChild.textContent = label(idx); bNext.disabled = idx === seq.length - 1; bPrev.disabled = idx === 0;
        var bitTxt = "ביט " + (s.bit + 1) + " = " + bits[s.bit];
        if (s.op === "S") say(say_, "הביט הראשון של 23 הוא 1: מתחילים ב-R = G, כלומר k = 1. בלי פעולה.");
        else if (idx === seq.length - 1) { say(say_, "**הגעתם ל-P = " + pt(P) + " ב-" + idx + " פעולות** (4 הכפלות ו-3 חיבורים). הגנב הלך 23 צעדים."); HA.emit(host, {done:true, ops:idx}); }
        else say(say_, bitTxt + ": " + (s.op === "D" ? "הכפלה. k עובר ל-" + s.j + "." : "הביט 1, אז מוסיפים G. k עובר ל-" + s.j + "."));
      }
      side.append.apply(side, [h("div", {class:"readouts"}, rk, rr, rops), bitRow, code, say_, h("div", {class:"kh-ctl"}, bPrev, bNext),
        h("div", {class:"kh-vs", "aria-label":"7 פעולות מול 23 צעדים"}, h("span", {class:"kh-bar t", style:"--w:" + (100 * 7 / 23)}, h("b", null, "7"), " תמר"), h("span", {class:"kh-bar g", style:"--w:100"}, h("b", null, "23"), " גנב"))].filter(Boolean));
      go(0);
    }
    host.append(wrap);
  });

  /* ============ clues ============ */
  HA.register("clue56", function(host, spec, item){
    var c = C(item);
    if (spec.kind === "double"){
      var W = 420, H = 150, sv = HA.svg(W, H, "cl6-svg", "קפיצות של הכפלה וחיבור מול צעדים של 1, עד 23");
      var X = function(v){ return 20 + v * 16.5; };
      sv.append(S("line", {x1:X(0), y1:110, x2:X(23), y2:110, class:"cl6-ax"}));
      for (var v = 0; v <= 23; v++) sv.append(S("line", {x1:X(v), y1:106, x2:X(v), y2:114, class:"cl6-t" + (v % 5 ? "" : " m")}));
      [0, 5, 10, 15, 20, 23].forEach(function(v){ sv.append(S("text", {x:X(v), y:130, "text-anchor":"middle", class:"cl6-n", text:String(v)})); });
      for (var s = 1; s < 23; s++) sv.append(S("path", {d:"M" + X(s) + " 106 q 8 -10 " + 16.5 + " 0", class:"cl6-small", fill:"none"}));
      var hops = [1, 2, 5, 11, 23];
      hops.slice(1).forEach(function(to, i){ var fr = hops[i], mid = (X(fr) + X(to)) / 2, hh = 18 + (to - fr) * 3.4;
        sv.append(S("path", {d:"M" + X(fr) + " 104 Q " + mid + " " + (104 - hh) + " " + X(to) + " 104", class:"cl6-hop", fill:"none"}), S("text", {x:mid, y:100 - hh / 2 - 4, "text-anchor":"middle", class:"cl6-hl", text:"×2" + (to % 2 ? "+1" : "")})); });
      hops.forEach(function(v){ sv.append(S("circle", {cx:X(v), cy:110, r:5, class:"cl6-dot"})); });
      sv.append(S("text", {x:W - 8, y:146, "text-anchor":"end", class:"cl6-cap", text:"4 hops (7 ops) vs 22 small steps"}));
      host.append(sv);
    } else {
      var B = board(c, {cls:"cl6-scatter", label:"הנקודות G עד 30G ממוספרות לפי k. הקו בין k ל-k+1 קופץ בלי סדר", cell:8});
      var m = multiples(c), path = "";
      m.forEach(function(P, i){ path += (i ? " L " : "M ") + B.X(P[0]) + " " + B.Y(P[1]); });
      B.sv.append(S("path", {d:path, class:"cl6-walk", fill:"none"}));
      m.forEach(function(P, i){ B.dot(P).classList.add("lit"); B.sv.append(S("text", {x:B.X(P[0]), y:B.Y(P[1]) + (i % 2 ? 12 : -6), "text-anchor":"middle", class:"cl6-k", text:String(i + 1)})); });
      host.append(B.sv);
    }
  });

  /* ============ paper: fold (×2) and add a sheet (+1) ============ */
  HA.register("paper", function(host, spec, item){
    var target = spec.k, n = 1, ops = [], maxShow = 48;
    var stack = h("div", {class:"pp-stack", "aria-hidden":"true"}), cnt = ro("שכבות"), opsR = ro("פעולות"), bin = ro("בבינארי");
    var out = h("p", {class:"pp-say", "aria-live":"polite"}), log = h("div", {class:"pp-log", dir:"ltr"});
    function draw(){
      stack.innerHTML = ""; for (var i = 0; i < Math.min(n, maxShow); i++) stack.append(h("i", {style:"--i:" + i}));
      cnt.v.textContent = String(n); opsR.v.textContent = String(ops.length); bin.v.textContent = n.toString(2); log.textContent = "1" + ops.map(function(o){ return o === "D" ? " ×2" : " +1"; }).join("");
      if (n === target) say(out, ops.length <= 7 ? "**בדיוק 23, ב-" + ops.length + " פעולות.** קראתם את 10111: אחרי ה-1 הראשון, כל ביט הוא קיפול, וכל 1 גם דף." : "23! אבל ב-" + ops.length + " פעולות. אפשר ב-7: קפלו לפי הביטים של 10111.");
      else if (n > target) say(out, "עברתם את 23. התחילו מחדש.");
      else say(out, "מטרה: 23 שכבות. התחלתם מדף אחד.");
    }
    var bD = btn("קפלו (×2)", "primary", function(){ if (n <= target){ n *= 2; ops.push("D"); draw(); } }), bA = btn("הוסיפו דף (+1)", "", function(){ if (n <= target){ n += 1; ops.push("A"); draw(); } }), bR = btn("מחדש", "", function(){ n = 1; ops = []; draw(); }, "prev");
    host.append(h("div", {class:"pp"}, stack, h("div", null, h("div", {class:"readouts"}, cnt, opsR, bin), log, h("div", {class:"kh-ctl"}, bD, bA, bR), out)));
    draw();
  });

  /* ============ dproof: the invariant frame by frame ============ */
  HA.register("dproof", function(host, spec, item){
    var c = C(item), k = spec.k, bits = k.toString(2), seq = daddSteps(k, c.G, c);
    var frames = [{tag:"BASE", upto:-1, j:0, R:null, say:"לפני הלולאה: R = O, כלומר 0·G. אף ביט עוד לא עובד, והמספר שהם יוצרים הוא 0. הטענה נכונה."}];
    var j = 0;
    bits.split("").forEach(function(b, i){
      var nj = 2 * j + (+b);
      frames.push({tag:"STEP " + (i + 1), upto:i, j:nj, from:j, b:b, R:mul(nj, c.G, c), say:"ביט " + (i + 1) + " = " + b + ". לפני: R = " + j + "·G. הכפלה נותנת " + (2 * j) + "·G" + (b === "1" ? ", והביט 1 מוסיף G: " + nj + "·G." : ", והביט 0 לא מוסיף כלום.") + " בבינארי: " + bits.slice(0, i + 1) + " = " + nj + ". הטענה נשמרת."});
      j = nj;
    });
    frames.push({tag:"DONE", upto:bits.length - 1, j:k, R:mul(k, c.G, c), say:"אחרי כל הביטים, המספר שהם יוצרים הוא k עצמו. לכן R = " + k + "·G = " + pt(mul(k, c.G, c)) + ". וספרנו בדרך: הכפלה לכל ביט, חיבור לכל 1."});
    var i = 0, bitsEl = h("div", {class:"dq-bits", dir:"ltr"}, bits.split("").map(function(b){ return h("span", null, b); }));
    var chain = h("div", {class:"dq-chain", dir:"ltr"}), eqn = h("div", {class:"dq-eq", dir:"ltr"}), cap = h("div", {class:"proof-cap", "aria-live":"polite"}), dots = h("div", {class:"proof-dots"});
    function go(n){
      i = Math.max(0, Math.min(frames.length - 1, n)); var f = frames[i];
      Array.prototype.forEach.call(bitsEl.children, function(el, q){ el.className = q < f.upto ? "ok" : q === f.upto ? "cur" : ""; });
      chain.innerHTML = ""; var js = [0]; frames.slice(1, Math.min(i, bits.length) + 1).forEach(function(x){ js.push(x.j); });
      js.forEach(function(v, q){ if (q) chain.append(h("span", {class:"dq-ar"}, "→")); chain.append(h("b", {class:q === js.length - 1 ? "on" : ""}, String(v))); });
      eqn.textContent = "R = " + f.j + "·G = " + pt(f.R);
      cap.innerHTML = ""; cap.append(h("span", {class:"tag-m", dir:"ltr"}, f.tag + " · " + (i + 1) + "/" + frames.length), h("p", null, Desk.rich(iso(f.say))));
      Array.prototype.forEach.call(dots.children, function(d, q){ d.classList.toggle("on", q === i); d.setAttribute("aria-pressed", q === i ? "true" : "false"); });
      bp.disabled = i === 0; bn.disabled = i === frames.length - 1;
    }
    frames.forEach(function(_, q){ dots.append(h("button", {type:"button", "aria-label":"פריים " + (q + 1), onclick:function(){ go(q); }})); });
    var bp = btn("אחורה", "", function(){ go(i - 1); }, "prev"), bn = btn("הצעד הבא", "primary", function(){ go(i + 1); }, "next");
    host.append(h("div", {class:"proof dq"}, h("div", {class:"dq-stage"}, h("div", {class:"dq-l"}, "INVARIANT: R = (bits so far)·G"), bitsEl, chain, eqn), h("div", {class:"proof-side"}, cap, h("div", {class:"player-ctl"}, bp, bn), dots)));
    go(0);
  });

  /* ============ signlab: Schnorr, tamper the message ============ */
  HA.register("signlab", function(host, spec, item){
    var c = C(item), T = item.data.tamar, n = c.n, sig = {R:T.sig.R, s:T.sig.s}, verified = false, tampered = false;
    var inp = h("input", {type:"text", class:"sg-in", value:T.msg, "aria-label":"ההודעה"});
    var rows = h("div", {class:"sg-rows", dir:"ltr"}), verdict = h("div", {class:"sg-v", "aria-live":"polite"});
    function fill(){
      rows.innerHTML = "";
      [["P (public)", pt(T.P)], ["R", pt(sig.R)], ["s", String(sig.s)]].forEach(function(r){ rows.append(h("div", null, h("span", null, r[0]), h("b", null, r[1]))); });
    }
    function check(){
      var m = inp.value, e = challenge(sig.R, T.P, m, n), L = mul(sig.s, c.G, c), Rt = add(sig.R, mul(e, T.P, c), c), ok = eq(L, Rt);
      tampered = m !== T.msg;
      verdict.className = "sg-v " + (ok ? "ok" : "no"); verdict.innerHTML = "";
      verdict.append(h("div", {class:"sg-eq", dir:"ltr"}, "e = H(R‖P‖m) mod 31 = " + e), h("div", {class:"sg-eq", dir:"ltr"}, "s·G = " + pt(L) + "   R + e·P = " + pt(Rt)),
        h("p", null, Desk.rich(ok ? "**✓ החתימה תקפה.** גיל בדק בלי לדעת את 23." : "**✗ החתימה לא תקפה.** ההודעה השתנתה, e השתנה, ושני הצדדים כבר לא נפגשים.")));
      verified = true; HA.emit(host, {verified:true, ok:ok, tampered:tampered});
    }
    var bV = btn("גיל מאמת", "primary", check, "check");
    var bS = btn("תמר חותמת על ההודעה הזו", "", function(){
      var k = 11, R = mul(k, c.G, c), e = challenge(R, T.P, inp.value, n); sig = {R:R, s:md(k + e * T.x, n)}; fill(); say(verdict, "תמר חתמה מחדש עם הסוד שלה: s = k + e·x = 11 + " + e + "·23 mod 31 = " + sig.s + ". (בחיים k חדש בכל חתימה.)"); verdict.className = "sg-v";
    }, "doc");
    var bReset = btn("ההודעה המקורית", "", function(){ inp.value = T.msg; sig = {R:T.sig.R, s:T.sig.s}; fill(); verdict.className = "sg-v"; verdict.innerHTML = ""; }, "prev");
    host.append(h("div", {class:"sg"}, h("label", {class:"sg-l"}, "ההודעה", inp), rows, h("div", {class:"kh-ctl"}, bV, bS, bReset), verdict));
    fill();
  });

  /* ============ lamport: sign · forge ============ */
  HA.register("lamport", function(host, spec, item){
    var L = item.data.lamport, K = lamKeys(L.seed), revealed = [{}, {}, {}, {}, {}, {}, {}, {}], signed = [], st = {signed:0, triedOne:false, forged:false};
    var grid = h("div", {class:"lm-grid", dir:"ltr", role:"table", "aria-label":"מפתח למפורט: שני סודות לכל ביט"});
    var out = h("div", {class:"lm-out", "aria-live":"polite"}), ctl = h("div", {class:"lm-ctl"});
    function draw(hl){
      grid.innerHTML = "";
      grid.append(h("div", {class:"lm-hd", role:"row"}, h("span", {role:"columnheader"}, "bit"), h("span", {role:"columnheader"}, "secret 0  ·  hash"), h("span", {role:"columnheader"}, "secret 1  ·  hash")));
      for (var i = 0; i < BITS; i++){
        var row = h("div", {class:"lm-r", role:"row"}, h("span", {role:"cell", class:"lm-i"}, String(i + 1)));
        [0, 1].forEach(function(b){
          var on = revealed[i][b], cur = hl && hl[i] === b;
          row.append(h("span", {role:"cell", class:"lm-c" + (on ? " on" : "") + (cur ? " cur" : "")}, h("code", null, on ? K.sk[i][b] : "••••••••"), h("small", null, K.pk[i][b])));
        });
        grid.append(row);
      }
    }
    function doSign(m){ var b = dbits(digest(m)); b.forEach(function(x, i){ revealed[i][x] = true; }); signed.push(m); st.signed = signed.length; draw(b); return b; }
    function canForge(m){ return dbits(digest(m)).every(function(x, i){ return revealed[i][x]; }); }
    if (spec.mode === "sign"){
      var sel = h("select", {class:"lm-sel", "aria-label":"הודעה לחתימה"}, [L.m1, L.m2].concat(L.cands.slice(0, 2)).map(function(m){ return h("option", {value:m}, m); }));
      ctl.append(h("label", {class:"sg-l"}, "הודעה", sel), btn("חתמו", "primary", function(){
        revealed = [{}, {}, {}, {}, {}, {}, {}, {}]; signed = []; var b = doSign(sel.value);
        say(out, "הגיבוב של ״" + sel.value + "״ בביטים: **" + b.join("") + "**. בכל שורה נחשף הסוד שמתאים לביט. מי שבודק מגבב כל סוד שנחשף ומשווה לטור הגיבובים: 8 גיבובים, וזהו.");
      }, "pen"));
      draw(); say(out, "בחרו הודעה וחתמו. הסודות מוסתרים, הגיבובים שלהם (המפתח הציבורי) גלויים.");
    } else {
      var cands = h("div", {class:"lm-cands"});
      function tryM(m, b){
        var ok = canForge(m);
        b.classList.toggle("ok", ok); b.classList.toggle("no", !ok);
        if (signed.length === 1) st.triedOne = true;
        if (signed.length >= 2 && ok) st.forged = true;
        draw(dbits(digest(m)));
        say(out, ok ? "**✓ אפשר לזייף:** ״" + m + "״ (" + bstr(m) + "). כל סוד שהגיבוב שלה צריך כבר בחוץ. הגנב חותם על 1,000 מטבעות." :
          "✗ ״" + m + "״ (" + bstr(m) + ") צריכה סוד שעוד לא נחשף" + (signed.length < 2 ? ". עם חתימה אחת הגנב יודע רק סוד אחד בכל שורה." : ". נסו הודעה אחרת."));
        HA.emit(host, {signed:st.signed, triedOne:st.triedOne, forged:st.forged});
      }
      L.cands.forEach(function(m){ var b = h("button", {type:"button", class:"lm-cand"}, m); b.addEventListener("click", function(){ if (!signed.length) return say(out, "קודם תמר צריכה לחתום."); tryM(m, b); }); cands.append(b); });
      var b1 = btn("תמר חותמת: ״" + L.m1 + "״", "primary", function(){ if (signed.length) return; var b = doSign(L.m1); b1.disabled = true; b2.disabled = false; say(out, "חתימה אחת: נחשפו 8 סודות, אחד בכל שורה (" + b.join("") + "). עכשיו נסו לזייף."); HA.emit(host, st); }, "doc");
      var b2 = btn("למחרת, באותו מפתח: ״" + L.m2 + "״", "", function(){ if (signed.length !== 1) return; var b = doSign(L.m2); b2.disabled = true; say(out, "חתימה שנייה (" + b.join("") + "). בשורות שבהן הביטים שונים, שני הסודות כבר בחוץ. נסו שוב."); HA.emit(host, st); }, "doc");
      b2.disabled = true;
      ctl.append(b1, b2, h("p", {class:"small"}, "הודעות שהגנב רוצה לחתום עליהן:"), cands);
      draw(); say(out, "המפתח הציבורי: 16 גיבובים. הסודות מוסתרים.");
    }
    host.append(h("div", {class:"lm"}, grid, h("div", null, ctl, out)));
  });

  /* ============ sizes, log scale ============ */
  HA.register("sizes", function(host, spec, item){
    var D = item.data.sizes, max = Math.log10(20000), min = Math.log10(16);
    var list = h("div", {class:"sz", role:"img", "aria-label":spec.label});
    D.forEach(function(r){
      function bar(v, cls){ var w = 100 * (Math.log10(v) - min) / (max - min); return h("div", {class:"sz-b " + cls}, h("i", {style:"--w:" + w.toFixed(1)}), h("b", {dir:"ltr"}, HA.fmt(v) + " B")); }
      list.append(h("div", {class:"sz-r" + (r.pq ? " pq" : "")}, h("div", {class:"sz-k"}, Desk.rich(r.k), r.pq ? h("span", {class:"tag-m", dir:"ltr"}, "PQ") : null), bar(r.sig, "sig"), bar(r.pk, "pk")));
    });
    host.append(h("div", {class:"sz-leg"}, h("span", {class:"sig"}, "חתימה"), h("span", {class:"pk"}, "מפתח ציבורי"), h("span", {class:"muted"}, "סקאלה לוגריתמית")), list);
  });

  /* ============ exposure: mark (day 1) · policy (day 5) ============ */
  var KIND = {p2pk:{t:"P2PK", d:"המפתח כתוב בכתובת"}, p2pkh:{t:"P2PKH", d:"רק גיבוב, עד ההוצאה"}, reused:{t:"P2PKH · reused", d:"כבר הוציאו ממנה: המפתח בחוץ"}, p2tr:{t:"P2TR", d:"המפתח כתוב בכתובת"}};
  var EXPOSED = {p2pk:true, reused:true, p2tr:true, p2pkh:false};
  var OWN = {active:"פעיל/ה", lost:"המפתח אבד", dead:"נפטר", gone:"לא זז מאז 2009", late:"לא שמעה על האזהרה"};
  function policy(U, rule){
    var o = {safe:0, stealable:0, frozen:0, fate:{}};
    U.forEach(function(u){
      var acts = u.owner === "active", f;
      if (rule === "leave") f = acts || !EXPOSED[u.kind] ? "safe" : "stealable"; else f = acts ? "safe" : "frozen";
      o[f] += u.coins; o.fate[u.id] = f;
    });
    return o;
  }
  HA.register("exposure", function(host, spec, item){
    var U = item.data.utxo, marked = {}, st = {marked:0, correct:false, ranLeave:false, ranFreeze:false, inspect:null}, rule = null;
    var grid = h("div", {class:"ux-grid"}), out = h("div", {class:"ux-out", "aria-live":"polite"});
    var FATE = {safe:"בטוח", stealable:"פתוח לגנב", frozen:"קפוא"};
    function card(u){
      var b = h("button", {type:"button", class:"ux-c k-" + u.kind, "data-id":u.id, "aria-pressed":"false"},
        h("div", {class:"ux-top"}, h("b", null, u.who), h("span", {class:"ux-coins"}, u.coins + " מטבעות")),
        h("span", {class:"tag-m", dir:"ltr"}, KIND[u.kind].t + " · " + u.year),
        h("span", {class:"ux-note"}, u.note),
        h("span", {class:"ux-fate"}));
      b.addEventListener("click", function(){
        if (spec.mode === "mark"){ marked[u.id] = !marked[u.id]; b.setAttribute("aria-pressed", marked[u.id] ? "true" : "false"); st.marked = Object.keys(marked).filter(function(k){ return marked[k]; }).length; st.correct = false; grid.querySelectorAll(".ux-c").forEach(function(x){ x.classList.remove("ok", "no"); }); HA.emit(host, st); }
        else { st.inspect = u.id; grid.querySelectorAll(".ux-c").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
          var L = policy(U, "leave").fate[u.id], F = policy(U, "freeze").fate[u.id];
          say(out, "**" + u.who + "** (" + OWN[u.owner] + ", " + KIND[u.kind].t + "): בהצעה ״להשאיר״ ← " + FATE[L] + ". בהצעה ״להקפיא״ ← " + FATE[F] + "." + (u.id === "U7" ? " שירה נפגעת בשתיהן: או שהגנב לוקח, או שהיא חוזרת מהטיול ומגלה שהמטבעות קפואים." : ""));
          HA.emit(host, st); }
      });
      return b;
    }
    U.forEach(function(u){ grid.append(card(u)); });
    var top = h("div", {class:"ux-ctl"});
    if (spec.mode === "mark"){
      top.append(h("ul", {class:"ux-rules"}, Object.keys(KIND).map(function(k){ return h("li", null, h("span", {class:"tag-m", dir:"ltr"}, KIND[k].t), KIND[k].d); })),
        btn("בדקו", "primary", function(){
          var wrong = 0, coins = 0;
          grid.querySelectorAll(".ux-c").forEach(function(b){ var u = U.filter(function(x){ return x.id === b.dataset.id; })[0], good = !!marked[u.id] === EXPOSED[u.kind]; if (!good) wrong++; if (EXPOSED[u.kind]) coins += u.coins; b.classList.toggle("ok", good); b.classList.toggle("no", !good); });
          st.correct = wrong === 0;
          say(out, st.correct ? "**✓ נכון.** " + st.marked + " מתוך 12 חשופים, ובהם " + coins + " מתוך " + U.reduce(function(a, u){ return a + u.coins; }, 0) + " המטבעות ברשת." : "✗ " + wrong + " סימונים לא נכונים (מסומנים באדום). בדקו שוב את סוג הכתובת.");
          HA.emit(host, st);
        }, "check"));
      say(out, "לחצו על כל מטבע שהמפתח שלו כבר כתוב בשרשרת.");
    } else {
      var bars = h("div", {class:"ux-bars"});
      function run(r){
        rule = r; var o = policy(U, r), tot = o.safe + o.stealable + o.frozen;
        if (r === "leave") st.ranLeave = true; else st.ranFreeze = true;
        bL.setAttribute("aria-pressed", r === "leave" ? "true" : "false"); bF.setAttribute("aria-pressed", r === "freeze" ? "true" : "false");
        grid.querySelectorAll(".ux-c").forEach(function(b){ var f = o.fate[b.dataset.id]; b.dataset.fate = f; b.querySelector(".ux-fate").textContent = FATE[f]; });
        bars.innerHTML = "";
        ["safe", "stealable", "frozen"].forEach(function(k){ if (o[k]) bars.append(h("span", {class:"ux-bar " + k, style:"--w:" + (100 * o[k] / tot).toFixed(1)}, h("b", {dir:"ltr"}, String(o[k])), FATE[k])); });
        say(out, r === "leave" ? "**להשאיר:** " + o.stealable + " מטבעות פתוחים לגנב (חשופים, והבעלים לא יכולים לזוז). לחצו על מטבע כדי לראות מה קורה לו." : "**להקפיא:** " + o.frozen + " מטבעות קפואים, כולל הארנק שנשכח, שהיה מוגן בגיבוב. לחצו על מטבע כדי לראות מה קורה לו.");
        HA.emit(host, st);
      }
      var bL = btn("הריצו: להשאיר", "", function(){ run("leave"); }), bF = btn("הריצו: להקפיא", "", function(){ run("freeze"); });
      bL.setAttribute("aria-pressed", "false"); bF.setAttribute("aria-pressed", "false");
      top.append(h("div", {class:"kh-ctl"}, bL, bF), bars);
      grid.classList.add("policy");
      say(out, "הבעלים הפעילים יעבירו לחתימה החדשה בכל מקרה. השאלה מה קורה לכל השאר.");
    }
    host.append(h("div", {class:"ux"}, top, grid, out));
  });

  /* ============ migrate (day 2) ============ */
  HA.register("migrate", function(host, spec, item){
    var T = item.data.tamar, st = {moved:false, safe:false, raced:false}, crack = 60, CONF = 10;
    var bar = h("div", {class:"mg-bar", dir:"ltr", "aria-hidden":"true"}, h("i", {class:"mg-conf"}), h("i", {class:"mg-crack"}), h("span", {class:"mg-l0"}, "0"), h("span", {class:"mg-l1"}, "60 min"));
    var sl = h("input", {type:"range", min:1, max:60, value:crack, class:"mg-sl", "aria-label":"זמן פריצה של מפתח, בדקות"});
    var slv = ro("זמן פריצה"), cfv = ro("זמן אישור (בלוק)");
    var chainEl = h("div", {class:"mg-chain"}), out = h("div", {class:"mg-out", "aria-live":"polite"});
    function pos(){
      HA.setVar(bar, "--conf", 100 * CONF / 60); HA.setVar(bar, "--crack", 100 * crack / 60);
      slv.v.textContent = crack + " min"; cfv.v.textContent = "~" + CONF + " min";
    }
    function verdict(){
      if (!st.moved){ say(out, "קודם חתמו ושלחו."); return; }
      if (crack > CONF){ st.safe = true; say(out, "**✓ בטוח.** ההעברה נכנסת לבלוק אחרי כ-" + CONF + " דקות, לפני שהגנב מספיק לפרוץ (" + crack + " דקות). המטבעות בכתובת חדשה, שמראה רק גיבוב."); }
      else { st.raced = true; say(out, "**✗ הגנב מספיק.** הוא פורץ את המפתח תוך " + crack + " דקות, עוד לפני האישור, ושולח העברה מתחרה עם עמלה גבוהה יותר. הכתובת החדשה לא עזרה: המפתח נחשף בהוצאה."); }
      HA.emit(host, st);
    }
    sl.addEventListener("input", function(){ crack = +sl.value; pos(); verdict(); });
    var bM = btn("חתמו ושלחו (50 מטבעות לכתובת חדשה)", "primary", function(){
      st.moved = true; bM.disabled = true;
      chainEl.innerHTML = "";
      chainEl.append(h("div", {class:"mg-box mem"}, h("span", {class:"tag-m", dir:"ltr"}, "MEMPOOL · PUBLIC"), h("code", {dir:"ltr"}, "key (" + T.P.join(", ") + ")  sig ✓"), h("span", null, "גלוי לכולם עד שבלוק נכנס")),
        h("span", {class:"mg-ar", "aria-hidden":"true"}, "←"),
        h("div", {class:"mg-box blk"}, h("span", {class:"tag-m", dir:"ltr"}, "NEW ADDRESS · P2PKH"), h("code", {dir:"ltr"}, "hash " + hex(fnv("new|tamar"))), h("span", null, "המפתח החדש מוסתר")));
      verdict();
    }, "doc");
    host.append(h("div", {class:"mg"}, h("div", {class:"kh-ctl"}, bM), chainEl, h("div", {class:"mg-race"}, h("div", {class:"readouts"}, slv, cfv), bar, h("label", {class:"mg-sl-l"}, "זמן פריצה של מפתח", sl)), out));
    pos(); say(out, "תמר עוברת מכתובת P2PK לכתובת P2PKH חדשה.");
  });

  /* ============ nonce (day 3) ============ */
  HA.register("nonce", function(host, spec, item){
    var c = C(item), Gd = item.data.gil, S_ = Gd.sigs, pick = [], st = {pair:false, x:null, verified:false};
    var tbl = h("div", {class:"nc-tbl", role:"group", "aria-label":"שש החתימות של גיל"}), work = h("div", {class:"nc-work", "aria-live":"polite"});
    S_.forEach(function(g, i){
      var b = h("button", {type:"button", class:"nc-r", "aria-pressed":"false"}, h("span", {class:"nc-m"}, g.m), h("span", {class:"nc-v", dir:"ltr"}, "R " + pt(g.R)), h("span", {class:"nc-v", dir:"ltr"}, "e " + g.e), h("span", {class:"nc-v", dir:"ltr"}, "s " + g.s));
      b.addEventListener("click", function(){
        var at = pick.indexOf(i); if (at >= 0) pick.splice(at, 1); else { pick.push(i); if (pick.length > 2) pick.shift(); }
        tbl.querySelectorAll(".nc-r").forEach(function(x, j){ x.setAttribute("aria-pressed", pick.indexOf(j) >= 0 ? "true" : "false"); });
        evaluate();
      });
      tbl.append(b);
    });
    function evaluate(){
      work.innerHTML = ""; st.pair = false;
      if (pick.length < 2){ say(work, "בחרו שתי חתימות. רמז: חפשו R זהה."); HA.emit(host, st); return; }
      var a = S_[pick[0]], b = S_[pick[1]];
      if (!eq(a.R, b.R)){ say(work, "ל-R " + pt(a.R) + " ול-R " + pt(b.R) + " אין קשר: nonce שונה. נסו זוג אחר."); HA.emit(host, st); return; }
      st.pair = true; HA.emit(host, st);
      work.append(h("p", null, Desk.rich("**אותו R = " + pt(a.R) + "**, כלומר אותו k. שתי משוואות, שני נעלמים:")),
        h("div", {class:"nc-eq", dir:"ltr"}, a.s + " = k + " + a.e + "·x   (mod 31)"), h("div", {class:"nc-eq", dir:"ltr"}, b.s + " = k + " + b.e + "·x   (mod 31)"),
        btn("חשבו את x", "primary", function(){
          var ds = md(a.s - b.s, c.n), de = md(a.e - b.e, c.n), iv = inv(de, c.n), x = ds * iv % c.n; st.x = x;
          this.disabled = true;
          work.append(h("div", {class:"nc-eq", dir:"ltr"}, "x = (s₁ − s₂)/(e₁ − e₂) = " + ds + " · " + de + "⁻¹ = " + ds + " · " + iv + " = " + x + "  (mod 31)"),
            btn("ודאו: x·G = המפתח הציבורי של גיל?", "", function(){
              var Q = mul(x, c.G, c), ok = eq(Q, Gd.P); st.verified = ok; this.disabled = true;
              work.append(h("p", {class:ok ? "nc-ok" : "nc-no"}, Desk.rich((ok ? "**✓ " : "**✗ ") + x + "·G = " + pt(Q) + (ok ? " = המפתח הציבורי של גיל.** המפתח הפרטי בחוץ." : ".**"))));
              HA.emit(host, st);
            }, "check"));
          HA.emit(host, st);
        }));
    }
    host.append(h("div", {class:"nc"}, tbl, work));
    evaluate();
  });

  /* ============ static figures for the lesson sheet ============ */
  function FD(){ return window.DESK_ITEM; }
  var TX = {he:{curve:"30 הנקודות, G ו-P", dadd:"10111: הכפלה (D) וחיבור (A)", scatter:"G, 2G, …, 30G לפי הסדר", lam:"שתי חתימות, אותו מפתח", ux:"12 מטבעות: חשוף / מוסתר"},
            en:{curve:"The 30 points, G and P", dadd:"10111: double (D) and add (A)", scatter:"G, 2G, …, 30G in order", lam:"Two signatures, one key", ux:"12 coins: exposed / hidden"}};
  function figBox(title){ return h("div", {class:"fx", dir:"ltr"}, title ? h("div", {class:"fx-t"}, title) : null); }
  HA.figs = {
    curve: function(lang){ var D = FD(), c = D.data.curve, B = board(c, {cell:9}); B.dot(c.G).classList.add("g"); B.dot(D.data.tamar.P).classList.add("p"); B.sv.append(tag(B, c.G, "G = (2, 12)", "g"), tag(B, D.data.tamar.P, "P = 23·G = (32, 3)", "p")); var b = figBox(TX[lang].curve); b.append(B.sv); return b; },
    dadd: function(lang){
      var D = FD(), c = D.data.curve, seq = daddSteps(23, c.G, c), B = board(c, {cell:9});
      seq.forEach(function(s, i){ if (i){ var A = seq[i - 1].R; B.sv.append(S("line", {x1:B.X(A[0]), y1:B.Y(A[1]), x2:B.X(s.R[0]), y2:B.Y(s.R[1]), class:"kh-l " + (s.op === "D" ? "d" : "a")})); } B.dot(s.R).classList.add("lit"); B.sv.append(S("text", {x:B.X(s.R[0]) + 7, y:B.Y(s.R[1]) - 6, class:"kh-tag", text:s.j + "G"})); });
      var b = figBox(TX[lang].dadd); b.append(B.sv); return b;
    },
    scatter: function(lang){ var b = figBox(TX[lang].scatter), host = h("div"); HA.plugins.clue56(host, {kind:"scatter"}, FD()); b.append(host); return b; },
    lamport: function(lang){
      var D = FD(), L = D.data.lamport, b1 = dbits(digest(L.m1)), b2 = dbits(digest(L.m2)), W = 360, H = 40 + BITS * 26, sv = HA.svg(W, H, "fx-lam");
      sv.append(S("text", {x:70, y:16, class:"fx-h", text:"secret 0"}), S("text", {x:200, y:16, class:"fx-h", text:"secret 1"}), S("text", {x:300, y:16, class:"fx-h", text:"m1 m2"}));
      for (var i = 0; i < BITS; i++){
        var y = 28 + i * 26;
        sv.append(S("text", {x:12, y:y + 14, class:"fx-n", text:String(i + 1)}));
        [0, 1].forEach(function(bb){ var who = (b1[i] === bb ? 1 : 0) + (b2[i] === bb ? 2 : 0); sv.append(S("rect", {x:34 + bb * 130, y:y, width:118, height:20, rx:4, class:"fx-cell w" + who})); sv.append(S("text", {x:93 + bb * 130, y:y + 14, "text-anchor":"middle", class:"fx-f", text:who === 0 ? "hidden" : who === 3 ? "out (both)" : who === 1 ? "out (m1)" : "out (m2)"})); });
        sv.append(S("text", {x:300, y:y + 14, class:"fx-f", text:b1[i] + "   " + b2[i]}));
      }
      var b = figBox(TX[lang].lam); b.append(sv); return b;
    },
    exposure: function(lang){
      var D = FD(), W = 520, H = 230, sv = HA.svg(W, H, "fx-ux"), U = D.data.utxo;
      U.forEach(function(u, i){ var x = 10 + (i % 4) * 128, y = 10 + Math.floor(i / 4) * 72, ex = EXPOSED[u.kind];
        sv.append(S("rect", {x:x, y:y, width:120, height:62, rx:6, class:"fx-uc " + (ex ? "ex" : "hid")}), S("text", {x:x + 8, y:y + 18, class:"fx-f", text:u.id + " · " + u.coins + " coins"}), S("text", {x:x + 8, y:y + 36, class:"fx-n", text:KIND[u.kind].t + " · " + u.year}), S("text", {x:x + 8, y:y + 53, class:"fx-f " + (ex ? "r" : "c"), text:ex ? "EXPOSED" : "HIDDEN"})); });
      var b = figBox(TX[lang].ux); b.append(sv); return b;
    }
  };
})();
