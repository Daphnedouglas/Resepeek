"""
ResePeek Objective 1 - S-BERT cooking step faithfulness (proof of concept)
Step 3: scoring.  Run in C:\\Users\\user\\Desktop\\FYP\\eval\\obj1

Inputs : gold_steps.txt (hand-written gold), steps_text.json (stored extracted steps)
Outputs: console summary, sbert_results.json, sbert_poc.xlsx (sheet "review" + sheet "per_video")

Everything below is fixed BEFORE any score is seen (pre-registered):
  - three configurations (A main, B, C), see CONFIGS
  - window size W = 3 consecutive steps
  - match threshold = 95th percentile of cross-video (negative control) similarities
  - seed = 20261009
"""
import json, re, random, sys
import numpy as np
from scipy.stats import spearmanr

sys.stdout.reconfigure(encoding="utf-8")

SEED = 20261009
W = 3                       # a step may be matched to a window of 1..W consecutive steps
PERCENTILE = 95             # threshold taken from the negative control
MAX_SEQ = 256               # token limit used when embedding (matters only for the whole-text check)

MODELS = {
    "multilingual": "paraphrase-multilingual-mpnet-base-v2",   # verify Malay support on its model card
    "mizrahi_base": "all-distilroberta-v1",                     # base model named in Mizrahi et al. (2025), App. A
}
CONFIGS = [  # (label, model key, remove quantities?)
    ("A (main): multilingual, quantities removed", "multilingual", True),
    ("B: multilingual, raw text",                  "multilingual", False),
    ("C: all-distilroberta-v1, quantities removed", "mizrahi_base", True),
]
MAIN = 0

# ---------------------------------------------------------------- parsing
def load_gold(path="gold_steps.txt"):
    gold, meta, cur = {}, {}, None
    for ln in open(path, encoding="utf-8"):
        ln = ln.rstrip("\n")
        if ln.startswith("###"):
            p = [x.strip() for x in ln[3:].split("|")]
            cur = p[0]
            gold[cur] = []
            meta[cur] = dict(creator=p[1], row=p[2].replace("row", "").strip(), title=p[3])
        elif cur and re.match(r"^\s*\d+\.\s*\S", ln):
            gold[cur].append(re.sub(r"^\s*\d+\.\s*", "", ln).strip())
    return gold, meta

UNITS = {"sudu", "teh", "besar", "kecil", "cawan", "biji", "ulas", "batang", "akar", "ekor",
         "paket", "kotak", "blok", "tin", "minit", "jam", "penutup", "secukup", "rasa",
         "sedikit", "selama", "suhu", "ml", "kg", "darjah"}

def clean(t):
    """Remove quantities, units and punctuation (applied to gold AND extracted steps alike)."""
    t = re.sub(r"\S*\d\S*", " ", t.lower())              # tokens containing digits (1/2, 180C, 350g, 3-4)
    toks = [w for w in re.findall(r"[a-z']+", t) if w not in UNITS and len(w) > 1]
    return " ".join(toks) if toks else t.strip()

# ---------------------------------------------------------------- embeddings
class Embedder:
    def __init__(self, name):
        from sentence_transformers import SentenceTransformer
        self.m = SentenceTransformer(name)
        self.m.max_seq_length = MAX_SEQ
        self.cache = {}
    def __call__(self, texts):
        new = [t for t in set(texts) if t not in self.cache]
        if new:
            vecs = self.m.encode(new, normalize_embeddings=True, show_progress_bar=False, batch_size=64)
            for t, v in zip(new, vecs):
                self.cache[t] = v
        return np.array([self.cache[t] for t in texts])

def windows(items, w=W):
    out = []
    for size in range(1, w + 1):
        for s in range(0, len(items) - size + 1):
            out.append((s, size, " ".join(items[s:s + size])))
    return out

# ---------------------------------------------------------------- scoring one video
def align(emb, G, E):
    """G, E = lists of (possibly cleaned) step texts. Returns similarity vectors and matches."""
    Gs, Es = emb(G), emb(E)
    Gw, Ew = windows(G), windows(E)
    Gwv, Ewv = emb([x[2] for x in Gw]), emb([x[2] for x in Ew])
    cov_m = Gs @ Ewv.T                  # each gold step vs every extracted window
    pre_m = Es @ Gwv.T                  # each extracted step vs every gold window
    cov_i, pre_i = cov_m.argmax(1), pre_m.argmax(1)
    S = Gs @ Es.T                       # strict one-to-one version (windows of size 1 only)
    return dict(cov=cov_m.max(1), pre=pre_m.max(1),
                cov_win=[Ew[i] for i in cov_i], pre_win=[Gw[i] for i in pre_i],
                cov_strict=S.max(1), pre_strict=S.max(0))

def fscore(c, p):
    return 2 * c * p / (c + p) if (c + p) > 0 else 0.0

def order_rho(match_starts):
    if len(match_starts) < 3 or len(set(match_starts)) < 2:
        return float("nan")
    return float(spearmanr(range(len(match_starts)), match_starts).correlation)

def video_scores(emb, G, E):
    a = align(emb, G, E)
    c, p = float(a["cov"].mean()), float(a["pre"].mean())
    cs, ps = float(a["cov_strict"].mean()), float(a["pre_strict"].mean())
    return a, dict(coverage=c, precision=p, F=fscore(c, p),
                   coverage_strict=cs, precision_strict=ps, F_strict=fscore(cs, ps),
                   rho=order_rho([w[0] for w in a["cov_win"]]))

def whole_text_cos(emb, G, E):
    v = emb([" ".join(G), " ".join(E)])
    return float(v[0] @ v[1])

# ---------------------------------------------------------------- main
class Tee:
    def __init__(self, *streams): self.streams = streams
    def write(self, x):
        for st in self.streams: st.write(x)
    def flush(self):
        for st in self.streams: st.flush()

def main(embedder_factory=Embedder):
    sys.stdout = Tee(sys.stdout, open("sbert_console.txt", "w", encoding="utf-8"))   # full console copy
    gold, meta = load_gold()
    steps = json.load(open("steps_text.json", encoding="utf-8"))
    vids = list(gold.keys())
    for v in vids:
        assert v in steps and len(steps[v]) > 0, f"no extracted steps for {v}"
        assert len(gold[v]) > 0, f"no gold steps for {v}"
    print(f"{len(vids)} videos | gold steps = {sum(len(gold[v]) for v in vids)} | "
          f"extracted steps = {sum(len(steps[v]) for v in vids)}\n")

    embedders, results = {}, {}
    for label, mkey, do_clean in CONFIGS:
        if mkey not in embedders:
            print(f"loading {MODELS[mkey]} ...")
            embedders[mkey] = embedder_factory(MODELS[mkey])
        emb = embedders[mkey]
        f = clean if do_clean else (lambda x: x)
        Gc = {v: [f(x) for x in gold[v]] for v in vids}
        Ec = {v: [f(x) for x in steps[v]] for v in vids}

        # --- negative control: gold of video i against extracted steps of video j != i
        neg = []
        for i in vids:
            for j in vids:
                if i == j:
                    continue
                a = align(emb, Gc[i], Ec[j])
                neg += list(a["cov"]) + list(a["pre"])
        tau = float(np.percentile(neg, PERCENTILE))

        # --- real scores
        per, aligns = {}, {}
        for v in vids:
            a, s = video_scores(emb, Gc[v], Ec[v])
            s["gold_matched_pct"] = float((a["cov"] >= tau).mean() * 100)
            s["ext_matched_pct"] = float((a["pre"] >= tau).mean() * 100)
            s["n_gold"], s["n_ext"] = len(gold[v]), len(steps[v])
            per[v], aligns[v] = s, a

        # --- sensitivity (Tabassum-style): original vs shuffled vs half-deleted extracted steps
        sens = {"original": [], "shuffled": [], "half_deleted": []}
        for k, v in enumerate(vids):
            rnd = random.Random(SEED + k)
            E = Ec[v]
            shuf = E[:]; rnd.shuffle(shuf)
            keep = sorted(rnd.sample(range(len(E)), max(1, (len(E) + 1) // 2)))
            variants = {"original": E, "shuffled": shuf, "half_deleted": [E[i] for i in keep]}
            for name, Ev in variants.items():
                _, s = video_scores(emb, Gc[v], Ev)
                sens[name].append((whole_text_cos(emb, Gc[v], Ev), s["F"], s["rho"], s["coverage"], s["precision"]))
        sens_mean = {n: dict(whole_text_cos=float(np.nanmean([x[0] for x in vs])),
                             step_F=float(np.nanmean([x[1] for x in vs])),
                             order_rho=float(np.nanmean([x[2] for x in vs])),
                             coverage=float(np.nanmean([x[3] for x in vs])),
                             precision=float(np.nanmean([x[4] for x in vs])))
                     for n, vs in sens.items()}

        results[label] = dict(model=MODELS[mkey], clean=do_clean, tau=tau,
                              neg_n=len(neg), neg_mean=float(np.mean(neg)),
                              per_video=per, sensitivity=sens_mean)
        results[label]["_aligns"] = aligns          # kept in memory only (not saved)
        results[label]["_Gc"], results[label]["_Ec"] = Gc, Ec

    # ------------------------------------------------------------ console summary
    groups = sorted({m["creator"] for m in meta.values()})
    print("\n================ SUMMARY ================")
    for label, _, _ in CONFIGS:
        r = results[label]; per = r["per_video"]
        mean = lambda key, vs=vids: float(np.nanmean([per[v][key] for v in vs]))
        print(f"\n{label}\n  model = {r['model']} | threshold tau = {r['tau']:.3f} "
              f"(95th pct of {r['neg_n']} cross-video similarities, mean {r['neg_mean']:.3f})")
        print(f"  ALL (n=15)  coverage {mean('coverage'):.3f}  precision {mean('precision'):.3f}  F {mean('F'):.3f}  "
              f"| strict F {mean('F_strict'):.3f} | order rho {mean('rho'):.2f} "
              f"| gold matched {mean('gold_matched_pct'):.0f}% | extracted matched {mean('ext_matched_pct'):.0f}%")
        for g in groups:
            vs = [v for v in vids if meta[v]["creator"] == g]
            print(f"  {g:<14} (n={len(vs)}) coverage {mean('coverage', vs):.3f}  precision {mean('precision', vs):.3f}  "
                  f"F {mean('F', vs):.3f}  gold matched {mean('gold_matched_pct', vs):.0f}%  "
                  f"extracted matched {mean('ext_matched_pct', vs):.0f}%")
        sm = r["sensitivity"]
        print("  sensitivity (mean over videos)      whole-text cos | step F | order rho | coverage | precision")
        for n in ("original", "shuffled", "half_deleted"):
            print(f"    {n:<13}                   {sm[n]['whole_text_cos']:.3f}      | {sm[n]['step_F']:.3f}  | {sm[n]['order_rho']:.2f}      | {sm[n]['coverage']:.3f}    | {sm[n]['precision']:.3f}")

    main_label = CONFIGS[MAIN][0]
    print(f"\nPer video, main configuration {main_label.split(':')[0]}:")
    print(f"{'row':>3} {'creator':<14} {'nG':>3} {'nE':>3} {'cov':>6} {'pre':>6} {'F':>6} {'F_strict':>8} {'rho':>6} {'goldM%':>6} {'extM%':>6}  title")
    for v in vids:
        s = results[main_label]["per_video"][v]
        print(f"{meta[v]['row']:>3} {meta[v]['creator']:<14} {s['n_gold']:>3} {s['n_ext']:>3} {s['coverage']:>6.3f} "
              f"{s['precision']:>6.3f} {s['F']:>6.3f} {s['F_strict']:>8.3f} {s['rho']:>6.2f} "
              f"{s['gold_matched_pct']:>6.0f} {s['ext_matched_pct']:>6.0f}  {meta[v]['title']}")

    # ------------------------------------------------------------ save results (plain JSON)
    save = {l: {k: v for k, v in r.items() if not k.startswith("_")} for l, r in results.items()}
    json.dump(dict(seed=SEED, window=W, percentile=PERCENTILE, models=MODELS, results=save),
              open("sbert_results.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # ------------------------------------------------------------ workbook: review + per_video
    from openpyxl import Workbook
    from openpyxl.worksheet.datavalidation import DataValidation
    from openpyxl.styles import Alignment, Font
    R = results[main_label]; tau = R["tau"]
    wb = Workbook()
    ws = wb.active; ws.title = "review"
    ws.append(["video_id", "creator", "row", "title", "side", "step_no", "step_text", "best_match_on_other_side",
               "similarity", "threshold", "verdict (dropdown)", "note"])
    n_rows = 0
    for v in vids:
        a = R["_aligns"][v]
        for i, sim in enumerate(a["cov"]):                       # gold steps without a match
            if sim < tau:
                s0, size, _ = a["cov_win"][i]
                other = " / ".join(steps[v][s0:s0 + size])
                ws.append([v, meta[v]["creator"], meta[v]["row"], meta[v]["title"], "gold -> extracted",
                           i + 1, gold[v][i], other, round(float(sim), 3), round(tau, 3), "", ""]); n_rows += 1
        for j, sim in enumerate(a["pre"]):                       # extracted steps without a match
            if sim < tau:
                s0, size, _ = a["pre_win"][j]
                other = " / ".join(gold[v][s0:s0 + size])
                ws.append([v, meta[v]["creator"], meta[v]["row"], meta[v]["title"], "extracted -> gold",
                           j + 1, steps[v][j], other, round(float(sim), 3), round(tau, 3), "", ""]); n_rows += 1
    dv = DataValidation(type="list", formula1='"Extraction omission,Extraction wrong or invented,Gold error,Wording or translation only,Merged or split steps,Detail only in ingredient tags,Other"',
                        allow_blank=True)
    ws.add_data_validation(dv)
    if n_rows:
        dv.add(f"K2:K{n_rows + 1}")
    for col, wdt in zip("ABCDEFGHIJKL", [20, 14, 5, 24, 18, 7, 55, 55, 10, 10, 28, 30]):
        ws.column_dimensions[col].width = wdt
    for row in ws.iter_rows(min_row=1):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    for c in ws[1]:
        c.font = Font(bold=True)
    ws.freeze_panes = "A2"

    pv = wb.create_sheet("per_video")
    pv.append(["video_id", "creator", "row", "title", "n_gold", "n_extracted", "coverage", "precision", "F",
               "F_strict", "order_rho", "gold_matched_pct", "extracted_matched_pct"])
    for v in vids:
        s = R["per_video"][v]
        pv.append([v, meta[v]["creator"], meta[v]["row"], meta[v]["title"], s["n_gold"], s["n_ext"],
                   round(s["coverage"], 4), round(s["precision"], 4), round(s["F"], 4), round(s["F_strict"], 4),
                   None if np.isnan(s["rho"]) else round(s["rho"], 3),
                   round(s["gold_matched_pct"], 1), round(s["ext_matched_pct"], 1)])
    pv.column_dimensions["D"].width = 28
    wb.save("sbert_poc.xlsx")
    print(f"\nsaved sbert_results.json and sbert_poc.xlsx  |  rows to review in sheet 'review': {n_rows}")

if __name__ == "__main__":
    main()