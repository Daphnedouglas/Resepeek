import { apiHeaders, translateEndpoint } from "@/lib/api";
import type { RecipeData } from "@/types/recipe";

export async function translateRecipeToEnglish(recipe: RecipeData): Promise<RecipeData> {
  const response = await fetch(translateEndpoint(), {
    method: "POST",
    headers: apiHeaders(),
    body: JSON.stringify({ recipe }),
  });
  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    recipe?: RecipeData;
    error?: string;
  };
  if (!response.ok || data.success === false || !data.recipe) {
    throw new Error(data.error || "Could not translate this recipe.");
  }
  return { ...recipe, ...data.recipe, tiktokVideoId: recipe.tiktokVideoId, sourceUrl: recipe.sourceUrl };
}
