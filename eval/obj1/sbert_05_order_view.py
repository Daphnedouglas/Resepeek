"""
Step 4b helper: print gold and extracted steps side by side (as two numbered lists) for the videos
whose order rho was below 0.75 (rows 7, 20, 28, 42). Run in the obj1 folder. Read-only.
"""
import json, sys
from sbert_03_score import load_gold
sys.stdout.reconfigure(encoding="utf-8")

ROWS = {"7", "20", "28", "42"}
gold, meta = load_gold()
steps = json.load(open("steps_text.json", encoding="utf-8"))

with open("order_check.txt", "w", encoding="utf-8") as f:
    for v in gold:
        if meta[v]["row"] in ROWS:
            f.write(f"### row {meta[v]['row']} | {meta[v]['creator']} | {meta[v]['title']} | {v}\n")
            f.write("GOLD (video order)\n")
            for i, s in enumerate(gold[v], 1):
                f.write(f"  G{i}. {s}\n")
            f.write("EXTRACTED (stored order)\n")
            for i, s in enumerate(steps[v], 1):
                f.write(f"  E{i}. {s}\n")
            f.write("\n")
print(open("order_check.txt", encoding="utf-8").read())
