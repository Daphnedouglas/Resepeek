"""
ResePeek Objective 1 - LLM-as-judge (Tabassum et al., 2025 T-PlanScore style)
Reference-free: the judge sees only the recipe name (goal) + the extracted steps.

Usage (run inside C:\\Users\\user\\Desktop\\FYP\\eval\\obj1):
  pip install openai pandas scipy openpyxl
  set GEMINI_API_KEY=...        (or GROQ_API_KEY=...)
  python judge_llm.py dry                                  # prints one prompt, no API call
  python judge_llm.py run --provider gemini --model <model-id> --runs 3
  python judge_llm.py sanity --provider gemini --model <model-id>   # shuffled / half-deleted steps
  python judge_llm.py human-sheet --judge <main run xlsx|csv> --n 20
  python judge_llm.py compare --judge judge_normal_....xlsx --human human_scores.xlsx
  python judge_llm.py review  --judge judge_normal_....xlsx --human human_scores.xlsx
"""
import argparse, json, os, random, re, sys, time
import pandas as pd

STEPS_FILE = "steps_text.json"
VIDEO_LIST = "video_list.csv"
HUMAN_SCORES = "human_scores.xlsx"
REVIEW_CASES = "review_cases.xlsx"
BASES = {"gemini": "https://generativelanguage.googleapis.com/v1beta/openai/",
         "groq": "https://api.groq.com/openai/v1"}
KEYS = {"gemini": "GEMINI_API_KEY", "groq": "GROQ_API_KEY"}

# Anchors copied from Tabassum et al. (2025), Appendix A (T-PlanScore template).
# The 0-100 score is unchanged; the three JSON fields are an addition so every score can be diagnosed.
PROMPT = """You are my assistant in evaluating the alignment between the overall goal [goal] and the step-by-step instructions [steps].
The steps were extracted automatically from a Bahasa Melayu cooking video. Read them as they are.

[goal]: How to make {goal}?

[steps]:
{steps}

Evaluate how well [goal] aligns with [steps]. Give a score from 0 to 100, according to the following criteria:
100: [steps] perfectly describe the steps for completing [goal].
80: [steps] mostly describe the steps for completing [goal] but with minor discrepancies in the step ordering.
60: [steps] describe the steps for completing [goal], but missed some important steps.
40: [steps] didn't describe steps for completing [goal] as it has discrepancies in step ordering and missed few important steps.
20: [steps] completely failed to describe the steps for completing the [goal] as it has lots of discrepancies in step ordering and missed a lot of important steps.
(Scores between these anchors, and 0, are allowed.)

Judge only from the steps. Do not reward or penalise the writing style or language.
Reply with ONLY a JSON object, no other text:
{{"score": <integer 0-100>,
  "accomplishes_dish": "yes" | "partly" | "no",
  "order_problem": "yes" | "no",
  "order_note": "<which steps are out of order, or empty>",
  "missing_steps": ["<important step missing>", ...],
  "reason": "<max 2 sentences, English>"}}"""

def read_table(path, **kwargs):
    """Load .xlsx/.xlsm with openpyxl, otherwise CSV. Keeps video ids as text."""
    kwargs.setdefault("dtype", {"video_id": str})
    low = path.lower()
    if low.endswith((".xlsx", ".xlsm")):
        return pd.read_excel(path, engine="openpyxl", **kwargs)
    return pd.read_csv(path, encoding="utf-8-sig", **kwargs)

def write_xlsx(path, df, sheet_name="data", text_cols=("video_id",)):
    """Write a real Excel workbook; force listed columns to text (TikTok ids)."""
    out = df.copy()
    for col in text_cols:
        if col in out.columns:
            out[col] = out[col].astype(str)
    with pd.ExcelWriter(path, engine="openpyxl") as writer:
        out.to_excel(writer, index=False, sheet_name=sheet_name)
        ws = writer.sheets[sheet_name]
        for col_name in text_cols:
            if col_name not in out.columns:
                continue
            col_idx = list(out.columns).index(col_name) + 1
            for row in range(2, len(out) + 2):
                ws.cell(row=row, column=col_idx).number_format = "@"
    return path

def load():
    steps = json.load(open(STEPS_FILE, encoding="utf-8"))
    vl = pd.read_csv(VIDEO_LIST, dtype=str)
    cols = {c.lower(): c for c in vl.columns}
    idc = next((cols[c] for c in cols if c in ("video_id", "tiktokvideoid", "id")), None) or \
          next((cols[c] for c in cols if "id" in c), None)
    namec = next((cols[c] for c in cols if any(k in c for k in ("recipe", "title", "name", "dish"))), None)
    if not idc or not namec:
        sys.exit(f"Could not find ID / recipe-name columns in {VIDEO_LIST}. Columns: {list(vl.columns)}\n"
                 "Rename them to Video_ID and Recipe_Name, or edit load().")
    goals = dict(zip(vl[idc].str.strip(), vl[namec].str.strip()))
    missing = [k for k in steps if k not in goals]
    if missing: print("WARNING no recipe name for:", missing)
    return steps, goals

def fmt(steps):  # "1. ...\n2. ..." exactly like the paper's numbered list
    return "\n".join(f"{i}. {s.strip()}" for i, s in enumerate(steps, 1))

def perturb(steps, mode, rng):
    s = list(steps)
    if mode == "shuffle": rng.shuffle(s)
    elif mode == "drop50": s = [x for i, x in enumerate(s) if i % 2 == 0] or s[:1]
    return s

def parse(txt):
    t = re.sub(r"^```(?:json)?|```$", "", txt.strip(), flags=re.M).strip()
    try:
        d = json.loads(t[t.index("{"): t.rindex("}") + 1]); d["score"] = int(d["score"]); return d
    except Exception:
        m = re.search(r'"?score"?\s*[:=]\s*(\d{1,3})', t)
        return {"score": int(m.group(1)) if m else None, "reason": "PARSE_FALLBACK: " + t[:200]}

def judge_one(client, model, goal, steps):
    for attempt in range(4):
        try:
            r = client.chat.completions.create(model=model, temperature=0,
                messages=[{"role": "user", "content": PROMPT.format(goal=goal, steps=fmt(steps))}])
            return parse(r.choices[0].message.content)
        except Exception as e:
            print("  retry", attempt + 1, str(e)[:120]); time.sleep(5 * (attempt + 1))
    return {"score": None, "reason": "API_FAILED"}

def make_client(provider):
    from openai import OpenAI
    key = os.environ.get(KEYS[provider]) or sys.exit(f"Set {KEYS[provider]} first")
    return OpenAI(api_key=key, base_url=BASES[provider])

def cmd_run(a, mode="normal"):
    steps, goals = load(); client = make_client(a.provider); rng = random.Random(42)
    ids = list(steps)[: a.limit] if a.limit else list(steps); rows = []
    for vid in ids:
        st = perturb(steps[vid], mode, rng)
        for run in range(1, a.runs + 1):
            d = judge_one(client, a.model, goals.get(vid, "this dish"), st)
            rows.append({"video_id": str(vid), "goal": goals.get(vid, ""), "n_steps": len(st), "run": run,
                         "score": d.get("score"), "accomplishes_dish": d.get("accomplishes_dish"),
                         "order_problem": d.get("order_problem"), "order_note": d.get("order_note"),
                         "missing_steps": "; ".join(d.get("missing_steps") or []), "reason": d.get("reason")})
            print(vid, run, d.get("score")); time.sleep(a.sleep)
    df = pd.DataFrame(rows)
    out = f"judge_{mode}_{a.provider}_{int(time.time())}.xlsx"
    write_xlsx(out, df, sheet_name="scores")
    per = df.groupby("video_id")["score"].mean()
    print(f"\nSaved {out}\nvideos={len(per)}  mean={per.mean():.1f}  median={per.median():.1f}  "
          f"sd={per.std():.1f}  min={per.min():.0f}  max={per.max():.0f}")
    print("order_problem=yes:", int((df.drop_duplicates('video_id').order_problem == 'yes').sum()),
          "| videos with missing_steps listed:", int((df.drop_duplicates('video_id').missing_steps != '').sum()))
    if a.runs > 1:
        print("run-to-run sd (mean over videos):", round(df.groupby("video_id")["score"].std().mean(), 2))

def cmd_dry(a):
    steps, goals = load(); vid = next(iter(steps))
    print(PROMPT.format(goal=goals.get(vid, "?"), steps=fmt(steps[vid])))

def cmd_human(a):
    """Blind sheet: stratified by judge score (low/mid/high thirds) but shows NO judge scores; rows shuffled."""
    steps, goals = load(); rng = random.Random(7); ids = list(steps)
    if a.judge:
        j = read_table(a.judge).groupby("video_id")["score"].mean().sort_values(kind="stable")
        thirds = [list(g) for g in __import__("numpy").array_split(list(j.index), 3)]
        k = [a.n // 3 + (1 if i < a.n % 3 else 0) for i in range(3)]
        ids = [v for g, kk in zip(thirds, k) for v in rng.sample(g, min(kk, len(g)))]
    else:
        ids = rng.sample(ids, min(a.n, len(ids)))
    rng.shuffle(ids)
    df = pd.DataFrame([{"video_id": str(v), "goal": goals.get(v, ""),
                        "steps": " ".join(f"({i}) {x}" for i, x in enumerate(steps[v], 1)),
                        "human_score": "", "human_note": ""} for v in ids])
    write_xlsx(HUMAN_SCORES, df, sheet_name="scores")
    print(f"Wrote {HUMAN_SCORES} with {len(ids)} videos. Score each 0-100 with the same anchors, from the title + steps text only.")

def cmd_review(a):
    """Step 7 sheet: 5 lowest judge scores + every video where |judge - human| > 10."""
    steps, goals = load()
    d = read_table(a.judge)
    d["video_id"] = d["video_id"].astype(str).str.strip()
    g = d.groupby("video_id").agg(judge_mean=("score", "mean"), order_flag_runs=("order_problem", lambda s: int((s == "yes").sum())))
    g = g.join(d[d.run == 1].set_index("video_id")[["order_note", "missing_steps", "reason"]])
    g["case_type"] = ""
    g.loc[g.nsmallest(5, "judge_mean").index, "case_type"] = "lowest judge score"
    if a.human:
        h = read_table(a.human).dropna(subset=["human_score"])
        h["video_id"] = h["video_id"].astype(str).str.strip()
        h = h.set_index("video_id")
        g = g.join(h[["human_score"] + (["human_note"] if "human_note" in h else [])])
        g["gap"] = g.judge_mean - g.human_score
        for v in g.index[g.gap.abs() > 10]:
            g.at[v, "case_type"] = (g.at[v, "case_type"] + "; " if g.at[v, "case_type"] else "") + "disagreement >10"
    g = g[g.case_type != ""].copy()
    g.insert(0, "goal", [goals.get(v, "") for v in g.index])
    g["steps"] = [" ".join(f"({i}) {x}" for i, x in enumerate(steps[v], 1)) for v in g.index]
    g["your_verdict"] = ""   # fill: pipeline error / judge error / human error / fair score
    out = g.reset_index()
    write_xlsx(REVIEW_CASES, out, sheet_name="cases")
    print(f"Wrote {REVIEW_CASES} with {len(g)} videos. Fill your_verdict for each.")

def cmd_compare(a):
    from scipy.stats import spearmanr
    human_path = a.human or HUMAN_SCORES
    j = read_table(a.judge)
    j["video_id"] = j["video_id"].astype(str).str.strip()
    j = j.groupby("video_id")["score"].mean()
    h = read_table(human_path).dropna(subset=["human_score"])
    h["video_id"] = h["video_id"].astype(str).str.strip()
    h = h.set_index("video_id")["human_score"].astype(float)
    m = pd.concat([j, h], axis=1, join="inner").dropna(); m.columns = ["judge", "human"]
    rho, p = spearmanr(m.judge, m.human)
    gap = abs(m.judge - m.human)
    print(f"n={len(m)}  Spearman rho={rho:.2f} (p={p:.3f})  mean|judge-human|={gap.mean():.1f}  "
          f"within 10 points={int((gap <= 10).sum())}/{len(m)}  judge mean={m.judge.mean():.1f} human mean={m.human.mean():.1f}")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["dry", "run", "sanity", "human-sheet", "compare", "review"])
    ap.add_argument("--provider", default="gemini", choices=BASES); ap.add_argument("--model", default="")
    ap.add_argument("--runs", type=int, default=1); ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--sleep", type=float, default=2.0); ap.add_argument("--n", type=int, default=20); ap.add_argument("--judge"); ap.add_argument("--human")
    a = ap.parse_args()
    if a.cmd in ("run", "sanity") and not a.model: sys.exit("Give --model <model-id>")
    if a.cmd == "run": cmd_run(a)
    elif a.cmd == "sanity":
        for mode in ("shuffle", "drop50"): print(f"\n=== {mode} ==="); cmd_run(a, mode)
    elif a.cmd == "dry": cmd_dry(a)
    elif a.cmd == "human-sheet": cmd_human(a)
    elif a.cmd == "review": cmd_review(a)
    else: cmd_compare(a)
