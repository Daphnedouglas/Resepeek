"""
Applies every row you marked MY_GOLD_ERROR to a COPY of your gold sheet.
Your original sheet is never changed.

  py -3 apply_gold_fixes.py review_disagreements_round1_final.xlsx --gold gold_ingredients.xlsx

Run verdict_summary.py FIRST (it updates aliases.csv, which this script also uses).
Outputs
  gold_ingredients_round2.xlsx   the corrected copy (same layout, same IDs, formatting kept)
  gold_changes_round2.xlsx       one line per change: what was added/removed, where, before/after
Rule used
  side = MISSING FROM MY GOLD (ResePeek only)  -> ADD that ingredient to the video's cell
  side = MISSING FROM EXTRACTION (gold only)   -> REMOVE that ingredient from the video's cell
  (a typo such as lemak -> lemon is one removal + one addition)
"""
import argparse, re
from collections import defaultdict
from openpyxl import load_workbook, Workbook
from openpyxl.styles import Font, PatternFill
from f1_eval import normalise_base, load_aliases

NOT_EXTRACTED = "MISSING FROM EXTRACTION"
NOT_GOLD = "MISSING FROM MY GOLD"

ap = argparse.ArgumentParser()
ap.add_argument("review")
ap.add_argument("--gold", required=True)
ap.add_argument("--aliases", default="aliases.csv")
ap.add_argument("--out", default="gold_ingredients_round2.xlsx")
ap.add_argument("--log", default="gold_changes_round2.xlsx")
a = ap.parse_args()
aliases = load_aliases(a.aliases)

def same(raw, target):
    b = normalise_base(raw)
    return b == target or aliases.get(b, b) == aliases.get(target, target)

# --- read the review file ---
ws = load_workbook(a.review, data_only=True)["review"]
data = list(ws.iter_rows(values_only=True))
h = {str(n): i for i, n in enumerate(data[0])}
fixes = defaultdict(list)
for n, r in enumerate(data[1:], start=2):
    if r[0] and r[h["your_verdict"]] == "MY_GOLD_ERROR":
        side = str(r[h["side"]])
        fixes[str(r[0]).strip()].append({
            "review_row": n, "title": r[h["recipe_name"]] or "", "ingredient": str(r[h["ingredient"]]),
            "action": "REMOVE" if side.startswith(NOT_EXTRACTED) else "ADD"})
print(f"{sum(len(v) for v in fixes.values())} MY_GOLD_ERROR rows in {len(fixes)} videos")

# --- open a copy of the gold sheet ---
wb = load_workbook(a.gold)
gws = wb.active
head = [str(c.value or "").strip().lower().replace(" ", "").replace("_", "") for c in gws[1]]
def col(names):
    for nme in names:
        if nme in head:
            return head.index(nme) + 1
    raise SystemExit(f"Cannot find a column like {names} in the gold sheet header")
cid, cg = col(["tiktokvideoid", "videoid", "id"]), col(["goldingredient", "goldingredients"])
rowof = {}
for r in range(2, gws.max_row + 1):
    v = gws.cell(r, cid).value
    if v not in (None, ""):
        rowof[str(int(v)) if isinstance(v, float) else str(v).strip()] = r

log = []
for vid, fl in fixes.items():
    if vid not in rowof:
        for f in fl:
            log.append([None, vid, f["title"], f["action"], f["ingredient"], f["review_row"],
                        "VIDEO NOT FOUND IN GOLD SHEET - fix by hand", "", ""])
        continue
    r = rowof[vid]
    before = str(gws.cell(r, cg).value or "")
    items = [x.strip() for x in re.split(r"[,;\n]", before) if x.strip()]
    for f in [x for x in fl if x["action"] == "REMOVE"]:        # removals first
        hit = [i for i in items if same(i, f["ingredient"])]
        if hit:
            items = [i for i in items if i not in hit]
            res = f"removed '{', '.join(hit)}'"
        else:
            res = "NOT FOUND in the cell - fix by hand"
        log.append([r, vid, f["title"], "REMOVE", f["ingredient"], f["review_row"], res, before, None])
    for f in [x for x in fl if x["action"] == "ADD"]:
        if any(same(i, f["ingredient"]) for i in items):
            res = "already present - nothing added"
        else:
            items.append(f["ingredient"]); res = "added"
        log.append([r, vid, f["title"], "ADD", f["ingredient"], f["review_row"], res, before, None])
    after = ", ".join(items)
    gws.cell(r, cg).value = after
    for row in log:
        if row[1] == vid:
            row[8] = after
    gws.cell(r, cid).number_format = "@"
wb.save(a.out)

# --- change log ---
lw = Workbook(); l = lw.active; l.title = "changes"
l.append(["gold_excel_row", "tiktokVideoId", "recipe_name", "action", "ingredient",
          "review_excel_row", "result", "cell_before", "cell_after"])
for c in l[1]:
    c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
for row in log:
    l.append(row)
for r in l.iter_rows(min_row=2, min_col=2, max_col=2):
    r[0].number_format = "@"
for c, w in zip("ABCDEFGHI", [14, 22, 28, 10, 24, 16, 42, 60, 60]):
    l.column_dimensions[c].width = w
l.freeze_panes = "A2"
lw.save(a.log)

ok = [x for x in log if x[6].startswith(("added", "removed"))]
skip = [x for x in log if x[6].startswith("already")]
bad = [x for x in log if "fix by hand" in x[6]]
print(f"applied {len(ok)} | already fine {len(skip)} | NEED HAND FIX {len(bad)}")
for x in bad:
    print(f"  hand fix: video {x[1]} ({x[2]}): {x[3]} '{x[4]}' -> {x[6]}")
print(f"\nwrote {a.out} and {a.log}. Your original sheet was not changed.")
