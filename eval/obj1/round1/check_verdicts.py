"""
Run BEFORE verdict_summary.py:
  py -3 check_verdicts.py review_disagreements_round1.xlsx
Finds blank verdicts, pairs of rows that disagree with each other, and the same ingredient/pair
that got different verdicts in different videos. It changes nothing.
"""
import sys
from collections import defaultdict
from openpyxl import load_workbook

path = sys.argv[1]
ws = load_workbook(path, data_only=True)["review"]
data = list(ws.iter_rows(values_only=True))
h = {str(n): i for i, n in enumerate(data[0])}
rows = []
for n, r in enumerate(data[1:], start=2):
    if r[0]:
        d = {k: (r[i] if r[i] is not None else "") for k, i in h.items()}
        d["excel_row"] = n
        rows.append(d)

blank = [r for r in rows if not r["your_verdict"]]
print(f"{len(rows)} rows | {len(blank)} without verdict | "
      f"{sum(r['your_verdict'] == 'UNSURE' for r in rows)} marked UNSURE")
for r in blank[:30]:
    print(f"  blank verdict: Excel row {r['excel_row']} ({r['recipe_name']}: {r['ingredient']})")

print("\n1) The two rows of the same pair have DIFFERENT verdicts (usually one of them is a mistake):")
idx = {(r["tiktokVideoId"], r["ingredient"], r["side"][:12]): r for r in rows}
seen, found = set(), 0
for r in rows:
    if not r["similar_on_other_side"] or not r["your_verdict"]:
        continue
    other_side = "MISSING FROM" + (" MY GOLD" if "EXTRACTION" in r["side"] else " EXTRACTION")
    o = next((x for x in rows if x["tiktokVideoId"] == r["tiktokVideoId"]
              and x["ingredient"] == r["similar_on_other_side"]
              and x["side"].startswith(other_side) and x["similar_on_other_side"] == r["ingredient"]), None)
    if o and o["your_verdict"] and o["your_verdict"] != r["your_verdict"]:
        key = tuple(sorted([r["excel_row"], o["excel_row"]]))
        if key not in seen:
            seen.add(key); found += 1
            print(f"  rows {key[0]} & {key[1]} | {r['recipe_name']} | '{r['ingredient']}' = {r['your_verdict']}"
                  f"  vs  '{o['ingredient']}' = {o['your_verdict']}")
if not found:
    print("  none")

print("\n2) The same pair of words got DIFFERENT verdicts in different videos (may be fine, but check):")
groups = defaultdict(list)
for r in rows:
    if r["your_verdict"] and r["similar_on_other_side"]:
        groups[tuple(sorted([r["ingredient"], r["similar_on_other_side"]]))].append(r)
found = 0
for k, rs in groups.items():
    vs = {r["your_verdict"] for r in rs}
    if len(vs) > 1:
        found += 1
        detail = "; ".join(f"row {r['excel_row']}={r['your_verdict']}" for r in rs)
        print(f"  '{k[0]}' / '{k[1]}': {detail}")
if not found:
    print("  none")

print("\n3) The same ingredient on the same side with different verdicts (e.g. 'telur' sometimes MY_GOLD_ERROR, sometimes EXTRACTION_ERROR):")
g3 = defaultdict(list)
for r in rows:
    if r["your_verdict"] and not r["similar_on_other_side"]:
        g3[(r["side"][:25], r["ingredient"])].append(r)
found = 0
for (side, ing), rs in g3.items():
    vs = {r["your_verdict"] for r in rs}
    if len(vs) > 1:
        found += 1
        print(f"  {ing} ({side}): " + "; ".join(f"row {r['excel_row']}={r['your_verdict']}" for r in rs))
if not found:
    print("  none")
