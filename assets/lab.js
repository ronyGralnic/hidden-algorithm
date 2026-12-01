/* =========================================================================
   Hidden Algorithm · the lab: a LeetCode-style exercise in the browser
   - plain <textarea> editor with line numbers, Tab = 2 spaces, auto-indent,
     Ctrl/Cmd+Enter runs, draft kept per problem (storage wrapped in try/catch)
   - tests run in a Web Worker built from a Blob (works from file:// too);
     3 s timeout kills infinite loops; falls back to the main thread if
     workers are unavailable
   - visible tests show input / expected / got; hidden tests show only their
     name; random tests compare against a reference solution
   - hints open one at a time; the solution unlocks after the first run
   Problem spec: see README ("lab.problems").
   ========================================================================= */
(function(){
  "use strict";
  var HA = window.HA, h = Desk.h;

  var WORKER_SRC = [
    "function same(a,b){ if (a===b) return true; if (typeof a==='number'&&typeof b==='number') return Math.abs(a-b)<1e-9;",
    "  if (Array.isArray(a)&&Array.isArray(b)){ if(a.length!==b.length) return false; for(var i=0;i<a.length;i++) if(!same(a[i],b[i])) return false; return true; }",
    "  if (a&&b&&typeof a==='object'&&typeof b==='object'){ var ka=Object.keys(a), kb=Object.keys(b); if(ka.length!==kb.length) return false; return ka.every(function(k){return same(a[k],b[k]);}); }",
    "  return false; }",
    "function show(v){ try { var s = JSON.stringify(v); return s === undefined ? String(v) : (s.length > 160 ? s.slice(0,157) + '...' : s); } catch(e){ return String(v); } }",
    "function seeded(s){ return function(){ s|=0; s=s+0x6D2B79F5|0; var t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }",
    "function run(d){",
    "  var user, out = [];",
    "  try { user = new Function(d.code + '\\n;return typeof ' + d.fn + ' === \"function\" ? ' + d.fn + ' : null;')(); }",
    "  catch(err){ return {compile: String(err && err.message || err)}; }",
    "  if (!user) return {compile: 'לא נמצאה פונקציה בשם ' + d.fn};",
    "  var all = d.tests.slice();",
    "  if (d.random){ var ref = new Function(d.random.ref + '\\n;return ' + d.random.refFn + ';')(); var gen = new Function('rnd','i', d.random.gen);",
    "    for (var r=0; r<d.random.count; r++){ var args = gen(seeded(1000 + r*7919), r); all.push({name: d.random.name + ' #' + (r+1), args: args, expect: ref.apply(null, JSON.parse(JSON.stringify(args))), hidden: true}); } }",
    "  var post = d.post || function(){};",
    "  all.forEach(function(t){",
    "    post({start: t.name, hidden: !!t.hidden});",
    "    var args = JSON.parse(JSON.stringify(t.args)), got, err = null, t0 = Date.now();",
    "    try { got = user.apply(null, args); } catch(e){ err = String(e && e.message || e); }",
    "    var r = {name: t.name, hidden: !!t.hidden, pass: !err && same(got, t.expect), got: err ? null : show(got), err: err, expect: show(t.expect), input: show(t.args), ms: Date.now() - t0};",
    "    out.push(r); post({one: r});",
    "  });",
    "  return {results: out};",
    "}",
    "self.onmessage = function(e){ var d = e.data; d.post = function(m){ self.postMessage(m); }; self.postMessage(run(d)); };"
  ].join("\n");

  var workerURL = null;
  function getWorker(){
    try {
      if (!workerURL) workerURL = URL.createObjectURL(new Blob([WORKER_SRC], {type:"text/javascript"}));
      return new Worker(workerURL);
    } catch(e){ return null; }
  }
  function runTests(payload, cb){
    var w = getWorker();
    if (!w){ // main-thread fallback (no timeout protection)
      try { var f = new Function(WORKER_SRC + "\n;return run;")(); payload.post = null; cb(f(payload)); } catch(e){ cb({compile:String(e)}); }
      return;
    }
    var done = false, partial = [], current = null, to = null;
    function arm(){ clearTimeout(to); to = setTimeout(function(){ if (done) return; done = true; w.terminate(); cb({timeout:true, partial:partial, at:current}); }, 3000); }
    arm();
    w.onmessage = function(e){
      if (done) return; var m = e.data;
      if (m.start){ current = {name: m.start}; arm(); return; }
      if (m.one){ partial.push(m.one); return; }
      done = true; clearTimeout(to); w.terminate(); cb(m);
    };
    w.onerror = function(e){ if (done) return; done = true; clearTimeout(to); w.terminate(); e.preventDefault && e.preventDefault(); cb({compile: e.message || "שגיאה"}); };
    w.postMessage(payload);
  }

  function editor(initial, onRun){
    var ta = h("textarea", {spellcheck:"false", autocapitalize:"off", autocomplete:"off", "aria-label":"עורך קוד JavaScript", dir:"ltr", wrap:"off"});
    ta.value = initial;
    var gut = h("div", {class:"gut", "aria-hidden":"true"});
    var wrap = h("div", {class:"editor"}, gut, ta);
    function sync(){
      var n = ta.value.split("\n").length; var s = ""; for (var i = 1; i <= n; i++) s += i + "\n"; gut.textContent = s;
      ta.style.height = "auto"; ta.style.height = Math.max(300, ta.scrollHeight) + "px";
      ta.style.width = "auto"; ta.style.width = Math.max(ta.parentNode ? ta.parentNode.clientWidth - 40 : 0, ta.scrollWidth) + "px";
    }
    ta.addEventListener("input", sync);
    ta.addEventListener("keydown", function(e){
      var s = ta.selectionStart, en = ta.selectionEnd, v = ta.value;
      if (e.key === "Tab" && !e.ctrlKey && !e.metaKey){
        if (e.shiftKey) return; // let Shift+Tab leave the editor (keyboard trap guard)
        e.preventDefault(); ta.setRangeText("  ", s, en, "end"); sync();
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)){
        e.preventDefault(); onRun();
      } else if (e.key === "Enter"){
        var ls = v.lastIndexOf("\n", s - 1) + 1, ind = (v.slice(ls, s).match(/^\s*/) || [""])[0];
        if (/[{\[(]\s*$/.test(v.slice(ls, s))) ind += "  ";
        e.preventDefault(); ta.setRangeText("\n" + ind, s, en, "end"); sync();
      } else if (e.key === "Escape"){ ta.blur(); }
    });
    wrap.ta = ta; wrap.sync = sync;
    wrap.set = function(v){ ta.value = v; sync(); };
    setTimeout(sync, 0); window.addEventListener("resize", sync);
    return wrap;
  }

  function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){ return null; } }

  /* the solution in JavaScript (runs here) and, for reading, the same logic in Python */
  function langTabs(p){
    var js = HA.walk({title: p.fn + ".js", lines: p.solution.lines});
    if (!p.solution.py) return js;
    var py = HA.walk({title: p.fn + ".py", lines: p.solution.py}); py.hidden = true;
    var seg = h("div", {class:"seg lang-seg", role:"group", "aria-label":"שפה"});
    [["JavaScript", js], ["Python", py]].forEach(function(o, i){
      seg.append(h("button", {type:"button", "aria-pressed": i === 0 ? "true" : "false", onclick:function(){
        js.hidden = i !== 0; py.hidden = i !== 1;
        seg.querySelectorAll("button").forEach(function(x, j){ x.setAttribute("aria-pressed", j === i ? "true" : "false"); });
      }}, o[0]));
    });
    return h("div", null, seg, js, py);
  }

  function problem(p, itemId){
    var KEY = "ha-lab-" + itemId + "-" + p.id;
    var attempts = 0;
    var ed = editor(store(KEY) || p.starter, function(){ run(); });
    ed.ta.addEventListener("input", function(){ store(KEY, ed.ta.value); });
    var results = h("div", {class:"results", "aria-live":"polite"}, h("span", {class:"dim", dir:"rtl", style:{display:"block", textAlign:"right"}}, "לחצו ״הרצה״ (או Ctrl+Enter) כדי להריץ את הבדיקות."));
    var bRun = h("button", {type:"button", class:"btn primary"}, HA.icon("play"), "הרצה");
    var bReset = h("button", {type:"button", class:"btn", title:"חזרה לקוד ההתחלה"}, HA.icon("reset"));
    var hintBox = h("div", {class:"hints"}), hi = 0;
    var bHint = h("button", {type:"button", class:"btn"}, HA.icon("bulb"), "רמז (" + p.hints.length + ")");
    var solBox = h("div", {class:"solution", hidden:true});
    var bSol = h("button", {type:"button", class:"btn", disabled:true}, HA.icon("eye"), "פתרון");
    var lockNote = h("span", {class:"note"}, "הפתרון ייפתח אחרי ניסיון ראשון.");

    function run(){
      attempts++;
      results.innerHTML = ""; results.append(h("span", {class:"dim", dir:"rtl", style:{display:"block", textAlign:"right"}}, "מריץ…"));
      var tests = p.tests.visible.map(function(t){ return Object.assign({}, t, {hidden:false}); })
        .concat(p.tests.hidden.map(function(t){ return Object.assign({}, t, {hidden:true}); }));
      runTests({code: ed.ta.value, fn: p.fn, tests: tests, random: p.tests.random || null}, render);
      bSol.disabled = false; lockNote.textContent = "";
    }
    function render(r){
      results.innerHTML = "";
      if (r.timeout){
        var at = r.at ? r.at.name : "";
        results.append(h("div", {class:"sum fail"}, HA.icon("clock"), "הבדיקה " + (at ? "״" + at + "״ " : "") + "רצה יותר מ-3 שניות."),
          h("div", null, r.at && /random/.test(at) ? "זו בדיקה עם קלט גדול: כנראה הפתרון איטי מדי (O(n²)?). " : "אולי יש לולאה אינסופית? ",
            h("span", {class:"dim"}, "עד אז עברו " + r.partial.filter(function(x){ return x.pass; }).length + " מתוך " + r.partial.length + " בדיקות.")));
        return;
      }
      if (r.compile){ results.append(h("div", {class:"sum fail"}, HA.icon("x"), "הקוד לא רץ:"), h("div", null, r.compile)); return; }
      var vis = r.results.filter(function(x){ return !x.hidden; }), hid = r.results.filter(function(x){ return x.hidden; });
      var pass = r.results.filter(function(x){ return x.pass; }).length, all = r.results.length;
      var ok = pass === all;
      results.append(h("div", {class:"sum " + (ok ? "pass" : "fail")}, HA.icon(ok ? "check" : "x"),
        ok ? "כל " + all + " הבדיקות עברו. כולל הנסתרות." : pass + " מתוך " + all + " עברו."));
      var ul = h("ul");
      vis.forEach(function(x){
        ul.append(h("li", {class: x.pass ? "p" : "x"}, h("span", null, x.name + "  ", h("span", {class:"dim"}, "input " + x.input), h("br"),
          x.err ? h("span", null, "error: " + x.err) : h("span", null, "expected " + x.expect + " · got " + x.got))));
      });
      var hp = hid.filter(function(x){ return x.pass; }).length;
      ul.append(h("li", {class: hp === hid.length ? "p" : "x"}, h("span", null, "hidden tests: " + hp + "/" + hid.length + " passed")));
      hid.filter(function(x){ return !x.pass; }).slice(0, 3).forEach(function(x){
        ul.append(h("li", {class:"h"}, h("span", {class:"dim"}, "failed: " + x.name + (x.err ? " (error: " + x.err + ")" : " (input hidden)"))));
      });
      results.append(ul);
    }
    bRun.addEventListener("click", run);
    bReset.addEventListener("click", function(){ ed.set(p.starter); store(KEY, null); });
    bHint.addEventListener("click", function(){
      if (hi >= p.hints.length) return;
      hintBox.append(h("div", {class:"hint"}, h("b", null, "רמז " + (hi + 1) + ":"), h("span", null, Desk.rich(p.hints[hi]))));
      hi++; bHint.innerHTML = ""; bHint.append(HA.icon("bulb"), hi < p.hints.length ? "רמז נוסף (" + (p.hints.length - hi) + ")" : "אין עוד רמזים");
      if (hi >= p.hints.length) bHint.disabled = true;
    });
    bSol.addEventListener("click", function(){
      if (!solBox.childNodes.length){
        var load = h("button", {type:"button", class:"btn"}, HA.icon("code"), "לטעון לעורך");
        load.addEventListener("click", function(){ ed.set(p.solution.lines.map(function(l){ return l.c; }).join("\n")); store(KEY, ed.ta.value); ed.ta.focus(); });
        solBox.append(h("h4", {class:"sub-h"}, HA.icon("eye"), "הפתרון, שורה אחר שורה"), h("p", null, Desk.rich(p.solution.intro)),
          langTabs(p),
          h("p", {class:"small muted", style:{marginTop:"10px"}}, Desk.rich(p.solution.complexity)), load);
      }
      solBox.hidden = !solBox.hidden;
      bSol.setAttribute("aria-expanded", solBox.hidden ? "false" : "true");
    });

    var prob = h("div", {class:"lab-prob"},
      h("h3", null, p.title, h("span", {class:"lvl", "data-l":p.lvl}, h("i", null, h("b")), p.level)),
      h("p", {class:"story"}, Desk.rich(p.story)),
      Desk.p(p.statement),
      p.examples.map(function(ex, i){
        return h("div", null, h("b", {class:"small"}, "דוגמה " + (i + 1)),
          h("div", {class:"ex"}, "Input:  " + ex.in + "\nOutput: " + ex.out),
          ex.why ? h("p", {class:"small muted"}, Desk.rich(ex.why)) : null);
      }),
      h("b", {class:"small"}, "מגבלות"),
      h("ul", {class:"cons"}, p.constraints.map(function(c){ return h("li", null, Desk.rich(c)); })),
      hintBox);
    var code = h("div", {class:"lab-code"},
      h("div", {class:"lab-bar"}, h("span", {class:"fn"}, p.fn + ".js · JavaScript"), bReset, bRun), ed, results);
    var el = h("div", {class:"lab"}, h("div", {class:"lab-grid"}, prob, code), h("div", {class:"lab-foot"}, bHint, bSol, lockNote));
    var wrap = h("div", null, el, solBox);
    wrap.run = run; wrap.editor = ed;
    return wrap;
  }

  HA.lab = function(problems, itemId){
    var host = h("div");
    var seg = h("div", {class:"seg lab-tabs", role:"tablist"});
    var panes = problems.map(function(p, i){
      var pane = problem(p, itemId); pane.hidden = i !== 0;
      seg.append(h("button", {type:"button", role:"tab", "aria-pressed": i === 0 ? "true" : "false", onclick:function(){
        panes.forEach(function(x, j){ x.hidden = j !== i; if (j === i) x.editor.sync(); });
        seg.querySelectorAll("button").forEach(function(b, j){ b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
      }}, (i + 1) + ". " + p.title));
      return pane;
    });
    if (problems.length > 1) host.append(seg);
    panes.forEach(function(x){ host.append(x); });
    host.panes = panes;
    return host;
  };
})();
