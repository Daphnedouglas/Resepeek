"""
diagnose_omissions.py
For every ingredient that ResePeek OMITTED (audit verdict EXTRACTION_ERROR,
"MISSING FROM EXTRACTION"), check whether the ingredient is mentioned in the
stored step text of the same video.

  FULL    = whole name appears in the steps  -> model had the information (easy fix)
  PARTIAL = only part of the name appears    -> check by hand
  ABSENT  = not in the steps either          -> likely speech recognition or skipped (check audio)

Run from the eval\\obj1 folder:  python diagnose_omissions.py
Needs: pandas, openpyxl
"""
import json
import re
import pandas as pd

# ---- CONFIG (edit only if the script cannot find the right columns) ----
REVIEW = "F1_FINAl/review_disagreements_round1.xlsx"
STEPS = "steps_text.json"
VIDEO_COL = None       # e.g. "Video_ID"; None = auto-detect
INGREDIENT_COL = None  # e.g. "Ingredient"; None = auto-detect
# -------------------------------------------------------------------------

df = pd.read_excel(REVIEW, dtype=str).fillna("")
print("Columns found:", list(df.columns))


def col_containing(text):
    """Find the column whose cells contain the given text."""
    for c in df.columns:
        if df[c].str.contains(text, case=False, regex=False).any():
            return c
    raise SystemExit(f"Could not find a column containing '{text}'. Check the sheet.")


def col_by_header(*words):
    for c in df.columns:
        if all(w in c.lower() for w in words):
            return c
    raise SystemExit(f"Could not find a column with {words} in its header. Set it in CONFIG.")


verdict_col = col_containing("EXTRACTION_ERROR")
side_col = col_containing("MISSING FROM EXTRACTION")
video_col = VIDEO_COL or col_by_header("video")
ingr_col = INGREDIENT_COL or col_by_header("ingredient")
print(f"Using: video={video_col!r}, ingredient={ingr_col!r}, verdict={verdict_col!r}, side={side_col!r}\n")

omissions = df[(df[verdict_col].str.strip() == "EXTRACTION_ERROR")
               & (df[side_col].str.contains("MISSING FROM EXTRACTION", case=False))].copy()
print(f"Omission rows found: {len(omissions)} (expected about 60)\n")

steps = json.load(open(STEPS, encoding="utf-8"))


def words(text):
    return re.sub(r"[^a-z0-9 ]", " ", text.lower()).split()


def classify(video, ingredient):
    step_words = words(" ".join(steps.get(video, [])))
    step_text = " ".join(step_words)
    name = words(ingredient)
    if not name:
        return "ABSENT"
    if " ".join(name) in step_text:
        return "FULL"
    if all(w in step_words for w in name):
        return "FULL"
    if any(len(w) >= 4 and w in step_words for w in name):
        return "PARTIAL"
    return "ABSENT"


omissions["cause"] = [classify(v.strip(), i) for v, i in zip(omissions[video_col], omissions[ingr_col])]

counts = omissions["cause"].value_counts()
print("RESULT")
for k in ["FULL", "PARTIAL", "ABSENT"]:
    n = int(counts.get(k, 0))
    print(f"  {k:8s} {n:3d}  ({100 * n / max(len(omissions), 1):.1f}%)")

omissions[[video_col, ingr_col, "cause"]].to_csv("omission_causes.csv", index=False, encoding="utf-8-sig")
print("\nSaved omission_causes.csv\n")

print("ABSENT rows (check these against the audio):")
for _, r in omissions[omissions["cause"] == "ABSENT"].iterrows():
    print(f"  {r[video_col]}  {r[ingr_col]}")
