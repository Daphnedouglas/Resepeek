import sys
sys.stdout.reconfigure(encoding="utf-8")

lines = open("sbert_sample.txt", encoding="utf-8").read().splitlines()[1:]  # skip seed line

with open("gold_steps.txt", "w", encoding="utf-8") as f:
    f.write("# Gold steps: write from the VIDEO ONLY. One action per line, in video order, in Bahasa Melayu.\n")
    f.write("# Put ? at the end of a step you are unsure about. Add or delete numbered lines as needed.\n\n")
    for ln in lines:
        creator, row, vid, title = ln.split("|")
        f.write(f"### {vid} | {creator} | row {row} | {title}\n")
        for i in range(1, 9):
            f.write(f"{i}. \n")
        f.write("\n")
print("gold_steps.txt created with", len(lines), "videos")