const fs = require("fs");
const path =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(path, "utf8").split("\n");
let n = 0;
for (const line of lines) {
  n++;
  if (!line.trim()) continue;
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    continue;
  }
  if (obj.role !== "user") continue;
  const content = obj.message?.content;
  let t = "";
  if (typeof content === "string") t = content;
  else if (Array.isArray(content))
    t = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
  const start = t.indexOf("<user_query>");
  const end = t.indexOf("</user_query>");
  const q = start >= 0 ? t.slice(start + 12, end).trim() : t.slice(0, 200);
  console.log(n + ": " + q.replace(/\s+/g, " ").slice(0, 220));
}
