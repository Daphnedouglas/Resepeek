import { GoogleGenAI, HarmBlockThreshold, HarmCategory } from "@google/genai";
import { NextResponse } from "next/server";

import { buildAskSystemPrompt } from "../lib/ask-prompt";

const ASK_MODEL = process.env.GEMINI_ASK_MODEL || "gemini-3.5-flash-lite";
const MAX_HISTORY = 12;
const MAX_QUESTION = 2000;

const SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

type ChatTurn = {
  role?: unknown;
  content?: unknown;
};

type IngredientIn = {
  name?: unknown;
  amount?: unknown;
  unit?: unknown;
  substitute?: unknown;
};

type StepIn = {
  description?: unknown;
};

type RecipeIn = {
  title?: unknown;
  category?: unknown;
  ingredients?: IngredientIn[];
  steps?: StepIn[];
  isVegetarianPossible?: unknown;
};

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function formatRecipeBlock(recipe: RecipeIn) {
  const title = asText(recipe.title) || "Untitled recipe";
  const category = asText(recipe.category);
  const veg = recipe.isVegetarianPossible ? "yes" : "unknown / not marked";
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const steps = Array.isArray(recipe.steps) ? recipe.steps : [];

  const ingredientLines = ingredients
    .map((item) => {
      const name = asText(item?.name);
      if (!name) return "";
      const amount = item?.amount == null || item.amount === "" ? "" : String(item.amount);
      const unit = asText(item?.unit);
      const qty = [amount, unit].filter(Boolean).join(" ");
      const sub = asText(item?.substitute);
      return `- ${qty ? `${qty} ` : ""}${name}${sub ? ` (veg swap: ${sub})` : ""}`;
    })
    .filter(Boolean);

  const stepLines = steps
    .map((step, index) => {
      const description = asText(step?.description);
      return description ? `${index + 1}. ${description}` : "";
    })
    .filter(Boolean);

  return [
    `Title: ${title}`,
    category ? `Category: ${category}` : "",
    `Vegetarian possible: ${veg}`,
    "Ingredients:",
    ingredientLines.length ? ingredientLines.join("\n") : "- (none listed)",
    "Steps:",
    stepLines.length ? stepLines.join("\n") : "- (none listed)",
  ]
    .filter(Boolean)
    .join("\n");
}

function historyMessages(raw: unknown, question: string) {
  const list = Array.isArray(raw) ? (raw as ChatTurn[]) : [];
  const trimmed = list.slice(-MAX_HISTORY);
  const messages: { role: "user" | "assistant"; content: string }[] = [];

  for (const turn of trimmed) {
    const role = turn?.role === "assistant" ? "assistant" : turn?.role === "user" ? "user" : null;
    const content = asText(turn?.content);
    if (!role || !content) continue;
    messages.push({ role, content: content.slice(0, MAX_QUESTION) });
  }

  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || last.content !== question) {
    messages.push({ role: "user", content: question });
  }

  return messages;
}

function toGeminiContents(turns: { role: "user" | "assistant"; content: string }[]) {
  return turns.map((turn) => ({
    role: turn.role === "assistant" ? "model" : "user",
    parts: [{ text: turn.content }],
  }));
}

export async function POST(req: Request) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { success: false, error: "GEMINI_API_KEY is not set on the backend." },
      { status: 500 }
    );
  }

  let body: {
    question?: unknown;
    recipe_data?: RecipeIn | null;
    messages?: unknown;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const question = asText(body.question).slice(0, MAX_QUESTION);
  if (!question) {
    return NextResponse.json({ success: false, error: "Question is required." }, { status: 400 });
  }

  const recipe = body.recipe_data && typeof body.recipe_data === "object" ? body.recipe_data : null;
  const hasRecipe = Boolean(recipe && (asText(recipe.title) || recipe.ingredients?.length || recipe.steps?.length));
  const mode = hasRecipe ? "recipe" : "general";
  const system = buildAskSystemPrompt(mode, hasRecipe ? formatRecipeBlock(recipe as RecipeIn) : undefined);

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: ASK_MODEL,
      contents: toGeminiContents(historyMessages(body.messages, question)),
      config: {
        systemInstruction: system,
        temperature: 0.4,
        maxOutputTokens: 800,
        safetySettings: SAFETY_SETTINGS,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json(
        { success: false, error: "Chomp returned an empty reply. Try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, reply, mode });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ask AI failed.";
    console.warn("⚠️ Ask AI failed:", message);
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }
}
