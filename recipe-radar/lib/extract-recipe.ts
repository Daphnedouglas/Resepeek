import { apiHeaders, extractEndpoint } from "@/lib/api";
import type { RecipeData } from "@/types/recipe";

export type ExtractMeta = {
  cacheHit: boolean;
  cacheSource: "mongodb-fastpath" | "mongodb" | "local-file" | "pipeline";
  totalMs: number;
  stages: Record<string, number>;
  apiCalls: {
    ytDlp: number;
    groqWhisper: number;
    groqChat: number;
    mongoQueries: number;
  };
  billableAiCalls: number;
};

export type ExtractResult = {
  success: boolean;
  recipe_data?: RecipeData;
  videoUrl?: string;
  error?: string;
  meta?: ExtractMeta;
};

export async function extractRecipe(targetUrl: string, signal?: AbortSignal): Promise<ExtractResult> {
  let response: Response;
  try {
    response = await fetch(extractEndpoint(), {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify({ url: targetUrl }),
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(
      "Cannot reach the API from this phone. Use your PC Wi-Fi IP (not localhost) and keep the backend running."
    );
  }

  const raw = await response.text();
  let data: ExtractResult;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      "The API returned a non-JSON page. Keep the phone on USB, run npm run api:usb, and keep npm run dev running."
    );
  }
  if (!response.ok || !data.success) {
    throw new Error(data.error || "Failed to process video.");
  }
  return data;
}
