import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { extractRecipe } from "@/lib/extract-recipe";
import { listRecipes } from "@/lib/recipes";
import { translateRecipeLocally } from "@/lib/translate-recipe";
import type { RecipeData, SavedRecipe } from "@/types/recipe";

export type ExtractStatus = "idle" | "running" | "success" | "error";
export type RecentExtract = SavedRecipe;

type RecipeContextValue = {
  url: string;
  setUrl: (url: string) => void;
  loading: boolean;
  recipeData: RecipeData | null;
  videoUrl: string;
  recents: SavedRecipe[];
  extractStatus: ExtractStatus;
  extractError: string | null;
  startExtract: (targetUrl: string) => void;
  openRecent: (item: SavedRecipe) => void;
  abortExtract: () => void;
  clearRecipe: () => void;
  refreshLibrary: () => Promise<void>;
  servingMultiplier: number;
  setServingMultiplier: (value: number) => void;
  translateToEnglish: boolean;
  translateBusy: boolean;
  setTranslateToEnglish: (value: boolean) => void;
  displayRecipe: RecipeData | null;
  localizeRecipe: (recipe: RecipeData) => RecipeData;
};

const RecipeContext = createContext<RecipeContextValue | null>(null);

function recentId(sourceUrl: string, videoUrl: string, recipe?: RecipeData | null) {
  return (
    recipe?.tiktokVideoId ||
    sourceUrl.match(/\/video\/(\d{6,})/)?.[1] ||
    videoUrl.match(/\/(\d{6,})\.mp4/)?.[1] ||
    sourceUrl
  );
}

export function RecipeProvider({ children }: { children: React.ReactNode }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [recipeData, setRecipeData] = useState<RecipeData | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [recents, setRecents] = useState<SavedRecipe[]>([]);
  const [extractStatus, setExtractStatus] = useState<ExtractStatus>("idle");
  const [extractError, setExtractError] = useState<string | null>(null);
  const [servingMultiplier, setServingMultiplier] = useState(1);
  const [translateToEnglish, setTranslateToEnglish] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const refreshLibrary = useCallback(async () => {
    try {
      const recipes = await listRecipes();
      setRecents(recipes);
    } catch (error) {
      console.warn("Could not load saved recipes:", error);
    }
  }, []);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const clearRecipe = useCallback(() => {
    setRecipeData(null);
    setVideoUrl("");
    setServingMultiplier(1);
  }, []);

  const abortExtract = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setExtractStatus("idle");
  }, []);

  const openRecent = useCallback((item: SavedRecipe) => {
    setUrl(item.sourceUrl);
    setRecipeData(item.recipeData);
    setVideoUrl(item.videoUrl);
    setExtractStatus("success");
    setExtractError(null);
    setServingMultiplier(1);
  }, []);

  const localizeRecipe = useCallback(
    (recipe: RecipeData) => (translateToEnglish ? translateRecipeLocally(recipe) : recipe),
    [translateToEnglish]
  );

  const displayRecipe = recipeData ? localizeRecipe(recipeData) : null;

  const startExtract = useCallback((targetUrl: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setUrl(targetUrl);
    setRecipeData(null);
    setVideoUrl("");
    setExtractError(null);
    setExtractStatus("running");
    setLoading(true);
    setServingMultiplier(1);

    extractRecipe(targetUrl, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const recipe = data.recipe_data ?? null;
        const playUrl = data.videoUrl ?? "";
        setRecipeData(recipe);
        setVideoUrl(playUrl);
        setExtractStatus("success");
        if (!recipe) return;
        const item: SavedRecipe = {
          id: recentId(targetUrl, playUrl, recipe),
          sourceUrl: recipe.sourceUrl || targetUrl,
          videoUrl: playUrl,
          recipeData: recipe,
        };
        setRecents((prev) => [item, ...prev.filter((entry) => entry.id !== item.id)]);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const name = error instanceof Error ? error.name : "";
        if (name === "AbortError") return;
        setExtractStatus("error");
        setExtractError(error instanceof Error ? error.message : "Failed to process video.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, []);

  const value = useMemo(
    () => ({
      url,
      setUrl,
      loading,
      recipeData,
      videoUrl,
      recents,
      extractStatus,
      extractError,
      startExtract,
      openRecent,
      abortExtract,
      clearRecipe,
      refreshLibrary,
      servingMultiplier,
      setServingMultiplier,
      translateToEnglish,
      translateBusy: false,
      setTranslateToEnglish,
      displayRecipe,
      localizeRecipe,
    }),
    [
      url,
      loading,
      recipeData,
      videoUrl,
      recents,
      extractStatus,
      extractError,
      startExtract,
      openRecent,
      abortExtract,
      clearRecipe,
      refreshLibrary,
      servingMultiplier,
      translateToEnglish,
      displayRecipe,
      localizeRecipe,
    ]
  );

  return <RecipeContext.Provider value={value}>{children}</RecipeContext.Provider>;
}

export function useRecipe() {
  const ctx = useContext(RecipeContext);
  if (!ctx) {
    throw new Error("useRecipe must be used within RecipeProvider");
  }
  return ctx;
}
