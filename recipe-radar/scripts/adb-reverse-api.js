const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const bundled = path.join(process.env.LOCALAPPDATA || "", "Android", "Sdk", "platform-tools", "adb.exe");
const adb = fs.existsSync(bundled) ? bundled : "adb";

execFileSync(adb, ["reverse", "tcp:3000", "tcp:3000"], { stdio: "inherit" });
execFileSync(adb, ["reverse", "--list"], { stdio: "inherit" });
console.log("Phone localhost:3000 now maps to this PC. Keep USB debugging on. Restarting npm run dev will not drop this.");
