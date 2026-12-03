const fs = require("fs");
const transcript =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(transcript, "utf8").split("\n");
const obj = JSON.parse(lines[731]);
for (const c of obj.message.content) {
  if (c.type !== "tool_use" || !c.input?.path) continue;
  if (!String(c.input.path).includes("SplashScreen")) continue;
  console.log("--- OLD ---");
  console.log(c.input.old_string);
  console.log("--- NEW ---");
  console.log(c.input.new_string);
}
