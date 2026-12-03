const fs = require("fs");
const path = require("path");
const root = "C:/Users/user/AppData/Roaming/Cursor/User/History";
for (const dir of fs.readdirSync(root)) {
  const entriesPath = path.join(root, dir, "entries.json");
  if (!fs.existsSync(entriesPath)) continue;
  try {
    const data = JSON.parse(fs.readFileSync(entriesPath, "utf8"));
    const resource = data.resource || data.entries?.[0]?.resource || "";
    if (/FYP/i.test(resource) || /extract|CookSession|Recipe\.ts|tikwm|share-intent|_layout|recipe-context|CookScreen|recipes.route/i.test(resource)) {
      console.log(dir);
      console.log("  resource:", resource);
      console.log("  entries:", (data.entries || []).length, (data.entries || []).slice(-3).map(e => e.id || e.timestamp || JSON.stringify(e).slice(0,80)).join(" | "));
    }
  } catch (e) {
    console.log(dir, e.message);
  }
}
