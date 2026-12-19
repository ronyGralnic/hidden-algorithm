/* =========================================================================
   Hidden Algorithm · core visual library (no dependencies)
   HA.S()          SVG builder            HA.icon()      original icon set
   HA.mini         scene visuals for "the story in a minute"
   HA.pipeline     where the algorithm hides (flow + particles + cards)
   HA.families     three pricing/algorithm families as mini charts
   HA.barsChart    generic array-as-bars chart (threshold line, area, classes)
   HA.player       step-through player synced to a code listing
   HA.codebox      line-numbered, highlighted code; HA.walk = code + per-line notes
   HA.growth       complexity race (n slider, operation counts, time)
   HA.dptable      dynamic-programming table that fills cell by cell
   HA.chat / HA.cards / HA.quiz   interview chat, flash cards, quiz
   HA.reveal       reveal-on-scroll;  HA.plugins: item-level visual plugins
   Everything respects prefers-reduced-motion and works from file://.
   ========================================================================= */
(function(){
  "use strict";
  var HA = window.HA = window.HA || {};
  var h = function(){ return Desk.h.apply(null, arguments); };
  var NS = "http://www.w3.org/2000/svg";
  HA.reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  HA.plugins = HA.plugins || {};
  HA.register = function(name, fn){ HA.plugins[name] = fn; };

  /* ---------- SVG builder ---------- */
  HA.S = function(tag, attrs){
    var el = document.createElementNS(NS, tag), k, i, c;
    if (attrs) for (k in attrs){
      var v = attrs[k]; if (v == null || v === false) continue;
      if (k === "text") el.textContent = v;
      else if (k === "class") el.setAttribute("class", v);
      else if (k.slice(0,2) === "on" && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (i = 2; i < arguments.length; i++){
      c = arguments[i]; if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function(x){ if (x) el.append(x); }); else el.append(c);
    }
    return el;
  };
  var S = HA.S;
  HA.svg = function(w, hgt, cls, label){
    return S("svg", {viewBox:"0 0 " + w + " " + hgt, class:"svgc " + (cls || ""), direction:"ltr", style:"direction:ltr", role: label ? "img" : null, "aria-label": label || null, "aria-hidden": label ? null : "true"});
  };
  /* Hebrew text inside an LTR svg */
  HA.htext = function(x, y, str, attrs){
    var a = Object.assign({x:x, y:y, "text-anchor":"middle"}, attrs || {});
    if (/[֐-׿]/.test(str)) { a.direction = "rtl"; a["unicode-bidi"] = "plaintext"; }
    a.text = str; return S("text", a);
  };

  /* ---------- icons (original, 24×24 stroke) ---------- */
  var P = {
    tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    person:'<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c.8-4 3.6-6.5 7-6.5s6.2 2.5 7 6.5"/>',
    people:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5M15 14.6c2.6.2 4.6 2.1 5.2 5"/>',
    chart:'<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    code:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    eye:'<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lens:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M8 9.5h5M8 12h3.5"/>',
    data:'<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
    brain:'<path d="M9 4.5a3 3 0 0 0-5 2.6 3.2 3.2 0 0 0 .2 5.6A3.2 3.2 0 0 0 9 18.5V4.5zM15 4.5a3 3 0 0 1 5 2.6 3.2 3.2 0 0 1-.2 5.6 3.2 3.2 0 0 1-4.8 5.8V4.5z"/>',
    target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    cart:'<path d="M3 4h2.5l2.2 11h10.6L20.5 7H7"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
    loop:'<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>',
    flask:'<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    lock:'<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    law:'<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    pin:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    film:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    shield:'<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12l2.2 2.2 4.4-4.4"/>',
    spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
    bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    check:'<path d="M4.5 12.5l5 5L20 7"/>',
    x:'<path d="M6 6l12 12M18 6L6 18"/>',
    up:'<path d="M12 20V5M5.5 11.5L12 5l6.5 6.5"/>',
    down:'<path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/>',
    arrowL:'<path d="M20 12H5M11 5.5L4.5 12l6.5 6.5"/>',
    play:'<path d="M7 4.5v15l12-7.5z"/>',
    pause:'<path d="M8 5v14M16 5v14"/>',
    next:'<path d="M15 5.5L8.5 12l6.5 6.5"/>',
    prev:'<path d="M9 5.5l6.5 6.5L9 18.5"/>',
    reset:'<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6M4 4v4.6h4.6"/>',
    chat:'<path d="M4 5h16v10H10l-5 4v-4H4z"/><path d="M8 9.5h8M8 12h5"/>',
    cards:'<rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/>',
    doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 15.5h6M9 9h2"/>',
    gauge:'<path d="M3.5 16a8.5 8.5 0 1 1 17 0"/><path d="M12 16l4-5"/>',
    coins:'<ellipse cx="9" cy="7" rx="5.5" ry="2.5"/><path d="M3.5 7v4c0 1.4 2.5 2.5 5.5 2.5S14.5 12.4 14.5 11V7"/><ellipse cx="15" cy="15" rx="5.5" ry="2.5"/><path d="M9.5 15v3.5c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5V15"/>',
    store:'<path d="M3.5 9.5L5 4h14l1.5 5.5M3.5 9.5h17M3.5 9.5a2.8 2.8 0 0 0 5.7 0 2.8 2.8 0 0 0 5.6 0 2.8 2.8 0 0 0 5.7 0"/><path d="M5 12v8.5h14V12M10 20.5v-5h4v5"/>',
    phone:'<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10.5 18.5h3"/>',
    gavel:'<path d="M13.5 4.5l6 6M11 7l6 6M12.2 5.8l-4 4 6 6 4-4M8.5 12.5L3 18l3 3 5.5-5.5M3 21h9"/>',
    warn:'<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    stairs:'<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/>',
    bolt:'<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/>',
    question:'<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8v.5M12 16.8v.3"/>',
    layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    sort:'<path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M13 6h8M13 11h6M13 16h4"/>',
    gift:'<rect x="3.5" y="9" width="17" height="11.5" rx="1.5"/><path d="M3.5 13h17M12 9v11.5M12 9C10 4.5 6 5 7.2 7.6 8 9 12 9 12 9zM12 9c2-4.5 6-4 4.8-1.4C16 9 12 9 12 9z"/>',
    wallet:'<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16.5 15h1.5"/>',
    teacher:'<rect x="3" y="4" width="18" height="11" rx="1.5"/><path d="M8 20l4-5 4 5M7 8.5h6M7 11h4"/>'
  };
  HA.icon = function(name, cls){
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = P[name] || P.spark;
    return h("span", {class:"ico" + (cls ? " " + cls : "")}, s);
  };
  HA.iconPath = function(name){ return P[name] || P.spark; };
  /* an icon placed inside an svg at (x,y) with size s */
  HA.sicon = function(name, x, y, s, cls){
    var g = S("g", {transform:"translate(" + (x - s/2) + "," + (y - s/2) + ") scale(" + (s/24) + ")", class:cls || "", fill:"none", stroke:"currentColor", "stroke-width":1.8, "stroke-linecap":"round", "stroke-linejoin":"round"});
    g.innerHTML = P[name] || P.spark; return g;
  };

  /* ---------- formatting ---------- */
  HA.fmt = function(n, d){ if (n == null || isNaN(n)) return "–"; var x = Number(n); return x.toLocaleString("en-US", {maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0}); };
  HA.money = function(n){ return "$" + HA.fmt(n); };
  HA.big = function(n){
    if (n < 1e3) return HA.fmt(n);
    var u = [["K",1e3],["M",1e6],["B",1e9],["T",1e12],["Q",1e15]], i = u.length - 1;
    while (i > 0 && n < u[i][1]) i--;
    return HA.fmt(n / u[i][1], n / u[i][1] < 10 ? 1 : 0) + u[i][0];
  };
  HA.dur = function(sec){
    if (sec < 1e-3) return "<1ms"; if (sec < 1) return Math.round(sec * 1000) + "ms";
    if (sec < 120) return HA.fmt(sec, sec < 10 ? 1 : 0) + "s"; if (sec < 7200) return HA.fmt(sec / 60) + "min";
    if (sec < 172800) return HA.fmt(sec / 3600) + "h"; if (sec < 63072000) return HA.fmt(sec / 86400) + "d";
    return HA.big(sec / 31536000) + "y";
  };

  /* ---------- code highlighting ---------- */
  var KW = /\b(function|for|let|const|var|return|if|else|while|of|in|new|break|continue|true|false|null|undefined|for each|to|downto|do|then|end|and|or|not)\b/g;
  HA.hl = function(src){
    var out = "", i = 0, s = String(src);
    var ci = s.indexOf("//"); var hash = s.search(/(^|\s)#\s/);
    var cpos = ci >= 0 ? ci : (hash >= 0 ? hash : -1);
    var code = cpos >= 0 ? s.slice(0, cpos) : s, com = cpos >= 0 ? s.slice(cpos) : "";
    code = Desk.esc(code)
      .replace(/(&quot;[^&]*&quot;|&#39;[^&]*&#39;|"[^"]*")/g, '<span class="s">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="n">$1</span>')
      .replace(KW, '<span class="k">$1</span>')
      .replace(/\b([A-Za-z_][\w]*)(?=\()/g, '<span class="f">$1</span>');
    return code + (com ? '<span class="c">' + Desk.esc(com) + '</span>' : "");
  };

  /* ---------- reveal on scroll ---------- */
  var io = null;
  HA.reveal = function(root){
    var els = (root || document).querySelectorAll(".rv:not(.in)");
    if (HA.reduced || !("IntersectionObserver" in window)) { els.forEach(function(e){ e.classList.add("in"); }); return; }
    if (!io) io = new IntersectionObserver(function(ents){ ents.forEach(function(en){ if (en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); } }); }, {rootMargin:"0px 0px -8% 0px"});
    els.forEach(function(e){ io.observe(e); });
  };
  /* run fn once when el first becomes visible */
  HA.onSeen = function(el, fn){
    if (HA.reduced || !("IntersectionObserver" in window)) { fn(); return; }
    var o = new IntersectionObserver(function(ents){ if (ents[0].isIntersecting){ o.disconnect(); fn(); } }, {threshold:.25});
    o.observe(el);
  };

  /* ---------- X-ray lens ---------- */
  HA.xray = function(spec){
    var under = h("div", {class:"under", "aria-hidden":"true"});
    under.innerHTML = spec.code.map(HA.hl).join("\n");
    var ring = h("div", {class:"ring", "aria-hidden":"true"});
    var paper = h("div", {class:"paper"},
      h("div", {class:"mast"}, h("span", null, spec.mast || "THE NEWS"), h("span", null, spec.date || "")),
      h("p", {class:"head"}, spec.head),
      spec.deck ? h("p", {class:"deck"}, spec.deck) : null,
      h("div", {class:"cols", "aria-hidden":"true"}, [0,1,2].map(function(){ return h("div", null, h("i"), h("i", {style:{width:"86%"}}), h("i"), h("i", {style:{width:"64%"}})); })));
    var box = h("div", {class:"xray", role:"img", "aria-label": spec.label || ""}, paper, under, ring, h("span", {class:"tip"}, spec.tip || "גררו את העדשה"));
    var auto = true, t0 = performance.now();
    function place(x, y){ box.style.setProperty("--x", x + "px"); box.style.setProperty("--y", y + "px"); }
    function size(){ var r = Math.max(64, Math.min(120, box.clientWidth * .16)); box.style.setProperty("--r", r + "px"); }
    function tick(now){
      if (!auto || !box.isConnected) return;
      var w = box.clientWidth, H = box.clientHeight, t = (now - t0) / 1000;
      place(w * (.5 + .32 * Math.sin(t * .55)), H * (.5 + .22 * Math.sin(t * 1.1 + 1)));
      requestAnimationFrame(tick);
    }
    function move(e){
      var r = box.getBoundingClientRect(); auto = false;
      place(e.clientX - r.left, e.clientY - r.top);
    }
    box.addEventListener("pointermove", function(e){ if (e.pointerType === "mouse" || e.buttons) move(e); });
    box.addEventListener("pointerdown", move);
    box.addEventListener("pointerleave", function(e){ if (e.pointerType === "mouse"){ auto = true; t0 = performance.now(); requestAnimationFrame(tick); } });
    requestAnimationFrame(function(){ size(); if (HA.reduced){ place(box.clientWidth * .72, box.clientHeight * .5); } else requestAnimationFrame(tick); });
    window.addEventListener("resize", size);
    return box;
  };

  /* ---------- mini scene visuals ---------- */
  HA.mini = {
    chips: function(s){
      var el = h("div", {class:"mv mv-chips"});
      s.items.forEach(function(c, i){
        var chip = h("div", {class:"mv-chip " + (c.tone || "info")}, c.code ? h("b", null, c.code) : null, c.icon ? HA.icon(c.icon) : null, h("span", null, Desk.rich(c.t)));
        el.append(chip);
        HA.onSeen(el, function(){ setTimeout(function(){ chip.classList.add("pop"); }, i * 120); });
      });
      return el;
    },
    versus: function(s){
      function person(p, tone){
        return h("div", {class:"mv-person"}, personSvg(tone), h("span", {class:"tagp", style:{color:"var(--" + tone + ")"}}, p.price), h("small", null, p.label));
      }
      return h("div", {class:"mv mv-versus"}, person(s.left, "t-no"),
        h("div", {class:"mid"}, (function(){ var sv = HA.svg(46, 46); sv.append(HA.sicon(s.icon || "cart", 23, 23, 40)); return sv; })(), h("span", null, s.mid)),
        person(s.right, "t-best"));
    },
    arrows: function(s){
      return h("div", {class:"mv mv-arrows"}, s.items.map(function(a){
        var sv = HA.svg(44, 44); sv.append(HA.sicon(a.dir === "up" ? "up" : "down", 22, 22, 38));
        return h("div", {class:"mv-arrow " + a.dir}, sv, h("span", null, h("b", null, a.t), a.d ? h("small", null, a.d) : null));
      }));
    },
    timeline: function(s){
      return h("div", {class:"mv mv-tl"}, h("ol", null, s.items.map(function(e){
        return h("li", {class:e.tone || ""}, h("span", {class:"y"}, e.y), h("i"), h("span", null, Desk.rich(e.t)));
      })));
    },
    /* interactive timeline: nodes on a rail, one detail card, auto-tour until touched */
    timeline2: function(s){
      var KIND = Object.assign({pressure:"לחץ לרסן", brake:"בלם", evidence:"ראיה"}, s.kinds || {}); /* v3: labels per item */
      var rail = h("ol", {class:"tl2-rail"}), card = h("div", {class:"tl2-card", "aria-live":"polite"}), cur = 0, touched = false;
      s.items.forEach(function(e, i){
        rail.append(h("li", {class:"k-" + (e.kind || "evidence")}, h("button", {type:"button", "aria-label":e.y + ": " + String(e.t).replace(/\*\*/g, ""), onclick:function(){ touched = true; pick(i); }},
          h("span", {class:"dot"}, HA.icon(e.icon || "spark")), h("span", {class:"y", dir:"ltr"}, e.y))));
      });
      function pick(i){
        cur = i; Array.prototype.forEach.call(rail.children, function(li, j){ li.classList.toggle("on", j === i); li.classList.toggle("past", j < i); });
        var e = s.items[i]; card.innerHTML = "";
        card.className = "tl2-card k-" + (e.kind || "evidence");
        card.append(h("div", {class:"tl2-top"}, h("span", {class:"y", dir:"ltr"}, e.y), e.kind ? h("span", {class:"kind"}, KIND[e.kind] || e.kind) : null),
          h("b", null, Desk.rich(e.t)), e.d ? h("p", null, Desk.rich(e.d)) : null);
      }
      pick(0);
      var el = h("div", {class:"mv tl2"}, rail, card,
        s.legend ? h("div", {class:"legend"}, Object.keys(KIND).map(function(k){ return h("span", null, h("i", {class:"k-" + k}), KIND[k]); })) : null);
      if (!HA.reduced) HA.onSeen(el, function(){ var it = setInterval(function(){ if (!el.isConnected || touched) return clearInterval(it); pick((cur + 1) % s.items.length); }, 3600); });
      return el;
    },
    street: function(s){
      var W = 360, H = 150, sv = HA.svg(W, H, "street", s.label);
      sv.append(S("rect", {x:10, y:96, width:W - 20, height:14, rx:7, fill:"var(--surface-2)"}));
      sv.append(S("g", {style:"color:var(--t-done)"}, HA.sicon("film", 30, 70, 34)));
      sv.append(S("g", {style:"color:var(--t-no)"}, HA.sicon("film", W - 30, 70, 34)));
      sv.append(HA.htext(30, 132, s.a, {class:"lbl"})); sv.append(HA.htext(W - 30, 132, s.b, {class:"lbl"}));
      var px = W * .68;
      sv.append(S("g", {style:"color:var(--ink)"}, HA.sicon("phone", px, 78, 26)));
      var aArrow = S("path", {d:"M48 64 Q " + (px / 2 + 20) + " 18 " + (px - 14) + " 62", fill:"none", stroke:"var(--t-done)", "stroke-width":2, "stroke-dasharray":"5 4", class:"anim"});
      var bArrow = S("path", {d:"M" + (W - 48) + " 64 Q " + ((W + px) / 2) + " 30 " + (px + 14) + " 62", fill:"none", stroke:"var(--t-no)", "stroke-width":2, "stroke-dasharray":"5 4"});
      sv.append(aArrow, bArrow);
      var ta = S("text", {x:px / 2 + 20, y:30, "text-anchor":"middle", class:"val", style:"fill:var(--t-done)", text:"-40%"});
      var tb = S("text", {x:(W + px) / 2, y:40, "text-anchor":"middle", class:"val", style:"fill:var(--t-no)", text:"-15%"});
      sv.append(ta, tb);
      if (!HA.reduced){
        var step = 0;
        HA.onSeen(sv, function(){
          var it = setInterval(function(){
            if (!sv.isConnected) return clearInterval(it);
            step = (step + 1) % 4;
            var d = [["-40%","-15%"],["-40%","-45%"],["-55%","-45%"],["-40%","-15%"]][step];
            ta.textContent = d[0]; tb.textContent = d[1];
          }, 1400);
        });
      }
      return sv;
    }
  };
  function personSvg(tone){
    var sv = HA.svg(64, 64);
    sv.append(S("circle", {cx:32, cy:32, r:30, fill:"color-mix(in srgb,var(--" + tone + ") 14%,transparent)"}));
    sv.append(S("circle", {cx:32, cy:25, r:9, fill:"var(--" + tone + ")"}));
    sv.append(S("path", {d:"M15 54c2-10 9-15 17-15s15 5 17 15", fill:"var(--" + tone + ")"}));
    return sv;
  }

  /* ---------- pipeline v2: where the algorithm hides ----------
     clean row of nodes (icon + short label), one detail panel that follows
     the selected node, packets that flow along the wire, auto-tour until touched */
  HA.pipeline = function(spec){
    var n = spec.nodes.length, W = 1000, H = 150, gap = W / n, R = 30;
    var X = function(i){ return W - (gap * i + gap / 2); }; /* RTL: 01 on the right */
    var sv = HA.svg(W, H, "pipe-svg", spec.label);
    sv.append(S("line", {x1:X(0), x2:X(n - 1), y1:58, y2:58, class:"wire"}));
    if (spec.loop) sv.append(S("path", {d:"M" + X(n - 1) + " 90 C " + X(n - 1) + " 140, " + X(0) + " 140, " + X(0) + " 90", class:"wire loop"}));
    var pk = []; for (var k = 0; k < 5; k++){ var c = S("rect", {width:10, height:4, y:56, rx:2, class:"packet"}); sv.append(c); pk.push({el:c, off:k / 5}); }
    var nodes = [], detail = h("div", {class:"pipe-detail", "aria-live":"polite"}), cur = 0, touched = false;
    spec.nodes.forEach(function(nd, i){
      var x = X(i), g = S("g", {class:"pnode" + (nd.core ? " core" : ""), tabindex:0, role:"button", "aria-label":Desk.plain ? nd.t : String(nd.t).replace(/\[\[[^|\]]+\|?([^\]]*)\]\]/g, "$1")});
      g.append(S("circle", {cx:x, cy:58, r:R, class:"ring"}), S("g", {class:"ic"}, HA.sicon(nd.icon, x, 58, 28)));
      g.append(S("text", {x:x, y:12, "text-anchor":"middle", class:"num", text:"0" + (i + 1)}));
      g.append(HA.htext(x, 112, nd.short || "", {class:"cap"}));
      g.addEventListener("click", function(){ touched = true; pick(i); });
      g.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); touched = true; pick(i); } });
      sv.append(g); nodes.push(g);
    });
    function pick(i){
      cur = i; nodes.forEach(function(g, j){ g.classList.toggle("on", j === i); });
      var nd = spec.nodes[i]; detail.innerHTML = "";
      detail.append(h("span", {class:"pd-n", dir:"ltr"}, "STEP 0" + (i + 1) + (nd.core ? " · THE ALGORITHM" : "")),
        h("b", null, Desk.rich(nd.t)), h("p", null, Desk.rich(nd.d)), nd.story ? h("p", {class:"story"}, h("span", {class:"tag-m", dir:"ltr"}, "IN THE STORY"), h("span", null, Desk.rich(nd.story))) : null);
    }
    pick(spec.start || 0);
    var t0 = performance.now(), last = 0;
    if (!HA.reduced) HA.onSeen(sv, function(){
      (function loop(now){
        if (!sv.isConnected) return;
        var t = (now - t0) / 6000;
        pk.forEach(function(d){ var q = (t + d.off) % 1; d.el.setAttribute("x", X(0) - q * (X(0) - X(n - 1)) - 5); });
        if (!touched && now - last > 3400){ last = now; pick((cur + 1) % n); }
        requestAnimationFrame(loop);
      })(performance.now());
    });
    return h("div", {class:"pipe"}, sv, detail);
  };

  /* ---------- I/O: an array flies into a function and an answer comes out ---------- */
  HA.io = function(b){
    var chips = h("div", {class:"io-in", dir:"ltr"}, (b.items || []).map(function(v, i){ return h("span", {class:"io-chip", style:{"--i":i}}, String(v)); }));
    var fn = h("div", {class:"io-fn", dir:"ltr"}, h("span", {class:"io-sig"}, b.fn || "solve(w)"), h("span", {class:"io-gear", "aria-hidden":"true"}, h("i"), h("i"), h("i")));
    var out = h("div", {class:"io-out", dir:"ltr"}, (b.outputs || []).map(function(o){ return h("span", {class:"io-res"}, h("small", null, o.k), h("b", null, o.v)); }));
    var box = h("div", {class:"io2"},
      h("div", {class:"io-col"}, h("span", {class:"io-lbl"}, h("span", {class:"tag-m", dir:"ltr"}, "INPUT"), Desk.rich(b.in)), chips),
      h("div", {class:"io-col mid"}, fn),
      h("div", {class:"io-col"}, h("span", {class:"io-lbl"}, h("span", {class:"tag-m", dir:"ltr"}, "OUTPUT"), Desk.rich(b.out)), out));
    if (!HA.reduced) HA.onSeen(box, function(){ box.classList.add("run"); });
    else box.classList.add("run", "still");
    return h("div", null, b.lead ? h("p", {class:"io-lead"}, Desk.rich(b.lead)) : null, box, b.note ? h("p", {class:"small muted io-note"}, Desk.rich(b.note)) : null);
  };

  /* ---------- complexity tiles: notation, where the time goes, memory ---------- */
  HA.cx = function(b){
    return h("div", {class:"cx2"}, b.tiles.map(function(t){
      var parts = t.parts ? h("div", {class:"cx-parts", dir:"ltr"}, t.parts.map(function(pt){ return h("span", {style:{flex:pt.w, background:"var(--" + (pt.c || "t-cur") + ")"}, title:pt.l}, h("small", null, pt.l)); })) : null;
      return h("div", {class:"cx-tile2"},
        h("span", {class:"cx-k", dir:"ltr"}, t.kind || ""), h("span", {class:"big", dir:"ltr"}, t.big), h("span", {class:"l"}, Desk.rich(t.l)), parts,
        h("ul", null, t.pts.map(function(p){ return h("li", null, Desk.rich(p)); })));
    }));
  };

  /* ---------- reasoning chain: premises → conclusion ---------- */
  HA.chain = function(c){
    var el = h("div", {class:"chain"},
      c.title ? h("h3", {class:"chain-t"}, HA.icon("lens"), Desk.rich(c.title)) : null,
      c.lead ? h("p", {class:"chain-lead"}, Desk.rich(c.lead)) : null,
      h("ol", {class:"premises"}, c.premises.map(function(p, i){
        return h("li", {class:"premise", style:{"--i":i}}, h("span", {class:"pn", dir:"ltr"}, "P" + (i + 1)),
          h("span", null, h("b", null, Desk.rich(p.t)), p.d ? h("small", null, Desk.rich(p.d)) : null, p.ref ? h("em", {class:"ref"}, Desk.rich(p.ref)) : null),
          p.check ? h("span", {class:"check-badge", dir:"ltr"}, "TESTABLE") : null);
      })),
      h("div", {class:"chain-arrow", "aria-hidden":"true"}, h("i")),
      h("div", {class:"conclusion"}, h("span", {class:"tag-m", dir:"ltr"}, "THEREFORE"), h("p", null, Desk.rich(c.conclusion))),
      c.test ? h("div", {class:"chain-test"}, HA.icon("flask"), h("span", null, Desk.rich(c.test))) : null);
    if (!HA.reduced) HA.onSeen(el, function(){ el.classList.add("go"); }); else el.classList.add("go");
    return el;
  };

  /* ---------- chapters: a guided story, one day at a time, with missions ----------
     plugins report their state with HA.emit(host, {...}); a mission step is done
     once its condition {k, op, v} (or a list of them) has been true */
  HA.emit = function(host, detail){ try { host.dispatchEvent(new CustomEvent("ha-state", {bubbles:true, detail:detail})); } catch(e){} };
  function test(cond, st){
    var list = cond instanceof Array ? cond : [cond];
    return list.every(function(c){
      var v = st[c.k];
      switch (c.op){ case ">=": return v >= c.v; case "<=": return v <= c.v; case ">": return v > c.v; case "<": return v < c.v; case "!=": return v !== c.v; default: return v === c.v; }
    });
  }
  HA.chapters = function(b, mkPlugin){
    var tabs = h("div", {class:"ch-tabs", role:"tablist"}), stage = h("div", {class:"ch-stage"}), cur = 0;
    var done = b.items.map(function(){ return false; });
    var built = b.items.map(function(c, i){
      var steps = (c.mission && c.mission.steps) || [], ok = steps.map(function(){ return false; });
      var ul = h("ol", {class:"m-steps"}, steps.map(function(s){ return h("li", null, h("span", {class:"box", "aria-hidden":"true"}), h("span", null, Desk.rich(s.t))); }));
      var banner = h("div", {class:"m-done", hidden:true}, HA.icon("check"), h("span", null, Desk.rich(c.learned || "המשימה הושלמה.")));
      var nextBtn = i < b.items.length - 1 ? h("button", {type:"button", class:"btn primary ch-next"}, "ל" + b.items[i + 1].day, HA.icon("next")) : null;
      if (nextBtn) nextBtn.addEventListener("click", function(){ go(i + 1, true); });
      var viz = c.viz ? mkPlugin(c.viz.name, c.viz.spec) : null;
      var pane = h("article", {class:"chapter", role:"tabpanel"},
        h("header", {class:"ch-head"}, h("span", {class:"ch-day"}, c.day), h("h3", null, Desk.rich(c.title))),
        h("div", {class:"ch-story"}, (c.story || []).map(function(t, k){ return h("p", {class: k === 0 ? "lede-s" : ""}, Desk.rich(t)); }),
          c.who ? h("p", {class:"ch-who"}, h("span", {class:"av", "aria-hidden":"true"}, c.who.initials || "?"), h("span", null, h("b", null, c.who.name), " · ", c.who.role)) : null),
        steps.length ? h("div", {class:"mission"}, h("span", {class:"tag-m", dir:"ltr"}, "MISSION"), h("b", null, Desk.rich(c.mission.title)), ul) : null,
        viz, banner, h("div", {class:"ch-foot"}, nextBtn));
      if (viz) pane.addEventListener("ha-state", function(e){
        var st = e.detail || {}, changed = false;
        steps.forEach(function(s, k){ if (!ok[k] && (k === 0 || ok[k - 1]) && test(s.cond, st)){ ok[k] = true; changed = true; ul.children[k].classList.add("ok"); } });
        if (changed && ok.every(Boolean)){ banner.hidden = false; done[i] = true; tabs.children[i].classList.add("done"); }
      });
      if (!steps.length){ banner.hidden = !c.learned; done[i] = true; }
      return pane;
    });
    b.items.forEach(function(c, i){
      tabs.append(h("button", {type:"button", role:"tab", class:"ch-tab", onclick:function(){ go(i, true); }}, h("span", {class:"d"}, c.day), h("span", {class:"t"}, Desk.rich(c.tab || c.title))));
    });
    function go(i, scroll){
      cur = i; stage.innerHTML = ""; stage.append(built[i]);
      Array.prototype.forEach.call(tabs.children, function(t, j){ t.setAttribute("aria-selected", j === i ? "true" : "false"); t.classList.toggle("on", j === i); });
      if (scroll){ var r = tabs.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight * .6) tabs.scrollIntoView({block:"start", behavior: HA.reduced ? "auto" : "smooth"}); }
      window.dispatchEvent(new Event("resize"));
    }
    go(0);
    return h("div", {class:"chapters"}, b.intro ? h("p", {class:"ch-intro"}, Desk.rich(b.intro)) : null, tabs, stage);
  };

  /* ---------- families: uniform / dynamic / personal ---------- */
  HA.families = function(spec){
    var wrap = h("div", {class:"fam"});
    spec.items.forEach(function(f, idx){
      var W = 220, H = 110, sv = HA.svg(W, H);
      sv.append(S("line", {x1:20, y1:92, x2:W - 6, y2:92, class:"ax"}), S("line", {x1:20, y1:8, x2:20, y2:92, class:"ax"}));
      var pts = f.kind === "uniform" ? [60,60,60,60,60,60,60,60] : f.kind === "dynamic" ? [70,62,55,48,40,30,22,14] : [70,34,58,20,46,64,28,52];
      var bw = (W - 40) / pts.length;
      pts.forEach(function(y, i){
        var x = 26 + i * bw + bw / 2;
        if (f.kind === "personal"){
          sv.append(S("rect", {x:x - bw * .32, y:y, width:bw * .64, height:92 - y, rx:3, fill:"color-mix(in srgb,var(--accent) 35%,transparent)", stroke:"var(--accent)"}));
        }
      });
      if (f.kind !== "personal"){
        var d = pts.map(function(y, i){ return (i ? "L" : "M") + (26 + i * bw + bw / 2) + " " + y; }).join(" ");
        sv.append(S("path", {d:d, fill:"none", stroke:"var(--accent)", "stroke-width":3, "stroke-linejoin":"round"}));
        pts.forEach(function(y, i){ sv.append(S("circle", {cx:26 + i * bw + bw / 2, cy:y, r:3.5, fill:"var(--accent)"})); });
      }
      sv.append(HA.htext(W / 2 + 10, 108, f.axis, {class:"lbl", style:"font-size:11px"}));
      wrap.append(h("div", {class: f.on ? "on" : ""}, h("b", null, Desk.rich(f.t)), sv, h("small", null, Desk.rich(f.d))));
    });
    return wrap;
  };

  /* ---------- generic bars chart ----------
     opts: {values[], names[], icons[], max, W, H, unit}
     draw(state): state = {order[] (index per slot), cls{idx:cls}, line{v,cls,label}, line2{v,cls,label},
                           areas[{from,to,y0,y1,cls}] in slot units, note} */
  HA.barsChart = function(opts){
    var W = opts.W || 720, H = opts.H || 300, padL = 44, padR = 10, padT = 22, padB = opts.names ? 54 : 26;
    var n = opts.values.length, max = opts.max || Math.max.apply(null, opts.values) * 1.08;
    var sv = HA.svg(W, H, "bars", opts.label);
    var cw = (W - padL - padR) / n, bw = Math.min(46, cw * .72);
    function y(v){ return padT + (H - padT - padB) * (1 - v / max); }
    function xs(slot){ return padL + slot * cw; }
    var ticks = opts.ticks || [0, Math.round(max / 2 / 50) * 50, Math.round(max * .95 / 100) * 100];
    ticks.forEach(function(t){ sv.append(S("line", {x1:padL, x2:W - padR, y1:y(t), y2:y(t), class:"gridl"}), S("text", {x:padL - 6, y:y(t) + 4, "text-anchor":"end", class:"lbl", style:"font-size:11px", text:(opts.unit || "") + t})); });
    sv.append(S("line", {x1:padL, x2:W - padR, y1:y(0), y2:y(0), class:"ax"}));
    var areaG = S("g"), barG = S("g"), lineG = S("g"), txtG = S("g");
    sv.append(areaG, barG, lineG, txtG);
    var bars = [], vals = [], names = [];
    for (var i = 0; i < n; i++){
      var r = S("rect", {class:"bar anim", rx:4, width:bw, x:xs(i) + (cw - bw) / 2, y:y(opts.values[i]), height:y(0) - y(opts.values[i])});
      var t = S("text", {class:"val anim", "text-anchor":"middle", x:xs(i) + cw / 2, y:y(opts.values[i]) - 6, text:opts.values[i], style:"font-size:" + (cw < 40 ? 10 : 12) + "px"});
      barG.append(r); txtG.append(t); bars.push(r); vals.push(t);
      if (opts.names){
        var nm = HA.htext(xs(i) + cw / 2, H - padB + (opts.icons ? 34 : 22), opts.names[i], {class:"lbl anim", style:"font-size:" + (cw < 44 ? 10 : 11) + "px"});
        var ic = S("g", {class:"anim", style:"color:var(--ink-2)"});
        if (opts.icons) ic.append(HA.sicon(opts.icons[i], 0, 0, 18));
        ic.setAttribute("transform", "translate(" + (xs(i) + cw / 2) + "," + (H - padB + 14) + ")");
        txtG.append(nm, ic); names.push([nm, ic]);
      }
    }
    function lineEl(v, cls, label){
      var g = S("g", {class:"anim"});
      g.append(S("line", {x1:padL, x2:W - padR, y1:y(v), y2:y(v), class:"pline " + (cls || "")}));
      if (label) g.append(S("text", {x:W - padR - 4, y:y(v) - 6, "text-anchor":"end", class: cls === "best" ? "btxt" : "ptxt", text:label}));
      return g;
    }
    var api = {svg:sv, y:y, xs:xs, cw:cw, n:n, padL:padL, W:W, H:H, padB:padB};
    api.draw = function(st){
      st = st || {};
      var order = st.order || opts.values.map(function(_, i){ return i; });
      order.forEach(function(idx, slot){
        var x = xs(slot) + (cw - bw) / 2;
        bars[idx].setAttribute("x", x);
        bars[idx].setAttribute("class", "bar anim " + ((st.cls && st.cls[idx]) || ""));
        vals[idx].setAttribute("x", xs(slot) + cw / 2);
        if (names[idx]){ names[idx][0].setAttribute("x", xs(slot) + cw / 2); names[idx][1].setAttribute("transform", "translate(" + (xs(slot) + cw / 2) + "," + (H - padB + 14) + ")"); }
      });
      areaG.innerHTML = ""; lineG.innerHTML = "";
      (st.areas || []).forEach(function(a){
        areaG.append(S("rect", {class:a.cls + " anim", x:xs(a.from), width:xs(a.to) - xs(a.from), y:y(a.y1), height:Math.max(0, y(a.y0) - y(a.y1)), rx:2}));
      });
      if (st.line2) lineG.append(lineEl(st.line2.v, st.line2.cls, st.line2.label));
      if (st.line) lineG.append(lineEl(st.line.v, st.line.cls, st.line.label));
      if (st.extra) st.extra(lineG, api);
    };
    return api;
  };

  /* ---------- code box ---------- */
  HA.codebox = function(lines, o){
    o = o || {};
    var ol = h("ol");
    var box = h("div", {class:"codebox"}, h("div", {class:"cb-h"}, h("i"), h("i"), h("i"), h("span", null, o.title || "pseudocode")), ol);
    lines.forEach(function(l, i){
      var li = h("li", {tabindex: o.onLine ? 0 : null, "data-i":i}), sp = h("span"); sp.innerHTML = HA.hl(typeof l === "string" ? l : l.c) || " "; li.append(sp);
      if (o.onLine){
        li.addEventListener("click", function(){ o.onLine(i); });
        li.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); o.onLine(i); } if (e.key === "ArrowDown" && li.nextSibling){ e.preventDefault(); li.nextSibling.focus(); o.onLine(i + 1); } if (e.key === "ArrowUp" && li.previousSibling){ e.preventDefault(); li.previousSibling.focus(); o.onLine(i - 1); } });
      }
      ol.append(li);
    });
    box.mark = function(i, cls){ ol.querySelectorAll("li").forEach(function(li, j){ li.classList.toggle(cls || "on", j === i); }); };
    return box;
  };
  /* code + per-line explanation ("click a line") */
  HA.walk = function(spec){
    var say = h("div", {class:"walk-say", "aria-live":"polite"});
    function show(i){
      var l = spec.lines[i]; if (!l) return;
      cb.mark(i); say.innerHTML = "";
      say.append(h("span", {class:"ln", dir:"ltr"}, "line " + (i + 1)), h("p", null, Desk.rich(l.e || "שורה ריקה, להפרדה בין חלקים.")));
      if (l.why) say.append(h("p", {class:"tip"}, h("b", null, "למה? "), Desk.rich(l.why)));
    }
    var cb = HA.codebox(spec.lines, {title:spec.title, onLine:show});
    var first = spec.lines.findIndex(function(l){ return l.e; });
    show(first < 0 ? 0 : first);
    return h("div", {class:"walk"}, cb, say);
  };

  /* ---------- step-through player ----------
     spec: {frames[{line, say, vars{}}], render(frame, i), code[], title, speedLabel} */
  HA.player = function(spec){
    var stage = h("div", {class:"player-stage"});
    var sayN = h("span", {class:"stepn"}), sayT = h("span");
    var say = h("div", {class:"player-say", "aria-live":"polite"}, sayN, sayT);
    var vars = h("div", {class:"player-vars"});
    var bar = h("i");
    var cb = spec.code ? HA.codebox(spec.code, {title:spec.title || "pseudocode", onLine:function(li){ var f = spec.frames.findIndex(function(fr){ return fr.line === li; }); if (f >= 0) go(f); }}) : null;
    var i = 0, timer = null, prevVars = {};
    var bPrev = h("button", {type:"button", class:"btn", "aria-label":"צעד אחורה"}, HA.icon("prev"), "אחורה");
    var bPlay = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "הפעלה");
    var bNext = h("button", {type:"button", class:"btn", "aria-label":"צעד קדימה"}, "קדימה", HA.icon("next"));
    var bReset = h("button", {type:"button", class:"btn", "aria-label":"מההתחלה"}, HA.icon("reset"));
    var speed = h("input", {type:"range", min:1, max:5, value:3, "aria-label":"מהירות"});
    function go(k){
      i = Math.max(0, Math.min(spec.frames.length - 1, k));
      var f = spec.frames[i];
      spec.render(f, i);
      sayN.textContent = (i + 1) + "/" + spec.frames.length;
      sayT.innerHTML = ""; sayT.append(Desk.rich(f.say));
      if (cb) cb.mark(f.line, "run");
      vars.innerHTML = "";
      Object.keys(f.vars || {}).forEach(function(k2){
        var v = f.vars[k2];
        vars.append(h("span", {class: prevVars[k2] !== v && i > 0 ? "chg" : ""}, k2 + " = ", h("b", null, String(v))));
      });
      prevVars = Object.assign({}, f.vars || {});
      bar.style.width = (100 * (i + 1) / spec.frames.length) + "%";
      bPrev.disabled = i === 0; bNext.disabled = i === spec.frames.length - 1;
      if (i === spec.frames.length - 1) stop();
    }
    function stop(){ if (timer){ clearInterval(timer); timer = null; } bPlay.innerHTML = ""; bPlay.append(HA.icon("play"), i === spec.frames.length - 1 ? "שוב" : "הפעלה"); }
    function play(){
      if (timer) return stop();
      if (i === spec.frames.length - 1) go(0);
      bPlay.innerHTML = ""; bPlay.append(HA.icon("pause"), "עצירה");
      timer = setInterval(function(){ if (!stage.isConnected) return stop(); go(i + 1); }, [2600, 1900, 1300, 850, 450][speed.value - 1]);
    }
    bPrev.addEventListener("click", function(){ stop(); go(i - 1); });
    bNext.addEventListener("click", function(){ stop(); go(i + 1); });
    bReset.addEventListener("click", function(){ stop(); go(0); });
    bPlay.addEventListener("click", play);
    speed.addEventListener("input", function(){ if (timer){ stop(); play(); } });
    var el = h("div", {class:"player"},
      h("div", {class:"player-grid"}, h("div", null, stage, say, vars), cb),
      h("div", {class:"player-ctl"}, bPrev, bPlay, bNext, bReset, h("label", {class:"speed"}, "מהירות", speed)),
      h("div", {class:"player-bar"}, bar));
    el.stage = stage; el.go = go; el.play = play;
    el.addEventListener("keydown", function(e){ if (e.target.tagName === "INPUT") return; if (e.key === "ArrowLeft"){ stop(); go(i + 1); } if (e.key === "ArrowRight"){ stop(); go(i - 1); } });
    setTimeout(function(){ go(0); }, 0);
    return el;
  };

  /* ---------- complexity growth race ---------- */
  var FN = {
    "1": function(){ return 1; }, "logn": function(n){ return Math.max(1, Math.log2(n)); }, "n": function(n){ return n; },
    "nlogn": function(n){ return n * Math.max(1, Math.log2(n)); }, "n2": function(n){ return n * n; }, "kn2": function(n, k){ return k * n * n; }, "2n": function(n){ return Math.pow(2, Math.min(n, 1000)); }, "sqrt2n": function(n){ return Math.pow(2, Math.min(n, 1000) / 2); }
  };
  HA.growth = function(spec){
    var ops = spec.opsPerSec || 1e8;
    var ns = spec.ns || [10, 100, 1000, 1e4, 1e5, 1e6, 1e7];
    var out = h("output", null), sl = h("input", {type:"range", min:0, max:ns.length - 1, value:spec.start || 2, "aria-label":"גודל הקלט n"});
    var lanes = h("div", {class:"race"});
    var rows = spec.fns.map(function(f){
      var bar = h("i", {style:{background:"var(--" + (f.color || "accent") + ")", width:"0"}}), tm = h("span", {class:"tm"});
      lanes.append(h("div", {class:"lane"}, h("span", {class:"nm"}, f.label), h("span", {class:"trk"}, bar), tm));
      return {f:f, bar:bar, tm:tm};
    });
    var note = h("p", {class:"small muted", style:{marginTop:"10px"}});
    function upd(){
      var n = ns[sl.value]; out.textContent = HA.big(n);
      var vals = rows.map(function(r){ return FN[r.f.fn](n, spec.k || 1); });
      var mx = Math.log10(Math.max.apply(null, vals) + 1);
      rows.forEach(function(r, i){
        var v = vals[i]; r.bar.style.width = Math.max(1.5, 100 * Math.log10(v + 1) / Math.max(mx, 1)) + "%";
        r.tm.textContent = HA.big(v) + " · " + HA.dur(v / ops);
      });
      if (spec.note) { note.innerHTML = ""; note.append(Desk.rich(spec.note(n, vals))); }
    }
    sl.addEventListener("input", upd); upd();
    return h("div", {class:"growth"},
      h("div", {class:"ctl"}, h("label", null, h("span", null, spec.label || "גודל הקלט (n)"), out), sl),
      lanes, h("p", {class:"small muted"}, Desk.rich(spec.legend || "")), note);
  };

  /* ---------- DP table ----------
     spec: {rows[], cols[], values[r][c] (null = not used), from[r][c] = [r2,c2] | null, explain(r,c)→text, best:[r,c]} */
  HA.dptable = function(spec){
    var tbl = h("table", {role:"grid", "aria-label":spec.label || "טבלת תכנות דינמי"});
    var thead = h("tr", null, h("th", null, spec.corner || ""), spec.cols.map(function(c){ return h("th", {scope:"col"}, c); }));
    tbl.append(thead);
    var cells = [];
    spec.rows.forEach(function(rl, r){
      var tr = h("tr", null, h("th", {scope:"row"}, rl)); cells.push([]);
      spec.cols.forEach(function(_, c){
        var v = spec.values[r][c];
        var td = h("td", {tabindex: v == null ? null : 0, "data-r":r, "data-c":c}, v == null ? "" : HA.fmt(v));
        if (v == null) td.style.opacity = ".35";
        td.addEventListener("click", function(){ pick(r, c); });
        td.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " "){ e.preventDefault(); pick(r, c); } });
        tr.append(td); cells[r].push(td);
      });
      tbl.append(tr);
    });
    var say = h("div", {class:"player-say", "aria-live":"polite"}, h("span", {class:"stepn"}, "cell"), h("span", null, spec.hint || "לחצו על תא כדי לראות מאיפה הגיע הערך שלו."));
    function pick(r, c){
      cells.forEach(function(row){ row.forEach(function(td){ td.classList.remove("on", "src"); }); });
      if (spec.values[r][c] == null) return;
      cells[r][c].classList.add("on", "f");
      var f = spec.from && spec.from[r][c]; if (f) cells[f[0]][f[1]].classList.add("src");
      say.innerHTML = ""; say.append(h("span", {class:"stepn", dir:"ltr"}, spec.rows[r] + " · " + spec.cols[c]), h("span", null, Desk.rich(spec.explain(r, c))));
    }
    var bFill = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "למלא את הטבלה");
    var bAll = h("button", {type:"button", class:"btn"}, "להציג הכול");
    function fillAll(){ cells.forEach(function(row){ row.forEach(function(td){ td.classList.add("f"); }); }); if (spec.best) { cells[spec.best[0]][spec.best[1]].classList.add("best"); pick(spec.best[0], spec.best[1]); } }
    bAll.addEventListener("click", fillAll);
    bFill.addEventListener("click", function(){
      if (HA.reduced) return fillAll();
      cells.forEach(function(row){ row.forEach(function(td){ td.classList.remove("f", "best"); }); });
      var order = spec.order || [];
      if (!order.length) spec.rows.forEach(function(_, r){ for (var c = spec.cols.length - 1; c >= 0; c--) order.push([r, c]); });
      var k = 0; bFill.disabled = true;
      var it = setInterval(function(){
        if (k >= order.length || !tbl.isConnected){ clearInterval(it); bFill.disabled = false; fillAll(); return; }
        var rc = order[k++]; if (spec.values[rc[0]][rc[1]] != null) pick(rc[0], rc[1]);
      }, 160);
    });
    var wrapD = h("div", null, h("div", {class:"dpt"}, tbl), say, h("div", {class:"player-ctl"}, bFill, bAll));
    HA.onSeen(tbl, function(){ if (HA.reduced) fillAll(); else bFill.click(); });
    return wrapD;
  };

  /* ---------- interview chat ---------- */
  HA.register("mini", function(host, spec){ host.append(HA.mini[spec.type](spec)); });

  HA.chat = function(qa, o){
    o = o || {};
    var tabs = h("div", {class:"chat-tabs", role:"tablist"}), body = h("div", {class:"chat-body", "aria-live":"polite"});
    var tok = 0;
    function show(i){
      var my = ++tok;
      tabs.querySelectorAll("button").forEach(function(b, j){ b.setAttribute("aria-pressed", j === i ? "true" : "false"); b.setAttribute("aria-selected", j === i ? "true" : "false"); });
      var q = qa[i]; body.innerHTML = "";
      body.append(h("div", {class:"bub q"}, h("span", {class:"who"}, o.asker || "השואל"), Desk.rich(q.q)));
      var typing = h("div", {class:"bub a"}, h("span", {class:"typing"}, h("i"), h("i"), h("i")));
      body.append(typing);
      setTimeout(function(){
        if (my !== tok) return; typing.remove();
        body.append(h("div", {class:"bub a"}, h("span", {class:"who"}, o.you || "אתם"), h("ul", null, q.pts.map(function(p){ return h("li", null, Desk.rich(p)); }))));
        if (q.tip) body.append(h("div", {class:"bub tip"}, h("b", null, (o.tipLabel || "למה זה חשוב") + ": "), Desk.rich(q.tip)));
      }, HA.reduced ? 0 : 650);
    }
    qa.forEach(function(q, i){ tabs.append(h("button", {type:"button", class:"chip", role:"tab", onclick:function(){ show(i); }}, (i + 1) + ". " + (q.short || q.q).replace(/\*\*/g, ""))); });
    show(0);
    return h("div", {class:"chat"}, tabs, body);
  };

  /* ---------- flash cards ---------- */
  HA.cards = function(cheat){
    var grid = h("div", {class:"cards"});
    cheat.forEach(function(c, i){
      var b = h("button", {type:"button", class:"fcard", "aria-expanded":"false"}, h("span", {class:"n"}, String(i + 1).padStart(2, "0")), h("b", null, Desk.rich(c.t)), h("span", {class:"a"}, Desk.rich(c.a)));
      b.addEventListener("click", function(){ b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") === "true" ? "false" : "true"); });
      grid.append(b);
    });
    var hideAll = h("button", {type:"button", class:"btn", onclick:function(){ grid.querySelectorAll(".fcard").forEach(function(b){ b.setAttribute("aria-expanded", "false"); }); }}, "להסתיר הכול");
    var showAll = h("button", {type:"button", class:"btn", onclick:function(){ grid.querySelectorAll(".fcard").forEach(function(b){ b.setAttribute("aria-expanded", "true"); }); }}, "לחשוף הכול");
    return h("div", null, h("div", {class:"cards-ctl"}, hideAll, showAll), grid);
  };

  /* ---------- quiz ---------- */
  HA.quiz = function(qs){
    var score = h("p", {class:"score", "aria-live":"polite"}), right = 0, answered = 0;
    var el = h("div", {class:"quiz"});
    qs.forEach(function(q, qi){
      var why = h("p", {class:"why", hidden:true}, Desk.rich(q.why));
      var opts = h("div", {class:"opts", role:"group", "aria-label":"שאלה " + (qi + 1)});
      q.o.forEach(function(o, oi){
        var b = h("button", {type:"button", class:"opt"}, Desk.rich(o));
        b.addEventListener("click", function(){
          if (opts.dataset.done) return; opts.dataset.done = "1"; answered++;
          if (oi === q.a) right++;
          opts.querySelectorAll(".opt").forEach(function(x, xi){ if (xi === q.a) x.classList.add("right"); else if (xi === oi) x.classList.add("wrong"); });
          why.hidden = false;
          score.textContent = answered === qs.length ? "ציון: " + right + " מתוך " + qs.length + (right === qs.length ? ". מושלם." : ". נסו לקרוא שוב את התחנה שבה טעיתם.") : "";
        });
        opts.append(b);
      });
      el.append(h("div", {class:"qz"}, h("p", null, (qi + 1) + ". ", Desk.rich(q.q)), opts, why));
    });
    el.append(score);
    return el;
  };

  /* ---------- v4 · Tech Radar R-012 (CSS Typed OM): numbers with units, not strings ----------
     HA.setVar(el, "--x", 12)        → attributeStyleMap.set("--x", CSS.number(12))
     HA.setVar(el, "left", 40, "px") → CSS.px(40); falls back to style.setProperty on old browsers */
  HA.typedOM = !!(window.CSS && CSS.number && document.documentElement.attributeStyleMap);
  var typedReg = {};
  HA.setVar = function(el, prop, v, unit){
    if (!el) return;
    /* a custom property must be registered for the browser to keep it as a typed number */
    if (HA.typedOM && prop.slice(0, 2) === "--" && !typedReg[prop] && CSS.registerProperty){
      typedReg[prop] = true;
      try { CSS.registerProperty({name:prop, syntax: unit === "px" ? "<length>" : unit === "%" ? "<percentage>" : "<number>", inherits:true, initialValue: unit ? "0" + unit : "0"}); } catch(e){}
    }
    if (HA.typedOM){
      try { el.attributeStyleMap.set(prop, unit ? CSS[unit === "%" ? "percent" : unit](v) : CSS.number(v)); return; } catch(e){}
    }
    el.style.setProperty(prop, unit ? v + unit : String(v));
  };

  /* ---------- v4 · WCAG 3 draft "No visual motion" (Avoid physical harm) ----------
     Any time-based animation (CSS or Web Animations) that runs on screen for more than
     5 s is paused at its first frame. Scroll-driven animations are exempt: the reader
     moves them. Plugins with their own rAF loops ask HA.motion.ok(el) each frame.
     Mark an element data-motion="essential" to exempt it. */
  HA.motion = (function(){
    var LIMIT = 5000, seen = new WeakMap(), on = new WeakMap(), last = performance.now();
    function visible(el){ if (!el || !el.getBoundingClientRect) return false; var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0 && r.height > 0; }
    function timeBased(a){ return a.timeline === document.timeline && a.playState === "running" && a.effect && a.effect.target; }
    function longRun(a){ var t = a.effect.getComputedTiming(); return t.endTime === Infinity || t.endTime > LIMIT; }
    function tick(){
      var now = performance.now(), dt = now - last; last = now;
      if (!document.getAnimations) return;
      document.getAnimations().forEach(function(a){
        if (!timeBased(a) || !longRun(a)) return;
        var el = a.effect.target; if (el.closest && el.closest('[data-motion="essential"]')) return;
        if (!visible(el)) return;
        var t = (seen.get(a) || 0) + dt; seen.set(a, t);
        if (t > LIMIT){ try { a.currentTime = 0; a.pause(); } catch(e){} el.setAttribute("data-motion-paused", ""); }
      });
    }
    if (typeof window !== "undefined") setInterval(tick, 500);
    return {
      limit: LIMIT,
      /* for JS loops: true while the element has been visibly moving for less than LIMIT ms */
      ok: function(el){ if (HA.reduced) return false; var now = performance.now(), r = on.get(el) || {t:0, at:now}; if (visible(el)) r.t += Math.min(100, now - r.at); r.at = now; on.set(el, r); return r.t < LIMIT; },
      reset: function(el){ on.delete(el); },
      running: function(){ return (document.getAnimations ? document.getAnimations() : []).filter(function(a){ return timeBased(a) && longRun(a) && visible(a.effect.target) && !(a.effect.target.closest && a.effect.target.closest('[data-motion="essential"]')); }).length; }
    };
  })();
})();
