const fs = require("fs");
const path =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(path, "utf8").split("\n");
const interesting = [
  "extract/route.ts",
  "tikwm.ts",
  "CookSessionScreen",
  "RecipeScreen",
  "share-intent-bridge",
  "recipe-context",
  "SplashScreen",
  "models/Recipe.ts",
  "app/_layout.tsx",
  "(main)/_layout.tsx",
];
let n = 0;
for (const line of lines) {
  n++;
  if (n > 704) break;
  if (!line.trim()) continue;
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    continue;
  }
  if (obj.role !== "assistant") continue;
  const content = obj.message?.content;
  if (!Array.isArray(content)) continue;
  for (const c of content) {
    if (c.type !== "tool_use") continue;
    const p = c.input?.path || "";
    const name = c.name;
    if (!interesting.some((s) => p.includes(s.replace("\\", "/")) || p.includes(s)))
      continue;
    const kind = name === "Write" ? "WRITE" : name === "StrReplace" ? "PATCH" : name;
    console.log(`${n}: ${kind} ${p}`);
  }
}
console.log("--- after 705 ---");
n = 0;
for (const line of lines) {
  n++;
  if (n < 705) continue;
  if (!line.trim()) continue;
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    continue;
  }
  if (obj.role !== "assistant") continue;
  const content = obj.message?.content;
  if (!Array.isArray(content)) continue;
  for (const c of content) {
    if (c.type !== "tool_use") continue;
    const p = c.input?.path || c.input?.target_notebook || "";
    const name = c.name;
    if (name !== "Write" && name !== "StrReplace" && name !== "Delete") continue;
    console.log(`${n}: ${name} ${p}`);
  }
}
