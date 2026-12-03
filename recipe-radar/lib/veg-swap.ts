import type { Ingredient, RecipeData, RecipeStep } from "@/types/recipe";

const SWAPS: { test: RegExp; en: string; ms: string }[] = [
  { test: /\b(minced beef|ground beef|beef mince|daging lembu kisar|daging kisar)\b/i, en: "minced tempeh", ms: "tempe kisar" },
  { test: /\b(beef|steak|daging lembu|lembu)\b/i, en: "tempeh", ms: "tempe" },
  { test: /\b(chicken|ayam)\b/i, en: "tofu", ms: "tauhu" },
  { test: /\b(pork|bacon|ham|babi)\b/i, en: "tempeh", ms: "tempe" },
  { test: /\b(prawn|shrimp|udang)\b/i, en: "firm tofu", ms: "tauhu keras" },
  { test: /\b(fish|salmon|ikan)\b/i, en: "mushroom", ms: "cendawan" },
  { test: /\b(sausage|sosej)\b/i, en: "vegetarian sausage", ms: "sosej vegetarian" },
  { test: /\b(meat|daging)\b/i, en: "tempeh", ms: "tempe" },
];

function looksMalay(text: string) {
  return /[à-ü]|\b(daging|ayam|ikan|udang|lembu|babi|tauhu|tempe|cendawan|kisar)\b/i.test(text);
}

export function fallbackVegSubstitute(name: string) {
  const hit = SWAPS.find((rule) => rule.test.test(name));
  if (!hit) return null;
  return looksMalay(name) ? hit.ms : hit.en;
}

export function resolveVegSubstitute(item: Ingredient) {
  const stored = String(item.substitute ?? "").trim();
  if (stored && stored.toLowerCase() !== "null") return stored;
  if (item.isVegetarian && !fallbackVegSubstitute(item.name)) return null;
  return fallbackVegSubstitute(item.name);
}

export function canOfferVegMode(recipe?: RecipeData | null) {
  if (!recipe) return false;
  if (recipe.isVegetarianPossible) return true;
  return (recipe.ingredients ?? []).some((item) => resolveVegSubstitute(item));
}

export function vegIngredientName(item: Ingredient, vegMode: boolean) {
  if (!vegMode) return item.name;
  return resolveVegSubstitute(item) || item.name;
}

export function vegIngredients(ingredients: Ingredient[], vegMode: boolean): Ingredient[] {
  if (!vegMode) return ingredients;
  return ingredients.map((item) => {
    const swap = resolveVegSubstitute(item);
    if (!swap) return item;
    return { ...item, name: swap, isVegetarian: true, substitute: item.name };
  });
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function vegStepText(description: string, ingredients: Ingredient[], vegMode: boolean) {
  if (!vegMode) return description;
  let next = description;
  for (const item of ingredients) {
    const swap = resolveVegSubstitute(item);
    if (!swap || !item.name || swap.toLowerCase() === item.name.toLowerCase()) continue;
    next = next.replace(new RegExp(escapeRegExp(item.name), "gi"), swap);
  }
  for (const rule of SWAPS) {
    next = next.replace(rule.test, looksMalay(description) ? rule.ms : rule.en);
  }
  return next;
}

export function vegSteps(steps: RecipeStep[], ingredients: Ingredient[], vegMode: boolean): RecipeStep[] {
  if (!vegMode) return steps;
  return steps.map((step) => ({
    ...step,
    description: vegStepText(step.description, ingredients, true),
    ingredientsUsed: (step.ingredientsUsed ?? []).map((name) => {
      const match = ingredients.find((item) => item.name === name);
      return match ? vegIngredientName(match, true) : name;
    }),
  }));
}
