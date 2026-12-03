# Recipe Radar API

Next.js backend that extracts recipes from TikTok cooking videos (Whisper + Llama via Groq), stores them in MongoDB, and serves video files from `public/videos`.

## Setup

```bash
cd backend-api
npm install
copy .env.example .env.local
```

Fill in:

- `GROQ_API_KEY`
- `MONGODB_URI`
- `PUBLIC_BASE_URL` — same public base URL the phone uses (LAN IP or Cloudflare tunnel), **no trailing slash**

Place `ffmpeg.exe` in this folder (or ensure ffmpeg is on PATH).

## Run

```bash
npm run dev
```

API: `POST /api/extract` with `{ "url": "<tiktok url>" }`.

## Phone access

The Android app cannot call `localhost` on your PC. Either:

1. Use your PC LAN IP (`http://192.168.x.x:3000`) on the same Wi-Fi, or
2. Run a tunnel, e.g. `cloudflared tunnel --url http://localhost:3000`, and set `PUBLIC_BASE_URL` to that HTTPS URL.

Keep `PUBLIC_BASE_URL` in sync with the app’s `EXPO_PUBLIC_API_BASE_URL`.
