import { getEstimatedMinutes } from "@/lib/cook-time";
import { parseIngredientQuantity, scaleAmount } from "@/lib/scale-amount";
import type { Ingredient, RecipeData, SavedRecipe } from "@/types/recipe";

export type GroceryTone = "live" | "accent" | "chili" | "card";

export type GroceryOrigin = {
  recipeId: string;
  index: number;
};

export type GroceryItem = {
  id: string;
  name: string;
  qty: string;
  note: string;
  done?: boolean;
  inPantry?: boolean;
  ingredientIndex?: number;
  origins?: GroceryOrigin[];
};

export type GroceryAisle = {
  id: string;
  aisle: string;
  title: string;
  tone: GroceryTone;
  items: GroceryItem[];
};

export type SyncedSource = {
  id: string;
  title: string;
  tag: string;
};

export type GroceryList = {
  aisles: GroceryAisle[];
  sources: SyncedSource[];
  mergedCount: number;
  demo: boolean;
};

const AISLE_META: { id: string; aisle: string; title: string; tone: GroceryTone }[] = [
  { id: "produce", aisle: "", title: "PRODUCE & FRESH AROMATICS", tone: "accent" },
  { id: "dairy", aisle: "", title: "DAIRY & REFRIGERATED", tone: "accent" },
  { id: "protein", aisle: "", title: "MEAT, FISH & PROTEIN", tone: "accent" },
  { id: "pantry", aisle: "", title: "PANTRY, CONDIMENTS & OILS", tone: "accent" },
  { id: "baking", aisle: "", title: "BAKING & CHOCOLATE", tone: "accent" },
];

const KEYWORDS: Record<string, string[]> = {
  baking: [
    "chocolate",
    "coklat",
    "cocoa",
    "kakao",
    "vanilla",
    "vanila",
    "baking powder",
    "serbuk penaik",
    "yeast",
    "ragi",
    "icing",
    "frosting",
    "cocoa powder",
  ],
  dairy: [
    "cream",
    "krim",
    "milk",
    "susu",
    "butter",
    "mentega",
    "cheese",
    "keju",
    "yogurt",
    "yoghurt",
    "egg",
    "telur",
    "whipping",
    "mozzarella",
    "parmesan",
    "ghee",
    "condensed",
    "evaporated",
  ],
  protein: [
    "chicken",
    "ayam",
    "beef",
    "daging",
    "pork",
    "lamb",
    "kambing",
    "fish",
    "ikan",
    "prawn",
    "shrimp",
    "udang",
    "tofu",
    "tahu",
    "tempeh",
    "tempe",
    "meat",
    "steak",
    "bacon",
    "sausage",
    "minced",
    "ground beef",
  ],
  produce: [
    "scallion",
    "spring onion",
    "green onion",
    "daun bawang",
    "onion",
    "bawang",
    "garlic",
    "ginger",
    "halia",
    "chili",
    "chilli",
    "cili",
    "cabai",
    "tomato",
    "cucumber",
    "timun",
    "lemon",
    "lime",
    "limau",
    "lettuce",
    "cabbage",
    "kobis",
    "carrot",
    "wortel",
    "coriander",
    "ketumbar",
    "mint",
    "basil",
    "selasih",
    "lemongrass",
    "serai",
    "pandan",
    "shallot",
    "potato",
    "kentang",
    "mushroom",
    "cendawan",
    "bean sprout",
    "tauge",
    "spinach",
    "kangkung",
    "sawi",
    "celery",
    "parsley",
    "herb",
    "vegetable",
    "sayur",
    "avocado",
    "capsicum",
    "bell pepper",
    "lengkuas",
    "galangal",
    "kunyit",
    "turmeric",
  ],
  pantry: [
    "oil",
    "minyak",
    "soy",
    "kicap",
    "vinegar",
    "cuka",
    "sauce",
    "sos",
    "oyster",
    "tiram",
    "salt",
    "garam",
    "sugar",
    "gula",
    "pepper",
    "lada",
    "spice",
    "serbuk",
    "powder",
    "flour",
    "tepung",
    "rice",
    "nasi",
    "noodle",
    "mee",
    "mi ",
    "pasta",
    "sesame",
    "bijan",
    "sambal",
    "coconut",
    "santan",
    "honey",
    "madu",
    "ketchup",
    "mayo",
    "mustard",
    "fish sauce",
    "budu",
    "belacan",
    "seasoning",
    "stock",
    "kuah",
    "msg",
    "maggi",
    "olive",
    "sesame oil",
    "chili flake",
    "cili kering",
    "dried chili",
  ],
};

const STAPLES =
  /^(salt|garam|sugar|gula pasir|gula|pepper|lada hitam|lada|cooking oil|minyak masak|minyak|soy sauce|kicap|sesame|bijan|toasted sesame)/i;

const DEMO_AISLES: GroceryAisle[] = [
  {
    id: "produce",
    aisle: "",
    title: "PRODUCE & FRESH AROMATICS",
    tone: "accent",
    items: [
      { id: "scallion", name: "SCALLIONS / GREEN ONIONS", qty: "2 bunches", note: "Crispy chili noodles • beef stir-fry" },
      { id: "garlic", name: "FRESH GARLIC BULB", qty: "1 head", note: "Finely minced, all 3 recipes" },
      { id: "ginger", name: "FRESH GINGER ROOT", qty: "80g", note: "Thumb-sized piece • peel then grate" },
    ],
  },
  {
    id: "dairy",
    aisle: "",
    title: "DAIRY & REFRIGERATED",
    tone: "accent",
    items: [
      { id: "cream", name: "HEAVY WHIPPING CREAM", qty: "500ml total", note: "Instant mousse 300ml • beef stir-fry 200ml" },
      { id: "butter", name: "UNSALTED BUTTER", qty: "100g", note: "Gold cubes, European-style if possible" },
    ],
  },
  {
    id: "pantry",
    aisle: "",
    title: "PANTRY, CONDIMENTS & OILS",
    tone: "accent",
    items: [
      { id: "vinegar", name: "CHINKIANG BLACK VINEGAR", qty: "1 bottle", note: "Medium chili / dark soy" },
      { id: "szechuan", name: "SZECHUAN CHILI FLAKES", qty: "3 tbsp", note: "Toasted, numbing heat" },
      {
        id: "sesame",
        name: "TOASTED SESAME",
        qty: "Already in home pantry",
        note: "Skip if you have it — check off",
        inPantry: true,
        done: true,
      },
    ],
  },
  {
    id: "baking",
    aisle: "",
    title: "BAKING & CHOCOLATE",
    tone: "accent",
    items: [
      { id: "choc", name: "70% DARK CHOCOLATE BARS", qty: "200g (2 bars)", note: "Mousse folds for the TikTok texture" },
    ],
  },
];

const DEMO_SOURCES: SyncedSource[] = [
  { id: "n", title: "CRISPY CHILI NOODLES", tag: "20 MIN" },
  { id: "m", title: "INSTANT MOUSSE", tag: "8 MIN" },
  { id: "b", title: "BEEF STIR FRY", tag: "18 MIN" },
];

function normalizeKey(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u024f\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyAisle(name: string): string {
  const hay = ` ${normalizeKey(name)} `;
  if (/(cili kering|chili flake|chilli flake|dried chili|dried chilli|serbuk cili)/.test(hay)) return "pantry";
  for (const id of ["baking", "dairy", "protein", "produce", "pantry"] as const) {
    if (KEYWORDS[id].some((word) => hay.includes(` ${normalizeKey(word)} `))) return id;
  }
  return "pantry";
}

function cookTag(recipe: RecipeData) {
  const minutes = Math.round(getEstimatedMinutes(recipe.steps));
  if (minutes > 0) return `${minutes} MIN`;
  const count = recipe.ingredients?.length ?? 0;
  return count ? `${count} INGR` : "TIKTOK";
}

function sourceId(recipe: RecipeData, fallback: string) {
  return recipe.tiktokVideoId || recipe.sourceUrl || fallback;
}

function formatQty(amount: number | string | null, unit: string) {
  if (amount == null || amount === "") return unit || "";
  return [amount, unit].filter((part) => part != null && part !== "").join(" ").trim();
}

type SourceRecipe = {
  id: string;
  title: string;
  recipe: RecipeData;
  multiplier: number;
};

type MergeBucket = {
  key: string;
  name: string;
  aisleId: string;
  recipes: string[];
  numeric: Record<string, number>;
  extras: string[];
  staple: boolean;
  origins: GroceryOrigin[];
};

function addIngredient(
  bucket: Map<string, MergeBucket>,
  item: Ingredient,
  recipeTitle: string,
  multiplier: number,
  origin?: GroceryOrigin
) {
  const parsed = parseIngredientQuantity(item);
  const key = normalizeKey(parsed.name) || normalizeKey(item.name);
  if (!key) return;

  const scaled = scaleAmount(parsed.amount, multiplier);
  let entry = bucket.get(key);
  if (!entry) {
    entry = {
      key,
      name: parsed.name || item.name,
      aisleId: classifyAisle(parsed.name || item.name),
      recipes: [],
      numeric: {},
      extras: [],
      staple: STAPLES.test(parsed.name || item.name),
      origins: [],
    };
    bucket.set(key, entry);
  }
  if (!entry.recipes.includes(recipeTitle)) entry.recipes.push(recipeTitle);
  if (origin && !entry.origins.some((item) => item.recipeId === origin.recipeId && item.index === origin.index)) {
    entry.origins.push(origin);
  }

  if (typeof scaled === "number" && Number.isFinite(scaled)) {
    const unit = (parsed.unit || "").toLowerCase();
    entry.numeric[unit] = (entry.numeric[unit] ?? 0) + scaled;
    return;
  }
  const text = formatQty(scaled, parsed.unit);
  if (text && !entry.extras.includes(text)) entry.extras.push(text);
}

export function buildMissingGroceryList(
  recipe: RecipeData,
  multiplier: number,
  indices: number[]
): GroceryList {
  const ingredients = recipe.ingredients ?? [];
  const picked = indices
    .map((index) => ({ index, item: ingredients[index] }))
    .filter((entry): entry is { index: number; item: Ingredient } => !!entry.item);

  const byAisle = new Map<string, GroceryItem[]>();
  for (const { index, item } of picked) {
    const parsed = parseIngredientQuantity(item);
    const scaled = scaleAmount(parsed.amount, multiplier);
    const qty = formatQty(scaled, parsed.unit);
    const aisleId = classifyAisle(parsed.name || item.name);
    const list = byAisle.get(aisleId) ?? [];
    list.push({
      id: `ing-${sourceId(recipe, "live")}-${index}`,
      name: (parsed.name || item.name).toUpperCase(),
      qty: qty,
      note: recipe.title,
      ingredientIndex: index,
      origins: [{ recipeId: sourceId(recipe, "live"), index }],
    });
    byAisle.set(aisleId, list);
  }

  const aisles = AISLE_META.map((meta) => ({
    ...meta,
    items: byAisle.get(meta.id) ?? [],
  })).filter((aisle) => aisle.items.length > 0);

  return {
    aisles,
    sources: [
      {
        id: sourceId(recipe, "live"),
        title: recipe.title.toUpperCase(),
        tag: cookTag(recipe),
      },
    ],
    mergedCount: 0,
    demo: false,
  };
}

export function buildCartGroceryList(
  entries: {
    recipeId: string;
    recipe: RecipeData;
    indices: number[];
    multiplier: number;
  }[]
): GroceryList {
  const bucket = new Map<string, MergeBucket>();
  const sources: SyncedSource[] = [];

  for (const entry of entries) {
    if (!entry.indices.length) continue;
    sources.push({
      id: entry.recipeId,
      title: entry.recipe.title.toUpperCase(),
      tag: `${entry.indices.length} ITEMS`,
    });
    const ingredients = entry.recipe.ingredients ?? [];
    for (const index of entry.indices) {
      const item = ingredients[index];
      if (!item) continue;
      addIngredient(bucket, item, entry.recipe.title, entry.multiplier, {
        recipeId: entry.recipeId,
        index,
      });
    }
  }

  const aisles = AISLE_META.map((meta) => {
    const items: GroceryItem[] = [...bucket.values()]
      .filter((entry) => entry.aisleId === meta.id)
      .map((entry) => {
        const summed = Object.entries(entry.numeric)
          .filter(([, value]) => value > 0)
          .map(([unit, value]) => formatQty(Math.round(value * 10) / 10, unit));
        const qty = [...summed, ...entry.extras].filter(Boolean).join(" + ");
        return {
          id: `${meta.id}-${entry.key}`,
          name: entry.name.toUpperCase(),
          qty,
          note: entry.recipes.join(" • "),
          origins: entry.origins.length ? entry.origins : undefined,
          ingredientIndex: entry.origins.length === 1 ? entry.origins[0].index : undefined,
        };
      });
    return { ...meta, items };
  }).filter((aisle) => aisle.items.length > 0);

  return {
    aisles,
    sources,
    mergedCount: [...bucket.values()].filter((entry) => entry.recipes.length > 1).length,
    demo: false,
  };
}

export function demoGroceryList(): GroceryList {
  return {
    aisles: DEMO_AISLES,
    sources: DEMO_SOURCES,
    mergedCount: 2,
    demo: true,
  };
}

export function buildGroceryList(args: {
  displayRecipe: RecipeData | null;
  recents: SavedRecipe[];
  servingMultiplier: number;
  localizeRecipe: (recipe: RecipeData) => RecipeData;
}): GroceryList {
  const sources: SourceRecipe[] = [];

  if (args.displayRecipe) {
    sources.push({
      id: sourceId(args.displayRecipe, "live"),
      title: args.displayRecipe.title,
      recipe: args.displayRecipe,
      multiplier: args.servingMultiplier,
    });
  }

  for (const recent of args.recents) {
    const recipe = args.localizeRecipe(recent.recipeData);
    const id = recent.id || sourceId(recipe, recent.sourceUrl);
    if (sources.some((item) => item.id === id || item.title === recipe.title)) continue;
    sources.push({ id, title: recipe.title, recipe, multiplier: 1 });
    if (sources.length >= 3) break;
  }

  const withIngredients = sources.filter((item) => (item.recipe.ingredients ?? []).length > 0);
  if (!withIngredients.length) return demoGroceryList();

  const bucket = new Map<string, MergeBucket>();
  for (const source of withIngredients) {
    for (const ingredient of source.recipe.ingredients ?? []) {
      addIngredient(bucket, ingredient, source.title, source.multiplier);
    }
  }

  const aisles = AISLE_META.map((meta) => {
    const items: GroceryItem[] = [...bucket.values()]
      .filter((entry) => entry.aisleId === meta.id)
      .map((entry) => {
        const summed = Object.entries(entry.numeric)
          .filter(([, value]) => value > 0)
          .map(([unit, value]) => formatQty(Math.round(value * 10) / 10, unit));
        const qty = [...summed, ...entry.extras].filter(Boolean).join(" + ") || (entry.staple ? "Already in home pantry" : "");
        return {
          id: `${meta.id}-${entry.key}`,
          name: entry.name.toUpperCase(),
          qty: entry.staple && !summed.length ? "Already in home pantry" : qty,
          note: entry.recipes.join(" • "),
          inPantry: entry.staple,
          done: entry.staple,
          origins: entry.origins.length ? entry.origins : undefined,
        };
      });
    return { ...meta, items };
  }).filter((aisle) => aisle.items.length > 0);

  return {
    aisles,
    sources: withIngredients.map((item) => ({
      id: item.id,
      title: item.title.toUpperCase(),
      tag: cookTag(item.recipe),
    })),
    mergedCount: [...bucket.values()].filter((entry) => entry.recipes.length > 1).length,
    demo: false,
  };
}
