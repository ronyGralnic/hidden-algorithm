"""Item checks + lesson-sheet tables · 2026-11-28-58 · "Prime time" (proof checking).

check(pg, P, item)        drives every visual and every mission; also re-derives every number
                          the page shows from item.json with an independent Python model.
docs_tables(item, lang)   the computed tables for tools/build_docs.py (trace, complexity, kahn).
"""
import json, heapq

# ---------------------------------------------------------------- independent model
def key(f): return json.dumps(f, separators=(",", ":"))
def show(f):
    if isinstance(f, str): return f
    a, b = f[1], f[2]
    return (show(a) if isinstance(a, str) else "(" + show(a) + ")") + "→" + (show(b) if isinstance(b, str) else "(" + show(b) + ")")

def kernel_trace(hyps, lines, goal, skip_order=False):
    H = {key(h) for h in hyps}; rows = []
    for i, L in enumerate(lines):
        ok, why = True, ""
        if L["by"] == "hyp": ok = key(L["f"]) in H; why = "hyp ∈ allowed" if ok else "not a hypothesis"
        elif L["by"] == "mp":
            a, b = L["from"]
            if not skip_order and not (0 <= a < i and 0 <= b < i): ok, why = False, "cites a later line"
            else:
                B = lines[b]["f"]; ok = isinstance(B, list) and key(B) == key(["->", lines[a]["f"], L["f"]])
                why = "MP matches" if ok else f"MP needs line {a + 1} = {show(B[1]) if isinstance(B, list) else '?'}"
        else: ok, why = False, f"rule '{L['by']}'"
        rows.append((i, L, ok, why))
        if not ok: return i, rows
    if not lines or key(lines[-1]["f"]) != key(goal): return len(lines), rows
    return -1, rows

def kahn(n, deps):
    waiting = [0] * n; users = [[] for _ in range(n)]
    for a, b in deps: waiting[a] += 1; users[b].append(a)
    q = [v for v in range(n) if waiting[v] == 0]; heapq.heapify(q); order = []; steps = []
    while q:
        v = heapq.heappop(q); order.append(v)
        for u in users[v]:
            waiting[u] -= 1
            if waiting[u] == 0: heapq.heappush(q, u)
        steps.append((v, sorted(q), waiting[:]))
    return order, steps

def sudoku_tries(g):
    g = [r[:] for r in g]; tries = [0]; done = [False]
    rows = [set(x for x in g[r] if x) for r in range(9)]; cols = [set(g[r][c] for r in range(9) if g[r][c]) for c in range(9)]
    box = [set() for _ in range(9)]
    for r in range(9):
        for c in range(9):
            if g[r][c]: box[r // 3 * 3 + c // 3].add(g[r][c])
    def rec(k):
        if done[0]: return
        if k == 81: done[0] = True; return
        r, c = divmod(k, 9)
        if g[r][c]: return rec(k + 1)
        b = r // 3 * 3 + c // 3
        for v in range(1, 10):
            if done[0]: return
            tries[0] += 1
            if v in rows[r] or v in cols[c] or v in box[b]: continue
            g[r][c] = v; rows[r].add(v); cols[c].add(v); box[b].add(v); rec(k + 1)
            if done[0]: return
            g[r][c] = 0; rows[r].discard(v); cols[c].discard(v); box[b].discard(v)
    rec(0); return tries[0]

def unlock(item, proven):
    deps = item["data"]["results"]["deps"]; P = set(proven); changed = True
    while changed:
        changed = False
        for r, ds in deps.items():
            if r not in P and all(d in P for d in ds): P.add(r); changed = True
    return sorted(x for x in P if x.startswith("T"))

def verify(item):
    """every number the page states, re-derived from item.json"""
    D = item["data"]; out = []
    bad, _ = kernel_trace(D["hyps"], D["bad"], D["goal"]); out.append(("broken proof stops at line 10", bad == 9 and D["badLine"] == 10))
    good, _ = kernel_trace(D["hyps"], D["good"], D["goal"]); out.append(("fixed proof passes", good == -1))
    fwd, _ = kernel_trace(D["hyps"], D["fwd"], D["goal"]); out.append(("forward-reference proof fails at line 2", fwd == 1))
    fwdB, _ = kernel_trace(D["hyps"], D["fwd"], D["goal"], skip_order=True); out.append(("buggy kernel B accepts it", fwdB == -1))
    order, _ = kahn(7, D["fdeps"]); out.append(("Kahn: 7 files, order Basic…Main", [D["files"][i] for i in order] == ["Basic", "Primes", "Zeta", "Bounds", "Zeros", "Strip", "Main"]))
    order2, _ = kahn(7, D["fdeps"] + [D["fcycle"]]); out.append(("Kahn with the cycle: 4 checked", len(order2) == 4))
    out.append(("unlock: RH → 3, RH+GRH → 7", len(unlock(item, ["RH"])) == 3 == D["results"]["after"]["RH"] and len(unlock(item, ["RH", "GRH"])) == 7 == D["results"]["after"]["both"]))
    t = sudoku_tries(D["sudoku"]["givens"]); out.append((f"sudoku: {t} tries, 243 reads", t == D["sudoku"]["tries"] and D["sudoku"]["reads"] == 27 * 9))
    raw = json.dumps(item, ensure_ascii=False)
    out.append(("stated numbers match the model (80,474 · 243 · more than 520 days)", "80,474" in raw and "243" in raw and 520 < 250000 / 480 < 521))
    return out

# ---------------------------------------------------------------- browser checks
def check(pg, P, item):
    for name, cond in verify(item): P("model: " + name, cond)
    js = pg.evaluate("""() => { const D = DESK_ITEM.data, k = HA.kernel58;
      return {bad: k(D.hyps, D.bad, D.goal).bad, good: k(D.hyps, D.good, D.goal).bad, fwd: k(D.hyps, D.fwd, D.goal).bad,
              fwdB: k(D.hyps, D.fwd, D.goal, {skipOrder:true}).bad, tries: HA.sdSolve58(D.sudoku.givens).tries}; }""")
    P("page kernel = Python model", js == {"bad": 9, "good": -1, "fwd": 1, "fwdB": -1, "tries": item["data"]["sudoku"]["tries"]}, str(js))
    # hero + minute
    P("hero: kernel scene", pg.locator(".plug-hero-kernel svg.hk-svg").count() == 1)
    P("zeta: 25 primes, 10 zeros", pg.locator(".plug-zeta-strip .zs-p").count() == 25 and pg.locator(".plug-zeta-strip .zs-z").count() == 10)
    P("scale: three magnitudes + reader", pg.locator(".plug-scale .sc-row").count() == 3 and "520" in pg.locator(".plug-scale .sc-reader").inner_text())
    P("two independent checkers", pg.locator(".plug-two-checkers .tc-box").count() == 2)
    P("timeline: six events", pg.locator(".tl2-rail li").count() == 6)
    cu = pg.locator(".plug-concept-unlock"); cu.locator(".seg button").nth(1).click()
    P("concept unlock: 2 − 3 = −1", cu.locator(".cu-res").inner_text() == "−1")
    P("model vs kernel panes", pg.locator(".plug-fuzzy-literal .fl-pane").count() == 2)
    P("pipeline: six stages", pg.locator("#where .pnode").count() == 6)
    # intuition: you are the checker
    you = pg.locator("#intuition .plug-proofcheck").first
    P("you: list + graph side by side", you.locator(".side2 .fig").count() == 2 and you.locator(".pc-row").count() == 11)
    you.locator(".pc-row").nth(9).click(); you.locator(".pc-q .btn").nth(1).click()
    P("you: marking line 10 as broken is right", "good" in you.locator(".pc-fb").get_attribute("class") and you.locator(".ro.acc .v").inner_text() == "10")
    you.locator(".pc-row").nth(2).click(); you.locator(".pc-q .btn").nth(0).click()
    P("you: line 3 passes", "good" in you.locator(".pc-fb").get_attribute("class"))
    you.locator(".sol-ctl .btn").click(); pg.wait_for_timeout(2200)
    P("you: solution runs the kernel and explains", you.locator(".pc-row.no").count() == 1 and you.locator(".pc-row.ok").count() == 9 and "שורה 10" in you.locator(".solution-box").inner_text())
    P("clues: local + backwards", pg.locator(".plug-clue svg").count() == 2)
    P("ledger: six entries", pg.locator(".plug-ledger .lg-r").count() == 6)
    run = pg.locator("#intuition .plug-proofcheck").nth(1)
    for _ in range(10): run.locator(".player-ctl .btn").nth(2).click()
    P("run: player stops at line 10, synced to code", run.locator(".stepn").inner_text().startswith("11/") and "מחזיר 9" in run.locator(".player-say").inner_text() and run.locator(".codebox li.run").count() == 1)
    pre = pg.locator("#intuition .plug-depgraph").first; pre.locator(".player-ctl .btn").nth(1).click(); pg.wait_for_timeout(1400)
    P("prerequisites: 4 semesters, 6/6", pre.locator(".ro.acc .v").inner_text() == "6/6" and "סמסטר 4" in pre.locator(".dg-say").inner_text())
    kh = pg.locator("#intuition .plug-depgraph").nth(1)
    for _ in range(7): kh.locator(".player-ctl .btn").first.click()
    P("Kahn: 7/7 in order", kh.locator(".ro.acc .v").inner_text() == "7/7" and "Basic, Primes, Zeta, Bounds, Zeros, Strip, Main" in kh.locator(".dg-say").inner_text())
    # formal
    sn = pg.locator(".plug-soundness")
    for _ in range(2): sn.locator(".player-ctl .btn.primary").click()
    P("induction frames step", "3/7" in sn.locator(".proof-cap").inner_text())
    sn.locator(".proof-dots button").last.click()
    P("induction: forward citation frame", sn.locator(".sn-row.bad").count() == 1 and "WHY BACKWARDS" in sn.locator(".proof-cap").inner_text())
    sd = pg.locator(".plug-sudoku"); sd.locator(".btn.primary").nth(0).click(); sd.locator(".btn.primary").nth(1).click()
    pg.wait_for_function("document.querySelector('.plug-sudoku .readouts .ro:nth-child(3) .v').textContent.startsWith('×')", timeout=12000)
    vals = [sd.locator(".readouts .ro .v").nth(i).inner_text() for i in range(3)]
    P("sudoku: 80,474 tries vs 243 reads (×331)", vals == ["80,474", "243", "×331"], str(vals))
    gr = pg.locator("#formal .growth").first; out0 = gr.locator("output").inner_text()
    gr.locator("input[type=range]").evaluate("(e)=>{e.value=5;e.dispatchEvent(new Event('input'))}")
    P("growth slider", gr.locator("output").inner_text() != out0)
    cy = pg.locator("#formal .plug-depgraph"); cy.locator(".player-ctl .btn").nth(1).click(); pg.wait_for_timeout(2400)
    P("Kahn with a cycle: queue empties at 4/7", cy.locator(".ro.acc .v").inner_text() == "4/7" and "יש מעגל" in cy.locator(".dg-say").inner_text())
    # real world: five days, every mission completed for real
    tabs = pg.locator(".ch-tab"); ch = lambda: pg.locator(".chapter")
    def mission_done(n): return ch().locator(".m-steps li.ok").count() == n and ch().locator(".m-done:not([hidden])").count() == 1
    tabs.nth(0).click()
    tr = ch().locator(".plug-proofcheck"); tr.locator(".player-ctl .btn").click(); pg.wait_for_timeout(2400)
    ros = [tr.locator(".ro .v").nth(i).inner_text() for i in range(3)]
    P("day 1: backward trace reaches 11/12 lines, 5 hypotheses, 1 sorry", ros == ["11/12", "5", "1"], str(ros))
    tr.locator(".pc-row").nth(6).click()
    P("day 1: the unused sorry is harmless", "לא מזיקה" in tr.locator(".pc-kv").inner_text())
    tr.locator(".pc-row").nth(3).click()
    P("day 1: mission complete", mission_done(2))
    tabs.nth(1).click()
    cut = ch().locator(".plug-depgraph"); cut.locator(".player-ctl .btn").nth(1).click(); pg.wait_for_timeout(2400)
    cut.locator(".dg-cut").click(); cut.locator(".player-ctl .btn").nth(1).click(); pg.wait_for_timeout(3000)
    P("day 2: cut the cycle → 7/7", cut.locator(".ro.acc .v").inner_text() == "7/7")
    P("day 2: mission complete", mission_done(3))
    tabs.nth(2).click()
    xc = ch().locator(".plug-crosscheck"); xc.locator(".player-ctl .btn").click()
    outs = [xc.locator(".xc-out").nth(i).inner_text() for i in range(3)]
    P("day 3: A and C reject line 2, B accepts", "REJECT · line 2" in outs[0] and "ACCEPT" in outs[1] and "REJECT · line 2" in outs[2], str(outs))
    xc.locator(".xc-blame").nth(1).click()
    P("day 3: mission complete", mission_done(2))
    tabs.nth(3).click()
    sp = ch().locator(".plug-spec"); sp.locator(".sp-opt").nth(1).click(); sp.locator(".sp-opt").nth(2).click()
    P("day 4: R→(N→K) is the faithful statement", sp.locator(".sp-opt.ok").count() == 1 and mission_done(2))
    tabs.nth(4).click()
    un = ch().locator(".plug-depgraph"); un.locator(".seg button").nth(0).click()
    a1 = un.locator(".ro.acc .v").inner_text(); un.locator(".seg button").nth(1).click(); a2 = un.locator(".ro.acc .v").inner_text()
    un.locator("g.dg-node").nth(9).dispatch_event("click")
    P("day 5: RH unlocks 3, GRH 4 more; T7 waits for the open one", a1 == "3/8" and a2 == "7/8" and "השערה פתוחה אחרת" in un.locator(".dg-say").inner_text(), f"{a1} {a2}")
    P("day 5: mission complete", mission_done(3))
    P("all five days marked done", pg.locator(".ch-tab.done").count() == 5)
    tabs.nth(0).click()

# ---------------------------------------------------------------- lesson-sheet tables
LBL = {
 "he": {"trace": ["שורה", "נוסחה", "כלל", "מצטטת", "הבודק"], "traceCap": "מעקב אחרי הבודק על ההוכחה של נועה. הוא נעצר בשורה הראשונה שנכשלה (10), ולא קורא את 11.",
        "ok": "עוברת", "stop": "נכשלת: עוצרים", "hyp": "נתון",
        "cx": ["גישה", "זמן", "זיכרון נוסף", "n = 10⁵ (≈10⁸ פעולות/שנייה)"],
        "cxRows": [["בודק עם חיפוש ברשימת ההנחות", "O(n·h)", "O(1)", "≈ 100 שניות (h = 10⁵)"], ["בודק עם Set של הנחות", "O(N)", "O(h)", "≈ 0.002 שניות"],
                   ["קאהן על n קבצים ו-m הפניות", "O(n + m)", "O(n + m)", "≈ 0.003 שניות"], ["חיפוש עיוור של הוכחה באורך n", "O(2ⁿ)", "O(n)", "בלתי אפשרי כבר ב-n = 100"]],
        "cxCap": "הסיבוכיות במבט אחד. הזמנים הם סדרי גודל גסים, לא מדידות.",
        "kahn": ["צעד", "נבדק", "בתור אחריו", "מונים (Basic…Main)"], "kahnCap": "קאהן על שבעת הקבצים. כשיש כמה מוכנים, מוציאים את הקטן במספר."},
 "en": {"trace": ["Line", "Formula", "Rule", "Cites", "Checker"], "traceCap": "Tracing the checker on Noa's proof. It stops at the first failing line (10) and never reads 11.",
        "ok": "passes", "stop": "fails: stop", "hyp": "given",
        "cx": ["Approach", "Time", "Extra memory", "n = 10⁵ (≈10⁸ ops/second)"],
        "cxRows": [["Checker searching the hypothesis list", "O(n·h)", "O(1)", "≈ 100 seconds (h = 10⁵)"], ["Checker with a Set of hypotheses", "O(N)", "O(h)", "≈ 0.002 seconds"],
                   ["Kahn on n files and m citations", "O(n + m)", "O(n + m)", "≈ 0.003 seconds"], ["Blind search for a proof of length n", "O(2ⁿ)", "O(n)", "impossible already at n = 100"]],
        "cxCap": "Complexity at a glance. Times are rough orders of magnitude, not measurements.",
        "kahn": ["Step", "Checked", "Queue after", "Counts (Basic…Main)"], "kahnCap": "Kahn on the seven files. When several are ready, take the smallest number."}}

def docs_tables(item, lang):
    L = LBL[lang]; D = item["data"]
    _, rows = kernel_trace(D["hyps"], D["bad"], D["goal"])
    trace = [[i + 1, show(Ln["f"]), L["hyp"] if Ln["by"] == "hyp" else "MP", ", ".join(str(x + 1) for x in Ln.get("from", [])) or "—", L["ok"] if ok else "**" + L["stop"] + "**"] for i, Ln, ok, _ in rows]
    _, steps = kahn(7, D["fdeps"])
    kt = [[k + 1, D["files"][v], ", ".join(D["files"][q] for q in Q) or "—", " ".join(str(x) for x in W)] for k, (v, Q, W) in enumerate(steps)]
    return {
      "trace": {"head": L["trace"], "rows": trace, "cap": L["traceCap"], "cls": "num", "widths": [1.6, 4, 2.4, 2.6, 6.4]},
      "complexity": {"head": L["cx"], "rows": L["cxRows"], "cap": L["cxCap"], "cls": "", "widths": [5.6, 2.6, 2.8, 6]},
      "kahn": {"head": L["kahn"], "rows": kt, "cap": L["kahnCap"], "cls": "num", "widths": [1.6, 3, 6, 6.4]}}
