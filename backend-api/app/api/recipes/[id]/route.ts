import fs from "fs";
import path from "path";

import { NextResponse } from "next/server";

import connectDB from "../../lib/mongodb";
import Recipe from "../../lib/models/Recipe";

function deleteSavedMedia(videoId: string) {
  const dir = path.join(process.cwd(), "public", "videos");
  for (const extension of ["mp4", "mp3"]) {
    fs.rmSync(path.join(dir, `${videoId}.${extension}`), { force: true });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const videoId = decodeURIComponent(id || "").trim();
    if (!videoId) {
      return NextResponse.json({ success: false, error: "Missing recipe id." }, { status: 400 });
    }

    await connectDB();
    const result = await Recipe.deleteOne({ tiktokVideoId: videoId }).exec();
    if (result.deletedCount === 0) {
      return NextResponse.json({ success: true, deleted: false });
    }
    deleteSavedMedia(videoId);
    return NextResponse.json({ success: true, deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete recipe.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
