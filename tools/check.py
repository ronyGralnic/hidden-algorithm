#!/usr/bin/env python3
"""Hidden Algorithm · pre-delivery check.

Usage:  python3 tools/check.py [--item <ID>] [--shots]

For home, about and every item page (or just --item):
  protocol http + file  ×  width 1280 + 390  ×  theme light + dark
  - no horizontal scroll, no console errors / page errors / failed local requests
On item pages, in every combination, drives every interaction:
  hero lens + trailer, glossary popover, roadmap, price-guess (finds $900), price-sweep (step,
  jump by code line), tiers (3 tiers → $1,469; cap toggle), dp-table (fill, best cell), growth slider,
  noisy (margin recovers revenue), abtest (new run), duel (price war → equilibrium), lab (wrong
  answer fails, solution passes all hidden tests, solution unlocks, hint opens), interview chat,
  flash cards, quiz, theme toggle, document links exist on disk.
On home: gallery card, filters, search-empty state, card navigation (also from file://).
--shots writes full-page screenshots to shots/ (git-ignored).
Starts its own local server.
"""
import sys, json, pathlib, traceback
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

def item_suite(pg, tag, item):
    P = lambda name, cond, extra="": ok(f"{tag} · {name}", cond, extra)
    pg.evaluate("document.querySelectorAll('.rv').forEach(e=>e.classList.add('in'))")
    P("hero lens", pg.locator(".xray .under").count() == 1)
    pg.wait_for_timeout(300)
    P("trailer lines", pg.locator(".trailer p").count() == len(item["hero"]["lines"]) + 1)
    # glossary
    pg.locator(".term").first.click(); pg.wait_for_timeout(200)
    P("term popover", pg.evaluate("!!document.querySelector('.term-pop:not([hidden])') || !!document.querySelector('[role=dialog]')"))
    pg.keyboard.press("Escape")
    # price-guess
    g = pg.locator(".plug-price-guess")
    g.locator("input[type=range]").evaluate("(e)=>{e.value=180;e.dispatchEvent(new Event('input'))}")
    P("price-guess finds $900", "$900" in g.locator(".ro.acc .v").inner_text() and g.locator(".verdict.win").count() == 1)
    # price-sweep
    sw = pg.locator(".plug-price-sweep")
    for _ in range(4): sw.locator(".player-ctl .btn").nth(2).click()
    P("sweep steps", sw.locator(".stepn").first.inner_text().startswith("5/"))
    sw.locator(".codebox li").nth(9).click(); pg.wait_for_timeout(100)
    P("sweep jump by code line", sw.locator(".codebox li.run").count() == 1 and "$900" in sw.locator(".player-say").inner_text())
    # tiers (first instance)
    t = pg.locator(".plug-tiers").first
    t.locator(".seg button").nth(2).click()
    P("tiers k=3 → $1,469", "$1,469" in t.locator(".ro.acc .v").inner_text())
    t2 = pg.locator(".plug-tiers").nth(1)
    before = t2.locator(".ro.acc .v").inner_text(); t2.locator("button.chip").click(); after = t2.locator(".ro.acc .v").inner_text()
    P("cap toggle changes revenue", before != after, f"{before}→{after}")
    # dp table
    d = pg.locator(".plug-dp-table")
    d.locator(".player-ctl .btn").nth(1).click(); pg.wait_for_timeout(100)
    P("dp best cell = 1,469", d.locator("td.best").inner_text().replace(",", "") == "1469")
    d.locator("td").nth(5).click()
    P("dp cell explains", len(d.locator(".player-say").inner_text()) > 20)
    # growth
    gr = pg.locator(".growth").first; out0 = gr.locator("output").inner_text()
    gr.locator("input[type=range]").evaluate("(e)=>{e.value=6;e.dispatchEvent(new Event('input'))}")
    P("growth slider", gr.locator("output").inner_text() != out0)
    # noisy
    n = pg.locator(".plug-noisy")
    n.locator("input[type=range]").nth(1).evaluate("(e)=>{e.value=20;e.dispatchEvent(new Event('input'))}")
    rev = int(n.locator(".ro.acc .v").inner_text().replace("$", "").replace(",", ""))
    P("noisy margin recovers revenue", rev > 900, str(rev))
    # abtest
    a = pg.locator(".plug-abtest"); a.locator("button.btn.primary").click()
    P("abtest new run", a.locator(".ro .v").first.inner_text() == "2")
    # duel
    du = pg.locator(".plug-duel")
    du.locator(".seg button").nth(1).click()
    for _ in range(40):
        b = du.locator(".chips .btn").first
        if b.is_disabled(): break
        b.click()
    P("duel reaches equilibrium", "שיווי משקל" in du.locator(".verdict").inner_text() and "$20" in du.locator(".ro.acc .v").inner_text())
    # lab
    lab = pg.locator(".lab").first
    sol = pg.evaluate("DESK_ITEM.lab.problems[0].solution.lines.map(l=>l.c).join('\\n')")
    P("solution locked before run", lab.locator(".lab-foot .btn").nth(1).is_disabled())
    lab.locator("textarea").fill("function bestPrice(w){ return [0,0]; }"); lab.locator(".lab-bar .btn.primary").click()
    expect(pg, "document.querySelector('.lab .results .sum')", 6000)
    P("lab wrong answer fails", "fail" in lab.locator(".results .sum").get_attribute("class"))
    lab.locator("textarea").fill(sol); lab.locator(".lab-bar .btn.primary").click()
    expect(pg, "(document.querySelector('.lab .results .sum')||{}).className==='sum pass'", 8000)
    P("lab solution passes hidden tests", True)
    lab.locator(".lab-foot .btn").nth(0).click()
    P("hint opens", pg.locator(".hint").count() >= 1)
    lab.locator(".lab-foot .btn").nth(1).click()
    P("solution walkthrough opens", pg.locator(".solution:not([hidden]) .walk").count() >= 1)
    pg.locator(".lab-tabs button").nth(1).click()
    lab2 = pg.locator(".lab").nth(1)
    sol2 = pg.evaluate("DESK_ITEM.lab.problems[1].solution.lines.map(l=>l.c).join('\\n')")
    lab2.locator("textarea").fill(sol2); lab2.locator(".lab-bar .btn.primary").click()
    expect(pg, "(document.querySelectorAll('.lab')[1].querySelector('.results .sum')||{}).className==='sum pass'", 8000)
    P("lab 2 (DP) passes", True)
    # chat, cards, quiz
    pg.locator(".chat-tabs button").nth(2).click(); pg.wait_for_timeout(900)
    P("interview chat answers", pg.locator(".chat-body .bub.a li").count() >= 2)
    c0 = pg.locator(".fcard").first; c0.click()
    P("flash card reveals", c0.get_attribute("aria-expanded") == "true")
    for qi in range(len(item["rebuild"]["quiz"])): pg.locator(".quiz .qz").nth(qi).locator(".opt").nth(item["rebuild"]["quiz"][qi]["a"]).click()
    P("quiz scores", "מושלם" in pg.locator(".quiz .score").inner_text())
    # roadmap
    pg.locator('.roadmap a[data-s="lab"]').click(); pg.wait_for_function("Math.abs(document.getElementById('lab').getBoundingClientRect().top - 124) < 40", timeout=6000)
    P("roadmap jumps", abs(pg.evaluate("document.getElementById('lab').getBoundingClientRect().top")) < 200)
    # docs on disk
    missing = [f["href"] for f in item["docs"]["files"] + [{"href": item["docs"]["preview"]}] if not (ROOT / "items" / item["id"] / f["href"]).exists()]
    P("document files exist", not missing, ",".join(missing))

def home_suite(pg, tag, base, proto):
    P = lambda name, cond, extra="": ok(f"{tag} · {name}", cond, extra)
    P("gallery cards", pg.locator(".icard").count() >= 1)
    P("home lens", pg.locator(".xray .under").count() == 1)
    P("five stations", pg.locator(".stations li").count() == 5)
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
