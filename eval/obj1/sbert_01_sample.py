import csv, json, random, sys
sys.stdout.reconfigure(encoding="utf-8")

SEED = 20261009   # fixed and logged; do NOT change after the first run

GROUPS = {
    "Khairul Aming": [1,2,3,4,5,6,7,9,10,11,12,13,18,19,28,29,30,32,33,43],
    "Che Sayang":    [15,16,17,20,21,22,23,24,27,31,34,36,39,41,42,45,46,47,48,49],
    "Others":        [8,14,25,26,35,37,38,40,44,50],
}
N_DRAW = {"Khairul Aming": 6, "Che Sayang": 6, "Others": 3}

# --- load video list (utf-8-sig removes the hidden BOM in the header)
with open("video_list.csv", encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 50, f"expected 50 rows, found {len(rows)}"

# --- check that every row 1-50 belongs to exactly one group
all_rows = sorted(r for g in GROUPS.values() for r in g)
assert all_rows == list(range(1, 51)), "creator groups do not cover rows 1-50 exactly once"

# --- stratified random draw
rng = random.Random(SEED)
sample = []
for g, nums in GROUPS.items():
    for r in sorted(rng.sample(nums, N_DRAW[g])):
        sample.append((g, r, rows[r-1]["tiktokVideoId"], rows[r-1]["title"]))

# --- save as plain text (no Excel)
with open("sbert_sample.txt", "w", encoding="utf-8") as f:
    f.write(f"seed={SEED}\n")
    for g, r, vid, title in sample:
        f.write(f"{g}|{r}|{vid}|{title}\n")

print(f"seed = {SEED}  |  videos drawn = {len(sample)}")
for g, r, vid, title in sample:
    print(f"{g:<14} row {r:>2}  {vid}  {title}")

# --- check the sample exists in steps_text.json and show its structure
with open("steps_text.json", encoding="utf-8") as f:
    steps = json.load(f)
print("\nsteps_text.json is a", type(steps).__name__, "with", len(steps), "entries")

def find(vid):
    if isinstance(steps, dict):
        return steps.get(vid)
    for it in steps:
        if isinstance(it, dict) and vid in [str(v) for v in it.values()]:
            return it
    return None

missing = [vid for _, _, vid, _ in sample if find(vid) is None]
print("sampled videos missing from steps_text.json:", missing or "none")

first = find(sample[0][2])
print("\nPeek at first sampled video:")
print(json.dumps(first, ensure_ascii=False, indent=1)[:700])