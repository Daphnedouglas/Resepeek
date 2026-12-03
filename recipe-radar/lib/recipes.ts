import { apiHeaders, getApiBaseUrl } from "@/lib/api";
import type { RecipeData, SavedRecipe } from "@/types/recipe";

type ApiRecipe = RecipeData & {
  tiktokVideoId: string;
  videoUrl?: string;
  sourceUrl?: string;
};

function toRecent(recipe: ApiRecipe): SavedRecipe {
  const id = recipe.tiktokVideoId;
  return {
    id,
    sourceUrl: recipe.sourceUrl || `https://www.tiktok.com/@tiktok/video/${id}`,
    videoUrl: recipe.videoUrl || "",
    recipeData: recipe,
  };
}

export async function listRecipes(): Promise<SavedRecipe[]> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/recipes`, {
      headers: apiHeaders(),
    });
  } catch {
    throw new Error("Cannot reach the API to load saved recipes.");
  }

  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    recipes?: ApiRecipe[];
    error?: string;
  };

  if (!response.ok || data.success === false) {
    throw new Error(data.error || "Could not load saved recipes.");
  }

  return (data.recipes ?? []).map(toRecent);
}

export async function deleteRecipe(id: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/recipes/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: apiHeaders(),
    });
  } catch {
    throw new Error("Cannot reach the API to delete this recipe.");
  }

  const data = (await response.json().catch(() => ({}))) as { success?: boolean; error?: string };
  if (!response.ok || data.success === false) {
    throw new Error(data.error || "Could not delete this recipe.");
  }
}
