#!/usr/bin/env python3
"""Hidden Algorithm · lesson sheet (teacher + student) in Hebrew and English, PDF and DOCX.

Usage:  python3 tools/build_docs.py <ID>

Reads   items/<ID>/item.json   (doc = Hebrew lesson content, glossary, formal code walks)
        items/<ID>/doc-en.json (the English lesson content, same shape + labels + code notes)
Uses    tools/figs.html        (renders HA.figs from the item plugin; each figure#fig-* is captured)
Writes  items/<ID>/docs/hidden-algorithm-<ID>-{he,en}.{pdf,docx} + docs/cover-he.png (web preview)
Temp    items/<ID>/.docbuild/   (figures; removed at the end)

Structure: cover · document control + contents (real page numbers, two-pass) · 1 background ·
2 lesson plan · 3 concepts (figures 1–8, trace table, complexity table, DP table, annotated
pseudocode) · 4 student worksheet · 5 answer key · 6 misconceptions · 7 rubric · 8 glossary · source.
Tables (trace, DP) are computed from item.json data, never typed by hand.
v3 (2026-12-05): generic for any item. doc.figs / doc.coverFig pick the figures; tables named in a
section come from tools/items/<ID>.py → docs_tables(item, lang) when the item provides them (the v2
scan/complexity/dp tables stay as the built-in fallback); walk blocks with "docKey" feed the code
tables; when the item has a guided story (real → chapters), section 4 "Guided story" is generated
from it (days, missions, what we learned) with doc.storyFig. Accent colour #a35a00 in PDF and DOCX.
"""
import importlib.util
import json, re, sys, shutil, subprocess, pathlib, datetime
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import serve
from playwright.sync_api import sync_playwright
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = serve.ROOT
CHROME = "/usr/bin/google-chrome"
HEB = re.compile(r"[֐-׿]")
FIGS = ["guess", "revcurve", "sweep", "growth", "tiers1", "tiers3", "noisy", "duel"]  # v2 default (item 2026-11-14-49)

def item_module(item_id):
    path = pathlib.Path(__file__).resolve().parent / "items" / f"{item_id}.py"
    if not path.exists(): return None
    spec = importlib.util.spec_from_file_location("doc_item_" + item_id.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod

def chapters_of(item):
    for b in item.get("real", {}).get("blocks", []):
        if b["type"] == "chapters": return b["items"]
    return []

def sections_labels(c, item):
    """section titles; a guided story (if the item has one) becomes section 4"""
    S = list(c["labels"]["sec"])
    story = "סיפור מודרך" if c.get("lang") == "he" else "Guided story"
    if chapters_of(item) and story not in S: S.insert(3, story)
    return S

HE_LABELS = {
    "contents": "תוכן עניינים", "control": "בקרת מסמך", "objectives": "מטרות למידה", "prereq": "ידע מוקדם", "materials": "חומרים",
    "audience": "קהל יעד", "duration": "משך", "level": "רמה", "version": "גרסה", "date": "תאריך", "source": "מקור", "status": "סטטוס", "statusV": "סופי",
    "plan": "מערך שיעור", "time": "דק׳", "phase": "שלב", "teacher": "המורה", "student": "התלמידים", "story": "הסיפור בדקה",
    "sec": ["רקע", "מערך שיעור", "מושגים ודוגמה מלאה", "דף עבודה לתלמיד", "מפתח תשובות למורה", "טעויות נפוצות", "מחוון הערכה", "מילון מונחים"],
    "fig": "איור", "table": "טבלה", "code": "פסאודו־קוד, שורה אחר שורה", "line": "שורה", "note": "מה היא עושה",
    "scanCols": ["i", "מחיר a[i]", "קונים", "הכנסה", "השיא עד כה"], "scanCap": "מעקב אחרי הסריקה על 12 המעסיקים (ממוינים מהגבוה לנמוך).",
    "cxCols": ["גישה", "זמן", "זיכרון נוסף", "n = 10⁵ (≈10⁸ פעולות/שנייה)"],
    "cxRows": [["נאיבי (ספירה לכל מחיר)", "O(n²)", "O(1)", "≈ 100 שניות"], ["מיון + סריקה", "O(n log n)", "O(1) / O(n)", "≈ 0.02 שניות"], ["ספירה (ערכים ≤ V)", "O(n + V)", "O(V)", "≈ 0.01 שניות"], ["k מדרגות (תכנות דינמי)", "O(k·n²)", "O(n)", "ל-n ≤ 500"]],
    "cxCap": "הסיבוכיות במבט אחד. הזמנים הם סדרי גודל גסים, לא מדידות.",
    "dpCap": "best[j][i] על 12 המעסיקים (בסדר עולה). מודגש: המקסימום, $1,469.", "dpRow": "j",
    "worksheet": "ענו במקום המיועד. הראו את דרך החישוב.", "name": "שם", "class": "כיתה",
    "mis": "הטעות", "fix": "איך מתקנים", "term": "מונח", "def": "הגדרה",
    "exit": "שאלת יציאה", "teacherOnly": "למורה בלבד", "fictional": "כל נתוני הדוגמה בדויים ושלנו, להמחשה בלבד.",
    "sourceText": "מבוסס על דיווח ב-The Economist, 14 בנובמבר 2026 (מדור Business). התקציר במילים שלנו; הדוגמאות, הקוד והחישובים שלנו.",
    "page": "עמוד", "site": "Hidden Algorithm",
    "storyIntro": "הסיפור המודרך מתוך האתר: בכל יום בעיה אחת, משימה, ומה למדנו. החברה והדמויות בדויות.", "mission": "משימה", "learned": "מה למדנו"
}

# ------------------------------------------------------------------ content
def walks(item):
    ws = [b for b in item["formal"]["blocks"] if b["type"] == "walk"]
    keys = [b.get("docKey") for b in ws]
    if not all(keys): keys = ["sweep", "dp"][:len(ws)]  # v2 naming
    return {k: [(l["c"], l.get("e", "")) for l in b["code"]["lines"]] for k, b in zip(keys, ws)}

def content(item, lang):
    if lang == "he":
        c = dict(item["doc"]); c["labels"] = dict(HE_LABELS); c["code"] = walks(item); c["lang"] = "he"
        if c.get("sourceText"): c["labels"]["sourceText"] = c["sourceText"]
        c["glossary"] = [{"t": item["glossary"][g]["term"] + " · " + item["glossary"][g]["en"], "d": item["glossary"][g]["def"]} for g in c["glossaryIds"]]
    else:
        c = json.loads((ROOT / "items" / item["id"] / "doc-en.json").read_text(encoding="utf-8"))
        c["code"] = {k: [tuple(x) for x in v] for k, v in c["code"].items()}; c["lang"] = "en"
    return c

def story_items(c, item, lang):
    """the guided story for the lesson sheet: Hebrew from item.real, English from doc-en.json chapters"""
    if lang == "en" and c.get("chapters"): return [{"day": x["day"], "title": x["title"], "story": [x["story"]], "mission": x["mission"], "steps": [], "learned": x["learned"]} for x in c["chapters"]]
    out = []
    for x in chapters_of(item):
        m = x.get("mission") or {}
        out.append({"day": x["day"], "title": x["title"], "story": x.get("story", []), "mission": m.get("title", ""), "steps": [st["t"] for st in m.get("steps", [])], "learned": plain(x.get("learned", "")).replace("מה למדנו:", "").strip()})
    return out

def item_tables(item, lang, meta):
    mod = item_module(item["id"])
    return mod.docs_tables(item, lang) if mod and hasattr(mod, "docs_tables") else {}

def plain(s): return re.sub(r"\[\[[a-z0-9\-]+\|([^\]]+)\]\]", r"\1", s).replace("**", "")

def scan_rows(w):
    a = sorted(w, reverse=True); best = 0; rows = []
    for i, v in enumerate(a):
        r = v * (i + 1); up = r >= best
        if up: best = r
        rows.append([i, f"${v}", i + 1, f"${r}", f"${best}" + (" ←" if up else "")])
    return rows

def dp_table(w, k=3):
    a = sorted(w); n = len(a)
    best = [[0] * n for _ in range(k)]
    for i in range(n): best[0][i] = a[i] * (n - i)
    for j in range(1, k):
        for i in range(n):
            b = a[i] * (n - i)
            for m in range(i + 1, n): b = max(b, a[i] * (m - i) + best[j - 1][m])
            best[j][i] = b
    return a, best

# ------------------------------------------------------------------ figures
def render_figs(base, item_id, lang, work, names=None):
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 800, "height": 1000}, device_scale_factor=2)
        pg.goto(f"{base}tools/figs.html?item={item_id}&lang={lang}")
        pg.wait_for_function("window.FIGS_READY || window.FIGS_ERROR", timeout=20000)
        err = pg.evaluate("window.FIGS_ERROR || ''")
        if err: sys.exit("figures failed: " + err)
        for f in (names or FIGS):
            path = work / f"fig-{f}-{lang}.png"
            pg.locator(f"#fig-{f}").screenshot(path=str(path)); out[f] = path
        b.close()
    return out

# ------------------------------------------------------------------ HTML → PDF
def esc(s): return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
def md(s): return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", esc(plain_keep_bold(s)))
def plain_keep_bold(s): return re.sub(r"\[\[[a-z0-9\-]+\|([^\]]+)\]\]", r"\1", s)

def build_html(c, lang, meta, figs, base, pages=None):
    L = c["labels"]; rtl = lang == "he"; S = meta["sec"]; fign = [0]; tabn = [0]; T = meta["tables"]
    def fig(name, cap):
        fign[0] += 1
        return f'<figure><img src="{figs[name].name}"><figcaption><b>{L["fig"]} {fign[0]}.</b> {esc(cap)}</figcaption></figure>'
    def tbl(head, rows, cls="", cap=None):
        h = ""
        if cap: tabn[0] += 1; h = f'<p class="tcap"><b>{L["table"]} {tabn[0]}.</b> {esc(cap)}</p>'
        th = "".join(f"<th>{esc(x)}</th>" for x in head)
        tr = "".join("<tr>" + "".join(f'<td{" dir=ltr" if not HEB.search(str(v)) and rtl else ""}>{md(str(v))}</td>' for v in r) + "</tr>" for r in rows)
        return f'{h}<table class="{cls}"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'
    def code(key):
        rows = "".join(f'<tr><td class="ln">{i+1}</td><td class="cd" dir="ltr">{esc(l)}</td><td class="nt">{esc(plain(e))}</td></tr>' for i, (l, e) in enumerate(c["code"][key]))
        return f'<table class="code"><thead><tr><th>#</th><th>{"Code" if not rtl else "קוד"}</th><th>{esc(L["note"])}</th></tr></thead><tbody>{rows}</tbody></table>'
    def h2(i, title, key): return f'<h2 id="{key}"><span class="mk">QQ{key}QQ</span><span class="no">{i}</span>{esc(title)}</h2>'

    toc = "".join(f'<li><span class="tn">{i+1}</span><span class="tt">{esc(s)}</span><span class="dots"></span><span class="tp">{(pages or {}).get("S%d" % (i + 1), "")}</span></li>' for i, s in enumerate(S))
    meta_rows = [(L["audience"], c["audience"]), (L["duration"], c["duration"]), (L["level"], c["level"]), ("ID", f"ALGO/{meta['id']}")]
    cover = f'''<section class="cover">
<div class="band"><span dir="ltr">HIDDEN ALGORITHM · ALGO/{meta["id"]}</span><span>{esc(c["kind"])}</span></div>
<h1>{esc(c["title"])}</h1><p class="sub">{esc(c["subtitle"])}</p>
<img class="cimg" src="{figs[meta["cover"]].name}">
<div class="metagrid">{"".join(f"<div><b>{esc(k)}</b><span>{esc(v)}</span></div>" for k, v in meta_rows)}</div>
<p class="note">{esc(L["fictional"])}</p></section>'''
    ctrl = tbl([L["version"], L["date"], L["status"], L["source"]], [[c["version"], meta["date_" + lang], L["statusV"], c.get("date") or meta["src"]]])
    body = [cover, f'<section class="pb"><h3>{esc(L["control"])}</h3>{ctrl}<h3>{esc(L["contents"])}</h3><ol class="toc">{toc}</ol></section>']
    # 1 background
    s1 = h2(1, S[0], "S1") + f'<h3>{esc(L["story"])}</h3>' + "".join(f"<p>{md(p)}</p>" for p in c["story"])
    s1 += f'<h3>{esc(L["objectives"])}</h3><ol>' + "".join(f"<li>{md(o)}</li>" for o in c["objectives"]) + "</ol>"
    s1 += f'<div class="two"><div><h3>{esc(L["prereq"])}</h3><ul>' + "".join(f"<li>{esc(x)}</li>" for x in c["prereq"]) + f'</ul></div><div><h3>{esc(L["materials"])}</h3><ul>' + "".join(f"<li>{esc(x)}</li>" for x in c["materials"]) + "</ul></div></div>"
    body.append(f'<section class="pb">{s1}</section>')
    # 2 plan
    s2 = h2(2, S[1], "S2") + tbl([L["time"], L["phase"], L["teacher"], L["student"]], [[r["t"], r["phase"], r["teacher"], r["student"]] for r in c["plan"]], "plan")
    body.append(f"<section>{s2}</section>")
    # 3 concepts
    s3 = h2(3, S[2], "S3")
    a, best = dp_table(meta["w"]) if meta.get("w") else ([], [])
    for si, sec in enumerate(c["sections"]):
        s3 += f'<h3>3.{si+1} {esc(sec["h"])}</h3>' + "".join(f"<p>{md(p)}</p>" for p in sec["p"])
        if sec.get("code"): s3 += f'<p class="tcap"><b>{esc(L["code"])}</b></p>' + code(sec["code"])
        if sec.get("table") in T:
            t = T[sec["table"]]; s3 += tbl(t["head"], t["rows"], t.get("cls", ""), t["cap"])
        elif sec.get("table") == "scan": s3 += tbl(L["scanCols"], scan_rows(meta["w"]), "num", L["scanCap"])
        elif sec.get("table") == "complexity": s3 += tbl(L["cxCols"], L["cxRows"], "", L["cxCap"])
        elif sec.get("table") == "dp":
            bj, bi = max(((j, i) for j in range(3) for i in range(len(a))), key=lambda t: best[t[0]][t[1]])
            rows = [[f"j={j+1}"] + [("**%d**" % v if (j, i) == (bj, bi) else v) for i, v in enumerate(best[j])] for j in range(3)]
            s3 += tbl([L["dpRow"]] + [f"${v}" for v in a], rows, "dp", L["dpCap"])
        if sec.get("fig"): s3 += fig(sec["fig"], sec["cap"])
        if sec.get("fig2"): s3 += fig(sec["fig2"], sec["cap2"])
    body.append(f"<section>{s3}</section>")
    off = 0
    if meta["story"]:  # 4 guided story
        off = 1; st = h2(4, S[3], "S4") + f'<p class="note">{esc(L.get("storyIntro", ""))}</p>'
        for x in meta["story"]:
            st += f'<div class="day"><h3><span class="dd">{esc(x["day"])}</span> {esc(x["title"])}</h3>' + "".join(f"<p>{md(p)}</p>" for p in x["story"])
            st += f'<p class="mis"><b>{esc(L.get("mission", "משימה"))}:</b> {md(x["mission"])}</p>'
            if x["steps"]: st += "<ol>" + "".join(f"<li>{md(t)}</li>" for t in x["steps"]) + "</ol>"
            st += f'<p class="lrn"><b>{esc(L.get("learned", "מה למדנו"))}:</b> {md(x["learned"])}</p></div>'
        if c.get("storyFig") and c["storyFig"] in figs: st += fig(c["storyFig"], c["storyCap"])
        body.append(f'<section class="pb">{st}</section>')
    # worksheet
    s4 = h2(4 + off, S[3 + off], "S%d" % (4 + off)) + f'<div class="namebox"><span>{esc(L["name"])}: ______________________</span><span>{esc(L["class"])}: __________</span></div><p class="note">{esc(L["worksheet"])}</p>'
    for e in c["exercises"]:
        lines = 3 if e["lvl"] in ("קל", "Easy") else 5
        s4 += f'<div class="ex"><p><span class="badge">{e["n"]}</span><span class="lvl">{esc(e["lvl"])}</span> {md(e["q"])}</p>' + '<div class="line"></div>' * lines + "</div>"
    s4 += f'<div class="exit"><b>{esc(L["exit"])}</b><p>{esc(c["exit"])}</p><div class="line"></div><div class="line"></div></div>'
    body.append(f'<section class="pb">{s4}</section>')
    # 5 answers
    s5 = h2(5 + off, S[4 + off], "S%d" % (5 + off)) + f'<p class="teacher">{esc(L["teacherOnly"])}</p>' + "".join(f'<div class="ans"><span class="badge">{a_["n"]}</span><p>{md(a_["a"])}</p></div>' for a_ in c["answers"])
    body.append(f'<section class="pb">{s5}</section>')
    s6 = h2(6 + off, S[5 + off], "S%d" % (6 + off)) + tbl([L["mis"], L["fix"]], [[m["m"], m["fix"]] for m in c["misconceptions"]])
    s7 = h2(7 + off, S[6 + off], "S%d" % (7 + off)) + tbl(c["rubric"]["cols"], c["rubric"]["rows"], "rubric")
    s8 = h2(8 + off, S[7 + off], "S%d" % (8 + off)) + tbl([L["term"], L["def"]], [[g["t"], g["d"]] for g in c["glossary"]], "gl")
    body.append(f'<section>{s6}{s7}</section><section class="pb">{s8}<p class="src">{esc(L["sourceText"])}</p></section>')
    d = "rtl" if rtl else "ltr"
    return f"""<!doctype html><html lang="{lang}" dir="{d}"><head><meta charset="utf-8">
<link rel="stylesheet" href="{base}kit/fonts.css"><style>
@page {{ size:A4; margin:18mm 16mm 18mm; }}
body {{ font:10pt/1.55 Heebo, Arial, sans-serif; color:#141622; margin:0; }}
h1,h2,h3 {{ font-family:"Frank Ruhl Libre", Georgia, serif; line-height:1.2; }}
h2 {{ font-size:17pt; margin:0 0 4mm; padding-bottom:2mm; border-bottom:.5mm solid #a35a00; break-after:avoid; }}
h2 .no {{ display:inline-block; min-width:9mm; color:#a35a00; font-family:"IBM Plex Mono", monospace; font-size:13pt; }}
h3 {{ font-size:12pt; margin:5mm 0 2mm; break-after:avoid; color:#141622; }}
.mk {{ font-size:1px; color:#fff; }}
p {{ margin:0 0 2.2mm; }}
.pb {{ break-before:page; }}
.cover {{ height:250mm; display:flex; flex-direction:column; }}
.cover .band {{ display:flex; justify-content:space-between; font:600 8pt "IBM Plex Mono", monospace; letter-spacing:0; color:#fff; background:#141622; padding:3mm 5mm; border-radius:2mm; }}
.cover h1 {{ font-size:34pt; margin:16mm 0 4mm; }}
.cover .sub {{ font-size:13pt; color:#545b70; max-width:150mm; }}
.cover .cimg {{ width:100%; margin:8mm 0; border:.3mm solid #dcdfe8; border-radius:2mm; }}
.metagrid {{ display:grid; grid-template-columns:repeat(2,1fr); gap:3mm; margin-top:auto; }}
.metagrid div {{ background:#f3f4f7; border-radius:2mm; padding:3mm 4mm; }}
.metagrid b {{ display:block; font-size:8pt; color:#a35a00; }}
.note {{ color:#545b70; font-size:8.5pt; }}
table {{ width:100%; border-collapse:collapse; margin:1mm 0 4mm; font-size:8.8pt; break-inside:auto; }}
th {{ background:#141622; color:#fff; font-weight:600; padding:1.6mm 2mm; text-align:start; }}
td {{ padding:1.5mm 2mm; border-bottom:.25mm solid #dcdfe8; vertical-align:top; }}
tbody tr:nth-child(even) td {{ background:#f6f6fa; }}
tr {{ break-inside:avoid; }}
table.num td, table.dp td {{ font-family:"IBM Plex Mono", monospace; text-align:center; }}
table.dp {{ font-size:7.6pt; }} table.dp th {{ padding:1.4mm 1mm; text-align:center; }} table.dp td {{ padding:1.3mm .6mm; }}
table.code td.ln {{ color:#8a90a8; width:6mm; font-family:"IBM Plex Mono", monospace; }}
table.code td.cd {{ font-family:"IBM Plex Mono", monospace; white-space:pre; font-size:8pt; text-align:left; background:#141622 !important; color:#e7e8f2; width:72mm; }}
table.code td.nt {{ font-size:8.4pt; }}
table.plan td:first-child {{ font-family:"IBM Plex Mono", monospace; white-space:nowrap; }}
table.rubric td:first-child, table.gl td:first-child {{ font-weight:600; width:38mm; }}
.tcap {{ font-size:8.6pt; color:#545b70; margin:3mm 0 1mm; }}
figure {{ margin:3mm 0 5mm; break-inside:avoid; }}
figure img {{ width:100%; border:.25mm solid #dcdfe8; border-radius:1.5mm; }}
figcaption {{ font-size:8.6pt; color:#545b70; margin-top:1.2mm; }}
.two {{ display:grid; grid-template-columns:1fr 1fr; gap:6mm; }}
ul, ol {{ padding-inline-start:5mm; margin:0 0 3mm; }} li {{ margin-bottom:1mm; }}
.toc {{ list-style:none; padding:0; }}
.toc li {{ display:flex; gap:3mm; align-items:baseline; padding:1.6mm 0; border-bottom:.25mm dotted #c2c7d6; }}
.toc .tn {{ color:#a35a00; font:600 10pt "IBM Plex Mono", monospace; min-width:6mm; }}
.toc .dots {{ flex:1; }} .toc .tp {{ font-family:"IBM Plex Mono", monospace; }}
.namebox {{ display:flex; justify-content:space-between; border:.3mm solid #c2c7d6; border-radius:2mm; padding:3mm 4mm; margin-bottom:3mm; }}
.ex {{ margin:0 0 4mm; break-inside:avoid; }}
.badge {{ display:inline-block; min-width:5.5mm; text-align:center; background:#a35a00; color:#fff; border-radius:1.2mm; font:600 8.5pt "IBM Plex Mono", monospace; padding:.4mm 1mm; margin-inline-end:2mm; }}
.lvl {{ font-size:7.8pt; color:#a35a00; border:.25mm solid #a35a00; border-radius:1mm; padding:0 1.2mm; margin-inline-end:1.5mm; }}
.line {{ border-bottom:.25mm solid #c2c7d6; height:7.5mm; }}
.exit {{ border:.4mm solid #a35a00; border-radius:2mm; padding:3mm 4mm; background:#fbf3e6; break-inside:avoid; }}
.day {{ border-inline-start:1mm solid #a35a00; padding:0 4mm 1mm; margin:0 0 5mm; break-inside:avoid; }}
.day h3 {{ margin-top:2mm; }} .day .dd {{ color:#a35a00; font:600 10pt "IBM Plex Mono", Heebo, monospace; }}
.day .mis {{ background:#f6f6fa; border-radius:1.5mm; padding:1.5mm 3mm; }} .day .lrn {{ color:#3d4256; }}
.teacher {{ background:#fff4c4; border-radius:1.5mm; padding:1.5mm 3mm; display:inline-block; font-weight:600; font-size:8.6pt; }}
.ans {{ display:flex; gap:2mm; align-items:flex-start; margin-bottom:2.5mm; break-inside:avoid; }} .ans p {{ margin:0; }}
.src {{ margin-top:6mm; border-top:.3mm solid #dcdfe8; padding-top:2mm; color:#545b70; font-size:8.5pt; }}
</style></head><body>{"".join(body)}</body></html>"""

def find_pages(pdf):
    out = {}
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True).stdout).group(1))
    for p in range(1, n + 1):
        txt = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), str(pdf), "-"], capture_output=True, text=True).stdout
        for m in re.findall(r"QQ(S\d+)QQ", txt): out.setdefault(m, p)
    return out

# ------------------------------------------------------------------ DOCX
ACC = RGBColor(0xA3, 0x5A, 0x00); GREY = RGBColor(0x54, 0x5B, 0x70); INK = RGBColor(0x14, 0x16, 0x22)

def set_rtl_par(p, rtl):
    if rtl:
        pPr = p._p.get_or_add_pPr(); b = OxmlElement("w:bidi"); b.set(qn("w:val"), "1"); pPr.append(b)
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT

def run(p, text, rtl, bold=False, size=None, color=None, mono=False):
    r = p.add_run(text); rPr = r._r.get_or_add_rPr()
    fonts = rPr.find(qn("w:rFonts"))
    if fonts is None: fonts = OxmlElement("w:rFonts"); rPr.insert(0, fonts)
    f = "Consolas" if mono else "Arial"
    for a in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"): fonts.set(qn(a), f)
    if rtl and HEB.search(text): e = OxmlElement("w:rtl"); e.set(qn("w:val"), "1"); rPr.append(e)
    r.bold = bold
    if bold: rPr.append(OxmlElement("w:bCs"))
    if size:
        r.font.size = Pt(size); sz = OxmlElement("w:szCs"); sz.set(qn("w:val"), str(int(size * 2))); rPr.append(sz)
    if color: r.font.color.rgb = color
    return r

def rich(p, text, rtl, size=10, color=None):
    for i, part in enumerate(re.split(r"\*\*(.+?)\*\*", plain_keep_bold(text))):
        if part: run(p, part, rtl, bold=bool(i % 2), size=size, color=color)

def para(doc, text="", rtl=False, size=10, bold=False, color=None, after=4, style=None):
    p = doc.add_paragraph(style=style) if style else doc.add_paragraph()
    set_rtl_par(p, rtl)
    p.paragraph_format.space_after = Pt(after); p.paragraph_format.line_spacing = 1.2
    if text:
        if bold: run(p, plain(text), rtl, bold=True, size=size, color=color)
        else: rich(p, text, rtl, size=size, color=color)
    return p

def heading(doc, text, rtl, level=1, num=None):
    p = doc.add_paragraph(style="Heading %d" % level)
    set_rtl_par(p, rtl)
    p.paragraph_format.space_before = Pt(14 if level == 1 else 8); p.paragraph_format.space_after = Pt(6); p.paragraph_format.keep_with_next = True
    if num: run(p, f"{num}  ", rtl, bold=True, color=ACC)
    run(p, text, rtl, bold=True, color=INK)
    return p

def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr(); s = OxmlElement("w:shd")
    s.set(qn("w:val"), "clear"); s.set(qn("w:color"), "auto"); s.set(qn("w:fill"), hexcolor); tcPr.append(s)

def table(doc, header, rows, rtl, widths=None, first_bold=False, size=8.5, mono_cols=()):
    t = doc.add_table(rows=1, cols=len(header)); t.style = "Table Grid"; t.autofit = False; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    if rtl: t._tbl.tblPr.append(OxmlElement("w:bidiVisual"))
    for i, h in enumerate(header):
        c = t.rows[0].cells[i]; c.paragraphs[0].text = ""; set_rtl_par(c.paragraphs[0], rtl and bool(HEB.search(h)))
        run(c.paragraphs[0], h, rtl, bold=True, size=size, color=RGBColor(0xFF, 0xFF, 0xFF)); shade(c, "141622")
    for ri, r in enumerate(rows):
        cells = t.add_row().cells
        for i, v in enumerate(r):
            p = cells[i].paragraphs[0]; v = str(v)
            if ri % 2: shade(cells[i], "F6F6FA")
            bold = (first_bold and i == 0) or v.startswith("**")
            v = v.replace("**", "")
            if i in mono_cols:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT; run(p, v, False, size=size - .5, mono=True, bold=bold)
            elif rtl and not HEB.search(v):
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT; run(p, v, False, size=size, bold=bold)
            else:
                set_rtl_par(p, rtl); run(p, plain(v), rtl, size=size, bold=bold)
    widths = widths or [17.0 / len(header)] * len(header)
    lay = OxmlElement("w:tblLayout"); lay.set(qn("w:type"), "fixed"); t._tbl.tblPr.append(lay)
    for i, w in enumerate(widths):
        t.columns[i].width = Cm(w)
        gc = t._tbl.tblGrid.findall(qn("w:gridCol"))[i]; gc.set(qn("w:w"), str(int(Cm(w).twips)))
    for row in t.rows:
        for i, w in enumerate(widths): row.cells[i].width = Cm(w)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t

def field(p, instr):
    r = p.add_run(); f1 = OxmlElement("w:fldChar"); f1.set(qn("w:fldCharType"), "begin"); r._r.append(f1)
    r2 = p.add_run(); it = OxmlElement("w:instrText"); it.set(qn("xml:space"), "preserve"); it.text = instr; r2._r.append(it)
    r3 = p.add_run(); f2 = OxmlElement("w:fldChar"); f2.set(qn("w:fldCharType"), "end"); r3._r.append(f2)

def page_break(doc): doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

def build_docx(c, lang, meta, figs, out):
    L = c["labels"]; S = meta["sec"]; rtl = lang == "he"; fign = [0]; tabn = [0]; T = meta["tables"]
    doc = Document(); sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin = sec.right_margin = Cm(2); sec.top_margin = sec.bottom_margin = Cm(1.8)
    if rtl: sec._sectPr.append(OxmlElement("w:bidi"))
    st = doc.styles["Normal"]; st.font.name = "Arial"; st.font.size = Pt(10); st.element.rPr.rFonts.set(qn("w:cs"), "Arial")
    for lvl, size in ((1, 16), (2, 12.5), (3, 11)):
        hs = doc.styles["Heading %d" % lvl]; hs.font.size = Pt(size); hs.font.color.rgb = INK; hs.font.name = "Arial"
    hp = sec.header.paragraphs[0]; set_rtl_par(hp, rtl); run(hp, f"Hidden Algorithm · ALGO/{meta['id']} · {c['title']}", rtl, size=8, color=GREY)
    fp = sec.footer.paragraphs[0]; fp.alignment = WD_ALIGN_PARAGRAPH.CENTER; run(fp, L["page"] + " ", rtl, size=8, color=GREY); field(fp, "PAGE")
    def fig(name, cap):
        fign[0] += 1
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(str(figs[name]), width=Cm(16.5))
        cp = para(doc, "", rtl, after=8); run(cp, f"{L['fig']} {fign[0]}. ", rtl, bold=True, size=8.5); run(cp, cap, rtl, size=8.5, color=GREY)
    def tcap(text):
        tabn[0] += 1; cp = para(doc, "", rtl, after=2); run(cp, f"{L['table']} {tabn[0]}. ", rtl, bold=True, size=8.5); run(cp, text, rtl, size=8.5, color=GREY)
    # cover
    p = para(doc, "", rtl, after=2); run(p, "HIDDEN ALGORITHM · ", False, bold=True, size=9, color=ACC); run(p, c["kind"], rtl, bold=True, size=9, color=ACC)
    p = para(doc, "", rtl, after=14); run(p, f"ALGO/{meta['id']}  ·  v{c['version']}  ·  {meta['date_' + lang]}", False, size=9, color=GREY)
    para(doc, c["title"], rtl, size=28, bold=True, after=6)
    para(doc, c["subtitle"], rtl, size=13, color=GREY, after=12)
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(str(figs[meta["cover"]]), width=Cm(16.5))
    table(doc, [L["audience"], L["duration"], L["level"]], [[c["audience"], c["duration"], c["level"]]], rtl, [8, 5, 4])
    para(doc, L["fictional"], rtl, size=8.5, color=GREY)
    page_break(doc)
    heading(doc, L["control"], rtl, 2)
    table(doc, [L["version"], L["date"], L["status"], L["source"]], [[c["version"], meta["date_" + lang], L["statusV"], c.get("date") or meta["src"]]], rtl)
    heading(doc, L["contents"], rtl, 2)
    for i, s in enumerate(S): p = para(doc, "", rtl, after=2); run(p, f"{i+1}   ", rtl, bold=True, color=ACC); run(p, s, rtl)
    page_break(doc)
    # 1
    heading(doc, S[0], rtl, 1, "1"); heading(doc, L["story"], rtl, 2)
    for x in c["story"]: para(doc, x, rtl)
    heading(doc, L["objectives"], rtl, 2)
    for i, o in enumerate(c["objectives"]): p = para(doc, "", rtl, after=2); run(p, f"{i+1}. ", rtl, bold=True, color=ACC); rich(p, o, rtl)
    heading(doc, L["prereq"], rtl, 2)
    for x in c["prereq"]: para(doc, "• " + x, rtl, after=2)
    heading(doc, L["materials"], rtl, 2)
    for x in c["materials"]: para(doc, "• " + x, rtl, after=2)
    # 2
    heading(doc, S[1], rtl, 1, "2")
    table(doc, [L["time"], L["phase"], L["teacher"], L["student"]], [[r["t"], r["phase"], r["teacher"], r["student"]] for r in c["plan"]], rtl, [1.6, 2.4, 7.4, 5.6])
    # 3
    page_break(doc); heading(doc, S[2], rtl, 1, "3")
    a, best = dp_table(meta["w"]) if meta.get("w") else ([], [])
    for si, s in enumerate(c["sections"]):
        heading(doc, f"3.{si+1}  {s['h']}", rtl, 2)
        for x in s["p"]: para(doc, x, rtl)
        if s.get("code"):
            p = para(doc, "", rtl, after=2); run(p, L["code"], rtl, bold=True, size=9)
            table(doc, ["#", "Code", L["note"]], [[i + 1, l, plain(e)] for i, (l, e) in enumerate(c["code"][s["code"]])], rtl, [0.8, 7.4, 8.8], size=8, mono_cols=(1,))
        if s.get("table") in T:
            t = T[s["table"]]; tcap(t["cap"]); table(doc, t["head"], t["rows"], rtl, t.get("widths"))
        elif s.get("table") == "scan": tcap(L["scanCap"]); table(doc, L["scanCols"], scan_rows(meta["w"]), rtl, [1.6, 3.6, 3, 3.8, 5])
        elif s.get("table") == "complexity": tcap(L["cxCap"]); table(doc, L["cxCols"], L["cxRows"], rtl, [5.6, 3.2, 3.2, 5])
        elif s.get("table") == "dp":
            bj, bi = max(((j, i) for j in range(3) for i in range(len(a))), key=lambda t: best[t[0]][t[1]])
            tcap(L["dpCap"])
            table(doc, [L["dpRow"]] + [f"${v}" for v in a], [[f"j={j+1}"] + [("**%d" % v if (j, i) == (bj, bi) else v) for i, v in enumerate(best[j])] for j in range(3)], rtl, [1.1] + [1.325] * len(a), size=7)
        if s.get("fig"): fig(s["fig"], s["cap"])
        if s.get("fig2"): fig(s["fig2"], s["cap2"])
    off = 0
    if meta["story"]:  # 4 guided story
        off = 1; page_break(doc); heading(doc, S[3], rtl, 1, "4")
        para(doc, L.get("storyIntro", ""), rtl, size=9, color=GREY, after=8)
        for x in meta["story"]:
            heading(doc, f"{x['day']} · {x['title']}", rtl, 2)
            for t in x["story"]: para(doc, t, rtl)
            p = para(doc, "", rtl, after=2); run(p, L.get("mission", "משימה") + ": ", rtl, bold=True, color=ACC); rich(p, x["mission"], rtl)
            for k, t in enumerate(x["steps"]): p = para(doc, "", rtl, after=2); run(p, f"{k+1}. ", rtl, bold=True); rich(p, t, rtl)
            p = para(doc, "", rtl, after=8); run(p, L.get("learned", "מה למדנו") + ": ", rtl, bold=True, color=ACC); rich(p, x["learned"], rtl)
        if c.get("storyFig") and c["storyFig"] in figs: fig(c["storyFig"], c["storyCap"])
    # worksheet
    page_break(doc); heading(doc, S[3 + off], rtl, 1, str(4 + off))
    para(doc, f"{L['name']}: ______________________      {L['class']}: __________", rtl, size=10, after=6)
    para(doc, L["worksheet"], rtl, size=9, color=GREY, after=8)
    for e in c["exercises"]:
        p = para(doc, "", rtl, after=3); run(p, f"{e['n']}. ", rtl, bold=True, color=ACC); run(p, f"[{e['lvl']}] ", rtl, size=9, color=ACC); rich(p, e["q"], rtl)
        for _ in range(3 if e["lvl"] in ("קל", "Easy") else 5): para(doc, "_" * 86, False, size=9, color=RGBColor(0xC2, 0xC7, 0xD6), after=4)
    p = para(doc, "", rtl, after=2); run(p, L["exit"] + ": ", rtl, bold=True, color=ACC); run(p, c["exit"], rtl)
    for _ in range(2): para(doc, "_" * 86, False, size=9, color=RGBColor(0xC2, 0xC7, 0xD6), after=4)
    # 5 answers
    page_break(doc); heading(doc, S[4 + off], rtl, 1, str(5 + off))
    para(doc, L["teacherOnly"], rtl, size=9, bold=True, color=RGBColor(0x9A, 0x58, 0x00))
    for a_ in c["answers"]: p = para(doc, "", rtl, after=4); run(p, f"{a_['n']}. ", rtl, bold=True, color=ACC); rich(p, a_["a"], rtl)
    heading(doc, S[5 + off], rtl, 1, str(6 + off)); table(doc, [L["mis"], L["fix"]], [[m["m"], m["fix"]] for m in c["misconceptions"]], rtl, [7, 10])
    heading(doc, S[6 + off], rtl, 1, str(7 + off)); table(doc, c["rubric"]["cols"], c["rubric"]["rows"], rtl, [3, 3.6, 3.6, 3.4, 3.4], first_bold=True)
    heading(doc, S[7 + off], rtl, 1, str(8 + off)); table(doc, [L["term"], L["def"]], [[g["t"], g["d"]] for g in c["glossary"]], rtl, [5, 12], first_bold=True)
    para(doc, L["sourceText"], rtl, size=8.5, color=GREY)
    doc.save(out)

# ------------------------------------------------------------------ main
def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    item_id = sys.argv[1]
    folder = ROOT / "items" / item_id
    item = json.loads((folder / "item.json").read_text(encoding="utf-8"))
    out = folder / "docs"; out.mkdir(exist_ok=True)
    work = folder / ".docbuild"; work.mkdir(exist_ok=True)
    d = datetime.date.fromisoformat(item["date"])
    he_months = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"]
    meta = {"id": item_id, "w": item["data"].get("w"), "date_he": f"{d.day} ב{he_months[d.month-1]} {d.year}", "date_en": d.strftime("%-d %B %Y"),
            "cover": item["doc"].get("coverFig", "tiers3"), "src": f"The Economist, {item['date']}"}
    fig_names = item["doc"].get("figs") or FIGS
    srv, base = serve.start()
    try:
        for lang in ("he", "en"):
            c = content(item, lang)
            meta["sec"] = sections_labels(c, item); meta["story"] = story_items(c, item, lang); meta["tables"] = item_tables(item, lang, meta)
            figs = render_figs(base, item_id, lang, work, fig_names)
            name = f"hidden-algorithm-{item_id}-{lang}"
            pages = None
            with sync_playwright() as p:
                b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
                for _ in range(2):
                    html = work / f"{name}.html"; html.write_text(build_html(c, lang, meta, figs, base, pages), encoding="utf-8")
                    pg = b.new_page(); pg.goto(f"{base}items/{item_id}/.docbuild/{name}.html"); pg.wait_for_load_state("networkidle"); pg.evaluate("document.fonts.ready")
                    fam = pg.evaluate("""Promise.all([document.fonts.load('12px Heebo','אב'), document.fonts.load('700 12px "Frank Ruhl Libre"','אב'), document.fonts.load('12px "IBM Plex Mono"','ab')]).then(r => r.every(x => x.length > 0))""")
                    if not fam: sys.exit("fonts did not load for the PDF")
                    side = "right" if lang == "he" else "left"
                    pg.pdf(path=str(out / f"{name}.pdf"), format="A4", print_background=True, display_header_footer=True,
                           margin={"top": "18mm", "bottom": "18mm", "left": "16mm", "right": "16mm"},
                           header_template=f'<div style="font:7px Arial;color:#999;width:100%;padding:0 16mm;text-align:{side}">Hidden Algorithm · ALGO/{item_id}</div>',
                           footer_template='<div style="font:7.5px Arial;color:#888;width:100%;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>')
                    pg.close()
                    pages = find_pages(out / f"{name}.pdf")
                b.close()
            build_docx(c, lang, meta, figs, out / f"{name}.docx")
    finally:
        srv.shutdown()
    subprocess.run(["pdftoppm", "-f", "1", "-l", "1", "-r", "60", "-png", "-singlefile", str(out / f"hidden-algorithm-{item_id}-he.pdf"), str(out / "cover-he")], check=True)
    shutil.rmtree(work)
    for f in sorted(out.iterdir()): print("wrote", f.relative_to(ROOT), f.stat().st_size // 1024, "KB")

if __name__ == "__main__":
    main()
