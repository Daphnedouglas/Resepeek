# Resepeek (FYP)

TikTok cooking videos → timed recipes (extract + vault + Cook mode + Ask AI / Chef Chomp).

| Folder | What it is |
|--------|------------|
| `backend-api/` | Next.js API (extract, recipes, Ask AI, video files) |
| `recipe-radar/` | Expo / React Native Android app |
| `eval/` | Objective 1 / 3 evaluation scripts and results |

More detail: `backend-api/README.md`, `recipe-radar/README.md`.

---

## Secrets (not in git)

Copy examples, then fill real values locally. **Never commit** `.env` / `.env.local` / `cookies.txt`.

**Backend** — `backend-api/.env.local` (from `.env.example`):

| Variable | Purpose |
|----------|---------|
| `GROQ_API_KEY` | Whisper + recipe LLM |
| `MONGODB_URI` | Recipe / ShortLink cache |
| `PUBLIC_BASE_URL` | Public base URL phones use for `/videos/...` (no trailing slash) |
| `GEMINI_API_KEY` | Ask AI (Chef Chomp) |
| `GEMINI_ASK_MODEL` | Optional; default `gemini-3.5-flash-lite` |

**App** — `recipe-radar/.env` (from `.env.example`):

| Variable | Purpose |
|----------|---------|
| `EXPO_PUBLIC_API_BASE_URL` | Same public API URL the phone can reach (no trailing slash) |

`PUBLIC_BASE_URL` and `EXPO_PUBLIC_API_BASE_URL` **must match**.

Also needed on the PC: **ffmpeg** on PATH or `backend-api/ffmpeg.exe`. yt-dlp comes via `youtube-dl-exec` after `npm install`.

---

## Run again (checklist)

### 1. Backend

```powershell
cd backend-api
npm install
copy .env.example .env.local
# edit .env.local with real keys + PUBLIC_BASE_URL
npm run dev
```

API: `http://localhost:3000` — extract is `POST /api/extract` with `{ "url": "<tiktok url>" }`.

### 2. Reach the phone (pick one)

- **USB:** keep URLs as `http://127.0.0.1:3000` / `http://localhost:3000`, then from `recipe-radar` run `npm run api:usb` (`adb reverse`).
- **Same Wi‑Fi:** `http://YOUR_PC_LAN_IP:3000` in both env files.
- **Tunnel (no USB):** e.g. ngrok  
  `ngrok http --domain=YOUR_DOMAIN.ngrok-free.dev 3000`  
  set both env URLs to `https://YOUR_DOMAIN.ngrok-free.dev`, restart backend.

### 3. Mobile app

```powershell
cd recipe-radar
npm install --legacy-peer-deps
copy .env.example .env
# set EXPO_PUBLIC_API_BASE_URL to the same public URL
```

`recipe-radar/android/` is **gitignored**. First run (or after a clean clone) needs a native build:

```powershell
npx expo run:android
```

Later JS-only changes:

```powershell
npx expo start --dev-client
```

Release APK (standalone, no Metro): rebuild after setting the public HTTPS API URL:

```powershell
npx expo run:android --variant release
```

Share-to-app needs a **dev/release native build**, not Expo Go (`expo-share-intent`).

---

## Stack (quick)

- App: Expo ~54, React Native 0.81, expo-router, TypeScript  
- Backend: Next.js 16, Mongoose / MongoDB, Groq (Whisper + recipe model), Gemini (Ask AI)  
- Media: yt-dlp (`youtube-dl-exec`), FFmpeg (`fluent-ffmpeg` / `ffmpeg-static`)

---

## For AI agents restoring this project

1. Do **not** invent or commit secrets; read `.env.example` files only.  
2. Install and run `backend-api` before expecting extract/Ask AI to work.  
3. Keep `PUBLIC_BASE_URL` ≡ `EXPO_PUBLIC_API_BASE_URL`.  
4. Phone cannot use PC `localhost` without `adb reverse` or a LAN/tunnel URL.  
5. Do not run `npx expo prebuild --clean` unless the user explicitly asks (android is generated / local).  
6. Extract pipeline and cache live in `backend-api/app/api/extract/route.ts`; Ask AI in `backend-api/app/api/ask/`.  
7. Prefer changing env / docs over refactoring app logic unless asked.
