export const LLM_CATEGORIES = [
  "asian",
  "western",
  "dessert",
  "breakfast",
  "protein",
  "drinks",
  "other",
] as const;

export type LlmCategory = (typeof LLM_CATEGORIES)[number];

const CATEGORY_SET = new Set<string>(LLM_CATEGORIES);

export function normalizeCategory(value: unknown): LlmCategory {
  const raw = String(value ?? "")
    .toLowerCase()
    .trim();
  return CATEGORY_SET.has(raw) ? (raw as LlmCategory) : "other";
}

export function inferCategory(title: string): LlmCategory {
  const t = title.toLowerCase();
  if (/\b(minuman|jus|teh|kopi|smoothie|milkshake|sirap|bandung|latte|drink|drinks)\b/.test(t)) {
    return "drinks";
  }
  if (/puding|pudding|mousse|strudel|dessert|karamel|caramel|chocolate|kek|cake|kuih/.test(t)) {
    return "dessert";
  }
  if (/sahur|breakfast|pagi|telur mata/.test(t)) return "breakfast";
  if (/mee|nasi|wok|tumis|cili padi|sambal|laksa|rendang|goreng/.test(t)) return "asian";
  if (/steak|chicken|ayam|tenders|protein|daging/.test(t)) return "protein";
  if (/pasta|burger|western|cream|pretzel|baking/.test(t)) return "western";
  return "other";
}

const QUICK_WORDS = /\b(simple|senang|express|cepat|mudah|easy)\b/i;
const AIR_FRYER = /air[\s-]?fryer/i;
const DEEP_FRY = /\b(deep[\s-]?fr(?:y|ied|yer)|goreng celup|minyak banyak)\b/i;

export function resolveQuick(
  title: string,
  steps: { description?: string }[] | undefined,
  stored?: unknown
): boolean {
  const text = [title, ...(steps ?? []).map((step) => step.description || "")].join("\n");
  if (AIR_FRYER.test(text)) return false;
  const stepCount = steps?.length ?? 0;
  if (DEEP_FRY.test(text) && stepCount >= 6) return false;
  if (stored === true || stored === false) return stored;
  if (typeof stored === "string") {
    if (/^true$/i.test(stored.trim())) return true;
    if (/^false$/i.test(stored.trim())) return false;
  }
  return QUICK_WORDS.test(text);
}

export function resolveCategory(title: string, stored?: unknown): LlmCategory {
  const normalized = normalizeCategory(stored);
  if (normalized !== "other") return normalized;
  const inferred = inferCategory(title);
  return inferred !== "other" ? inferred : normalized;
}
