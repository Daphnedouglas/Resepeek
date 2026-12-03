const fs = require("fs");
const transcript =
  "C:/Users/user/.cursor/projects/c-Users-user-Desktop-FYP/agent-transcripts/473e8a22-3ebb-4fb5-9037-eedeea4a299d/473e8a22-3ebb-4fb5-9037-eedeea4a299d.jsonl";
const lines = fs.readFileSync(transcript, "utf8").split("\n");

function tools(n) {
  const obj = JSON.parse(lines[n - 1]);
  return (obj.message?.content || []).filter((c) => c.type === "tool_use");
}

const t712 = tools(712).find((c) => (c.input?.path || "").includes("CookSessionScreen"));
if (t712) {
  console.log("=== 712 CookSession OLD length", t712.input.old_string.length);
  console.log("=== 712 CookSession NEW length", t712.input.new_string.length);
  fs.writeFileSync(
    "C:/Users/user/Desktop/FYP/backend-api/temp/cook-session-pre-part2.tsx",
    t712.input.old_string
  );
}

const t530 = tools(530).find(
  (c) => c.name === "Write" && (c.input?.path || "").includes("share-intent-bridge")
);
if (t530) {
  fs.writeFileSync(
    "C:/Users/user/Desktop/FYP/backend-api/temp/share-intent-pre.tsx",
    t530.input.contents
  );
  console.log("=== 530 share-intent length", t530.input.contents.length);
}

const t529 = tools(529).filter((c) => c.name === "Write");
for (const c of t529) {
  const name = c.input.path.split(/[/\\]/).pop();
  fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/layout-" + name, c.input.contents);
  console.log("=== 529 write", name, c.input.contents.length);
}

const t696 = tools(696).find((c) => c.name === "Write" && (c.input?.path || "").includes("CookScreen"));
if (t696) {
  fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/cookscreen-pre.tsx", t696.input.contents);
  console.log("=== 696 CookScreen length", t696.input.contents.length);
}

const t615 = tools(615).find((c) => c.name === "Write" && (c.input?.path || "").includes("recipe-context"));
if (t615) {
  fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/recipe-context-615.tsx", t615.input.contents);
  console.log("=== 615 recipe-context length", t615.input.contents.length);
}

const t438 = tools(438).find((c) => c.name === "Write" && (c.input?.path || "").includes("recipes"));
if (t438) {
  fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/recipes-route.ts", t438.input.contents);
  console.log("=== 438 recipes/route length", t438.input.contents.length);
}

const t434 = tools(434).find((c) => c.name === "Write" && (c.input?.path || "").includes("Recipe.ts"));
if (t434) {
  fs.writeFileSync("C:/Users/user/Desktop/FYP/backend-api/temp/Recipe-model.ts", t434.input.contents);
  console.log("=== 434 Recipe.ts length", t434.input.contents.length);
}
