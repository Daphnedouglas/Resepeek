export function extractTikTokUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const match = text.match(/https?:\/\/(?:www\.|vm\.|vt\.)?tiktok\.com\/[^\s<>"']+/i);
  if (match) return match[0].replace(/[),.;!?]+$/g, "");
  return /tiktok\.com/i.test(text) ? text : null;
}

export function tiktokVideoIdFromUrl(url: string) {
  return url.match(/\/video\/(\d{6,})/)?.[1] || "";
}

function normalizeTikTokUrl(url: string) {
  return url.trim().replace(/\/+$/, "").split(/[?#]/)[0].toLowerCase();
}

export function recipeMatchesUrl(
  item: {
    id: string;
    sourceUrl: string;
    recipeData?: { tiktokVideoId?: string; sourceUrl?: string };
  },
  url: string
) {
  const target = normalizeTikTokUrl(url);
  const id = tiktokVideoIdFromUrl(url);
  if (id && (item.id === id || item.recipeData?.tiktokVideoId === id)) return true;
  return [item.sourceUrl, item.recipeData?.sourceUrl || ""].some(
    (source) => source && normalizeTikTokUrl(source) === target
  );
}
