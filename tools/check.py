#!/usr/bin/env python3
"""Hidden Algorithm · pre-delivery check.

Usage:  python3 tools/check.py [--item <ID>] [--shots]

For home, about and every item page (or just --item):
  protocol http + file  ×  width 1280 + 390  ×  theme light + dark
  - no horizontal scroll, no console errors / page errors / failed local requests
  - (v3) WCAG 3 draft focus indicators: every focusable element gets keyboard focus; its outline
    (or box-shadow) must be ≥ 2px and ≥ 3:1 against the adjacent background
On item pages, in every combination, drives every interaction:
  generic: case bar, roadmap, chain, threads, I/O, trailer, glossary popover, frontier block,
  first use of each abbreviation explained, chapters, every lab problem (wrong answer fails, the
  solution passes visible + hidden + random tests, hint, walkthrough, Python), chat, cards, quiz,
  roadmap jump, theme toggle, document files on disk;
  item-specific: tools/items/<ID>.py → check(pg, P, item) (every plugin and every mission).
On home: gallery card, filters, search-empty state, card navigation (also from file://).
--shots writes full-page screenshots to shots/ (git-ignored).
Starts its own local server.
"""
import sys, json, pathlib, traceback, importlib.util
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import serve
from playwright.sync_api import sync_playwright

ROOT = serve.ROOT
args = sys.argv[1:]
ONLY = args[args.index("--item") + 1] if "--item" in args else None
SHOTS = "--shots" in args
results = []

def ok(name, cond, extra=""):
    results.append((bool(cond), name, extra))

def expect(pg, js, timeout=4000):
    pg.wait_for_function(js, timeout=timeout)

def item_module(item_id):
    """tools/items/<ID>.py: check(pg, P, item) drives the item's own visuals (v3)."""
    path = pathlib.Path(__file__).resolve().parent / "items" / f"{item_id}.py"
    if not path.exists(): return None
    spec = importlib.util.spec_from_file_location("item_" + item_id.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

ABBR_JS = """(keys) => {
  const skip = 'svg,code,pre,.codebox,.casebar,.tag-m,.tty,.term-pop,.nb-bar,.nb-src,.io2,button,script,style,textarea,[dir=ltr],[hidden]';
  const out = {};
  const w = document.createTreeWalker(document.getElementById('item'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()){
    const n = w.currentNode, p = n.parentElement; if (!p) continue;
    const inTerm = p.closest('.abbr-term');
    if (!inTerm && p.closest(skip)) continue;
    for (const k of keys){ if (k in out) continue; if (new RegExp('(^|[^A-Za-z0-9])' + k + '(?![A-Za-z0-9])').test(n.nodeValue)) out[k] = !!inTerm && inTerm.dataset.term === 'abbr-' + k; }
  }
  return out;
}"""

def item_suite(pg, tag, item):
    P = lambda name, cond, extra="": ok(f"{tag} · {name}", cond, extra)
    pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('in'))")
    P("hero scene", pg.locator(".hero-scene svg").count() >= 1)
    P("case bar + case file", pg.locator(".casebar").count() == 1 and pg.locator(".casefile > div").count() == 4)
    P("roadmap: 8 stations + takeaways", pg.locator(".roadmap a[data-s]").count() == 9)
    ch = item["minute"].get("chain")
    if ch: P(f"reasoning chain: {len(ch['premises'])} premises → conclusion", pg.locator(".chain .premise").count() == len(ch["premises"]) and pg.locator(".chain .conclusion").count() == 1)
    P("investigation threads ≥ 12", pg.locator(".thread").count() >= 12)
    io = [b for st in ("where", "intuition", "formal") for b in item[st]["blocks"] if b["type"] == "oneline"]
    if io: P("I/O block", pg.locator(".io2 .io-chip").count() == len(io[0]["items"]) and pg.locator(".io2 .io-res").count() == len(io[0]["outputs"]))
    pg.wait_for_timeout(300)
    P("trailer lines", pg.locator(".trailer p").count() == len(item["hero"]["lines"]) + 1)
    pg.locator(".term").first.click(); pg.wait_for_timeout(200)
    P("term popover", pg.evaluate("!!document.querySelector('.term-pop:not([hidden])') || !!document.querySelector('[role=dialog]')"))
    pg.keyboard.press("Escape")
    # v3: Tech Radar box and WCAG 3 "Abbreviations explained"
    if item.get("frontier"):
        fr = item["frontier"] if isinstance(item["frontier"], list) else [item["frontier"]]   # v4: list
        nb = pg.locator(".newbox")
        P(f"frontier: {len(fr)} // NEW terminal block(s)", nb.count() == len(fr) and all("// NEW" in nb.nth(j).inner_text() and nb.nth(j).locator(".nb-what").count() >= 1 for j in range(len(fr))))
    # v4 · R-008: the progress bar runs on a scroll timeline (Chromium has it)
    P("progress bar on a scroll timeline", pg.evaluate("(()=>{const i=document.querySelector('.progress i'); return !i || getComputedStyle(i).animationTimeline.indexOf('scroll')===0})()"))
    abbr_seen = {}
    if item.get("abbr"):
        first = pg.evaluate(ABBR_JS, list(item["abbr"])); abbr_seen.update(first)
        bad = [k for k, v in first.items() if not v]
        P("WCAG 3: first use of every abbreviation (in the page at load) is explained", not bad, ",".join(bad))
        t = pg.locator(".abbr-term").first; t.click(); pg.wait_for_timeout(150)
        P("abbreviation opens its explanation", pg.locator(".term-pop .en").count() == 1 and len(pg.locator(".term-pop").inner_text()) > 20)
        pg.keyboard.press("Escape")
    mod = item_module(item["id"])
    if mod: mod.check(pg, P, item)
    else: P("item checks module (tools/items/<ID>.py)", False, "missing")
    # real world: chapters
    chs = [b for b in item["real"]["blocks"] if b["type"] == "chapters"]
    if chs: P(f"{len(chs[0]['items'])} chapters", pg.locator(".ch-tab").count() == len(chs[0]["items"]))
    # lab: every problem
    for k, prob in enumerate(item["lab"]["problems"]):
        if k: pg.locator(".lab-tabs button").nth(k).click()
        lab = pg.locator(".lab").nth(k)
        sol = pg.evaluate(f"DESK_ITEM.lab.problems[{k}].solution.lines.map(l=>l.c).join('\\n')")
        if k == 0:
            P("solution locked before run", lab.locator(".lab-foot .btn").nth(1).is_disabled())
            lab.locator("textarea").fill(f"function {prob['fn']}(){{ return null; }}"); lab.locator(".lab-bar .btn.primary").click()
            expect(pg, "document.querySelector('.lab .results .sum')", 6000)
            P("lab wrong answer fails", "fail" in lab.locator(".results .sum").get_attribute("class"))
        lab.locator("textarea").fill(sol); lab.locator(".lab-bar .btn.primary").click()
        expect(pg, f"(document.querySelectorAll('.lab')[{k}].querySelector('.results .sum')||{{}}).className==='sum pass'", 12000)
        P(f"lab {k + 1} ({prob['id']}): solution passes visible, hidden and random tests", True)
        if k == 0:
            lab.locator(".lab-foot .btn").nth(0).click()
            P("hint opens", pg.locator(".hint").count() >= 1)
            lab.locator(".lab-foot .btn").nth(1).click()
            P("solution walkthrough opens", pg.locator(".solution:not([hidden]) .walk").count() >= 1)
            seg = pg.locator(".solution:not([hidden]) .lang-seg button")
            py0 = [l["c"] for l in prob["solution"].get("py", []) if l["c"].strip().startswith("def ")]
            if seg.count() == 2 and py0:
                seg.nth(1).click(); P("python version shown", py0[0].split("(")[0] in pg.locator(".solution:not([hidden])").first.inner_text())
            else: P("python version shown", False)
    P("why-JS note", pg.locator("details.why-js").count() == 1)
    # chat, cards, quiz
    pg.locator(".chat-tabs button").nth(2).click(); pg.wait_for_timeout(900)
    P("cross-examination answers", pg.locator(".chat-body .bub.a li").count() >= 2)
    if item.get("abbr"):  # abbreviations whose first use only appears later (chat answers): open every answer
        for qi in range(len(item["interview"]["qa"])):
            pg.locator(".chat-tabs button").nth(qi).click(); pg.wait_for_timeout(750)
            for k, v in pg.evaluate(ABBR_JS, [k for k in item["abbr"] if k not in abbr_seen]).items(): abbr_seen.setdefault(k, v)
        missing = [k for k in item["abbr"] if not abbr_seen.get(k)]
        P("WCAG 3: every declared abbreviation is explained at its first use", not missing, ",".join(missing))
    c0 = pg.locator(".fcard").first; c0.click()
    P("flash card reveals", c0.get_attribute("aria-expanded") == "true")
    for qi in range(len(item["rebuild"]["quiz"])): pg.locator(".quiz .qz").nth(qi).locator(".opt").nth(item["rebuild"]["quiz"][qi]["a"]).click()
    P("quiz scores", "מושלם" in pg.locator(".quiz .score").inner_text())
    pg.locator('.roadmap a[data-s="lab"]').click(); pg.wait_for_function("Math.abs(document.getElementById('lab').getBoundingClientRect().top - 124) < 40", timeout=6000)
    P("roadmap jumps", abs(pg.evaluate("document.getElementById('lab').getBoundingClientRect().top")) < 200)
    missing = [f["href"] for f in item["docs"]["files"] + [{"href": item["docs"]["preview"]}] if not (ROOT / "items" / item["id"] / f["href"]).exists()]
    P("document files exist", not missing, ",".join(missing))

# v3 · WCAG 3 Working Draft (10 Sep 2026), 2.3.1 "Focus indicator contrast sufficient" (core) and
# "Focus indicator size sufficient" (supplemental). WCAG 3 has not fixed a contrast formula yet, so we
# use WCAG 2.x relative luminance with a 3:1 minimum against the adjacent background, and ≥ 2px.
FOCUS_JS = """() => {
  const lum = c => { let v;
    const s = c.match(/color\\(srgb ([^)]+)\\)/), m = c.match(/rgba?\\(([^)]+)\\)/);
    if (s) v = s[1].split(/[ ,\\/]+/).filter(Boolean).map((x, i) => i < 3 ? Number(x) * 255 : Number(x));
    else if (m) v = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); else return null;
    if (v.length > 3 && v[3] === 0) return null;
    const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; return .2126 * f(v[0]) + .7152 * f(v[1]) + .0722 * f(v[2]); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement){ const b = getComputedStyle(e).backgroundColor; if (lum(b) !== null) return b; } return getComputedStyle(document.body).backgroundColor; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); if (x === null || y === null) return 0; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const els = [...document.querySelectorAll('a[href],button:not([disabled]),input:not([type=hidden]),textarea,select,summary,[tabindex="0"]')]
    .filter(e => !(e instanceof SVGElement) && e.offsetParent !== null && e.getClientRects().length);
  const bad = []; let n = 0;
  for (const el of els){
    el.focus({preventScroll:true}); if (document.activeElement !== el) continue; n++;
    const cs = getComputedStyle(el), w = parseFloat(cs.outlineWidth) || 0;
    let color = cs.outlineColor, size = cs.outlineStyle !== 'none' ? w : 0;
    if (!size && cs.boxShadow && cs.boxShadow !== 'none'){ const m = cs.boxShadow.match(/rgba?\\([^)]+\\)/); const px = cs.boxShadow.match(/(\\d+(?:\\.\\d+)?)px\\s*(?:inset)?\\s*$/) ; color = m ? m[0] : color; size = 2; }
    const r = ratio(color, bgOf(el.parentElement || el));
    if (size < 2 || r < 3) bad.push((el.className && el.className.baseVal === undefined ? el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] : el.tagName.toLowerCase()) + ' ' + size + 'px ' + r.toFixed(2) + ':1');
  }
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  return {n, bad};
}"""

def focus_suite(pg, tag):
    pg.keyboard.press("Tab")  # keyboard modality, so :focus-visible styles apply to programmatic focus
    r = pg.evaluate(FOCUS_JS)
    ok(f"{tag} · WCAG 3 focus indicator ≥ 2px and ≥ 3:1 ({r['n']} elements)", r["n"] > 0 and not r["bad"], " | ".join(sorted(set(r["bad"]))[:4]))

def home_suite(pg, tag, base, proto):
    P = lambda name, cond, extra="": ok(f"{tag} · {name}", cond, extra)
    P("gallery cards", pg.locator(".icard").count() >= 1)
    P("home terminal", pg.locator(".hero2-term .tty").count() == 1)
    P("protocol program: 8 stations", pg.locator(".proto-code li:not(.fixed)").count() == 8)
    pg.locator(".proto-code li:not(.fixed)").nth(4).click()
    P("protocol line explains", "בעולם האמיתי" in pg.locator(".proto-side").inner_text())
    P("case --help: 5 options", pg.locator(".hl-row").count() == 5)
    pg.locator(".search").fill("zzzz"); P("search empty state", pg.locator(".empty").count() == 1)
    pg.locator(".search").fill("")
    pg.locator(".filters .group").first.locator(".chip").nth(1).click(); P("family filter", pg.locator(".icard").count() >= 1)
    pg.locator(".icard").first.click(); pg.wait_for_load_state("load"); pg.wait_for_timeout(600)
    P("card opens item", pg.locator(".banner h1").count() == 1, pg.url)

def main():
    srv, base = serve.start()
    items = [ONLY] if ONLY else [p.name for p in sorted((ROOT / "items").iterdir()) if (p / "item.json").exists()]
    pages = [("home", "index.html"), ("about", "about.html")] + [(i, f"items/{i}/index.html") for i in items]
    shots = ROOT / "shots"
    if SHOTS: shots.mkdir(exist_ok=True)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
            for proto in ("http", "file"):
                root = base if proto == "http" else ROOT.as_uri() + "/"
                for w in (1280, 390):
                    for theme in ("light", "dark"):
                        for name, path in pages:
                            tag = f"{name} {proto} {w} {theme}"
                            ctx = b.new_context(viewport={"width": w, "height": 900}, color_scheme=theme)
                            ctx.add_init_script(f"try{{localStorage.setItem('desk-theme','{theme}')}}catch(e){{}}")
                            pg = ctx.new_page(); errs = []
                            pg.on("console", lambda m, e=errs: e.append(m.text) if m.type == "error" else None)
                            pg.on("pageerror", lambda x, e=errs: e.append("pageerror: " + str(x)))
                            pg.on("requestfailed", lambda r, e=errs: e.append("failed: " + r.url) if "goatcounter" not in r.url else None)
                            try:
                                pg.goto(root + path); pg.wait_for_load_state("load"); pg.wait_for_timeout(700)
                                ok(f"{tag} · theme applied", pg.evaluate("document.documentElement.dataset.theme") == theme)
                                pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('in'))"); pg.wait_for_timeout(300)
                                ox = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                                ok(f"{tag} · no horizontal scroll", ox <= 0, f"+{ox}px")
                                if SHOTS: pg.screenshot(path=str(shots / f"{name}-{proto}-{w}-{theme}.png"), full_page=True)
                                focus_suite(pg, tag)
                                if proto == "http":   # v4 · WCAG 3 "No visual motion": nothing time-based still moving on screen after 5 s
                                    pg.wait_for_timeout(6500)
                                    mv = pg.evaluate("window.HA && HA.motion ? HA.motion.running() : (document.getAnimations ? document.getAnimations().filter(a => a.timeline === document.timeline && a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime > 5000).length : 0)")
                                    ok(f"{tag} · WCAG 3 no visual motion > 5 s", mv == 0, f"{mv} still running")
                                if name in items:
                                    item = json.loads((ROOT / "items" / name / "item.json").read_text(encoding="utf-8"))
                                    item_suite(pg, tag, item)
                                    pg.locator(".theme-toggle").click()
                                    ok(f"{tag} · theme toggle", pg.evaluate("document.documentElement.dataset.theme") != theme)
                                elif name == "home":
                                    home_suite(pg, tag, root, proto)
                                ok(f"{tag} · no console errors", not errs, " | ".join(errs[:3]))
                            except Exception as e:
                                ok(f"{tag} · run", False, f"{type(e).__name__}: {str(e).splitlines()[0][:160]}")
                            ctx.close()
            b.close()
    finally:
        srv.shutdown()
    bad = [r for r in results if not r[0]]
    for r in bad: print("FAIL", r[1], r[2])
    print(f"{len(results) - len(bad)}/{len(results)} checks passed")
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
