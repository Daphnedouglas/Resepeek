import { formatScaledIngredient } from "@/lib/scale-amount";
import type { Ingredient, RecipeStep } from "@/types/recipe";

function normalizeKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findIngredient(catalog: Ingredient[], rawName: string) {
  const key = normalizeKey(rawName);
  if (!key) return null;
  return (
    catalog.find((item) => normalizeKey(item.name) === key) ||
    catalog.find((item) => {
      const name = normalizeKey(item.name);
      return name.includes(key) || key.includes(name);
    }) ||
    null
  );
}

/** Match step.ingredientsUsed to the recipe ingredient list. Empty used-list means none. */
export function ingredientsForStep(step: RecipeStep | undefined, catalog: Ingredient[]): Ingredient[] {
  if (!step || !catalog.length) return [];
  const used = Array.isArray(step.ingredientsUsed) ? step.ingredientsUsed : [];
  if (!used.length) return [];

  const matched: Ingredient[] = [];
  const seen = new Set<string>();
  for (const name of used) {
    const item = findIngredient(catalog, name);
    if (!item) continue;
    const key = normalizeKey(item.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    matched.push(item);
  }
  return matched;
}

export function formatStepIngredient(item: Ingredient, multiplier = 1) {
  const { qty, name } = formatScaledIngredient(item, multiplier, item.name);
  return [qty, name].filter(Boolean).join(" ");
}
