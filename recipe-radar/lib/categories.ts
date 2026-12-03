export const VAULT_CATEGORIES = [
  {
    id: "all",
    title: "ALL RECIPES",
    blurb: "Every saved recipes from Tiktok",
    tag: "LIBRARY",
    icon: "utensils" as const,
    featured: true,
    tone: "card" as const,
  },
  {
    id: "quick",
    title: "QUICK & EASY",
    blurb: "Creator said simple, senang, or express. Not air fryer or a long deep-fry.",
    tag: "SENANG",
    icon: "flash-outline" as const,
    tone: "accent" as const,
  },
  {
    id: "asian",
    title: "ASIAN & WOK FLAVORS",
    blurb: "Malay, Chinese, Indian, Thai, and street heat.",
    tag: "ASIAN",
    icon: "noodles" as const,
    tone: "accent" as const,
  },
  {
    id: "western",
    title: "WESTERN CLASSICS",
    blurb: "Comfort mains and skillet hits.",
    tag: "WESTERN",
    icon: "burger" as const,
  },
  {
    id: "dessert",
    title: "DESSERT",
    blurb: "Puddings, kuih, and sweet extracts.",
    tag: "SWEET",
    icon: "ice-cream-outline" as const,
    half: true,
    tone: "accent" as const,
  },
  {
    id: "breakfast",
    title: "BREAKFAST & SAHUR",
    blurb: "Morning and sahur plates.",
    tag: "PAGI",
    icon: "sunny-outline" as const,
    half: true,
  },
  {
    id: "protein",
    title: "PROTEIN+",
    blurb: "Chicken, fish, eggs, and meat-forward dishes.",
    tag: "PROTEIN",
    icon: "barbell-outline" as const,
    half: true,
    tone: "live" as const,
  },
  {
    id: "drinks",
    title: "DRINKS",
    blurb: "Jus, teh, kopi, and other drinks from the clip.",
    tag: "MINUMAN",
    icon: "cafe-outline" as const,
    half: true,
  },
  {
    id: "vegetarian",
    title: "VEGETARIAN",
    blurb: "Extracts the model marked as veg-possible.",
    tag: "VEG",
    icon: "leaf-outline" as const,
    half: true,
    tone: "live" as const,
  },
] as const;

export type VaultCategoryId = (typeof VAULT_CATEGORIES)[number]["id"];

export function recipeDuration(steps?: { endTime?: number }[]) {
  if (!steps?.length) return 0;
  return Math.max(...steps.map((step) => step.endTime || 0));
}

export function recipeMatchesCategory(
  recipe: {
    category?: string;
    isVegetarianPossible?: boolean;
    isQuick?: boolean;
    steps?: { endTime?: number; description?: string }[];
  },
  categoryId: string
) {
  if (categoryId === "all") return true;
  if (categoryId === "vegetarian") return Boolean(recipe.isVegetarianPossible);
  if (categoryId === "quick") return Boolean(recipe.isQuick);
  return (recipe.category || "other") === categoryId;
}
