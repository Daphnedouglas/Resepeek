// Inspect what the extraction pipeline has cached in MongoDB.
//   npm run db:list          -> summary table of every saved recipe
//   npm run db:list -- full  -> also print ingredients and steps
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Run this through `npm run db:list`.");
  process.exit(1);
}

const showFull = process.argv.includes("full");

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log(`Connected to database: ${mongoose.connection.name}\n`);

  const recipes = await mongoose.connection
    .collection("recipes")
    .find({}, { sort: { createdAt: -1 } })
    .toArray();

  if (recipes.length === 0) {
    console.log("No recipes cached yet. Extract a video first.");
  } else {
    console.log(`${recipes.length} recipe(s) cached:\n`);
    for (const recipe of recipes) {
      const created = recipe.createdAt
        ? new Date(recipe.createdAt).toLocaleString()
        : "unknown date";
      console.log(`- ${recipe.title}`);
      console.log(`    video id     : ${recipe.tiktokVideoId}`);
      console.log(`    ingredients  : ${recipe.ingredients?.length ?? 0}`);
      console.log(`    steps        : ${recipe.steps?.length ?? 0}`);
      console.log(`    vegetarian   : ${recipe.isVegetarianPossible ? "possible" : "no"}`);
      console.log(`    cached at    : ${created}`);

      if (showFull) {
        console.log("    --- ingredients ---");
        for (const item of recipe.ingredients ?? []) {
          const swap = item.substitute ? ` (swap: ${item.substitute})` : "";
          console.log(`      • ${item.name}${item.isVegetarian ? "" : " [non-veg]"}${swap}`);
        }
        console.log("    --- steps ---");
        for (const [index, step] of (recipe.steps ?? []).entries()) {
          console.log(
            `      ${index + 1}. [${step.startTime}s - ${step.endTime}s] ${step.description}`
          );
        }
      }
      console.log("");
    }
  }
} catch (error) {
  console.error("Could not read from MongoDB:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
