// Remove cached recipes so the next extraction is a guaranteed cache miss.
//   npm run db:clear -- all                  -> wipe every cached recipe
//   npm run db:clear -- 7412345678901234567  -> wipe one video id
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

const mediaDir = path.join(process.cwd(), "public", "videos");

function deleteSavedMedia(videoId) {
  if (!/^\d{6,}$/.test(videoId)) return 0;
  let removed = 0;
  for (const extension of ["mp4", "mp3"]) {
    const file = path.join(mediaDir, `${videoId}.${extension}`);
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
      removed += 1;
    }
  }
  return removed;
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Run this through `npm run db:clear`.");
  process.exit(1);
}

const args = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
if (args.length === 0) {
  console.error("Nothing to do. Pass `all` or one or more TikTok video ids.");
  process.exit(1);
}

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const recipes = mongoose.connection.collection("recipes");

  if (args.includes("all")) {
    const ids = await recipes.distinct("tiktokVideoId");
    const { deletedCount } = await recipes.deleteMany({});
    const files = ids.reduce((sum, id) => sum + deleteSavedMedia(String(id)), 0);
    console.log(
      `Deleted ${deletedCount} cached recipe(s) and ${files} video file(s) from ${mongoose.connection.name}.`
    );
  } else {
    const { deletedCount } = await recipes.deleteMany({ tiktokVideoId: { $in: args } });
    const files = args.reduce((sum, id) => sum + deleteSavedMedia(id), 0);
    console.log(`Deleted ${deletedCount} cached recipe(s) and ${files} video file(s) for: ${args.join(", ")}`);
  }
} catch (error) {
  console.error("Could not clear recipes:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
