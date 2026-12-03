"""
After you fill the `your_match` column in manual_aliases_to_fill.xlsx:
  py -3 apply_manual_aliases.py
Adds those pairs to aliases.csv (existing lines are kept). Safe to run more than once.
"""
import csv, os, sys
from openpyxl import load_workbook

sheet = sys.argv[1] if len(sys.argv) > 1 else "manual_aliases_to_fill.xlsx"
alias_path = sys.argv[2] if len(sys.argv) > 2 else "aliases.csv"
ws = load_workbook(sheet, data_only=True)["fill"]
data = list(ws.iter_rows(values_only=True))
new, skipped, off_list = {}, 0, []
for r in data[1:]:
    vid, title, side, ing, options, match = (list(r) + [None] * 6)[:6]
    if not ing:
        continue
    if not match or not str(match).strip():
        skipped += 1
        continue
    match = str(match).strip()
    if side == "GOLD side":
        new[match] = str(ing)            # ResePeek wording -> gold wording
        if options and match not in [o.strip() for o in str(options).split("|")]:
            off_list.append((title, ing, match))
    else:
        new[str(ing)] = match
existing = {}
if os.path.exists(alias_path):
    existing = {x["alias"]: x["canonical"] for x in csv.DictReader(open(alias_path, encoding="utf-8-sig"))}
added = {k: v for k, v in new.items() if existing.get(k) != v}
existing.update(new)
with open(alias_path, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f); w.writerow(["alias", "canonical"])
    for k, v in existing.items():
        w.writerow([k, v])
print(f"added {len(added)} pairs to {alias_path}; {skipped} rows left empty (ignored)")
for k, v in added.items():
    print(f"  {k}  ==  {v}")
for t, i, m in off_list:
    print(f"CHECK spelling of your_match: {t}: '{i}' -> '{m}' is not one of the options")
