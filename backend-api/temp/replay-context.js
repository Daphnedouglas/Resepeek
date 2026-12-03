const fs = require("fs");
const transcript =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(transcript, "utf8").split("\n");
let content = fs.readFileSync(
  "C:/Users/user/Desktop/FYP/backend-api/temp/recipe-context-615.tsx",
  "utf8"
);
let n = 0;
let patches = 0;
let failed = 0;
for (const line of lines) {
  n++;
  if (n <= 615 || n > 704) continue;
  if (!line.trim()) continue;
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    continue;
  }
  if (obj.role !== "assistant") continue;
  const arr = obj.message?.content;
  if (!Array.isArray(arr)) continue;
  for (const c of arr) {
    if (c.type !== "tool_use" || c.name !== "StrReplace") continue;
    if (!(c.input?.path || "").includes("recipe-context.tsx")) continue;
    const oldS = c.input.old_string;
    const newS = c.input.new_string;
    if (!content.includes(oldS)) {
      failed++;
      console.log("FAIL", n, oldS.slice(0, 80).replace(/\n/g, " "));
      continue;
    }
    content = c.input.replace_all ? content.split(oldS).join(newS) : content.replace(oldS, newS);
    patches++;
  }
}
fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/recipe-context-pre.tsx", content);
console.log("patches", patches, "failed", failed, "bytes", content.length);
