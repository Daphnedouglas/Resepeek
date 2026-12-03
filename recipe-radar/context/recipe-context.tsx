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
import { recipeMatchesUrl } from "@/lib/tiktok-url";
import {
  loadGroceryCart,
  loadGroceryRemoved,
  mergeCartIndices,
  mergeGroceryCarts,
  removeCartIndices,
  saveGroceryCart,
  saveGroceryRemoved,
  type GroceryCart,
} from "@/lib/grocery-cart";
import { loadFavourites, saveFavourites } from "@/lib/favourites";
import {
  loadOwnedMap,
  mergeOwnedMaps,
  recipePantryId,
  saveOwnedMap,
  type OwnedMap,
} from "@/lib/pantry-owned";
import { deleteRecipe, listRecipes } from "@/lib/recipes";
import { translateRecipeToEnglish } from "@/lib/translate-recipe";
import type { RecipeData, SavedRecipe } from "@/types/recipe";

export type ExtractStatus = "idle" | "running" | "success" | "error";
export type RecentExtract = SavedRecipe;

export type AskChatMsg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  time?: string;
};

export type AskChatContext =
  | { mode: "general" }
  | { mode: "recipe"; recipe: RecipeData; recipeId?: string };

type RecipeContextValue = {
  url: string;
  setUrl: (url: string) => void;
  loading: boolean;
  recipeData: RecipeData | null;
  videoUrl: string;
  recents: SavedRecipe[];
  extractStatus: ExtractStatus;
  extractError: string | null;
  extractFromCache: boolean;
  startExtract: (targetUrl: string) => void;
  openRecent: (item: SavedRecipe) => void;
  removeRecent: (item: SavedRecipe) => Promise<void>;
  abortExtract: () => void;
  clearRecipe: () => void;
  refreshLibrary: () => Promise<void>;
  servingMultiplier: number;
  setServingMultiplier: (value: number) => void;
  isVegMode: boolean;
  setIsVegMode: (value: boolean) => void;
  translateToEnglish: boolean;
  translateBusy: boolean;
  setTranslateToEnglish: (value: boolean) => void;
  displayRecipe: RecipeData | null;
  localizeRecipe: (recipe: RecipeData) => RecipeData;
  isIngredientOwned: (index: number) => boolean;
  toggleIngredientOwned: (index: number) => void;
  isIngredientOwnedFor: (recipeId: string | null | undefined, index: number) => boolean;
  toggleIngredientOwnedFor: (recipeId: string | null | undefined, index: number) => void;
  groceryCart: GroceryCart;
  mergeMissingIntoCart: (recipe: RecipeData) => void;
  removeFromGroceryCart: (origins: { recipeId: string; index: number }[]) => void;
  isFavourite: (recipeId?: string | null) => boolean;
  toggleFavourite: (recipeId?: string | null) => void;
  askMessages: AskChatMsg[];
  setAskMessages: React.Dispatch<React.SetStateAction<AskChatMsg[]>>;
  askChatContext: AskChatContext | null;
  setAskChatContext: React.Dispatch<React.SetStateAction<AskChatContext | null>>;
  askContextLocked: boolean;
  setAskContextLocked: (locked: boolean) => void;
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
  const [extractFromCache, setExtractFromCache] = useState(false);
  const [servingMultiplier, setServingMultiplier] = useState(1);
  const [isVegMode, setIsVegMode] = useState(false);
  const [translateToEnglish, setTranslateToEnglish] = useState(false);
  const [translateBusy, setTranslateBusy] = useState(false);
  const [englishByKey, setEnglishByKey] = useState<Record<string, RecipeData>>({});
  const [ownedByRecipe, setOwnedByRecipe] = useState<OwnedMap>({});
  const [groceryCart, setGroceryCart] = useState<GroceryCart>({});
  const [groceryRemoved, setGroceryRemoved] = useState<GroceryCart>({});
  const [favouriteIds, setFavouriteIds] = useState<string[]>([]);
  const [askMessages, setAskMessages] = useState<AskChatMsg[]>([]);
  const [askChatContext, setAskChatContext] = useState<AskChatContext | null>(null);
  const [askContextLocked, setAskContextLocked] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const ownedHydrated = useRef(false);
  const cartHydrated = useRef(false);
  const removedHydrated = useRef(false);
  const favouritesHydrated = useRef(false);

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

  useEffect(() => {
    loadOwnedMap().then((stored) => {
      setOwnedByRecipe((prev) => mergeOwnedMaps(stored, prev));
      ownedHydrated.current = true;
    });
  }, []);

  useEffect(() => {
    if (!ownedHydrated.current) return;
    saveOwnedMap(ownedByRecipe);
  }, [ownedByRecipe]);

  useEffect(() => {
    loadGroceryCart().then((stored) => {
      setGroceryCart((prev) => mergeGroceryCarts(stored, prev));
      cartHydrated.current = true;
    });
  }, []);

  useEffect(() => {
    if (!cartHydrated.current) return;
    saveGroceryCart(groceryCart);
  }, [groceryCart]);

  useEffect(() => {
    loadGroceryRemoved().then((stored) => {
      setGroceryRemoved((prev) => mergeGroceryCarts(stored, prev));
      removedHydrated.current = true;
    });
  }, []);

  useEffect(() => {
    if (!removedHydrated.current) return;
    saveGroceryRemoved(groceryRemoved);
  }, [groceryRemoved]);

  useEffect(() => {
    loadFavourites().then((stored) => {
      setFavouriteIds((prev) => Array.from(new Set([...stored, ...prev])));
      favouritesHydrated.current = true;
    });
  }, []);

  useEffect(() => {
    if (!favouritesHydrated.current) return;
    saveFavourites(favouriteIds);
  }, [favouriteIds]);

  const clearRecipe = useCallback(() => {
    setRecipeData(null);
    setVideoUrl("");
    setServingMultiplier(1);
    setIsVegMode(false);
  }, []);

  const abortExtract = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setExtractStatus("idle");
    setExtractFromCache(false);
  }, []);

  const openRecent = useCallback((item: SavedRecipe) => {
    setUrl(item.sourceUrl);
    setRecipeData(item.recipeData);
    setVideoUrl(item.videoUrl);
    setExtractStatus("success");
    setExtractError(null);
    setExtractFromCache(false);
    setServingMultiplier(1);
    setIsVegMode(false);
  }, []);

  const removeRecent = useCallback(
    async (item: SavedRecipe) => {
      setRecents((prev) => prev.filter((entry) => entry.id !== item.id));
      const currentId = recipeData?.tiktokVideoId;
      if (currentId && (currentId === item.id || currentId === item.recipeData.tiktokVideoId)) {
        clearRecipe();
      }
      const pantryId = recipePantryId(item.recipeData) || item.id;
      setOwnedByRecipe((prev) => {
        if (!prev[pantryId]) return prev;
        const next = { ...prev };
        delete next[pantryId];
        return next;
      });
      setGroceryCart((prev) => {
        if (!prev[pantryId] && !prev[item.id]) return prev;
        const next = { ...prev };
        delete next[pantryId];
        delete next[item.id];
        return next;
      });
      setGroceryRemoved((prev) => {
        if (!prev[pantryId] && !prev[item.id]) return prev;
        const next = { ...prev };
        delete next[pantryId];
        delete next[item.id];
        return next;
      });
      setFavouriteIds((prev) => prev.filter((id) => id !== item.id && id !== pantryId));
      try {
        await deleteRecipe(item.id);
      } catch (error) {
        refreshLibrary();
        throw error;
      }
    },
    [recipeData, clearRecipe, refreshLibrary]
  );

  const englishByKeyRef = useRef(englishByKey);
  englishByKeyRef.current = englishByKey;

  const recipeEnglishKey = (recipe: RecipeData) =>
    recipe.tiktokVideoId || recipe.sourceUrl || recipe.title || "";

  const localizeRecipe = useCallback(
    (recipe: RecipeData) => {
      if (!translateToEnglish) return recipe;
      return englishByKey[recipeEnglishKey(recipe)] ?? recipe;
    },
    [englishByKey, translateToEnglish]
  );

  useEffect(() => {
    if (!translateToEnglish) return;
    const pending = [recipeData, ...recents.map((item) => item.recipeData)].filter(
      (recipe): recipe is RecipeData => Boolean(recipe)
    );
    const unique = new Map<string, RecipeData>();
    for (const recipe of pending) {
      const key = recipeEnglishKey(recipe);
      if (!key || englishByKeyRef.current[key]) continue;
      unique.set(key, recipe);
    }
    if (unique.size === 0) return;

    let cancelled = false;
    setTranslateBusy(true);
    (async () => {
      for (const [key, recipe] of unique) {
        if (cancelled || englishByKeyRef.current[key]) continue;
        try {
          const translated = await translateRecipeToEnglish(recipe);
          if (cancelled) return;
          setEnglishByKey((prev) => ({ ...prev, [key]: translated }));
        } catch (error) {
          console.warn("Could not translate recipe:", error);
        }
      }
      if (!cancelled) setTranslateBusy(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [recipeData, recents, translateToEnglish]);

  const displayRecipe = recipeData ? localizeRecipe(recipeData) : null;

  const isIngredientOwned = useCallback(
    (index: number) => {
      const id = recipePantryId(recipeData);
      if (!id) return false;
      return !!ownedByRecipe[id]?.[String(index)];
    },
    [recipeData, ownedByRecipe]
  );

  const toggleIngredientOwned = useCallback(
    (index: number) => {
      const id = recipePantryId(recipeData);
      if (!id) return;
      const key = String(index);
      setOwnedByRecipe((prev) => ({
        ...prev,
        [id]: { ...prev[id], [key]: !prev[id]?.[key] },
      }));
    },
    [recipeData]
  );

  const isIngredientOwnedFor = useCallback(
    (recipeId: string | null | undefined, index: number) => {
      if (!recipeId) return false;
      return !!ownedByRecipe[recipeId]?.[String(index)];
    },
    [ownedByRecipe]
  );

  const toggleIngredientOwnedFor = useCallback((recipeId: string | null | undefined, index: number) => {
    if (!recipeId) return;
    const key = String(index);
    setOwnedByRecipe((prev) => ({
      ...prev,
      [recipeId]: { ...prev[recipeId], [key]: !prev[recipeId]?.[key] },
    }));
  }, []);

  const mergeMissingIntoCart = useCallback(
    (recipe: RecipeData) => {
      const id = recipePantryId(recipe);
      if (!id) return;
      const skipped = new Set(groceryRemoved[id] ?? []);
      const missing = (recipe.ingredients ?? [])
        .map((_, index) => index)
        .filter((index) => !ownedByRecipe[id]?.[String(index)] && !skipped.has(index));
      if (!missing.length) return;
      setGroceryCart((prev) => mergeCartIndices(prev, id, missing));
    },
    [ownedByRecipe, groceryRemoved]
  );

  const removeFromGroceryCart = useCallback((origins: { recipeId: string; index: number }[]) => {
    if (!origins.length) return;
    setGroceryCart((prev) => {
      let next = prev;
      for (const origin of origins) {
        next = removeCartIndices(next, origin.recipeId, [origin.index]);
      }
      return next;
    });
    setGroceryRemoved((prev) => {
      let next = prev;
      for (const origin of origins) {
        next = mergeCartIndices(next, origin.recipeId, [origin.index]);
      }
      return next;
    });
  }, []);

  const isFavourite = useCallback(
    (recipeId?: string | null) => {
      if (!recipeId) return false;
      return favouriteIds.includes(recipeId);
    },
    [favouriteIds]
  );

  const toggleFavourite = useCallback((recipeId?: string | null) => {
    if (!recipeId) return;
    setFavouriteIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  }, []);

  const startExtract = useCallback((targetUrl: string) => {
    abortRef.current?.abort();
    const existing = recents.find((item) => recipeMatchesUrl(item, targetUrl));
    if (existing) {
      abortRef.current = null;
      setUrl(existing.sourceUrl || targetUrl);
      setRecipeData(existing.recipeData);
      setVideoUrl(existing.videoUrl);
      setExtractError(null);
      setExtractFromCache(true);
      setExtractStatus("success");
      setLoading(false);
      setServingMultiplier(1);
      setIsVegMode(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setUrl(targetUrl);
    setRecipeData(null);
    setVideoUrl("");
    setExtractError(null);
    setExtractFromCache(false);
    setExtractStatus("running");
    setLoading(true);
    setServingMultiplier(1);
    setIsVegMode(false);

    extractRecipe(targetUrl, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const recipe = data.recipe_data ?? null;
        const playUrl = data.videoUrl ?? "";
        setRecipeData(recipe);
        setVideoUrl(playUrl);
        setExtractFromCache(Boolean(data.meta?.cacheHit));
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
        setExtractFromCache(false);
        setExtractError(error instanceof Error ? error.message : "Failed to process video.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, [recents]);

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
      extractFromCache,
      startExtract,
      openRecent,
      removeRecent,
      abortExtract,
      clearRecipe,
      refreshLibrary,
      servingMultiplier,
      setServingMultiplier,
      isVegMode,
      setIsVegMode,
      translateToEnglish,
      translateBusy,
      setTranslateToEnglish,
      displayRecipe,
      localizeRecipe,
      isIngredientOwned,
      toggleIngredientOwned,
      isIngredientOwnedFor,
      toggleIngredientOwnedFor,
      groceryCart,
      mergeMissingIntoCart,
      removeFromGroceryCart,
      isFavourite,
      toggleFavourite,
      askMessages,
      setAskMessages,
      askChatContext,
      setAskChatContext,
      askContextLocked,
      setAskContextLocked,
    }),
    [
      url,
      loading,
      recipeData,
      videoUrl,
      recents,
      extractStatus,
      extractError,
      extractFromCache,
      startExtract,
      openRecent,
      removeRecent,
      abortExtract,
      clearRecipe,
      refreshLibrary,
      servingMultiplier,
      isVegMode,
      translateToEnglish,
      translateBusy,
      displayRecipe,
      localizeRecipe,
      isIngredientOwned,
      toggleIngredientOwned,
      isIngredientOwnedFor,
      toggleIngredientOwnedFor,
      groceryCart,
      mergeMissingIntoCart,
      removeFromGroceryCart,
      isFavourite,
      toggleFavourite,
      askMessages,
      askChatContext,
      askContextLocked,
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
