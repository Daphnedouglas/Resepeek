const fs = require("fs");
const path = require("path");
const root = "C:/Users/user/AppData/Roaming/Cursor/User/History";
for (const dir of fs.readdirSync(root)) {
  const entriesPath = path.join(root, dir, "entries.json");
  if (!fs.existsSync(entriesPath)) continue;
  try {
    const data = JSON.parse(fs.readFileSync(entriesPath, "utf8"));
    console.log(dir, "=>", data.resource, "n=" + (data.entries || []).length);
  } catch (e) {
    console.log(dir, e.message);
  }
}
