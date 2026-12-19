"""Item checks · 2026-12-12-56 ("RIP BTC"): an independent Python model (toy curve, double-and-add,
toy Schnorr, nonce reuse, Lamport, exposure and policy) plus browser checks for every plugin and mission.
Called by tools/check.py (check) and tools/build_docs.py (docs_tables)."""
import math, json

# ------------------------------------------------------------ toy hash (same as viz.js fnv)
def fnv(s):
    h = 0x811c9dc5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xffffffff
    return h

# ------------------------------------------------------------ the curve y^2 = x^3 + 7 over F_43 (same shape as secp256k1)
P_MOD, A, B, N = 43, 0, 7, 31
G = (2, 12)

def inv(a, m): return pow(a % m, m - 2, m)

def add(P, Q, p=P_MOD, a=A):
    if P is None: return Q
    if Q is None: return P
    if P[0] == Q[0] and (P[1] + Q[1]) % p == 0: return None
    if P == Q: l = (3 * P[0] * P[0] + a) * inv(2 * P[1], p) % p
    else: l = (Q[1] - P[1]) * inv(Q[0] - P[0], p) % p
    x = (l * l - P[0] - Q[0]) % p
    return (x, (l * (P[0] - x) - P[1]) % p)

def dadd(k, P, p=P_MOD, a=A):
    """double-and-add from the top bit; returns (result, trace[(bit, op, R)])"""
    R, tr = None, []
    for b in bin(k)[2:]:
        R = add(R, R, p, a); tr.append((b, "D", R))
        if b == "1": R = add(R, P, p, a); tr.append((b, "A", R))
    return R, tr

def ops_dadd(k):
    """group operations a careful implementation does: first bit starts at P (no op), then 1 double per bit + 1 add per further 1-bit"""
    b = bin(k)[2:]
    return (len(b) - 1) + (b.count("1") - 1)

def walk(k, P=G):
    """brute force: P, 2P, 3P ... until reaching the target; returns steps"""
    T = dadd(k, P)[0]; R = P; s = 1
    while R != T: R = add(R, P); s += 1
    return s

def points(p=P_MOD):
    return [(x, y) for x in range(p) for y in range(p) if (y * y - (x ** 3 + 7)) % p == 0]

def multiples(P=G):
    out, R = [], P
    for k in range(1, N):
        out.append(R); R = add(R, P)
    return out

# ------------------------------------------------------------ toy Schnorr over the toy group
def challenge(R, Pk, m): return fnv(f"{R[0]},{R[1]}|{Pk[0]},{Pk[1]}|{m}") % N

def sign(x, k, m):
    R = dadd(k, G)[0]; Pk = dadd(x, G)[0]; e = challenge(R, Pk, m)
    return {"R": list(R), "e": e, "s": (k + e * x) % N}

def sig_verify(Pk, m, sig):
    R = tuple(sig["R"]); e = challenge(R, tuple(Pk), m)
    lhs = dadd(sig["s"], G)[0] if sig["s"] % N else None
    rhs = add(R, dadd(e, tuple(Pk))[0] if e % N else None)
    return lhs == rhs, e

def recover(sigs, n=N):
    """nonce reuse: two signatures with the same R → x = (s1 - s2) / (e1 - e2) mod n"""
    seen = {}
    for i, g in enumerate(sigs):
        key = str(g["r"]) if "r" in g else f"{g['R'][0]},{g['R'][1]}"
        if key in seen:
            j = seen[key]; h = sigs[j]
            if (g["e"] - h["e"]) % n: return ((g["s"] - h["s"]) * inv(g["e"] - h["e"], n)) % n, (j, i)
        else: seen[key] = i
    return -1, None

# ------------------------------------------------------------ toy Lamport (8-bit digests)
BITS = 8
def lam_keys(seed):
    sk = [[format(fnv(f"sk|{seed}|{i}|{b}"), "08x") for b in (0, 1)] for i in range(BITS)]
    pk = [[format(fnv("pk|" + s), "08x") for s in row] for row in sk]
    return sk, pk
def digest(m): return fnv(m) & 0xff
def dbits(d): return [(d >> (BITS - 1 - i)) & 1 for i in range(BITS)]
def lam_sign(sk, m): return [sk[i][b] for i, b in enumerate(dbits(digest(m)))]
def lam_verify(pk, m, sig): return all(format(fnv("pk|" + s), "08x") == pk[i][b] for i, (b, s) in enumerate(zip(dbits(digest(m)), sig)))
def forgeable(signed, m):
    known = [set() for _ in range(BITS)]
    for x in signed:
        for i, b in enumerate(dbits(digest(x))): known[i].add(b)
    return all(b in known[i] for i, b in enumerate(dbits(digest(m))))

# ------------------------------------------------------------ day 1 / day 5: exposure and policy
EXPOSED = {"p2pk": True, "reused": True, "p2tr": True, "p2pkh": False}
def exposure(utxo):
    ex = [u for u in utxo if EXPOSED[u["kind"]]]
    return len(ex), sum(u["coins"] for u in ex)

def policy(utxo, rule):
    """leave: owners who can act migrate; exposed coins of owners who can't are stealable.
       freeze: after the deadline every unmoved legacy coin is frozen (thieves can't, owners can't)."""
    out = {"safe": 0, "stealable": 0, "frozen": 0, "hurt": []}
    for u in utxo:
        acts = u["owner"] == "active"
        if rule == "leave":
            if acts or not EXPOSED[u["kind"]]: out["safe"] += u["coins"]
            else: out["stealable"] += u["coins"]; out["hurt"].append(u["id"])
        else:
            if acts: out["safe"] += u["coins"]
            else: out["frozen"] += u["coins"]; out["hurt"].append(u["id"])
    return out

def bits_ops(b):
    """bitcoin-sized numbers: double-and-add ≈ b doublings + b/2 adds; brute 2^b; baby-step giant-step 2^(b/2)"""
    return {"dadd": b + b // 2, "brute": 2 ** b, "bsgs": 2 ** (b // 2)}

# ---------------------------------------------------------------- every number the page states
def verify(item):
    D = item["data"]; c = D["curve"]; out = []
    Gp = tuple(c["G"]); T = D["tamar"]
    out.append(("curve: 30 points + infinity = 31 (prime)", len(points()) == 30 and c["n"] == 31))
    out.append(("Tamar: 23·G = (32, 3)", list(dadd(23, Gp)[0]) == T["P"] == [32, 3]))
    out.append(("owner: 7 group operations, thief: 23 steps", ops_dadd(23) == 7 and walk(23) == 23))
    out.append(("Tamar's signature verifies, the edited message does not", verify_sig(T) and not sig_verify(T["P"], "שלח 30 מטבעות לגיל", T["sig"])[0]))
    out.append(("Gil: the nonce pair gives x = 17 and 17·G = his key", recover(D["gil"]["sigs"])[0] == 17 and list(dadd(17, Gp)[0]) == D["gil"]["P"]))
    L = D["lamport"]
    out.append(("Lamport: no forgery after one signature, exactly one after two", not any(forgeable([L["m1"]], x) for x in L["cands"]) and [forgeable([L["m1"], L["m2"]], x) for x in L["cands"]] == [x == L["forge"] for x in L["cands"]]))
    out.append(("exposure: 8 of 12, 214 of 262", exposure(D["utxo"]) == (8, 214) and D["exposed"] == {"n": 8, "coins": 214, "total": 262}))
    out.append(("policy: leave → 157 stealable, freeze → 165 frozen, Shira hurt in both", policy(D["utxo"], "leave")["stealable"] == 157 and policy(D["utxo"], "freeze")["frozen"] == 165 and "U7" in policy(D["utxo"], "leave")["hurt"] and "U7" in policy(D["utxo"], "freeze")["hurt"]))
    sz = {r["k"].split(" ")[0]: r["sig"] for r in D["sizes"]}
    out.append(("sizes: ×38 (ML-DSA-44) to ×128 (Lamport) vs 64 B", round(sz["ML-DSA-44"] / 64) == 38 and sz["למפורט,"] // 64 == 128))
    raw = json.dumps(item, ensure_ascii=False)
    out.append(("stated numbers appear (7 · 23 · 214 · 157 · 165 · פי 38 · פי 128)", all(x in raw for x in ["7 פעולות", "23 צעדים", "214", "157", "165", "פי 38", "פי 128"])))
    bo = bits_ops(256)
    out.append(("256-bit: ≈384 ops vs 2^128 (√n)", bo["dadd"] == 384 and bo["bsgs"] == 2 ** 128))
    return out

def verify_sig(T): return sig_verify(T["P"], T["msg"], T["sig"])[0]

# ---------------------------------------------------------------- browser checks
def check(pg, P, item):
    for name, cond in verify(item): P("model: " + name, cond)
    D = item["data"]; T = D["tamar"]
    js = pg.evaluate("""(a) => { const E = HA.ec56, c = DESK_ITEM.data.curve;
      return {P: E.mul(23, c.G, c), n: E.points(c).length, fnv: E.fnv(a.s), ch: E.challenge([40,25],[32,3],a.m,31), d1: E.digest(a.m1), steps: E.daddSteps(23, c.G, c).length - 1}; }""",
      {"s": "pk|abc", "m": T["msg"], "m1": D["lamport"]["m1"]})
    P("page crypto = Python model", js == {"P": [32, 3], "n": 30, "fnv": fnv("pk|abc"), "ch": challenge((40, 25), (32, 3), T["msg"]), "d1": digest(D["lamport"]["m1"]), "steps": 7}, str(js))
    # hero + minute
    P("hero: wallets, vault, Tamar and Gil", pg.locator(".plug-hero-wallets .hw-w").count() == 60 and pg.locator(".plug-hero-wallets .hw-nm").count() == 2)
    lsc = pg.locator(".plug-ledger-scroll")
    P("ledger: six blocks, all linked", lsc.locator(".lsc-blk").count() == 6 and lsc.locator(".lsc-blk.bad").count() == 0)
    lsc.locator(".lsc-ctl .btn").click()
    P("ledger: editing block 3 breaks block 4 only", lsc.locator(".lsc-blk.bad").count() == 1 and lsc.locator(".lsc-blk").nth(3).get_attribute("class").find("bad") >= 0)
    lsc.locator(".lsc-ctl .btn").click()
    P("ledger: restore", lsc.locator(".lsc-blk.bad").count() == 0)
    tl = pg.evaluate("(()=>{const b=document.querySelector('.lsc-blk'), d=document.querySelector('.dm-d'); return [getComputedStyle(b).animationTimeline, getComputedStyle(d).animationTimeline]})()")
    P("R-008: chain and wallets run on view timelines", tl == ["--lsc", "--dm"], str(tl))
    P("obit: bars and four facts", pg.locator(".plug-obit .ob-bar").count() == 2 and pg.locator(".plug-obit .ob-chip").count() == 4 and "477" in pg.locator(".plug-obit").inner_text())
    P("timeline: six events", pg.locator(".tl2-rail li").count() == 6)
    P("dormant: 120 dots = 1,200 wallets", pg.locator(".plug-dormant .dm-d").count() == 120)
    lk = pg.locator(".plug-locks"); lk.locator(".btn").click()
    P("locks: spending reveals the key", "(32, 3)" in lk.locator(".lk-card.new").inner_text() and "נחשף" in lk.locator(".lk-card.new").inner_text())
    sr = pg.locator(".plug-stranded"); sr.locator(".sr-opt").nth(1).click()
    P("stranded: two options, freeze picked", sr.locator(".sr-opt").count() == 2 and sr.locator(".sr-opt[aria-pressed=true]").count() == 1)
    P("pipeline: six stages", pg.locator("#where .pnode").count() == 6)
    # intuition: thief, owner, run
    kh = pg.locator("#intuition .plug-keyhunt")
    th = kh.nth(0); th.locator(".kh-ctl .btn").first.click()
    kx = th.evaluate("(h)=>{const g=h.querySelector('.kh-mk'); if(!g.computedStyleMap) return null; const v=g.computedStyleMap().get('--kx'); return [v && v.constructor.name, v && typeof v.value]}")
    P("R-012: the point moves through CSS Typed OM (a number, not a string)", kx == ["CSSUnitValue", "number"], str(kx))
    th.locator(".kh-ctl .btn").nth(1).click()
    P("thief: found k = 23 after 23 steps", th.locator(".ro .v").nth(0).inner_text() == "23" and th.locator(".ro .v").nth(2).inner_text() == "23" and "23" in th.locator(".kh-say").inner_text())
    th.locator(".kh-sol summary").click(); P("thief: solution + why", "n/2" in th.locator(".kh-sol").inner_text())
    ow = kh.nth(1)
    for _ in range(7): ow.locator(".kh-ctl .btn.primary").click()
    P("owner: 7 operations reach P = (32, 3)", ow.locator(".ro .v").nth(1).inner_text() == "(32, 3)" and ow.locator(".ro .v").nth(2).inner_text() == "7" and ow.locator(".kh-bit.on").count() == 5)
    rn = kh.nth(2)
    for _ in range(2): rn.locator(".kh-ctl .btn.primary").click()
    P("run: code line synced (double)", rn.locator(".kh-code li.on").count() == 1 and "R + R" in rn.locator(".kh-code li.on").inner_text())
    P("clues: jumps + scatter of 30 numbered points", pg.locator(".plug-clue56 svg").count() == 2 and pg.locator(".plug-clue56 .cl6-k").count() == 30)
    pp = pg.locator(".plug-paper")
    for op in "DDADADA": pp.locator(".kh-ctl .btn").nth(0 if op == "D" else 1).click()
    P("paper: 23 layers in 7 operations", pp.locator(".ro .v").nth(0).inner_text() == "23" and pp.locator(".ro .v").nth(1).inner_text() == "7")
    # formal
    dq = pg.locator(".plug-dproof"); dq.locator(".player-ctl .btn.primary").click(); dq.locator(".player-ctl .btn.primary").click()
    P("proof frames step", "3/7" in dq.locator(".proof-cap").inner_text())
    dq.locator(".proof-dots button").last.click()
    P("proof: DONE frame R = 23·G = (32, 3)", "DONE" in dq.locator(".proof-cap").inner_text() and "(32, 3)" in dq.locator(".dq-eq").inner_text())
    gr = pg.locator("#formal .growth").first; out0 = gr.locator("output").inner_text()
    gr.locator("input[type=range]").evaluate("(e)=>{e.value=5;e.dispatchEvent(new Event('input'))}")
    P("growth slider (b = 256)", gr.locator("output").inner_text() != out0)
    sg = pg.locator(".plug-signlab"); sg.locator(".kh-ctl .btn").nth(0).click()
    P("signlab: Tamar's signature verifies", "ok" in sg.locator(".sg-v").get_attribute("class"))
    sg.locator(".sg-in").fill("שלח 30 מטבעות לגיל"); sg.locator(".kh-ctl .btn").nth(0).click()
    P("signlab: edited message fails", "no" in sg.locator(".sg-v").get_attribute("class"))
    sg.locator(".kh-ctl .btn").nth(1).click(); sg.locator(".kh-ctl .btn").nth(0).click()
    P("signlab: re-signed with the secret passes", "ok" in sg.locator(".sg-v").get_attribute("class"))
    lm = pg.locator("#formal .plug-lamport"); lm.locator(".lm-ctl .btn").click()
    P("lamport: signing reveals 8 of 16 secrets", lm.locator(".lm-c.on").count() == 8)
    P("sizes: five schemes", pg.locator(".plug-sizes .sz-r").count() == 5)
    # real world: five days, every mission completed for real
    tabs = pg.locator(".ch-tab"); ch = lambda: pg.locator(".chapter")
    def mission_done(n): return ch().locator(".m-steps li.ok").count() == n and ch().locator(".m-done:not([hidden])").count() == 1
    tabs.nth(0).click(); ux = ch().locator(".plug-exposure")
    for u in exposed_ids(D["utxo"]): ux.locator(f".ux-c[data-id={u}]").click()
    ux.locator(".ux-ctl .btn.primary").click()
    P("day 1: 8 exposed coins marked correctly", ux.locator(".ux-c.ok").count() == 12 and "214" in ux.locator(".ux-out").inner_text())
    P("day 1: mission complete", mission_done(2))
    tabs.nth(1).click(); mg = ch().locator(".plug-migrate"); mg.locator(".kh-ctl .btn").click()
    P("day 2: moved, safe when cracking is slower than a block", "בטוח" in mg.locator(".mg-out").inner_text())
    mg.locator("input[type=range]").evaluate("(e)=>{e.value=5;e.dispatchEvent(new Event('input'))}")
    P("day 2: the thief wins when cracking takes 5 minutes", "הגנב מספיק" in mg.locator(".mg-out").inner_text())
    P("day 2: mission complete", mission_done(3))
    tabs.nth(2).click(); nc = ch().locator(".plug-nonce"); a, b = recover(D["gil"]["sigs"])[1]
    nc.locator(".nc-r").nth(0).click(); nc.locator(".nc-r").nth(2).click()
    P("day 3: different R tells nothing", "אין קשר" in nc.locator(".nc-work").inner_text())
    nc.locator(".nc-r").nth(0).click(); nc.locator(".nc-r").nth(2).click(); nc.locator(".nc-r").nth(a).click(); nc.locator(".nc-r").nth(b).click()
    nc.locator(".nc-work .btn").first.click(); nc.locator(".nc-work .btn").nth(1).click()
    P("day 3: x = 17 and 17·G = Gil's key", "= 17" in nc.locator(".nc-work").inner_text() and nc.locator(".nc-ok").count() == 1)
    P("day 3: mission complete", mission_done(3))
    tabs.nth(3).click(); lf = ch().locator(".plug-lamport"); bts = lf.locator(".lm-ctl > .btn")
    bts.nth(0).click(); lf.locator(".lm-cand").nth(4).click()
    P("day 4: no forgery after one signature", lf.locator(".lm-cand.no").count() == 1)
    bts.nth(1).click(); lf.locator(".lm-cand").nth(4).click()
    P("day 4: forgery of 1000 coins after two", lf.locator(".lm-cand.ok").count() == 1 and "1000" in lf.locator(".lm-cand.ok").inner_text())
    P("day 4: mission complete", mission_done(2))
    tabs.nth(4).click(); px = ch().locator(".plug-exposure"); pb = px.locator(".ux-ctl .kh-ctl .btn")
    pb.nth(0).click(); P("day 5: leave → 157 stealable", "157" in px.locator(".ux-out").inner_text())
    pb.nth(1).click(); P("day 5: freeze → 165 frozen", "165" in px.locator(".ux-out").inner_text())
    px.locator(".ux-c[data-id=U7]").click(); P("day 5: Shira is hurt in both", "שירה נפגעת בשתיהן" in px.locator(".ux-out").inner_text())
    P("day 5: mission complete", mission_done(3))
    P("all five days marked done", pg.locator(".ch-tab.done").count() == 5)
    tabs.nth(0).click()

def exposed_ids(U): return [u["id"] for u in U if EXPOSED[u["kind"]]]

# ---------------------------------------------------------------- lesson-sheet tables
LBL = {
 "he": {"trace": ["צעד", "ביט", "פעולה", "k", "R = k·G"], "traceCap": "מעקב אחרי הכפלה וחיבור על 23 = 10111. הביט הראשון מתחיל ב-G בלי פעולה. 7 פעולות.",
        "D": "הכפלה", "A": "חיבור G", "S": "התחלה",
        "cx": ["מי", "שיטה", "פעולות", "ב-256 ביט"],
        "cxRows": [["בעלת המפתח", "הכפלה וחיבור", "O(log n)", "≈ 384"], ["גנב בכוח", "G, 2G, 3G…", "O(n)", "≈ 2^255 בממוצע"], ["גנב חכם", "צעד תינוק, צעד ענק", "O(√n)", "≈ 2^128 (וגם זיכרון)"], ["מחשב קוונטי גדול", "שור", "פולינומי", "עוד לא קיים"]],
        "cxCap": "הפער בין הכיוונים. הספירה בפעולות על העקום."},
 "en": {"trace": ["Step", "Bit", "Operation", "k", "R = k·G"], "traceCap": "Tracing double-and-add on 23 = 10111. The first bit starts at G with no operation. 7 operations.",
        "D": "double", "A": "add G", "S": "start",
        "cx": ["Who", "Method", "Operations", "At 256 bits"],
        "cxRows": [["The key owner", "Double-and-add", "O(log n)", "≈ 384"], ["Brute-force thief", "G, 2G, 3G…", "O(n)", "≈ 2^255 on average"], ["Clever thief", "Baby-step giant-step", "O(√n)", "≈ 2^128 (plus memory)"], ["Large quantum computer", "Shor", "Polynomial", "Does not exist yet"]],
        "cxCap": "The gap between the directions, counted in curve operations."}}

def docs_tables(item, lang):
    L = LBL[lang]; bits = bin(23)[2:]; rows = [[1, bits[0], L["S"], 1, "(2, 12)"]]
    R, j, step = (2, 12), 1, 1
    for i, b in enumerate(bits[1:], start=1):
        R = add(R, R); j *= 2; step += 1; rows.append([step, b, L["D"], j, f"({R[0]}, {R[1]})"])
        if b == "1": R = add(R, G); j += 1; step += 1; rows.append([step, b, L["A"], j, f"({R[0]}, {R[1]})"])
    return {
      "trace": {"head": L["trace"], "rows": rows, "cap": L["traceCap"], "cls": "num", "widths": [1.6, 1.6, 3, 1.6, 4]},
      "complexity": {"head": L["cx"], "rows": L["cxRows"], "cap": L["cxCap"], "cls": "", "widths": [4, 4.4, 2.6, 4]}}
