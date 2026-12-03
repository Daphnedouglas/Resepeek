"""
Objective 1(a) - ingredient-extraction F1, with an audit list of every disagreement.

Inputs (same folder by default)
  gold file          .xlsx or .csv, columns like Video_ID + gold_ingredients (comma-separated per video)
  predictions.json   {id: [ingredient names]}   from export_predictions.py
  video_list.csv     id + recipe title          from export_predictions.py   (optional)
  steps_text.json    ResePeek step texts        from export_predictions.py   (optional)
  aliases.csv        alias,canonical            your own equivalences        (optional)

Outputs
  per_video_f1.csv, f1_summary.json, review_disagreements.xlsx   (add --tag round1 to keep each round)

Scoring levels (after the same normalisation on both sides)
  token_strict   bag-of-tokens, closest to Pitsilou et al. (2024) strict F1  -> compare with 79.21%
  entity_partial one-to-one entity match; token-containment counts as a hit   -> compare with 86.4% (F1*)
  entity_exact   whole ingredient must match                                  -> strictest
BM/English equivalents (DEFAULT_ALIASES below + your aliases.csv) are treated as the same ingredient.
The summary reports how many exact matches were rescued by that, so you can disclose it.
"""
import argparse, csv, difflib, json, os, random, re, statistics
from collections import Counter, defaultdict

UNITS_MULTI = [r"sudu\s+(besar|teh|makan|kecil)", r"cawan\s+(besar|kecil)"]
UNITS = {"sudu", "cawan", "gelas", "biji", "ulas", "batang", "helai", "keping", "ketul", "genggam",
         "secubit", "cubit", "bungkus", "paket", "tin", "gram", "kg", "ml", "tbsp", "tsp", "cup",
         "cups", "pcs", "bilah", "tangkai", "kuntum", "sikat", "liter", "litre"}
# "besar"/"kecil" are NOT removed on their own: "bawang besar" means onion.
FILLER = {"secukup", "secukupnya", "sedikit", "rasa", "dan", "yang", "dengan", "atau"}

# STARTING LIST ONLY - check it. Whole-ingredient equivalents -> one canonical form (BM).
DEFAULT_ALIASES = {
    "garlic": "bawang putih", "shallot": "bawang merah", "shallots": "bawang merah",
    "onion": "bawang besar", "onions": "bawang besar", "bawang holland": "bawang besar",
    "ginger": "halia", "chilli": "cili", "chili": "cili", "chillies": "cili", "chilies": "cili",
    "red chilli": "cili merah", "bird eye chilli": "cili padi", "lime": "limau nipis",
    "egg": "telur", "eggs": "telur", "chicken": "ayam", "milk": "susu", "fresh milk": "susu segar",
    "condensed milk": "susu pekat", "evaporated milk": "susu cair", "coconut milk": "santan",
    "sugar": "gula", "salt": "garam", "water": "air", "flour": "tepung",
    "plain flour": "tepung gandum", "all purpose flour": "tepung gandum", "wheat flour": "tepung gandum",
    "corn flour": "tepung jagung", "cornflour": "tepung jagung", "rice flour": "tepung beras",
    "butter": "mentega", "cooking oil": "minyak masak", "oil": "minyak",
    "oyster sauce": "sos tiram", "fish sauce": "sos ikan", "tomato sauce": "sos tomato",
    "chilli sauce": "sos cili", "chili sauce": "sos cili", "black pepper": "lada hitam",
    "white pepper": "lada putih", "carrot": "lobak merah", "potato": "kentang",
    "cucumber": "timun", "cheese": "keju", "mozzarella": "mozarella",
    "mozzarella cheese": "mozarella cheese", "cooking cream": "krim masak",
    "egg yolk": "kuning telur", "egg white": "putih telur", "vanilla essence": "esen vanilla",
}

def normalise_base(text):
    t = re.sub(r"\(.*?\)", " ", str(text).lower())
    for p in UNITS_MULTI:
        t = re.sub(p, " ", t)
    toks = [w for w in re.findall(r"[^\W\d_]+", t)          # letters only: digits drop out
            if len(w) > 1 and w not in UNITS and w not in FILLER]
    return " ".join(toks)

def load_aliases(path):
    """Every alias pair means 'same ingredient'. Pairs are merged into groups, so chains and
    two-way pairs (perasa <-> serbuk perasa) cannot cancel each other out."""
    pairs = [(normalise_base(k), normalise_base(v)) for k, v in DEFAULT_ALIASES.items()]
    if path and os.path.exists(path):
        for r in csv.DictReader(open(path, encoding="utf-8-sig")):
            if r.get("alias") and r.get("canonical"):
                pairs.append((normalise_base(r["alias"]), normalise_base(r["canonical"])))
    parent = {}
    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for a_, b_ in pairs:
        if a_ and b_:
            parent[find(a_)] = find(b_)
    groups = defaultdict(list)
    for x in list(parent):
        groups[find(x)].append(x)
    out = {}
    for members in groups.values():
        rep = min(members, key=lambda m: (len(m), m))
        for m in members:
            if m != rep:
                out[m] = rep
    return out

def clean_list(items, aliases):
    seen, out = set(), []
    for i in items:
        n = normalise_base(i)
        n = aliases.get(n, n)
        if n and n not in seen:
            seen.add(n); out.append(n)
    return out

def read_gold(path):
    """Reads .csv or .xlsx. Accepts headers like tiktokVideoId / Video_ID and gold_ingredient(s)."""
    if path.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        data = list(load_workbook(path, read_only=True, data_only=True).active.iter_rows(values_only=True))
    else:
        data = list(csv.reader(open(path, encoding="utf-8-sig")))
    header = [str(h or "").strip() for h in data[0]]
    low = [h.lower().replace(" ", "").replace("_", "") for h in header]
    def col(names):
        for n in names:
            if n in low:
                return low.index(n)
        raise SystemExit(f"Cannot find a column like {names} in header {header}")
    ci = col(["tiktokvideoid", "videoid", "id"])
    cg = col(["goldingredient", "goldingredients"])
    out = []
    for r in data[1:]:
        if len(r) <= max(ci, cg) or r[ci] in (None, ""):
            continue
        vid = r[ci]
        if isinstance(vid, float):
            print("WARNING: video id stored as a number (last digits may be wrong). Format column A as Text:", vid)
            vid = int(vid)
        out.append((str(vid).strip(), str(r[cg] or "")))
    return out

def prf(tp, fp, fn):
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    return p, r, (2 * p * r / (p + r) if p + r else 0.0)

def exact(P, G):
    tp = len(set(P) & set(G))
    return tp, len(P) - tp, len(G) - tp

def partial(P, G):
    hits_exact = set(P) & set(G)
    P2 = [p for p in P if p not in hits_exact]
    G2 = [g for g in G if g not in hits_exact]
    cands = []
    for i, p in enumerate(P2):
        for j, g in enumerate(G2):
            a_, b_ = set(p.split()), set(g.split())
            if a_ <= b_ or b_ <= a_:
                cands.append((len(a_ & b_) / len(a_ | b_), i, j))
    used_p, used_g, hits = set(), set(), 0
    for _, i, j in sorted(cands, reverse=True):
        if i not in used_p and j not in used_g:
            used_p.add(i); used_g.add(j); hits += 1
    tp = len(hits_exact) + hits
    return tp, len(P) - tp, len(G) - tp

def token_strict(P, G):
    cp = Counter(t for e in P for t in e.split())
    cg = Counter(t for e in G for t in e.split())
    tp = sum((cp & cg).values())
    return tp, sum(cp.values()) - tp, sum(cg.values()) - tp

LEVELS = {"token_strict": token_strict, "entity_partial": partial, "entity_exact": exact}

def hint(item, others):
    """Closest item on the other side + why it might be the same thing."""
    ti = set(item.split())
    for o in others:
        to = set(o.split())
        if ti <= to or to <= ti:
            return o, "ONE SIDE MORE SPECIFIC"
    m = difflib.get_close_matches(item, others, n=1, cutoff=0.8)
    if m:
        return m[0], "SPELLING?"
    return "", "NO SIMILAR ITEM ON OTHER SIDE"

def evidence(item, step_texts):
    it = set(item.split())
    for s in step_texts:
        if it and it <= set(normalise_base(s).split()):
            return s[:140]
    return ""

SIDE_NOT_EXTRACTED = "MISSING FROM EXTRACTION (in my gold only)"
SIDE_NOT_GOLD = "MISSING FROM MY GOLD (ResePeek only)"
VERDICTS = ["EXTRACTION_ERROR", "MY_GOLD_ERROR", "SPELLING", "TRANSLATION", "UNSURE"]
REVIEW_HEADERS = ["tiktokVideoId", "recipe_name", "side", "ingredient", "similar_on_other_side",
                  "auto_hint", "found_in_ResePeek_steps", "your_verdict", "your_note"]

def write_review(path, rows):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); ws = wb.active; ws.title = "review"
    ws.append(REVIEW_HEADERS)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
    for r in rows:
        ws.append([r[h] if h in r else "" for h in REVIEW_HEADERS])
    for row in ws.iter_rows(min_row=2, max_col=1):
        row[0].number_format = "@"
    for col, w in zip("ABCDEFGHI", [22, 26, 38, 24, 24, 28, 50, 20, 30]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A2"
    if rows:
        dv = DataValidation(type="list", formula1='"' + ",".join(VERDICTS) + '"', allow_blank=True)
        ws.add_data_validation(dv); dv.add(f"H2:H{len(rows) + 1}")
    lg = wb.create_sheet("legend")
    for line in [
        ["your_verdict", "Meaning"],
        ["EXTRACTION_ERROR", "ResePeek is wrong: it missed this ingredient, or it added/misheard one the creator did not say. My gold is right."],
        ["MY_GOLD_ERROR", "My sheet is wrong: I forgot it, or wrote it wrongly. ResePeek is right. -> fix my gold sheet."],
        ["SPELLING", "Same ingredient, spelled differently on the two sides."],
        ["TRANSLATION", "Same ingredient, Bahasa Melayu on one side and English (or another wording) on the other."],
        ["UNSURE", "Cannot tell after listening. Report these separately."],
        [],
        ["side", "Only tells you WHERE the ingredient is absent. Only the video can tell you who is wrong, so listen and decide."],
        ["found_in_ResePeek_steps", "A ResePeek step that mentions this ingredient (evidence only)."]]:
        lg.append(line)
    lg.column_dimensions["A"].width = 26; lg.column_dimensions["B"].width = 120
    wb.save(path)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", required=True)
    ap.add_argument("--pred", default="predictions.json")
    ap.add_argument("--aliases", default="aliases.csv")
    ap.add_argument("--titles", default="video_list.csv")
    ap.add_argument("--steps", default="steps_text.json")
    ap.add_argument("--out", default=".")
    ap.add_argument("--tag", default="", help="e.g. round1 / round2: keeps each round's files")
    a = ap.parse_args()
    sfx = f"_{a.tag}" if a.tag else ""

    aliases = load_aliases(a.aliases)
    gold = defaultdict(list)
    for vid, cell in read_gold(a.gold):
        for item in re.split(r"[,;\n]", cell):          # one cell may hold many ingredients
            if item.strip():
                gold[vid].append(item)
    pred = json.load(open(a.pred, encoding="utf-8"))
    titles = {}
    if os.path.exists(a.titles):
        titles = {r["tiktokVideoId"]: r["title"] for r in csv.DictReader(open(a.titles, encoding="utf-8-sig"))}
    steps = json.load(open(a.steps, encoding="utf-8")) if os.path.exists(a.steps) else {}

    ids = sorted(v for v in gold if v in pred)
    for v in sorted(set(gold) - set(pred)): print("WARNING gold but no stored recipe:", v)
    for v in sorted(set(pred) - set(gold)): print("note: stored recipe not annotated yet:", v)
    if not ids:
        raise SystemExit("No video has both gold and prediction.")

    counts = {lv: {} for lv in LEVELS}
    rows, review = [], []
    rescued = 0
    n_gold = n_pred = 0
    for v in ids:
        G, P = clean_list(gold[v], aliases), clean_list(pred[v], aliases)
        Gb, Pb = clean_list(gold[v], {}), clean_list(pred[v], {})
        rescued += exact(P, G)[0] - exact(Pb, Gb)[0]
        n_gold += len(G); n_pred += len(P)
        row = {"tiktokVideoId": v, "recipe_name": titles.get(v, ""), "n_gold": len(G), "n_pred": len(P),
               "missing_from_extraction": "; ".join(sorted(set(G) - set(P))),
               "missing_from_my_gold": "; ".join(sorted(set(P) - set(G)))}
        for lv, fn_ in LEVELS.items():
            tp, fp, fn = fn_(P, G)
            counts[lv][v] = (tp, fp, fn)
            p, r, f = prf(tp, fp, fn)
            row[f"{lv}_P"], row[f"{lv}_R"], row[f"{lv}_F1"] = round(p, 4), round(r, 4), round(f, 4)
        rows.append(row)
        st = steps.get(v, [])
        for side, items, others in [(SIDE_NOT_EXTRACTED, [g for g in G if g not in P], P),
                                    (SIDE_NOT_GOLD, [p for p in P if p not in G], G)]:
            for it in items:
                sim, why = hint(it, others)
                review.append({"tiktokVideoId": v, "recipe_name": titles.get(v, ""), "side": side,
                               "ingredient": it, "similar_on_other_side": sim, "auto_hint": why,
                               "found_in_ResePeek_steps": evidence(it, st)})

    with open(f"{a.out}/per_video_f1{sfx}.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    write_review(f"{a.out}/review_disagreements{sfx}.xlsx", review)

    rnd = random.Random(42)
    summary = {"n_videos": len(ids), "n_gold_entities": n_gold, "n_pred_entities": n_pred,
               "n_disagreements_to_review": len(review),
               "exact_matches_rescued_by_alias_or_translation": rescued}
    for lv in LEVELS:
        c = counts[lv]
        def micro(sample):
            return prf(sum(c[v][0] for v in sample), sum(c[v][1] for v in sample),
                       sum(c[v][2] for v in sample))
        p, r, f = micro(ids)
        boots = sorted(micro([rnd.choice(ids) for _ in ids])[2] for _ in range(2000))
        summary[lv] = {"micro_P": round(p, 4), "micro_R": round(r, 4), "micro_F1": round(f, 4),
                       "macro_F1": round(statistics.mean(prf(*c[v])[2] for v in ids), 4),
                       "micro_F1_CI95": [round(boots[49], 4), round(boots[1949], 4)]}
    summary["reference"] = {"Pitsilou_2024_zero_shot_strict_F1": 0.7921,
                            "Pitsilou_2024_partial_F1star_best": 0.864,
                            "InstaFoodRoBERTa_ner": 0.8345, "SciFoodNER_BioBERT": 0.9614}
    json.dump(summary, open(f"{a.out}/f1_summary{sfx}.json", "w", encoding="utf-8"), indent=2)

    print(f"\nn = {len(ids)} videos | gold entities {n_gold} | extracted entities {n_pred}")
    print(f"{'level':16}{'microP':>8}{'microR':>8}{'microF1':>9}{'macroF1':>9}   95% CI")
    for lv in LEVELS:
        s = summary[lv]
        print(f"{lv:16}{s['micro_P']:8.3f}{s['micro_R']:8.3f}{s['micro_F1']:9.3f}{s['macro_F1']:9.3f}   {s['micro_F1_CI95']}")
    print(f"\nExact matches rescued by BM/English aliases: {rescued}")
    print(f"Disagreements to review: {len(review)}  -> review_disagreements{sfx}.xlsx")

if __name__ == "__main__":
    main()
