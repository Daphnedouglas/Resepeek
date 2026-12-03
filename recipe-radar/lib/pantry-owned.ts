import * as FileSystem from "expo-file-system/legacy";

import type { RecipeData } from "@/types/recipe";

export type OwnedMap = Record<string, Record<string, boolean>>;

export function recipePantryId(recipe: RecipeData | null | undefined): string | null {
  if (!recipe) return null;
  return recipe.tiktokVideoId || recipe.sourceUrl || recipe.title || null;
}

function filePath() {
  return `${FileSystem.documentDirectory ?? ""}resepeek-owned.json`;
}

export function mergeOwnedMaps(base: OwnedMap, overlay: OwnedMap): OwnedMap {
  const out: OwnedMap = { ...base };
  for (const [id, flags] of Object.entries(overlay)) {
    out[id] = { ...out[id], ...flags };
  }
  return out;
}

export async function loadOwnedMap(): Promise<OwnedMap> {
  try {
    const path = filePath();
    if (!path) return {};
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return {};
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(path)) as OwnedMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveOwnedMap(map: OwnedMap): Promise<void> {
  try {
    const path = filePath();
    if (!path) return;
    await FileSystem.writeAsStringAsync(path, JSON.stringify(map));
  } catch {
    // ignore
  }
}
