import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const MODEL = process.env.GEMINI_ASK_MODEL || "gemini-3.5-flash-lite";

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function extractJsonObject(raw: string) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) return raw.slice(start, end + 1);
  return raw.trim();
}

export async function POST(req: Request) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { success: false, error: "GEMINI_API_KEY is not set on the backend." },
      { status: 500 }
    );
  }

  let body: { recipe?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const recipe = body.recipe;
  if (!recipe || typeof recipe !== "object") {
    return NextResponse.json({ success: false, error: "Recipe is required." }, { status: 400 });
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        {
          role: "user",
          parts: [{ text: JSON.stringify(recipe) }],
        },
      ],
      config: {
        temperature: 0,
        systemInstruction: `Translate this cooking recipe from Bahasa Melayu into natural English.
Return ONE JSON object with the same keys you were given.
Translate title, ingredient name, unit, amount when it is a Malay phrase, substitute, step description, spokenDuration, and ingredientsUsed.
Keep numbers and the category, isQuick, isVegetarianPossible, startTime, and endTime unchanged.
Keep Malaysian brand names as written: Kewpie (not QP) and Jalen (not Jalin). Do not replace them with a generic product.
Translate rumpai laut as seaweed.
Do not leave other Malay words in the English text. Keep a dish name in Malay only when it has no everyday English name, such as nasi lemak.
Output only the JSON object.`,
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      return NextResponse.json({ success: false, error: "Translator returned nothing." }, { status: 502 });
    }

    const translated = JSON.parse(extractJsonObject(raw)) as Record<string, unknown>;
    if (!asText(translated.title) && !Array.isArray(translated.steps)) {
      return NextResponse.json({ success: false, error: "Translator returned an unusable recipe." }, { status: 502 });
    }

    return NextResponse.json({ success: true, recipe: translated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not translate this recipe.";
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }
}
