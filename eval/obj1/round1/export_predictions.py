"""
Step 1 - export stored ResePeek recipes from MongoDB.

Writes:
  predictions.json      {tiktokVideoId: [ingredient names]}   (read by f1_eval.py)
  video_list.csv        id + recipe title (used by f1_eval.py)
  steps_text.json       ResePeek step texts (used as evidence in the review file)
  gold_ingredients.csv  blank template: one row per video, you add/fill rows

Run:  pip install pymongo
      set MONGODB_URI=...            (same URI the backend uses)
      python export_predictions.py --ids-file ids.txt   (ids.txt optional, one tiktokVideoId per line)

Field names (tiktokVideoId, ingredients[].name) are confirmed against a real document.
Still assumed: database = RecipeRadarDB, collection = recipes (the script lists the real
collection names if 'recipes' is wrong).
"""
import argparse, csv, json, os
from pymongo import MongoClient

ap = argparse.ArgumentParser()
ap.add_argument("--db", default="RecipeRadarDB")
ap.add_argument("--collection", default="recipes")
ap.add_argument("--id-field", default="tiktokVideoId")
ap.add_argument("--ingredient-field", default="ingredients")
ap.add_argument("--name-keys", default="name,item,ingredient")
ap.add_argument("--ids-file", default=None, help="only export these video ids")
ap.add_argument("--out", default=".")
a = ap.parse_args()

name_keys = a.name_keys.split(",")

def to_name(x):
    if isinstance(x, str):
        return x
    if isinstance(x, dict):
        for k in name_keys:
            if x.get(k):
                return str(x[k])
    return ""

wanted = None
if a.ids_file:
    wanted = {l.strip() for l in open(a.ids_file, encoding="utf-8") if l.strip()}

client = MongoClient(os.environ["MONGODB_URI"])
col = client[a.db][a.collection]
if col.estimated_document_count() == 0:
    print(f"Collection '{a.collection}' is empty or does not exist. Collections in {a.db}:",
          client[a.db].list_collection_names())
    raise SystemExit("Re-run with --collection <the right name>")
preds, titles, steps = {}, {}, {}
for doc in col.find({}):
    vid = str(doc.get(a.id_field, ""))
    if not vid or (wanted and vid not in wanted):
        continue
    items = doc.get(a.ingredient_field) or []
    preds[vid] = [n for n in (to_name(i) for i in items) if n.strip()]
    titles[vid] = doc.get("title") or doc.get("name") or ""
    steps[vid] = [str(st.get("description", "")) for st in (doc.get("steps") or []) if isinstance(st, dict)]

os.makedirs(a.out, exist_ok=True)
json.dump(preds, open(os.path.join(a.out, "predictions.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
json.dump(steps, open(os.path.join(a.out, "steps_text.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
with open(os.path.join(a.out, "video_list.csv"), "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f); w.writerow(["tiktokVideoId", "title"])
    for v in sorted(preds): w.writerow([v, titles[v]])
gold_path = os.path.join(a.out, "gold_ingredients.csv")
if os.path.exists(gold_path):
    print("gold_ingredients.csv already exists - NOT overwritten")
else:
    with open(gold_path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["tiktokVideoId", "gold_ingredient"])
        for v in sorted(preds): w.writerow([v, ""])
print(f"exported {len(preds)} recipes")
