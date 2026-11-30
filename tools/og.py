#!/usr/bin/env python3
"""Hidden Algorithm · Open Graph images (1200×630) from tools/og.html.

Usage:  python3 tools/og.py [<ID> ...]   (always writes the site card assets/og.png; each ID → items/<ID>/og.png)
Starts its own local server (tools/serve.py)."""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import serve
from playwright.sync_api import sync_playwright
ROOT = serve.ROOT
SITE_CODE = ["// under every headline", "function bestPrice(w):", "  sort w from high to low", "  for i = 0 to n - 1:", "    revenue = w[i] * (i + 1)", "    best = max(best, revenue)", "  return best"]

def main():
    srv, base = serve.start()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
            pg = b.new_page(viewport={"width": 1200, "height": 630})
            def shoot(data, out):
                pg.goto(base + "tools/og.html", wait_until="networkidle")
                pg.evaluate("d => window.fill(d)", data); pg.wait_for_timeout(250)
                pg.screenshot(path=str(out)); print("wrote", out.relative_to(ROOT))
            shoot({"head": "The news", "code": SITE_CODE, "badge": "ALGORITHMS · מאחורי החדשות", "title": "מתחת לכל כותרת יש אלגוריתם",
                   "sub": "הדמיה, פסאודו־קוד, הגרסה בעולם האמיתי, ותרגיל קוד בדפדפן.", "left": "חמש תחנות · מעבדה · דף שיעור", "right": "ronygralnic.github.io/hidden-algorithm"},
                  ROOT / "assets" / "og.png")
            for item in sys.argv[1:]:
                d = json.loads((ROOT / "items" / item / "item.json").read_text(encoding="utf-8"))
                shoot({"head": d["headline"]["en"], "code": d["headline"]["code"][:8], "badge": f"{d['family']} · {d['level']}", "title": d["title"],
                       "sub": d["algo"] + ". " + " · ".join(d["techniques"]), "left": f"{d['keyMetric']['value']} {d['keyMetric']['label']}", "right": f"ALGO/{d['id']}"},
                      ROOT / "items" / item / "og.png")
            b.close()
    finally:
        srv.shutdown()

if __name__ == "__main__":
    main()
