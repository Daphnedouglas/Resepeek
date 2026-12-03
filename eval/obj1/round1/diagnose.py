"""
Run AFTER f1_eval.py round1, before reviewing anything:
  py -3 diagnose.py --gold gold_ingredients.xlsx
Answers: is the low score caused by wording, by rows pointing at the wrong video, or by real extraction errors?
"""
import argparse, csv, json, os, re
from collections import defaultdict
from f1_eval import read_gold, clean_list, load_aliases, token_strict, prf

ap = argparse.ArgumentParser()
ap.add_argument("--gold", required=True)
ap.add_argument("--pred", default="predictions.json")
ap.add_argument("--aliases", default="aliases.csv")
ap.add_argument("--titles", default="video_list.csv")
a = ap.parse_args()

aliases = load_aliases(a.aliases)
gold = defaultdict(list)
for vid, cell in read_gold(a.gold):
    for it in re.split(r"[,;\n]", cell):
        if it.strip():
            gold[vid].append(it)
pred = json.load(open(a.pred, encoding="utf-8"))
titles = {}
if os.path.exists(a.titles):
    titles = {r["tiktokVideoId"]: r["title"] for r in csv.DictReader(open(a.titles, encoding="utf-8-sig"))}

ids = sorted(v for v in gold if v in pred)
G = {v: clean_list(gold[v], aliases) for v in ids}
P = {v: clean_list(pred[v], aliases) for v in ids}
f1 = lambda p, g: prf(*token_strict(p, g))[2]

own = {v: f1(P[v], G[v]) for v in ids}
buckets = [("0.00 - 0.25", 0, .25), ("0.25 - 0.50", .25, .5), ("0.50 - 0.75", .5, .75), ("0.75 - 1.00", .75, 1.01)]
print("\nHow many videos fall in each score band (token F1 per video):")
for name, lo, hi in buckets:
    print(f"  {name}: {sum(lo <= x < hi for x in own.values())}")

print("\nVideos with a LOW score, and whether your gold row fits ANOTHER video's ResePeek recipe better:")
shown = 0
for v in sorted(ids, key=lambda x: own[x]):
    if own[v] >= 0.3:
        break
    best = max((o for o in ids if o != v), key=lambda o: f1(P[o], G[v]))
    bs = f1(P[best], G[v])
    flag = "  <-- POSSIBLE WRONG ROW: gold fits this other video much better" if bs >= own[v] + 0.3 and bs >= 0.5 else ""
    print(f"\n{v} | {titles.get(v, '')} | own F1 {own[v]:.2f}{flag}")
    print(f"   my gold      : {', '.join(G[v])}")
    print(f"   ResePeek says: {', '.join(P[v])}")
    if flag:
        print(f"   gold fits video {best} ({titles.get(best, '')}) with F1 {bs:.2f}")
    shown += 1
if not shown:
    print("  none below 0.3")
