import { NextResponse } from "next/server";
import { execFile } from "child_process";
import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { Groq } from "groq-sdk";

import { isUsableHandle, resolveCreatorName } from "../lib/creator";
import connectDB from "../lib/mongodb";
import Recipe from "../lib/models/Recipe";
import ShortLink, { type IShortLink } from "../lib/models/ShortLink";
import { resolveCategory, resolveQuick } from "../lib/categories";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// llama-3.3-70b-versatile was retired for free/developer tiers on 2026-08-16.
const RECIPE_MODEL = process.env.GROQ_RECIPE_MODEL || "openai/gpt-oss-120b";

const publicDir = path.join(process.cwd(), "public", "videos");
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

function getPublicBaseUrl() {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (!base) {
    throw new Error(
      "PUBLIC_BASE_URL is not set. Add it to .env.local (e.g. your Cloudflare tunnel or http://YOUR_LAN_IP:3000)."
    );
  }
  return base;
}

function videoPublicUrl(videoId: string) {
  return `${getPublicBaseUrl()}/videos/${videoId}.mp4`;
}

const ffmpegCandidates = [
  path.join(process.cwd(), "ffmpeg.exe"),
  path.join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg.exe"),
  path.join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg"),
];
const resolvedFfmpeg = ffmpegCandidates.find((candidate) => fs.existsSync(candidate));
if (resolvedFfmpeg) {
  ffmpeg.setFfmpegPath(resolvedFfmpeg);
} else {
  console.warn("⚠️ No bundled ffmpeg found; relying on ffmpeg being on PATH.");
}

// No ffprobe binary ships with ffmpeg-static, so stream detection reads the
// report `ffmpeg -i` prints to stderr. It exits non-zero because no output
// file is given, which is expected here.
function probeStreams(filePath: string) {
  return new Promise<{ hasVideo: boolean; hasAudio: boolean }>((resolve) => {
    execFile(
      resolvedFfmpeg ?? "ffmpeg",
      ["-hide_banner", "-i", filePath],
      { timeout: 30_000 },
      (_error, _stdout, stderr) => {
        const report = stderr ?? "";
        resolve({
          hasVideo: /Stream #\d+:\d+.*: Video:/.test(report),
          hasAudio: /Stream #\d+:\d+.*: Audio:/.test(report),
        });
      }
    );
  });
}

// Optional local mirror of extracted recipes. It is OFF by default because it
// would answer repeat requests from disk and hide MongoDB, which invalidates
// the cache-hit benchmark. Set LOCAL_RECIPE_CACHE=1 only for offline UI work.
const localCacheEnabled = process.env.LOCAL_RECIPE_CACHE === "1";
const cacheDir = path.join(process.cwd(), ".recipe-cache");
if (localCacheEnabled && !fs.existsSync(cacheDir)) {
  fs.mkdirSync(cacheDir, { recursive: true });
}

// Full TikTok links already contain the numeric id, which lets a cache hit
// skip the yt-dlp network lookup entirely.
function videoIdFromUrl(url: string) {
  return url.match(/\/video\/(\d{6,})/)?.[1] ?? null;
}

function shortLinkKey(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "vt.tiktok.com" && host !== "vm.tiktok.com") return null;
    const code = parsed.pathname.replace(/\/+/g, "").trim();
    if (!code) return null;
    return `${host}/${code}`;
  } catch {
    return null;
  }
}

async function rememberShortLink(url: string, videoId: string) {
  const key = shortLinkKey(url);
  if (!key || !videoId) return;
  try {
    await ShortLink.updateOne({ key }, { $set: { tiktokVideoId: videoId } }, { upsert: true });
  } catch (error) {
    console.warn(
      "⚠️ Could not store short-link alias:",
      error instanceof Error ? error.message : error
    );
  }
}

function readCachedRecipe(videoId: string) {
  if (!localCacheEnabled) return null;
  try {
    const file = path.join(cacheDir, `${videoId}.json`);
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function writeCachedRecipe(videoId: string, recipe: unknown) {
  if (!localCacheEnabled) return;
  try {
    fs.writeFileSync(
      path.join(cacheDir, `${videoId}.json`),
      JSON.stringify(recipe, null, 2),
      "utf8"
    );
  } catch (error) {
    console.warn(
      "⚠️ Could not write local recipe cache:",
      error instanceof Error ? error.message : error
    );
  }
}

// Latency + external-call instrumentation. Every response carries a `meta`
// block so the benchmark script can separate cache hits from full pipeline
// runs and count how many paid API calls each request actually made.
type CacheSource = "mongodb-fastpath" | "mongodb" | "local-file" | "pipeline";

function createMetrics() {
  const startedAt = process.hrtime.bigint();
  const stages: Record<string, number> = {};
  const apiCalls = { ytDlp: 0, groqWhisper: 0, groqChat: 0, mongoQueries: 0 };
  const ytDlpByStage = { metadata: 0, download: 0 };
  const groqUsage = { whisperDurationSec: 0, chatPromptTokens: 0, chatCompletionTokens: 0 };
  let bytesDownloaded = 0;
  let bytesReused = 0;
  let cacheAgeSeconds: number | null = null;
  let activeStage: string | null = null;
  let failureStage: string | null = null;

  const elapsedSince = (from: bigint) => Number(process.hrtime.bigint() - from) / 1e6;

  return {
    apiCalls,
    stages,
    ytDlpByStage,
    groqUsage,
    get bytesDownloaded() {
      return bytesDownloaded;
    },
    addBytes(bytes: number) {
      if (bytes > 0) bytesDownloaded += bytes;
    },
    addReusedBytes(bytes: number) {
      if (bytes > 0) bytesReused += bytes;
    },
    noteCacheAge(createdAt: unknown) {
      const created = createdAt ? new Date(createdAt as string | number | Date).getTime() : NaN;
      if (!Number.isFinite(created)) return;
      cacheAgeSeconds = Math.max(0, Math.round((Date.now() - created) / 1000));
    },
    noteYtDlp(stage: "metadata" | "download") {
      apiCalls.ytDlp += 1;
      ytDlpByStage[stage] += 1;
    },
    noteWhisperDuration(seconds: unknown) {
      const value = typeof seconds === "number" ? seconds : Number(seconds);
      if (Number.isFinite(value) && value > 0) groqUsage.whisperDurationSec += value;
    },
    noteChatUsage(usage: { prompt_tokens?: number; completion_tokens?: number } | null | undefined) {
      if (!usage) return;
      groqUsage.chatPromptTokens += usage.prompt_tokens ?? 0;
      groqUsage.chatCompletionTokens += usage.completion_tokens ?? 0;
    },
    markFailure(stage: string) {
      if (!failureStage) failureStage = stage;
    },
    async measure<T>(name: string, fn: () => Promise<T>): Promise<T> {
      const from = process.hrtime.bigint();
      activeStage = name;
      try {
        return await fn();
      } catch (error) {
        if (!failureStage) failureStage = name;
        throw error;
      } finally {
        stages[name] = Math.round(elapsedSince(from) * 10) / 10;
        if (activeStage === name) activeStage = null;
      }
    },
    meta(cacheSource: CacheSource) {
      return {
        cacheHit: cacheSource !== "pipeline",
        cacheSource,
        totalMs: Math.round(elapsedSince(startedAt) * 10) / 10,
        stages,
        apiCalls,
        ytDlpByStage,
        bytesDownloaded,
        bytesReused,
        groqUsage,
        cacheAgeSeconds,
        failureStage: failureStage ?? activeStage,
        // Whisper + chat completions are the calls that consume Groq quota.
        billableAiCalls: apiCalls.groqWhisper + apiCalls.groqChat,
      };
    },
  };
}

type Metrics = ReturnType<typeof createMetrics>;

function ytDlpBinary() {
  const binDir = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin");
  const candidates = [path.join(binDir, "yt-dlp.exe"), path.join(binDir, "yt-dlp")];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error("yt-dlp binary is missing. Run `npm install` inside backend-api.");
  }
  return found;
}

function runYtDlp(args: string[], metrics?: Metrics, stage: "metadata" | "download" = "metadata") {
  if (metrics) metrics.noteYtDlp(stage);
  return new Promise<string>((resolve, reject) => {
    execFile(
      ytDlpBinary(),
      args,
      { maxBuffer: 1024 * 1024 * 64, timeout: 180_000 },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr?.trim().split("\n").pop() || error.message;
          return reject(new Error(`yt-dlp failed: ${detail}`));
        }
        resolve(stdout);
      }
    );
  });
}

// TikTok advertises AAC audio on its h265/bytevc1 variants but sometimes
// delivers them video-only, and a bare `best` selector can even resolve to an
// audio-only stream. Merging the best video with the best audio track and
// preferring h264 avoids both traps, and h264 is the safer codec for playback
// on Android.
async function downloadVideo(targetUrl: string, videoPath: string, metrics?: Metrics) {
  const args = [
    targetUrl,
    "-f",
    "bv*+ba/b",
    "-S",
    "vcodec:h264",
    "--merge-output-format",
    "mp4",
    "-o",
    videoPath,
    "--no-part",
    "--no-warnings",
  ];
  if (resolvedFfmpeg) args.push("--ffmpeg-location", resolvedFfmpeg);
  await runYtDlp(args, metrics, "download");
}

async function ensureVideoDownloaded(
  targetUrl: string,
  videoPath: string,
  metrics?: Metrics
) {
  if (fs.existsSync(videoPath)) {
    const cached = await probeStreams(videoPath);
    if (cached.hasVideo && cached.hasAudio) {
      metrics?.addReusedBytes(fs.statSync(videoPath).size);
      return;
    }
    console.warn("⚠️ Existing MP4 is missing a video or audio track. Re-downloading...");
    fs.rmSync(videoPath, { force: true });
  }

  await downloadVideo(targetUrl, videoPath, metrics);

  if (fs.existsSync(videoPath)) {
    metrics?.addBytes(fs.statSync(videoPath).size);
  }

  if (!fs.existsSync(videoPath)) {
    throw new Error("Video download finished but the MP4 file is missing on disk.");
  }

  const streams = await probeStreams(videoPath);
  if (!streams.hasVideo || !streams.hasAudio) {
    const missing = !streams.hasVideo ? "video" : "audio";
    fs.rmSync(videoPath, { force: true });
    throw new Error(
      `TikTok served this post without a usable ${missing} track (it may be a photo slideshow). Try a different video.`
    );
  }
}

type StructuredIngredient = {
  name?: string;
  amount?: number | string | null;
  unit?: string | null;
  isVegetarian?: boolean;
  substitute?: string | null;
};

type StructuredStep = {
  description?: string;
  startTime?: number;
  endTime?: number;
  spokenDuration?: string | null;
  ingredientsUsed?: unknown;
};

type StructuredRecipe = {
  title?: string;
  ingredients?: StructuredIngredient[];
  steps?: StructuredStep[];
  isVegetarianPossible?: boolean;
  isQuick?: boolean;
  category?: string;
  creatorName?: string;
  sourceUrl?: string;
};

type YtDlpCreatorInfo = {
  uploader?: string;
  uploader_id?: string;
  uploader_url?: string;
  channel?: string;
  channel_url?: string;
  creator?: string;
  webpage_url?: string;
};

function creatorFieldsFromInfo(info: YtDlpCreatorInfo): YtDlpCreatorInfo {
  return {
    uploader: info.uploader,
    uploader_id: info.uploader_id,
    uploader_url: info.uploader_url,
    channel: info.channel,
    channel_url: info.channel_url,
    creator: info.creator,
    webpage_url: info.webpage_url,
  };
}

function creatorNeedsRepair(name?: string | null, sourceUrl?: string | null) {
  return !isUsableHandle(resolveCreatorName({ creatorName: name, sourceUrl }));
}

function fallbackVegSubstitute(name: string) {
  const rules: { test: RegExp; en: string; ms: string }[] = [
    { test: /\b(minced beef|ground beef|beef mince|daging lembu kisar|daging kisar)\b/i, en: "minced tempeh", ms: "tempe kisar" },
    { test: /\b(beef|steak|daging lembu|lembu)\b/i, en: "tempeh", ms: "tempe" },
    { test: /\b(chicken|ayam)\b/i, en: "tofu", ms: "tauhu" },
    { test: /\b(pork|bacon|ham|babi)\b/i, en: "tempeh", ms: "tempe" },
    { test: /\b(prawn|shrimp|udang)\b/i, en: "firm tofu", ms: "tauhu keras" },
    { test: /\b(fish|salmon|ikan)\b/i, en: "mushroom", ms: "cendawan" },
    { test: /\b(sausage|sosej)\b/i, en: "vegetarian sausage", ms: "sosej vegetarian" },
    { test: /\b(meat|daging)\b/i, en: "tempeh", ms: "tempe" },
  ];
  const hit = rules.find((rule) => rule.test.test(name));
  if (!hit) return null;
  const malay = /[à-ü]|\b(daging|ayam|ikan|udang|lembu|babi|tauhu|tempe|cendawan|kisar)\b/i.test(name);
  return malay ? hit.ms : hit.en;
}

function normalizeIngredients(ingredients: StructuredIngredient[] | undefined) {
  if (!Array.isArray(ingredients)) return [];
  return ingredients
    .map((item) => {
      const name = String(item?.name ?? "").trim();
      if (!name) return null;
      const unit = String(item?.unit ?? "").trim();
      const rawAmount = item?.amount;
      let amount: number | string | null = null;
      if (typeof rawAmount === "number" && Number.isFinite(rawAmount)) {
        amount = rawAmount;
      } else if (typeof rawAmount === "string" && rawAmount.trim()) {
        const trimmed = rawAmount.trim();
        const parsed = Number(trimmed.replace(",", "."));
        amount = Number.isFinite(parsed) && trimmed !== "" && /^-?\d/.test(trimmed) ? parsed : trimmed;
      }
      return {
        name,
        amount,
        unit: unit || null,
        isVegetarian: Boolean(item.isVegetarian),
        substitute: String(item.substitute ?? "").trim() || fallbackVegSubstitute(name) || null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item != null);
}

function toSeconds(value: unknown) {
  const parsed = typeof value === "string" ? Number.parseFloat(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : NaN;
}

function normalizeSpokenDuration(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text || /^null$/i.test(text)) return null;
  return text;
}

function normalizeUsedNames(raw: unknown, catalog: { name: string }[]) {
  if (!Array.isArray(raw)) return [];
  const names = catalog.map((item) => item.name);
  const used: string[] = [];
  for (const entry of raw) {
    const query = String(entry ?? "").trim().toLowerCase();
    if (!query) continue;
    const hit =
      names.find((name) => name.toLowerCase() === query) ||
      names.find((name) => name.toLowerCase().includes(query) || query.includes(name.toLowerCase()));
    if (hit && !used.includes(hit)) used.push(hit);
  }
  return used;
}

// Models sometimes emit timestamps as strings, so coerce before the app relies on them.
function normalizeRecipe(recipe: StructuredRecipe): StructuredRecipe {
  const ingredients = normalizeIngredients(recipe.ingredients);
  const steps = Array.isArray(recipe.steps)
    ? recipe.steps
        .map((step) => ({
          description: String(step?.description ?? "").trim(),
          startTime: toSeconds(step?.startTime),
          endTime: toSeconds(step?.endTime),
          spokenDuration: normalizeSpokenDuration(step?.spokenDuration),
          ingredientsUsed: normalizeUsedNames(step?.ingredientsUsed, ingredients),
        }))
        .filter(
          (step) =>
            step.description.length > 0 &&
            Number.isFinite(step.startTime) &&
            Number.isFinite(step.endTime)
        )
    : [];

  return { ...recipe, ingredients, steps };
}

function isUsableRecipe(recipe: StructuredRecipe | null): recipe is StructuredRecipe {
  if (!recipe) return false;
  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) return false;
  return Array.isArray(recipe.steps) && recipe.steps.length > 0;
}

// Whisper often hears "gaulkan" (mix) as "gowangkan". Fix that class of miss
// before the recipe model reads the transcript. Only cooking lookalikes.
function correctCookingHearing(text: string) {
  return String(text ?? "")
    .replace(/\bgowangkan\b/gi, "gaulkan")
    .replace(/\bgaukan\b/gi, "gaulkan")
    .replace(/\bgowalkan\b/gi, "gaulkan")
    .replace(/\bgowang\b/gi, "gaul")
    .replace(/\bgowl\b/gi, "gaul")
    .replace(/\bjalin\b/gi, "Jalen")
    .replace(/\bqp\b/gi, "Kewpie")
    .replace(/\bseaweed\b/gi, "rumpai laut")
    .replace(/\bcengkil\b/gi, "cengkih")
    .replace(/\bdibersirkan\b/gi, "dibersihkan")
    .replace(/\blenyitkan\b/gi, "lenyekkan")
    .replace(/\bmarinatekan\b/gi, "marinasi")
    .replace(/\bmarinate\b/gi, "marinasi")
    .replace(/\bshushu\b/gi, "susu");
}

function extractJsonObject(raw: string) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) return raw.slice(start, end + 1);
  return raw.trim();
}

function groqFailedGeneration(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  const match = text.match(/"failed_generation"\s*:\s*"((?:\\.|[^"\\])*)"/);
  if (!match?.[1]) return "";
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
  }
}

function completionText(completion: {
  choices?: Array<{
    finish_reason?: string | null;
    message?: { content?: string | null; reasoning?: string | null };
  }>;
}) {
  const choice = completion.choices?.[0];
  const message = choice?.message;
  const content = typeof message?.content === "string" ? message.content.trim() : "";
  const reasoning = typeof message?.reasoning === "string" ? message.reasoning.trim() : "";
  return { raw: content || reasoning, finishReason: choice?.finish_reason ?? "" };
}

async function structureRecipe(
  videoTitle: string,
  transcript: string,
  strict: boolean,
  metrics?: Metrics
) {
  const usesReasoning = /gpt-oss/i.test(RECIPE_MODEL);
  const rules = [
    "Return ONE JSON object with EXACTLY these keys: title, ingredients, steps, isVegetarianPossible, category, isQuick.",
    "Write title, ingredient names, units, substitutes, step descriptions, spokenDuration, and ingredientsUsed in the SAME language the creator speaks in the transcript.",
    "If the video is in Malay, keep Malay throughout (e.g. title 'Ayam Masak Merah', ingredient 'Bawang Putih', unit 'ulas', step 'Tumis bawang putih'). Do not translate into English during extraction.",
    "If the video is in English, keep English. If speech is mixed, follow the language used for that dish name, ingredient, or step.",
    '"title" must be a short, appetizing recipe name (3-6 words) that names the DISH itself (e.g. "Ayam Masak Merah", "Creamy Mushroom Pasta") — generate this yourself from the ingredients and cooking method.',
    "Exception for title: if the video caption/description clearly states the dish name (not just hashtags, emojis, or promo filler), use that dish name as title — clean it to a short recipe name. If the caption does not clearly name the dish, keep generating the title from the ingredients and cooking method as above.",
    '"steps" is mandatory and must never be empty. Produce one entry per cooking action, in chronological order.',
    "Merge a run of transcript lines into ONE step when they are the same continuous action, not a new technique. The video may cut or the creator may repeat the same move (crack then immediately add, pour then stir that same mixture, flip the same piece). Use the startTime of the first line and the endTime of the last line. Examples of one step: cracking an egg and putting that egg in; rinsing then draining the same ingredient; stirring until the same mixture looks even. Keep a NEW step when the action, tool, or goal changes (heat the pan, then add onion, then fry until fragrant are three steps). Do not merge only eggs — apply this to every ingredient and action.",
    "If the creator repeats the same action word, write that word once with one spelling. Do not keep a second misspelled copy of it. Gaul said twice is still gaul, not gaul plus a typo.",
    "Use one spelling for each dish, ingredient, and action across the whole recipe. If the first step spells it correctly, every later step must copy that same spelling. Do not invent a later typo of a word already written (a name that was right the first time must not change by one letter afterwards).",
    "A step must be a cooking action. Do not make a step from an introduction, a greeting, or a line that only names the dish or lists ingredients. Skip lines like 'Jom buat kentang', 'hari ini kita masak...', or 'bahan-bahan dia ada...'. Put those ingredients in the ingredients list, not in steps.",
    "Write standard Malay, not a near-miss. If a word almost matches a real cooking word, use the real one: dibersihkan not dibersirkan, lenyetkan not lenyitkan, cengkih not cengkil.",
    "When the recipe is in Malay and a cooking word was heard in English, write the Malay word in the step and in the ingredient name. marinate or marinatekan becomes marinasi. assemble or assemblekan becomes satukan. Do not leave the English verb in the step. Keep brand names such as Kewpie and Jalen.",
    "Every step needs startTime and endTime as plain numbers in seconds, taken from the [start - end] markers in the transcript.",
    "If the creator explicitly states how long a step takes (e.g., 'cook for 10 minutes', 'rebus 15 minit'), put that exact phrase in 'spokenDuration'. If they do not mention a time, return null for 'spokenDuration'. Do not guess.",
    '"ingredientsUsed" is an array of ingredient names from the ingredients list that are added or handled in that step. Use [] if the step is only waiting, stirring, or plating with no new ingredient. Never invent names that are not in ingredients.',
    '"ingredients" entries need name, amount, unit, isVegetarian (boolean), and substitute (a vegetarian swap, or null).',
    "Meat, poultry, and seafood (beef, chicken, fish, prawn, daging, ayam, ikan, udang, and similar) must have isVegetarian false and MUST include a vegetarian substitute. Use tempe/tempeh for beef and minced meat, tauhu/tofu for chicken or prawn, cendawan/mushroom for fish. Do not leave substitute null for these. isVegetarianPossible must be true whenever those swaps exist — a beef dish can still have a vegetarian version.",
    '"amount" is ALWAYS a string of digits when the creator stated a count. Write "2", "200", "0.5", "1.5", never the words dua, dua biji, two, or half. If they said the number as a word, convert it to digits in amount and keep the measure in unit. A range such as 3 to 4 or 3-4 potatoes is amount "3-4" and the ingredient name only, not "3-4" inside the name. Only use a word when there is no real count: "secukup rasa", "sedikit", "sejumput". Use "" if unknown.',
    '"unit" is the measure next to that amount (cawan, sudu besar, g, ml, biji, ulas). Use "" when amount is a phrase like secukup rasa.',
    '"name" is the ingredient only — do not repeat the amount or unit inside name (good: "Tepung bestari", bad: "2 cawan Tepung bestari").',
    "If the creator names an ingredient and then says another one also works (pun boleh, boleh juga, or, atau), keep both in that single ingredient name, joined with ' / ', in the order they said them. Example: fresh milk, then 'susu full cream pun boleh' becomes 'fresh milk / susu full cream'. Say that alternative in the step as well. Do not add a second ingredient row for the optional one, and do not invent an alternative they did not say.",
    "Malaysian brand names: write Kewpie when the creator says or prints QP or Kewpie (mayonnaise). Write Jalen when they say or print Jalen or Jalin. Do not spell it Jalin and do not replace these brands with a generic word.",
    "If the recipe is in Malay and the creator says seaweed, write the ingredient as rumpai laut, not seaweed.",
    "When the creator names an ingredient, write its standard spelling. If the transcript misspells it, use the real name: cengkil is cengkih. shushu in a caption or transcript is susu.",
    "Ingredients from caption: if the video caption/description includes a clear ingredients list (names and/or amounts), use it to fill or correct ingredient name, amount, and unit. Prefer caption amounts/units when the spoken transcript is vague or missing a quantity. Still include ingredients that are only spoken in the transcript and never invent items that appear only as hashtags or promo text. Do not drop spoken cooking steps just because the caption listed ingredients.",
    '"category" must be exactly one of: asian, western, dessert, breakfast, protein, drinks, other.',
    "Use drinks when the creator is making a drink (minuman, jus, teh, kopi, smoothie, milkshake, sirap, and similar). Do not use drinks just because water is an ingredient in a cooked dish.",
    "Use asian for Malay/Chinese/Indian/Thai/Indonesian/Korean/Japanese dishes. western for European/American. dessert for sweets. breakfast for sahur/pagi meals. protein when the dish is built around meat, chicken, fish, or eggs as the main point. other if none fit.",
    '"isQuick" is true only when the creator calls the recipe simple, senang, express, cepat, mudah, or easy. Keep the cuisine category (asian, western, drinks, and so on) as well — isQuick is an extra label, not a replacement.',
    '"isQuick" must be false if the method needs an air fryer, even if they also say senang or express.',
    '"isQuick" must be false for deep-fried recipes with many steps (deep fry, goreng celup, minyak banyak). A short stir-fry can still be quick if they called it simple, senang, or express.',
    "Output only the JSON object, with no commentary or markdown fences.",
  ];

  if (strict) {
    rules.push(
      "Your previous answer was rejected because steps was missing or empty. The steps array is the most important field — build it from the transcript timestamps even if the narration is informal."
    );
  }

  const messages = [
    {
      role: "system" as const,
      content: `You are an expert Malaysian chef converting a cooking video transcript into structured JSON. Keep the creator's spoken language. Video caption (prefer as title when it clearly names the dish; also use any clear ingredients list for name/amount/unit; otherwise context only): ${videoTitle}

${rules.map((rule) => `- ${rule}`).join("\n")}

Shape to follow exactly:
{
  "title": "Recipe Title",
  "ingredients": [{ "name": "Bawang Putih", "amount": "2", "unit": "ulas", "isVegetarian": true, "substitute": null }],
  "steps": [{ "description": "Tumis bawang putih", "startTime": 8.1, "endTime": 12.4, "spokenDuration": "3 minit", "ingredientsUsed": ["Bawang Putih"] }],
  "isVegetarianPossible": true,
  "category": "asian",
  "isQuick": false
}`,
    },
    {
      role: "user" as const,
      content: `Title: ${videoTitle}\nTranscript with timestamps:\n${transcript}`,
    },
  ];

  const ask = async (useJsonMode: boolean) => {
    if (metrics) metrics.apiCalls.groqChat += 1;
    try {
      const completion = await groq.chat.completions.create({
        messages,
        model: RECIPE_MODEL,
        temperature: strict ? 0.1 : 0.2,
        max_completion_tokens: 8192,
        ...(usesReasoning ? { reasoning_effort: "low" as const } : {}),
        ...(useJsonMode ? { response_format: { type: "json_object" as const } } : {}),
      });
      if (metrics) {
        metrics.noteChatUsage(
          (completion as { usage?: { prompt_tokens?: number; completion_tokens?: number } }).usage
        );
      }
      const { raw, finishReason } = completionText(completion);
      if (!raw) {
        console.warn(`⚠️ Groq recipe JSON failed: empty content (finish_reason=${finishReason || "unknown"})`);
        return null;
      }
      return normalizeRecipe(JSON.parse(extractJsonObject(raw)));
    } catch (error) {
      const leftover = groqFailedGeneration(error);
      if (leftover) {
        try {
          return normalizeRecipe(JSON.parse(extractJsonObject(leftover)));
        } catch {
          // fall through to the warning below
        }
      }
      console.warn(
        "⚠️ Groq recipe JSON failed:",
        error instanceof Error ? error.message : error
      );
      return null;
    }
  };

  // gpt-oss spends its token budget on hidden reasoning, then Groq JSON mode
  // returns 400 json_validate_failed with an empty failed_generation. That is
  // not a rate-limit. Ask it for plain text JSON and parse it ourselves.
  if (usesReasoning) return ask(false);

  const first = await ask(true);
  if (isUsableRecipe(first) || !strict) return first;
  console.warn("⚠️ JSON mode rejected. Retrying without schema lock...");
  return ask(false);
}

async function openDatabase(metrics: Metrics) {
  try {
    await metrics.measure("dbConnect", () => connectDB());
    return true;
  } catch (dbError) {
    console.warn(
      "⚠️ MongoDB unavailable, continuing without cache:",
      dbError instanceof Error ? dbError.message : dbError
    );
    return false;
  }
}

async function lookupRecipe(videoId: string, metrics: Metrics) {
  metrics.apiCalls.mongoQueries += 1;
  return metrics.measure("dbLookup", () =>
    Recipe.findOne({ tiktokVideoId: videoId }).lean().exec()
  );
}

function presentRecipe(
  recipe: StructuredRecipe & {
    tiktokVideoId?: string;
    sourceUrl?: string;
    videoUrl?: string;
    creatorName?: string;
  },
  extras: {
    videoId: string;
    videoUrl: string;
    sourceUrl?: string;
    creatorName?: string;
    uploader?: string;
    uploader_id?: string;
    uploader_url?: string;
    channel?: string;
    channel_url?: string;
    creator?: string;
    webpage_url?: string;
  }
) {
  const title = recipe.title || "TikTok Recipe";
  const category = resolveCategory(title, recipe.category);
  const sourceUrl =
    extras.sourceUrl ||
    extras.webpage_url ||
    recipe.sourceUrl ||
    `https://www.tiktok.com/@tiktok/video/${extras.videoId}`;
  const creatorName = resolveCreatorName({
    creatorName: extras.creatorName || recipe.creatorName,
    sourceUrl,
    uploader: extras.uploader,
    uploader_id: extras.uploader_id,
    uploader_url: extras.uploader_url,
    channel: extras.channel,
    channel_url: extras.channel_url,
    creator: extras.creator,
    webpage_url: extras.webpage_url,
  });
  return {
    tiktokVideoId: extras.videoId,
    title,
    videoUrl: extras.videoUrl,
    sourceUrl,
    category,
    isQuick: resolveQuick(title, recipe.steps, recipe.isQuick),
    creatorName,
    isVegetarianPossible:
      Boolean(recipe.isVegetarianPossible) ||
      (recipe.ingredients || []).some((item) => !item.isVegetarian && item.substitute),
    ingredients: recipe.ingredients || [],
    steps: recipe.steps || [],
  };
}

async function presentCachedRecipe(
  cached: StructuredRecipe,
  opts: {
    videoId: string;
    targetUrl: string;
    metrics: Metrics;
    dbReady: boolean;
  }
) {
  let extras: Parameters<typeof presentRecipe>[1] = {
    videoId: opts.videoId,
    videoUrl: videoPublicUrl(opts.videoId),
    sourceUrl: opts.targetUrl,
    creatorName: cached.creatorName,
  };

  if (creatorNeedsRepair(cached.creatorName, opts.targetUrl)) {
    try {
      console.log("   Repairing numeric TikTok creator via yt-dlp metadata...");
      const infoRaw = await opts.metrics.measure("metadata", () =>
        runYtDlp(
          [opts.targetUrl, "--dump-single-json", "--skip-download", "--no-warnings"],
          opts.metrics,
          "metadata"
        )
      );
      const info = JSON.parse(infoRaw) as YtDlpCreatorInfo;
      extras = {
        ...extras,
        ...creatorFieldsFromInfo(info),
        sourceUrl: info.webpage_url || opts.targetUrl,
      };
    } catch (error) {
      console.warn(
        "⚠️ Could not repair creator name:",
        error instanceof Error ? error.message : error
      );
    }
  }

  const presented = presentRecipe(cached, extras);
  if (
    opts.dbReady &&
    isUsableHandle(presented.creatorName) &&
    presented.creatorName !== cached.creatorName
  ) {
    try {
      await Recipe.updateOne(
        { tiktokVideoId: opts.videoId },
        { $set: { creatorName: presented.creatorName } }
      );
    } catch (error) {
      console.warn(
        "⚠️ Could not save repaired creator:",
        error instanceof Error ? error.message : error
      );
    }
  }
  return presented;
}

export async function POST(req: Request) {
  const metrics = createMetrics();

  try {
    const body = await req.json();
    const targetUrl = typeof body?.url === "string" ? body.url.trim() : "";
    if (!targetUrl) {
      return NextResponse.json({ error: "A TikTok video URL is required." }, { status: 400 });
    }

    // Fast path: a full TikTok link already carries the numeric id, so the
    // cache can be answered without a single external network call.
    const quickId = videoIdFromUrl(targetUrl);
    const aliasKey = shortLinkKey(targetUrl);
    let dbReady = false;
    let dbCheckedFor: string | null = null;

    const finishFastHit = async (videoId: string, cached: StructuredRecipe) => {
      metrics.noteCacheAge((cached as { createdAt?: Date }).createdAt);
      console.log(`✅ MONGODB CACHE HIT (${videoId}) — no yt-dlp, no AI calls.`);
      await metrics.measure("videoRepair", () =>
        ensureVideoDownloaded(targetUrl, path.join(publicDir, `${videoId}.mp4`), metrics)
      );
      const presented = await presentCachedRecipe(cached, {
        videoId,
        targetUrl,
        metrics,
        dbReady,
      });
      return NextResponse.json({
        success: true,
        videoUrl: videoPublicUrl(videoId),
        recipe_data: presented,
        meta: metrics.meta("mongodb-fastpath"),
      });
    };

    if (!quickId && aliasKey) {
      dbReady = await openDatabase(metrics);
      if (dbReady) {
        metrics.apiCalls.mongoQueries += 1;
        const alias = await metrics.measure("aliasLookup", () =>
          ShortLink.findOne({ key: aliasKey }).lean<IShortLink | null>().exec()
        );
        const aliasId = alias?.tiktokVideoId ? String(alias.tiktokVideoId) : "";
        if (aliasId) {
          const cached = await lookupRecipe(aliasId, metrics);
          dbCheckedFor = aliasId;
          if (cached) return finishFastHit(aliasId, cached as StructuredRecipe);
        }
      }
    }

    if (quickId) {
      dbReady = await openDatabase(metrics);
      if (dbReady) {
        const cached = await lookupRecipe(quickId, metrics);
        dbCheckedFor = quickId;
        if (cached) return finishFastHit(quickId, cached as StructuredRecipe);
      }

      const localHit = readCachedRecipe(quickId);
      if (localHit && fs.existsSync(path.join(publicDir, `${quickId}.mp4`))) {
        console.log(`✅ LOCAL FILE CACHE HIT (${quickId}).`);
        const presented = await presentCachedRecipe(localHit as StructuredRecipe, {
          videoId: quickId,
          targetUrl,
          metrics,
          dbReady,
        });
        return NextResponse.json({
          success: true,
          videoUrl: videoPublicUrl(quickId),
          recipe_data: presented,
          meta: metrics.meta("local-file"),
        });
      }
    }

    console.log("1. Reading TikTok video details with yt-dlp...");
    const infoRaw = await metrics.measure("metadata", () =>
      runYtDlp([targetUrl, "--dump-single-json", "--skip-download", "--no-warnings"], metrics, "metadata")
    );

    let info: {
      id?: string;
      title?: string;
      description?: string;
      uploader?: string;
      uploader_id?: string;
      uploader_url?: string;
      channel?: string;
      channel_url?: string;
      creator?: string;
      webpage_url?: string;
    };
    try {
      info = JSON.parse(infoRaw);
    } catch {
      metrics.markFailure("metadata");
      throw new Error("yt-dlp returned unreadable video details. Check the TikTok link.");
    }
    if (!info.id) {
      metrics.markFailure("metadata");
      throw new Error("Could not read this TikTok video. It may be private or region-locked.");
    }

    const videoId = String(info.id);
    if (dbReady) await rememberShortLink(targetUrl, videoId);
    const videoTitle = info.title || info.description || "TikTok Recipe";
    // Prefer passing both when they differ so a dish name buried only in the
    // description is still visible to the structure prompt.
    const captionForPrompt = correctCookingHearing(
      info.title && info.description && info.description.trim() !== info.title.trim()
        ? `${info.title}\n${info.description}`
        : videoTitle
    );
    const infoCreator = creatorFieldsFromInfo(info);
    const previewCreator = resolveCreatorName({ ...infoCreator, sourceUrl: targetUrl });
    console.log(
      `   -> id ${videoId} • ${videoTitle.slice(0, 60)}${previewCreator ? ` • @${previewCreator}` : ""}`
    );

    // Short links resolve to their id only after the lookup above, so the
    // cache check happens here instead of on the fast path.
    if (dbCheckedFor !== videoId) {
      if (!dbReady) dbReady = await openDatabase(metrics);
      if (dbReady) {
        await rememberShortLink(targetUrl, videoId);
        const cached = await lookupRecipe(videoId, metrics);
        if (cached) {
          metrics.noteCacheAge((cached as { createdAt?: Date }).createdAt);
          console.log("✅ MONGODB CACHE HIT — skipping AI processing...");
          await metrics.measure("videoRepair", () =>
            ensureVideoDownloaded(targetUrl, path.join(publicDir, `${videoId}.mp4`), metrics)
          );
          const presented = presentRecipe(cached as StructuredRecipe, {
            videoId,
            videoUrl: videoPublicUrl(videoId),
            sourceUrl: info.webpage_url || targetUrl,
            creatorName: (cached as StructuredRecipe).creatorName,
            ...infoCreator,
          });
          if (
            isUsableHandle(presented.creatorName) &&
            presented.creatorName !== (cached as StructuredRecipe).creatorName
          ) {
            try {
              await Recipe.updateOne(
                { tiktokVideoId: videoId },
                { $set: { creatorName: presented.creatorName } }
              );
            } catch (error) {
              console.warn(
                "⚠️ Could not save repaired creator:",
                error instanceof Error ? error.message : error
              );
            }
          }
          return NextResponse.json({
            success: true,
            videoUrl: videoPublicUrl(videoId),
            recipe_data: presented,
            meta: metrics.meta("mongodb"),
          });
        }
      }
    }

    const videoPath = path.join(publicDir, `${videoId}.mp4`);

    const cachedRecipe = readCachedRecipe(videoId);
    if (cachedRecipe) {
      console.log("✅ LOCAL FILE CACHE HIT — skipping AI processing...");
      await metrics.measure("download", () =>
        ensureVideoDownloaded(targetUrl, videoPath, metrics)
      );
      return NextResponse.json({
        success: true,
        videoUrl: videoPublicUrl(videoId),
        recipe_data: presentRecipe(cachedRecipe as StructuredRecipe, {
          videoId,
          videoUrl: videoPublicUrl(videoId),
          sourceUrl: info.webpage_url || targetUrl,
          creatorName: (cachedRecipe as StructuredRecipe).creatorName,
          ...infoCreator,
        }),
        meta: metrics.meta("local-file"),
      });
    }

    console.log("Recipe not found. Starting AI Extraction Pipeline...");

    console.log("2. Downloading MP4 video asset to server public disk...");
    await metrics.measure("download", () => ensureVideoDownloaded(targetUrl, videoPath, metrics));

    console.log("3. Extracting Audio to MP3...");
    const audioPath = path.join(publicDir, `${videoId}.mp3`);
    await metrics.measure(
      "audioExtract",
      () =>
        new Promise((resolve, reject) => {
          if (fs.existsSync(audioPath)) return resolve(true);
          ffmpeg(videoPath)
            .noVideo()
            .audioCodec("libmp3lame")
            .save(audioPath)
            .on("end", () => resolve(true))
            .on("error", (err) => reject(err));
        })
    );

    console.log("4. Listening to Audio for Timestamps (Whisper)...");
    const transcription: any = await metrics.measure("transcribe", async () => {
      metrics.apiCalls.groqWhisper += 1;
      const result = await groq.audio.transcriptions.create({
        file: fs.createReadStream(audioPath),
        model: "whisper-large-v3",
        response_format: "verbose_json",
        language: "ms",
        prompt:
          "Resipi masakan Bahasa Melayu. Tulis perkataan standard: dibersihkan, lenyetkan, cengkih, marinasi, satukan. Bukan dibersirkan, lenyitkan, cengkil, marinate, atau assemble. Jenama: Kewpie (QP), Jalen. Rumpai laut, bukan seaweed. Perkataan memasak: gaul, gaulkan, kacau, tumis, masukkan, pecahkan. Bukan gowang, gowangkan, atau Jalin.",
      });
      metrics.noteWhisperDuration((result as { duration?: number }).duration);
      return result;
    });

    const transcriptWithTimes = transcription.segments
      .map((seg: any) => `[${seg.start.toFixed(2)} - ${seg.end.toFixed(2)}] ${correctCookingHearing(seg.text)}`)
      .join("\n");

    console.log(`5. Structuring JSON Recipe (${RECIPE_MODEL})...`);
    let finalRecipeJson = await metrics.measure("structure", () =>
      structureRecipe(captionForPrompt, transcriptWithTimes, false, metrics)
    );

    if (!isUsableRecipe(finalRecipeJson)) {
      console.warn("⚠️ Model skipped the timed steps. Retrying once with stricter instructions...");
      finalRecipeJson = await metrics.measure("structureRetry", () =>
        structureRecipe(captionForPrompt, transcriptWithTimes, true, metrics)
      );
    }

    if (!isUsableRecipe(finalRecipeJson)) {
      metrics.markFailure("structure");
      throw new Error(
        "The AI returned a recipe without timed steps. Tap extract again — this usually works on the second try."
      );
    }

    const publicVideoUrl = videoPublicUrl(videoId);

    const presented = presentRecipe(finalRecipeJson, {
      videoId,
      videoUrl: publicVideoUrl,
      sourceUrl: targetUrl,
      ...infoCreator,
    });
    writeCachedRecipe(videoId, presented);

    if (dbReady) {
      console.log("6. Saving recipe to MongoDB...");
      try {
        await metrics.measure("dbSave", async () => {
          const newRecipe = new Recipe({
            tiktokVideoId: videoId,
            title: finalRecipeJson.title || videoTitle,
            videoUrl: publicVideoUrl,
            sourceUrl: targetUrl,
            category: resolveCategory(finalRecipeJson.title || videoTitle, finalRecipeJson.category),
            isQuick: presented.isQuick,
            creatorName: presented.creatorName,
            isVegetarianPossible: finalRecipeJson.isVegetarianPossible || false,
            ingredients: finalRecipeJson.ingredients || [],
            steps: finalRecipeJson.steps || [],
          });
          await newRecipe.save();
        });
      } catch (saveError) {
        console.warn(
          "⚠️ Could not cache recipe:",
          saveError instanceof Error ? saveError.message : saveError
        );
      }
    } else {
      console.log("6. Skipping MongoDB save (database unreachable).");
    }

    const meta = metrics.meta("pipeline");
    console.log(
      `✅ PIPELINE COMPLETE in ${(meta.totalMs / 1000).toFixed(1)}s • ${meta.billableAiCalls} AI calls`
    );

    return NextResponse.json({
      success: true,
      videoUrl: publicVideoUrl,
      recipe_data: presented,
      meta,
    });
  } catch (error) {
    console.error("FULL ERROR LOG:", error);
    const message =
      error instanceof Error ? error.message : "Pipeline failed to extract media elements securely.";
    return NextResponse.json(
      { error: message, meta: metrics.meta("pipeline") },
      { status: 500 }
    );
  }
}
