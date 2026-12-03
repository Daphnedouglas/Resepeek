const QUALITATIVE =
  /secukup\s*rasa|sedikit|sejumput|ikut\s*selera|to taste|pinch|optional|beberapa/i;

const SPOKEN_NUMBER: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  lapan: 8,
  sembilan: 9,
  sepuluh: 10,
  setengah: 0.5,
  separuh: 0.5,
};

function parseLooseNumber(raw: string): number {
  const trimmed = raw.trim().replace(",", ".");
  const fraction = trimmed.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const num = Number(fraction[1]);
    const den = Number(fraction[2]);
    return den ? num / den : Number.NaN;
  }
  const spoken = SPOKEN_NUMBER[trimmed.toLowerCase()];
  if (spoken != null) return spoken;
  return Number(trimmed);
}

function formatScaled(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

function scaleRange(raw: string, multiplier: number): string | null {
  const match = raw.trim().match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (!match) return null;
  const low = parseLooseNumber(match[1]);
  const high = parseLooseNumber(match[2]);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return null;
  return `${formatScaled(low * multiplier)}-${formatScaled(high * multiplier)}`;
}

/** Multiply a baseline amount. Descriptive strings and null stay untouched. */
export function scaleAmount(
  amount: number | string | null | undefined,
  multiplier: number
): string | number | null {
  if (amount == null || amount === "") return amount ?? null;
  if (typeof amount === "string") {
    const trimmed = amount.trim();
    if (!trimmed || QUALITATIVE.test(trimmed)) return trimmed;
    const ranged = scaleRange(trimmed, multiplier);
    if (ranged) return ranged;
    const parsed = parseLooseNumber(trimmed);
    if (!Number.isFinite(parsed)) return trimmed;
    return formatScaled(parsed * multiplier);
  }
  if (!Number.isFinite(amount)) return amount;
  return formatScaled(amount * multiplier);
}

export type ParsedQuantity = {
  amount: number | string | null;
  unit: string;
  name: string;
};

const UNIT =
  "g|kg|ml|l|oz|lb|tsp|tbsp|cup|cawan|sdm|sdk|sudu(?:\\s+(?:besar|kecil))?|biji|ulas|ketul|cengkih|cm|inch";

export function parseIngredientQuantity(item: {
  name: string;
  amount?: number | string | null;
  unit?: string | null;
}): ParsedQuantity {
  if (item.amount != null && item.amount !== "") {
    return {
      amount: item.amount,
      unit: item.unit?.trim() || "",
      name: item.name,
    };
  }

  const raw = item.name.trim();
  const rangeInName = raw.match(
    new RegExp(
      `^(\\d+(?:[.,]\\d+)?)\\s*[-–]\\s*(\\d+(?:[.,]\\d+)?)(?:\\s+(${UNIT}))?\\s*(.*)$`,
      "i"
    )
  );
  if (rangeInName) {
    return {
      amount: `${rangeInName[1]}-${rangeInName[2]}`,
      unit: (rangeInName[3] || "").trim(),
      name: (rangeInName[4] || raw).trim() || raw,
    };
  }
  const leading = raw.match(
    new RegExp(`^(\\d+(?:[.,]\\d+)?(?:\\/\\d+)?)\\s*(${UNIT})?\\s*(.*)$`, "i")
  );
  if (leading) {
    const amount = parseLooseNumber(leading[1]);
    return {
      amount: Number.isFinite(amount) ? amount : leading[1],
      unit: (leading[2] || "").trim(),
      name: (leading[3] || raw).trim() || raw,
    };
  }

  return { amount: null, unit: "", name: raw };
}

export function formatScaledIngredient(
  item: { name: string; amount?: number | string | null; unit?: string | null },
  multiplier: number,
  displayName: string
) {
  const parsed = parseIngredientQuantity(item);
  const scaled = scaleAmount(parsed.amount, multiplier);
  const qty = [scaled, parsed.unit].filter((part) => part != null && part !== "").join(" ");
  const name = displayName !== item.name ? displayName : parsed.name;
  return { qty, name };
}
