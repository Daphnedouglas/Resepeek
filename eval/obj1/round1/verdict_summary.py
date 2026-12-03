"""
After you fill the `your_verdict` column in review_disagreements*.xlsx:
  python verdict_summary.py review_disagreements_round1.xlsx
It (1) counts who was wrong, (2) adds SPELLING/TRANSLATION pairs to aliases.csv automatically.
Then fix the MY_GOLD_ERROR rows in your gold sheet by hand and re-run f1_eval.py with --tag round2.
"""
import csv, json, os, sys
from collections import Counter
from openpyxl import load_workbook

NOT_EXTRACTED = "MISSING FROM EXTRACTION"
NOT_GOLD = "MISSING FROM MY GOLD"


def write_helper(manual, path="manual_aliases_to_fill.xlsx"):
    """Sheet for the rows that could not be paired automatically."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    if not manual:
        return
    if os.path.exists(path):
        print(f"\n{path} already exists - NOT overwritten (so your typing is safe).")
        return
    by_vid = {}
    for r in manual:
        by_vid.setdefault(r["tiktokVideoId"], {"g": [], "e": []})["g" if r["side"].startswith(NOT_EXTRACTED) else "e"].append(r)
    wb = Workbook(); ws = wb.active; ws.title = "fill"
    ws.append(["tiktokVideoId", "recipe_name", "side", "ingredient", "options_from_other_side", "your_match"])
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
    for vid, d in by_vid.items():
        for r in d["g"]:
            ws.append([vid, r["recipe_name"], "GOLD side", r["ingredient"], " | ".join(x["ingredient"] for x in d["e"]), None])
        if not d["g"]:
            for r in d["e"]:
                ws.append([vid, r["recipe_name"], "RESEPEEK side", r["ingredient"], "(none listed - type the word from your gold sheet)", None])
    for row in ws.iter_rows(min_row=2, max_col=1):
        row[0].number_format = "@"
    for col, w in zip("ABCDEF", [22, 28, 16, 28, 60, 30]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A2"
    lg = wb.create_sheet("how_to")
    for line in ["For every row, fill the last column (your_match) with the word on the OTHER side that means the same ingredient.",
                 "GOLD side rows: copy one word from options_from_other_side (what ResePeek wrote).",
                 "RESEPEEK side rows: type the word from your gold sheet.",
                 "If a row is not really a match, leave your_match empty.",
                 "Then run: py -3 apply_manual_aliases.py"]:
        lg.append([line])
    lg.column_dimensions["A"].width = 110
    wb.save(path)
    print(f"\nWrote {path}: {len(ws['A']) - 1} rows to fill. See how_to sheet.")

def main(path, aliases_path="aliases.csv"):
    ws = load_workbook(path, data_only=True)["review"]
    data = list(ws.iter_rows(values_only=True))
    h = {str(n): i for i, n in enumerate(data[0])}
    rows = [{k: (r[i] if r[i] is not None else "") for k, i in h.items()} for r in data[1:] if r[0]]
    done = [r for r in rows if r["your_verdict"]]
    n = len(done)
    print(f"{len(rows)} disagreements, {len(rows) - n} still without a verdict")
    if not n:
        return
    by = Counter(r["your_verdict"] for r in done)
    side_x_verdict = Counter((r["side"].split(" (")[0], r["your_verdict"]) for r in done)
    summary = {
        "n_reviewed": n,
        "verdict_counts": dict(by),
        "verdict_percent": {k: round(100 * v / n, 1) for k, v in by.items()},
        "side_x_verdict": {f"{s} | {v}": c for (s, v), c in side_x_verdict.items()},
        "real_omissions_by_ResePeek": side_x_verdict[(NOT_EXTRACTED, "EXTRACTION_ERROR")],
        "real_wrong_or_invented_by_ResePeek": side_x_verdict[(NOT_GOLD, "EXTRACTION_ERROR")],
        "my_gold_errors": by["MY_GOLD_ERROR"],
        "gold_error_share_percent": round(100 * by["MY_GOLD_ERROR"] / n, 1),
        "spelling_or_translation_differences": by["SPELLING"] + by["TRANSLATION"],
        "unsure": by["UNSURE"],
    }
    json.dump(summary, open(os.path.splitext(path)[0] + "_verdicts.json", "w"), indent=2)
    print(json.dumps(summary, indent=2))

    # aliases: extraction-side wording -> gold-side wording
    new, manual = {}, []
    for r in done:
        if r["your_verdict"] in ("SPELLING", "TRANSLATION"):
            if not r["similar_on_other_side"]:
                manual.append(r)
            elif r["side"].startswith(NOT_GOLD):
                new[r["ingredient"]] = r["similar_on_other_side"]
            else:
                new[r["similar_on_other_side"]] = r["ingredient"]
    # no similar item shown: if a video has exactly one such row on each side, pair them
    left = []
    for vid in {r["tiktokVideoId"] for r in manual}:
        g = [r for r in manual if r["tiktokVideoId"] == vid and r["side"].startswith(NOT_EXTRACTED)]
        e = [r for r in manual if r["tiktokVideoId"] == vid and r["side"].startswith(NOT_GOLD)]
        if len(g) == 1 and len(e) == 1:
            new[e[0]["ingredient"]] = g[0]["ingredient"]
        else:
            left += g + e
    manual = left
    write_helper(manual)
    existing = {}
    if os.path.exists(aliases_path):
        existing = {x["alias"]: x["canonical"] for x in csv.DictReader(open(aliases_path, encoding="utf-8-sig"))}
    added = {k: v for k, v in new.items() if existing.get(k) != v}
    existing.update(new)
    with open(aliases_path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["alias", "canonical"])
        for k, v in existing.items():
            w.writerow([k, v])
    print(f"\nadded {len(added)} alias pairs to {aliases_path}: {added}")
    if manual:
        print(f"\n{len(manual)} rows could not be paired automatically -> fill manual_aliases_to_fill.xlsx")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "aliases.csv")
