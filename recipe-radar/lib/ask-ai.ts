import { apiHeaders, askEndpoint } from "@/lib/api";
import type { RecipeData } from "@/types/recipe";

export type AskAiMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AskAiResult = {
  success: boolean;
  reply?: string;
  error?: string;
};

function replyFromBody(data: Record<string, unknown>): string | undefined {
  const candidates = [data.reply, data.answer, data.message, data.text];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export async function askAi(params: {
  question: string;
  recipeData?: RecipeData | null;
  history?: AskAiMessage[];
  signal?: AbortSignal;
}): Promise<AskAiResult> {
  let response: Response;
  try {
    response = await fetch(askEndpoint(), {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify({
        question: params.question,
        recipe_data: params.recipeData ?? null,
        messages: params.history ?? [],
      }),
      signal: params.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new Error(
      "Cannot reach the API from this phone. Use your PC Wi-Fi IP (not localhost) and keep the backend running."
    );
  }

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  const reply = replyFromBody(data);
  if (!response.ok || data.success === false || !reply) {
    const error =
      (typeof data.error === "string" && data.error) ||
      (typeof data.message === "string" && data.message) ||
      "Ask AI is not connected yet.";
    throw new Error(error);
  }

  return { success: true, reply };
}
