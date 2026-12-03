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

/** TikTok user ids are numeric; unique_id handles look like KhairulAming. */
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

export function resolveCreatorName(input: {
  creatorName?: string | null;
  sourceUrl?: string | null;
  uploader?: string | null;
  uploader_id?: string | null;
  channel?: string | null;
  creator?: string | null;
  uploader_url?: string | null;
  webpage_url?: string | null;
  channel_url?: string | null;
}) {
  const candidates = [
    input.channel,
    creatorFromSourceUrl(input.uploader_url),
    creatorFromSourceUrl(input.channel_url),
    creatorFromSourceUrl(input.webpage_url),
    creatorFromSourceUrl(input.sourceUrl),
    input.uploader,
    input.creator,
    input.creatorName,
    input.uploader_id,
  ];

  for (const candidate of candidates) {
    const handle = tidy(candidate);
    if (isUsableHandle(handle)) return handle;
  }

  return "";
}
