const fs = require("fs");
const path = require("path");

const transcript =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const CUTOFF = 704; // last line before Part 1 prompt

const wanted = [
  "backend-api/app/api/lib/models/Recipe.ts",
  "backend-api/app/api/recipes/route.ts",
  "recipe-radar/screens/recipe/CookSessionScreen.tsx",
  "recipe-radar/screens/recipe/RecipeScreen.tsx",
  "recipe-radar/components/share-intent-bridge.tsx",
  "recipe-radar/screens/cook/CookScreen.tsx",
  "recipe-radar/app/_layout.tsx",
  "recipe-radar/app/(main)/_layout.tsx",
  "recipe-radar/screens/splash/SplashScreen.tsx",
  "recipe-radar/context/recipe-context.tsx",
];

function norm(p) {
  return p.replace(/\\/g, "/");
}

function matches(p, suffix) {
  return norm(p).replace(/^[A-Za-z]:/, "").endsWith(suffix) || norm(p).endsWith(suffix);
}

const files = {};
for (const w of wanted) files[w] = { content: null, lastWrite: 0, patches: 0, failed: [] };

const lines = fs.readFileSync(transcript, "utf8").split("\n");
let n = 0;
for (const line of lines) {
  n++;
  if (n > CUTOFF) break;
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
    const p = c.input?.path;
    if (!p) continue;
    const key = wanted.find((w) => matches(p, w));
    if (!key) continue;
    if (c.name === "Write") {
      files[key].content = c.input.contents;
      files[key].lastWrite = n;
      files[key].patches = 0;
      files[key].failed = [];
    } else if (c.name === "StrReplace") {
      if (files[key].content == null) {
        files[key].failed.push(`${n}: patch before write`);
        continue;
      }
      const oldS = c.input.old_string;
      const newS = c.input.new_string;
      const all = c.input.replace_all;
      if (!files[key].content.includes(oldS)) {
        files[key].failed.push(`${n}: old_string not found (${oldS.slice(0, 60).replace(/\n/g, " ")})`);
        continue;
      }
      if (all) {
        files[key].content = files[key].content.split(oldS).join(newS);
      } else {
        files[key].content = files[key].content.replace(oldS, newS);
      }
      files[key].patches++;
    }
  }
}

const outDir = "c:/Users/user/Desktop/FYP/backend-api/temp/pre-part1";
fs.mkdirSync(outDir, { recursive: true });
for (const [key, info] of Object.entries(files)) {
  console.log(
    `${key}\n  write@${info.lastWrite} patches=${info.patches} bytes=${info.content ? info.content.length : 0} failed=${info.failed.length}`
  );
  for (const f of info.failed.slice(0, 8)) console.log("   FAIL", f);
  if (info.content) {
    const dest = path.join(outDir, key.replace(/\//g, "__"));
    fs.writeFileSync(dest, info.content);
  }
}
