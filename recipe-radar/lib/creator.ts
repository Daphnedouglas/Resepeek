export function creatorFromSourceUrl(url?: string | null) {
  if (!url) return "";
  try {
    const match = decodeURIComponent(url).match(/tiktok\.com\/@([^/?#]+)/i);
    return (match?.[1] || "").replace(/^@/, "").trim();
  } catch {
    return "";
  }
}

function tidy(value?: string | null) {
  return String(value || "")
    .replace(/^@/, "")
    .trim();
}

export function isNumericCreator(value?: string | null) {
  return /^\d{5,}$/.test(tidy(value));
}

export function isUsableHandle(value?: string | null) {
  const cleaned = tidy(value);
  if (!cleaned) return false;
  if (cleaned.toLowerCase() === "tiktok") return false;
  if (isNumericCreator(cleaned)) return false;
  return true;
}

export function recipeCreator(recipe?: {
  creatorName?: string | null;
  sourceUrl?: string | null;
} | null) {
  const named = tidy(recipe?.creatorName);
  if (isUsableHandle(named)) return named;
  const fromUrl = creatorFromSourceUrl(recipe?.sourceUrl);
  return isUsableHandle(fromUrl) ? fromUrl : "";
}

export function formatCreator(name: string) {
  const cleaned = tidy(name);
  if (!isUsableHandle(cleaned)) return "";
  return cleaned.includes(" ") ? cleaned : `@${cleaned}`;
}

export function uniqueCreators(
  recipes: { creatorName?: string | null; sourceUrl?: string | null }[]
) {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const recipe of recipes) {
    const name = recipeCreator(recipe);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names.sort((a, b) => a.localeCompare(b));
}

export function sameCreator(left: string, right: string) {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}
