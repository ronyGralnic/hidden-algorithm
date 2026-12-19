# Hidden Algorithm

**האלגוריתם שמתחת לכותרת.** אתר סטטי (GitHub Pages) מתוך משפחת Desk: כל פריט לוקח סיפור אחד מהגיליון השבועי של The Economist, ומוציא מתחתיו את האלגוריתם. הפריט עובר על חמש תחנות: איפה האלגוריתם מסתתר, אינטואיציה מונפשת, פורמלי (פסאודו־קוד, נכונות וסיבוכיות), העולם האמיתי, ומעבדה עם תרגיל קוד בדפדפן. לכל פריט יש דף שיעור למורה ולתלמיד, בעברית ובאנגלית, ב-PDF וב-Word.

כתובת: https://ronygralnic.github.io/hidden-algorithm/ · עובד גם ישירות מהדיסק (file://).

## מבנה
```
index.html, about.html          עמוד בית (עדשת X-ray, חמש תחנות, גלריה עם סינון) ואודות
kit/                            ערכת Desk המשותפת (מ-after-action, 27.11): CSS, RTL, כהה/בהיר, מונחים, GoatCounter, גופנים
assets/site.css                 זהות האתר
assets/viz.js                   ספריית ההמחשות: עדשה, סצנות, צינור, עמודות, נגן צעדים מסונכרן לקוד, הסבר קוד, מרוץ סיבוכיות, טבלת DP, צ'אט, כרטיסים, בוחן
assets/lab.js                   המעבדה: עורך, הרצה ב-Web Worker עם מגבלת זמן, בדיקות גלויות, נסתרות ואקראיות, רמזים ופתרון
assets/item.js, home.js         עמוד פריט (מסלול קבוע) ועמוד בית
templates/item.html             תבנית עמוד פריט
items/<ID>/item.json            כל התוכן של פריט (מקור האמת)
items/<ID>/viz.js               (אופציונלי) תוסף המחשות של הפריט: HA.register(name, fn), HA.figs לדף השיעור
items/<ID>/doc-en.json          תוכן דף השיעור באנגלית
items/<ID>/docs/                PDF ו-DOCX בשתי שפות + cover-he.png
items/index.json, items/data.js רשימת הגלריה (נוצרות אוטומטית)
interview/                      פרטי, מוחרג מ-git
tools/                          build_item.py · build_docs.py · og.py · check.py · serve.py · figs.html · og.html
```

## פריט חדש = תיקייה חדשה
1. `items/<ID>/item.json` (סכמה: ראו את הפריט הקיים), ואם צריך `viz.js` עם המחשות משלו.
2. `python3 tools/build_item.py <ID>`: בודק תקינות (מונחים, ציטוט, "מה/למה/איך" לכל תחנה, בדיקות במעבדה) ובונה את index.html ו-data.js.
3. `python3 tools/og.py <ID>`
4. `python3 tools/build_docs.py <ID>` (צריך Chrome, Playwright, python-docx ו-poppler)
5. `python3 tools/check.py --item <ID> --shots`

אין צורך לגעת בקוד המנוע.

## בלוקים בתחנות (`where` / `intuition` / `formal` / `real` → `blocks[]`)
`p`, `callout`, `sub`, `thread {found, next}` (חוט החקירה בין חלקים), `plugin {name, spec, title, lead, after, wide}`, `pipeline {nodes[{icon, short, t, d, story, core}], loop}`, `families {items[]}`, `oneline {lead, items[], fn, in, out, outputs[{k, v}], note}` (קלט ← פונקציה ← פלט), `insights {intro, label, items[{t, d, why, viz}]}`, `walk {code{title, lines[{c, e, why}]}}`, `growth {fns[], noteTpl}`, `complexity {tiles[{kind, big, l, parts[{w, c, l}], pts[]}]}`, `chain {title, lead, premises[{t, d, ref, check}], conclusion, test}` (שרשרת נימוק), `chapters {intro, items[{day, tab, title, story[], who, mission{title, steps[{t, cond}]}, viz{name, spec}, learned}]}` (סיפור מודרך עם משימות; תוסף מדווח מצב ב-`HA.emit(host, {...})` ותנאי צעד הוא `{k, op, v}`), `complic {items[{icon, t, d, viz, fix}]}`.

ברמת הפריט: `case {no, status, symptom, suspect, verdict}` (פס התיק ומסוף הבית), `hero.viz {name, spec}`, `bridges.<station> {found, next}`, `stationTitles`, `minute.scenes[{title, text[], viz, wide}]` + `minute.chain`, `lab.why {q, a[]}`, `solution.py[{c, e}]` (גרסת פייתון לקריאה), `interview {asker, you, tipLabel, qa[]}`, `takes[{kind, label, icon, head, text, life}]`.

## מעבדה (`lab.problems[]`)
`id, fn, title, level, lvl, story, statement, examples[{in, out, why}], constraints[], starter, tests{visible[], hidden[], random{name, count, gen, ref, refFn}}, hints[], solution{intro, complexity, lines[{c, e, why}]}`. הקוד רץ רק בדפדפן של הקורא.

## מנוע v4 (דצמבר 2026)
- `frontier` יכול להיות רשימה: תיבת `// NEW` לכל חידוש מה-Tech Radar. build ו-check סופרים אותן.
- פס ההתקדמות רץ על `animation-timeline: scroll(root)` כשהדפדפן תומך, עם חלופת JavaScript.
- `HA.setVar(el, "--x", value, unit)`: ערכים ב-CSS Typed OM (רושם את המשתנה, וחוזר למחרוזת בדפדפן ישן).
- `HA.motion`: לפי טיוטת WCAG 3 (״No visual motion״) כל אנימציה שרצה לבד יותר מ-5 שניות על המסך נעצרת. אנימציות גלילה פטורות. `data-motion="essential"` פוטר. check.py מחכה 6.5 שניות ודורש אפס.
- `about.html` טוען את `assets/viz.js`, כדי שמגבלת התנועה תחול גם שם.

## קרדיטים
מפת ארה״ב (`usmap` בפריט 2026-11-14-49): גבולות מדינות מ-US Census Bureau דרך us-atlas (רשות הציבור), מוקטנים.

## פרטיות
GoatCounter (`hidden-algorithm`) נטען רק על `*.github.io`, בלי עוגיות.
