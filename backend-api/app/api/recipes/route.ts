import { NextResponse } from "next/server";

import { resolveCreatorName } from "../lib/creator";
import connectDB from "../lib/mongodb";
import Recipe from "../lib/models/Recipe";
import { resolveCategory, resolveQuick } from "../lib/categories";

function durationSeconds(steps: { endTime?: number }[] | undefined) {
  if (!steps?.length) return 0;
  return Math.max(...steps.map((step) => step.endTime || 0));
}

export async function GET() {
  try {
    await connectDB();
    const docs = await Recipe.find({}).sort({ createdAt: -1 }).lean().exec();
    const recipes = docs.map((doc) => {
      const title = String(doc.title || "TikTok Recipe");
      const videoId = String(doc.tiktokVideoId);
      return {
        tiktokVideoId: videoId,
        title,
        videoUrl: doc.videoUrl,
        sourceUrl:
          doc.sourceUrl || `https://www.tiktok.com/@tiktok/video/${videoId}`,
        category: resolveCategory(title, doc.category),
        isQuick: resolveQuick(title, doc.steps, doc.isQuick),
        creatorName: resolveCreatorName({
          creatorName: doc.creatorName,
          sourceUrl: doc.sourceUrl || `https://www.tiktok.com/@tiktok/video/${videoId}`,
        }),
        isVegetarianPossible: Boolean(doc.isVegetarianPossible),
        ingredients: doc.ingredients ?? [],
        steps: doc.steps ?? [],
        durationSec: durationSeconds(doc.steps),
        createdAt: doc.createdAt,
      };
    });
    return NextResponse.json({ success: true, recipes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load recipes.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
