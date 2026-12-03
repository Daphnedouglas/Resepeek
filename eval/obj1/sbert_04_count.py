"""
Step 4 helper: count the verdicts typed in sbert_poc.xlsx (sheet 'review') and list the gold fixes.
Run in C:\\Users\\user\\Desktop\\FYP\\eval\\obj1 after the review. Read-only: it changes nothing.
"""
import sys
from collections import Counter, defaultdict
from openpyxl import load_workbook
sys.stdout.reconfigure(encoding="utf-8")

H = ["video_id", "creator", "row", "title", "side", "step_no", "step_text", "best", "sim", "tau", "verdict", "note"]
ws = load_workbook("sbert_poc.xlsx")["review"]
data = [dict(zip(H, r)) for r in ws.iter_rows(min_row=2, values_only=True) if r[0]]
blank = [d for d in data if not d["verdict"]]
print(f"review rows = {len(data)} | verdict still blank = {len(blank)}")
for d in blank:
    print(f"   blank: row {d['row']} {d['side']} step {d['step_no']}")

for side in ("gold -> extracted", "extracted -> gold"):
    c = Counter(d["verdict"] for d in data if d["side"] == side and d["verdict"])
    print(f"\n{side}: {sum(c.values())} rows")
    for k, v in c.most_common():
        print(f"   {k:<34}{v}")

print("\nVerdicts by creator (all rows):")
by = defaultdict(Counter)
for d in data:
    if d["verdict"]:
        by[d["creator"]][d["verdict"]] += 1
for g, c in by.items():
    print(f"   {g:<14} " + " | ".join(f"{k}: {v}" for k, v in c.most_common()))

print("\nGOLD CORRECTIONS NEEDED (verdict = Gold error):")
for d in data:
    if d["verdict"] == "Gold error":
        kind = "gold step is wrong -> correct it" if d["side"] == "gold -> extracted" \
               else "gold omitted this step -> add it"
        print(f"   row {d['row']} {d['title']} | {kind}\n      step {d['step_no']}: {d['step_text']}\n      note: {d['note']}")

print("\nEXTRACTION FAULTS (verdict = Extraction wrong or invented, for the Results examples):")
for d in data:
    if d["verdict"] == "Extraction wrong or invented":
        print(f"   row {d['row']} {d['title']} | {d['side']} step {d['step_no']}: {d['step_text']}\n      note: {d['note']}")

print("\nEXTRACTION OMISSIONS (verdict = Extraction omission):")
for d in data:
    if d["verdict"] == "Extraction omission":
        print(f"   row {d['row']} {d['title']} | gold step {d['step_no']}: {d['step_text']}\n      note: {d['note']}")