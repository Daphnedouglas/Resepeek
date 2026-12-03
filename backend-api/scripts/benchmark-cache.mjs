// MongoDB cache benchmark for the extraction pipeline.
//
// This round isolates a cold miss: the recipe and the mp4/mp3 are removed
// before the first timed request. A warm-disk miss (recipe not cached, file
// still on disk) is a different case. Pass --warm-media to keep the files.
//
// Each selected share link is also requested as the full /video/<id> link
// after the recipe is cached, so hit time can be compared for the same
// video_ID. The untimed yt-dlp lookup that discovers that id is not a row.
//
//   npm run bench
//   npm run bench -- --limit=5 --round=1
//   npm run bench -- --repeats=1
//   npm run bench -- --warm-media
//
// The backend must already be running (`npm run dev`).
import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

const options = {
  api: "http://localhost:3000",
  urlsFile: path.join("scripts", "benchmark-urls.txt"),
  repeats: 3,
  limit: 5,
  round: 1,
  keep: false,
  coldMedia: true,
};

for (const arg of process.argv.slice(2)) {
  const [flag, value] = arg.replace(/^--/, "").split("=");
  if (flag === "api" && value) options.api = value.replace(/\/$/, "");
  else if (flag === "urls" && value) options.urlsFile = value;
  else if (flag === "repeats" && value) options.repeats = Math.max(1, Number(value));
  else if (flag === "limit" && value) options.limit = Math.max(1, Number(value));
  else if (flag === "round" && value) options.round = Math.max(1, Number(value));
  else if (flag === "keep") options.keep = true;
  else if (flag === "warm-media") options.coldMedia = false;
}

const mediaDir = path.join("public", "videos");

function deleteMedia(videoId) {
  let removed = 0;
  for (const extension of ["mp4", "mp3"]) {
    const file = path.join(mediaDir, `${videoId}.${extension}`);
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
      removed += 1;
    }
  }
  return removed;
}

function loadUrls() {
  if (!fs.existsSync(options.urlsFile)) {
    console.error(`URL list not found: ${options.urlsFile}`);
    process.exit(1);
  }
  const urls = fs
    .readFileSync(options.urlsFile, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const match = line.match(/https?:\/\/[^\s]+/i);
      return match ? match[0].replace(/[),.;]+$/g, "") : "";
    })
    .filter((url) => url && !/\/xxxxx\/?$/i.test(url));

  const placeholders = urls.filter((url) => /\/video\/0{6,}/.test(url));
  const usable = urls.filter((url) => !placeholders.includes(url));

  if (usable.length === 0) {
    console.error(
      `No real URLs in ${options.urlsFile}. Replace the placeholder line with actual TikTok links.`
    );
    process.exit(1);
  }
  return usable;
}

const videoIdFromUrl = (url) => url.match(/\/video\/(\d{6,})/)?.[1] ?? null;

function ytDlpBinary() {
  const binDir = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin");
  const candidates = [path.join(binDir, "yt-dlp.exe"), path.join(binDir, "yt-dlp")];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error("yt-dlp binary is missing. Run npm install inside backend-api.");
  return found;
}

function resolveVideoWithRetry(url) {
  return (async () => {
    let lastError;
    for (let attempt = 0; attempt <= 2; attempt += 1) {
      try {
        if (attempt > 0) {
          const waitMs = attempt * 2000;
          console.log(`  retry ${attempt}/2 resolving id, waiting ${waitMs}ms`);
          console.log(`  ${lastError?.message || ""}`);
          await sleep(waitMs);
        }
        return await resolveVideo(url);
      } catch (error) {
        lastError = error;
        if (!isTransportError(error.message) || attempt === 2) throw error;
      }
    }
    throw lastError;
  })();
}

function resolveVideo(url) {
  return new Promise((resolve, reject) => {
    execFile(
      ytDlpBinary(),
      [url, "--dump-single-json", "--skip-download", "--no-warnings"],
      { maxBuffer: 64 * 1024 * 1024, timeout: 180_000 },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr?.trim().split("\n").pop() || error.message;
          return reject(new Error(detail));
        }
        try {
          const info = JSON.parse(stdout);
          if (!info.id) return reject(new Error("yt-dlp returned no video id"));
          const id = String(info.id);
          const webpage = typeof info.webpage_url === "string" ? info.webpage_url : "";
          const fullUrl = /\/video\/\d{6,}/.test(webpage) ? webpage : `https://www.tiktok.com/video/${id}`;
          resolve({ id, fullUrl });
        } catch (parseError) {
          reject(parseError);
        }
      }
    );
  });
}

const mean = (values) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

function percentile(values, fraction) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

function isTransportError(message) {
  return /getaddrinfo|ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT|TransportError|fetch failed|network/i.test(
    message || ""
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function extractWithRetry(url) {
  let last = await extract(url);
  for (let attempt = 1; attempt <= 2 && !last.ok && isTransportError(last.error); attempt += 1) {
    const waitMs = attempt * 2000;
    console.log(`\n     retry ${attempt}/2 after transport error, waiting ${waitMs}ms`);
    console.log(`     ${last.error}`);
    await sleep(waitMs);
    last = await extract(url);
  }
  return last;
}

function recipeHash(recipe) {
  if (!recipe) return "";
  const stable = {
    title: recipe.title ?? "",
    category: recipe.category ?? "",
    isVegetarianPossible: Boolean(recipe.isVegetarianPossible),
    isQuick: Boolean(recipe.isQuick),
    ingredients: recipe.ingredients ?? [],
    steps: recipe.steps ?? [],
  };
  return crypto.createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

const seconds = (ms) => `${(ms / 1000).toFixed(2)}s`;

async function extract(url) {
  const startedAt = performance.now();
  let response;
  let payload = {};

  try {
    response = await fetch(`${options.api}/api/extract`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    payload = await response.json().catch(() => ({}));
  } catch (error) {
    return {
      ok: false,
      error: `Cannot reach ${options.api}: ${error.message}`,
      clientMs: 0,
      meta: { failureStage: "network" },
    };
  }

  const clientMs = performance.now() - startedAt;

  if (!response.ok || payload.success !== true) {
    return {
      ok: false,
      error: payload.error || `HTTP ${response.status}`,
      clientMs,
      meta: payload.meta ?? { failureStage: "request" },
    };
  }

  return { ok: true, clientMs, meta: payload.meta ?? {}, recipe: payload.recipe_data };
}

function fieldsFromMeta(meta = {}, clientMs = 0, failureFallback = "") {
  const serverMs = meta.totalMs ?? 0;
  return {
    cacheHit: Boolean(meta.cacheHit),
    cacheSource: meta.cacheSource ?? "",
    clientMs,
    serverMs,
    networkMs: Math.max(0, clientMs - serverMs),
    stages: meta.stages ?? {},
    apiCalls: meta.apiCalls ?? {},
    ytDlpByStage: meta.ytDlpByStage ?? { metadata: 0, download: 0 },
    bytesDownloaded: meta.bytesDownloaded ?? 0,
    bytesReused: meta.bytesReused ?? 0,
    groqUsage: meta.groqUsage ?? {},
    cacheAgeSeconds: meta.cacheAgeSeconds ?? "",
    failureStage: meta.failureStage || failureFallback,
    billableAiCalls: meta.billableAiCalls ?? 0,
  };
}

function printStageMeans(title, rows) {
  if (!rows.length) return;
  const totals = {};
  for (const row of rows) {
    for (const [stage, ms] of Object.entries(row.stages || {})) {
      totals[stage] = (totals[stage] ?? 0) + ms;
    }
  }
  console.log(`\n${title}`);
  console.log("-".repeat(72));
  const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const totalStageMs = ranked.reduce((sum, [, ms]) => sum + ms, 0);
  for (const [stage, ms] of ranked) {
    const share = totalStageMs ? (ms / totalStageMs) * 100 : 0;
    console.log(
      `${stage.padEnd(16)}${seconds(ms / rows.length).padStart(9)}   ${share.toFixed(1)}% of timed stages`
    );
  }
  return totals;
}

function stageMeans(totals, count) {
  if (!totals || !count) return {};
  return Object.fromEntries(
    Object.entries(totals).map(([stage, ms]) => [stage, Number((ms / count).toFixed(1))])
  );
}

function describe(label, rows) {
  const client = rows.map((row) => row.clientMs);
  const server = rows.map((row) => row.serverMs);
  return {
    label,
    count: rows.length,
    meanClient: mean(client),
    medianClient: percentile(client, 0.5),
    minClient: Math.min(...client),
    maxClient: Math.max(...client),
    p95Client: percentile(client, 0.95),
    meanServer: mean(server),
  };
}

const allUrls = loadUrls();
const urls = allUrls.slice(0, options.limit);
const runTimestamp = new Date().toISOString();
const uri = process.env.MONGODB_URI;

if (!uri) {
  console.error("MONGODB_URI is not set. Run this through `npm run bench`.");
  process.exit(1);
}

await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
const recipes = mongoose.connection.collection("recipes");

console.log("MongoDB cache benchmark");
console.log("=".repeat(72));
console.log(`API            : ${options.api}`);
console.log(`Videos         : ${urls.length} of ${allUrls.length} (test_round ${options.round})`);
console.log(`Requests/video : 1 cold miss + ${options.repeats} short-link hit(s), then ${options.repeats} full-link hit(s)`);
console.log(`Miss run       : ${options.coldMedia ? "cold (recipe and media deleted first)" : "warm-disk (media kept)"}`);
console.log(`Started        : ${runTimestamp}`);
console.log(`Database       : ${mongoose.connection.name}`);
console.log("=".repeat(72));

const results = [];

async function runSeries({ url, videoId, linkType, missFirst, missHash: inheritedMissHash = "" }) {
  const attempts = missFirst ? options.repeats + 1 : options.repeats;
  let missHash = inheritedMissHash;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const expected = missFirst && attempt === 0 ? "miss" : "hit";
    process.stdout.write(`  ${linkType} request ${attempt + 1} (expect ${expected}) ... `);
    const outcome = await extractWithRetry(url);
    const fromRecipe = outcome.recipe?.tiktokVideoId ? String(outcome.recipe.tiktokVideoId) : videoId;
    const hash = recipeHash(outcome.recipe);
    if (expected === "miss" && outcome.ok && hash) missHash = hash;
    const hashMatchesMiss = !outcome.ok || expected === "miss" || !missHash ? "" : hash === missHash ? "yes" : "no";

    if (!outcome.ok) {
      const stage = outcome.meta?.failureStage || "request";
      console.log(`FAILED — ${stage}: ${outcome.error}`);
      results.push({
        url,
        videoId: fromRecipe || videoId,
        linkType,
        testRound: options.round,
        runTimestamp,
        recipeSha256: hash,
        hashMatchesMiss,
        attempt,
        expected,
        failed: true,
        error: outcome.error,
        ...fieldsFromMeta(outcome.meta, outcome.clientMs),
      });
      continue;
    }

    const row = {
      url,
      videoId: fromRecipe || videoId,
      linkType,
      testRound: options.round,
      runTimestamp,
      recipeSha256: hash,
      hashMatchesMiss,
      attempt,
      expected,
      failed: false,
      error: "",
      ...fieldsFromMeta(outcome.meta, outcome.clientMs),
    };
    results.push(row);
    const tag = row.cacheHit ? "HIT " : "MISS";
    console.log(
      `${tag} via ${row.cacheSource} • ${seconds(row.clientMs)} client / ${seconds(row.serverMs)} server • ${row.billableAiCalls} AI calls`
    );
    if (row.expected !== (row.cacheHit ? "hit" : "miss")) {
      console.log(`     ⚠️  expected a cache ${row.expected} but got a ${row.cacheHit ? "hit" : "miss"}`);
    }
    if (hashMatchesMiss === "no") {
      console.log("     ⚠️  recipe hash does not match this video's miss");
    }
  }
  return missHash;
}

for (const [videoIndex, url] of urls.entries()) {
  console.log(`\n[${videoIndex + 1}/${urls.length}] resolving ${url}`);
  let resolved;
  try {
    resolved = await resolveVideoWithRetry(url);
  } catch (error) {
    console.log(`  FAILED to resolve id — ${error.message}`);
    results.push({
      url,
      videoId: videoIdFromUrl(url),
      linkType: videoIdFromUrl(url) ? "full" : "short",
      attempt: 0,
      expected: "miss",
      failed: true,
      error: error.message,
      ...fieldsFromMeta({ failureStage: "metadata" }, 0),
    });
    continue;
  }

  const { id, fullUrl } = resolved;
  console.log(`  video_ID ${id}`);

  if (!options.keep) {
    const { deletedCount } = await recipes.deleteMany({ tiktokVideoId: id });
    const mediaRemoved = options.coldMedia ? deleteMedia(id) : 0;
    console.log(`  cleared ${deletedCount} cache entry + ${mediaRemoved} media file(s)`);
  }

  const missHash = await runSeries({
    url,
    videoId: id,
    linkType: videoIdFromUrl(url) ? "full" : "short",
    missFirst: true,
  });

  if (fullUrl !== url) {
    console.log(`  control ${fullUrl}`);
    await runSeries({
      url: fullUrl,
      videoId: id,
      linkType: "full",
      missFirst: false,
      missHash,
    });
  }
}

await mongoose.disconnect();

const successful = results.filter((row) => !row.failed);
const failures = results.filter((row) => row.failed);
const hits = successful.filter((row) => row.cacheHit);
const misses = successful.filter((row) => !row.cacheHit);

console.log(`\n${"=".repeat(72)}`);
console.log("RESULTS");
console.log("=".repeat(72));

if (successful.length === 0) {
  console.log("No successful requests, nothing to summarise.");
  console.log(`Failures: ${failures.length}`);
  process.exit(1);
}

const hitRatio = (hits.length / successful.length) * 100;
console.log(`Total requests     : ${results.length} (${successful.length} ok, ${failures.length} failed)`);
console.log(`Distinct videos    : ${new Set(results.map((row) => row.videoId).filter(Boolean)).size}`);
console.log(`URLs in list       : ${urls.length}`);
console.log(`Cache hits         : ${hits.length}`);
console.log(`Cache misses       : ${misses.length}`);
console.log(`Cache hit ratio    : ${hitRatio.toFixed(1)}%`);

console.log("\nLatency (client-side wall clock)");
console.log("-".repeat(72));
console.log(
  ["class", "n", "mean", "median", "min", "max", "p95"]
    .map((header, index) => (index === 0 ? header.padEnd(14) : header.padStart(9)))
    .join("")
);

for (const group of [describe("cache miss", misses), describe("cache hit", hits)]) {
  if (group.count === 0) continue;
  console.log(
    group.label.padEnd(14) +
      String(group.count).padStart(9) +
      seconds(group.meanClient).padStart(9) +
      seconds(group.medianClient).padStart(9) +
      seconds(group.minClient).padStart(9) +
      seconds(group.maxClient).padStart(9) +
      seconds(group.p95Client).padStart(9)
  );
}

if (hits.length && misses.length) {
  const missMean = mean(misses.map((row) => row.clientMs));
  const hitMean = mean(hits.map((row) => row.clientMs));
  console.log(
    `\nSpeed-up           : ${(missMean / hitMean).toFixed(1)}x faster on a cache hit ` +
      `(${seconds(missMean)} -> ${seconds(hitMean)})`
  );
  console.log(`Latency saved      : ${seconds(missMean - hitMean)} per cached request`);
}

const missStages = printStageMeans("Where cache-miss time goes (mean per miss)", misses);
const hitStages = printStageMeans("Where cache-hit time goes (mean per hit)", hits);

const actualAiCalls = successful.reduce((sum, row) => sum + row.billableAiCalls, 0);
const aiCallsPerMiss = misses.length ? mean(misses.map((row) => row.billableAiCalls)) : 0;
const aiCallsWithoutCache = aiCallsPerMiss * successful.length;
const ytDlpMeta = successful.reduce((sum, row) => sum + (row.ytDlpByStage?.metadata ?? 0), 0);
const ytDlpDownload = successful.reduce((sum, row) => sum + (row.ytDlpByStage?.download ?? 0), 0);
const bytesOnMiss = misses.reduce((sum, row) => sum + (row.bytesDownloaded ?? 0), 0);
const bytesReused = misses.reduce((sum, row) => sum + (row.bytesReused ?? 0), 0);
const whisperSec = successful.reduce((sum, row) => sum + (row.groqUsage?.whisperDurationSec ?? 0), 0);
const promptTokens = successful.reduce((sum, row) => sum + (row.groqUsage?.chatPromptTokens ?? 0), 0);
const completionTokens = successful.reduce((sum, row) => sum + (row.groqUsage?.chatCompletionTokens ?? 0), 0);

console.log("\nExternal API usage");
console.log("-".repeat(72));
console.log(`Groq AI calls made          : ${actualAiCalls}`);
console.log(`Groq AI calls per cache miss: ${aiCallsPerMiss.toFixed(1)} (1 Whisper + 1 chat)`);
console.log(`Groq AI calls if no cache   : ${aiCallsWithoutCache.toFixed(0)}`);
console.log(
  `Groq AI calls avoided       : ${(aiCallsWithoutCache - actualAiCalls).toFixed(0)} ` +
    `(${aiCallsWithoutCache ? (((aiCallsWithoutCache - actualAiCalls) / aiCallsWithoutCache) * 100).toFixed(1) : "0"}% reduction)`
);
console.log(`yt-dlp metadata calls       : ${ytDlpMeta}`);
console.log(`yt-dlp download calls       : ${ytDlpDownload}`);
console.log(`yt-dlp invocations          : ${ytDlpMeta + ytDlpDownload}`);
console.log(`Bytes downloaded on misses  : ${bytesOnMiss}`);
console.log(`Bytes reused on misses      : ${bytesReused}`);
console.log(`Whisper audio seconds       : ${whisperSec.toFixed(1)}`);
console.log(`Groq chat prompt tokens     : ${promptTokens}`);
console.log(`Groq chat completion tokens : ${completionTokens}`);
const hashMismatches = successful.filter((row) => row.hashMatchesMiss === "no");
console.log(`Recipe hash mismatches  : ${hashMismatches.length}`);
for (const linkType of ["short", "full"]) {
  const group = hits.filter((row) => row.linkType === linkType);
  if (!group.length) continue;
  console.log(`Mean ${linkType}-link hit     : ${seconds(mean(group.map((row) => row.clientMs)))} (n=${group.length})`);
}

const outDir = "benchmark-results";
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");

const csvHeader = [
  "video_ID",
  "link_type",
  "run_num",
  "hit_or_miss",
  "pre_stage_latency",
  "total_latency",
  "test_round",
  "run_timestamp",
  "video_url",
  "request_no",
  "expected",
  "cache_hit",
  "cache_source",
  "client_ms",
  "server_ms",
  "ytdlp_calls",
  "whisper_calls",
  "chat_calls",
  "mongo_queries",
  "billable_ai_calls",
  "network_ms",
  "yt_dlp_metadata",
  "yt_dlp_download",
  "bytes_downloaded",
  "bytes_reused",
  "whisper_duration_sec",
  "chat_prompt_tokens",
  "chat_completion_tokens",
  "cache_age_seconds",
  "failure_stage",
  "recipe_sha256",
  "hash_matches_miss",
  "stages_json",
].join(",");

const csvRows = results.map((row) =>
  [
    row.videoId ?? "",
    row.linkType ?? "",
    row.attempt + 1,
    row.failed ? "fail" : row.cacheHit ? "hit" : "miss",
    row.stages?.dbLookup ?? "",
    Number(row.clientMs || 0).toFixed(1),
    row.testRound ?? options.round,
    row.runTimestamp ?? runTimestamp,
    row.url,
    row.attempt + 1,
    row.expected,
    row.failed ? "" : row.cacheHit,
    row.cacheSource ?? "",
    Number(row.clientMs || 0).toFixed(1),
    row.serverMs ?? "",
    (row.ytDlpByStage?.metadata ?? 0) + (row.ytDlpByStage?.download ?? 0),
    row.apiCalls?.groqWhisper ?? 0,
    row.apiCalls?.groqChat ?? 0,
    row.apiCalls?.mongoQueries ?? 0,
    row.billableAiCalls ?? 0,
    Number(row.networkMs || 0).toFixed(1),
    row.ytDlpByStage?.metadata ?? 0,
    row.ytDlpByStage?.download ?? 0,
    row.bytesDownloaded ?? 0,
    row.bytesReused ?? 0,
    row.groqUsage?.whisperDurationSec ?? 0,
    row.groqUsage?.chatPromptTokens ?? 0,
    row.groqUsage?.chatCompletionTokens ?? 0,
    row.cacheAgeSeconds ?? "",
    row.failureStage ?? "",
    row.recipeSha256 ?? "",
    row.hashMatchesMiss ?? "",
    `"${JSON.stringify(row.stages || {}).replace(/"/g, '""')}"`,
  ].join(",")
);

const csvPath = path.join(outDir, `benchmark-${stamp}.csv`);
fs.writeFileSync(csvPath, [csvHeader, ...csvRows].join("\n"), "utf8");

const summaryPath = path.join(outDir, `summary-${stamp}.json`);
fs.writeFileSync(
  summaryPath,
  JSON.stringify(
    {
      testRound: options.round,
      runTimestamp,
      generatedAt: runTimestamp,
      api: options.api,
      videos: urls.length,
      repeatsPerVideo: options.repeats,
      coldMediaOnMiss: options.coldMedia,
      requests: {
        total: results.length,
        ok: successful.length,
        hits: hits.length,
        misses: misses.length,
        failed: failures.length,
        distinctVideos: new Set(results.map((row) => row.videoId).filter(Boolean)).size,
        urlsInList: urls.length,
      },
      cacheHitRatioPercent: Number(hitRatio.toFixed(2)),
      latencyMs: {
        miss: describe("cache miss", misses),
        hit: describe("cache hit", hits),
      },
      meanStageMsPerMiss: stageMeans(missStages, misses.length),
      meanStageMsPerHit: stageMeans(hitStages, hits.length),
      apiUsage: {
        groqCallsMade: actualAiCalls,
        groqCallsPerMiss: Number(aiCallsPerMiss.toFixed(2)),
        groqCallsIfNoCache: Number(aiCallsWithoutCache.toFixed(0)),
        groqCallsAvoided: Number((aiCallsWithoutCache - actualAiCalls).toFixed(0)),
        ytDlpMetadataCalls: ytDlpMeta,
        ytDlpDownloadCalls: ytDlpDownload,
        ytDlpInvocations: ytDlpMeta + ytDlpDownload,
        bytesDownloadedOnMisses: bytesOnMiss,
        whisperDurationSec: Number(whisperSec.toFixed(2)),
        chatPromptTokens: promptTokens,
        chatCompletionTokens: completionTokens,
      },
      failures: failures.map((row) => ({
        url: row.url,
        videoId: row.videoId,
        failureStage: row.failureStage || "",
        error: row.error,
      })),
    },
    null,
    2
  ),
  "utf8"
);

console.log(`\nSaved per-request data : ${csvPath}`);
console.log(`Saved summary          : ${summaryPath}`);

if (failures.length) {
  console.log(`\n⚠️  ${failures.length} request(s) failed:`);
  for (const row of failures) console.log(`   - ${row.url}: ${row.error}`);
}
