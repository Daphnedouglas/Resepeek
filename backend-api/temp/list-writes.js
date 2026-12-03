const fs = require("fs");
const path =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(path, "utf8").split("\n");
const files = [
  "extract/route.ts",
  "CookSessionScreen.tsx",
  "Recipe.ts",
  "recipes/route.ts",
  "share-intent-bridge.tsx",
  "CookScreen.tsx",
  "app/_layout.tsx",
  "SplashScreen.tsx",
  "(main)/_layout.tsx",
  "recipe-context.tsx",
  "RecipeScreen.tsx",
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
    if (c.type !== "tool_use" || c.name !== "Write") continue;
    const p = c.input?.path || "";
    if (!files.some((s) => p.replace(/\\/g, "/").includes(s))) continue;
    console.log(`${n}: WRITE ${p} bytes=${(c.input.contents || "").length}`);
  }
}
