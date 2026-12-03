# Recipe Radar (Expo)

Android app that turns a TikTok cooking video into a timed recipe. Talks to the sibling `backend-api` Next.js server.

## Stack

- Expo SDK 54 + React Native + TypeScript + expo-router
- Development build required (`expo-share-intent` does **not** work in Expo Go)

## One-time setup

1. Install deps:

```bash
cd recipe-radar
npm install --legacy-peer-deps
```

2. Copy env and point at your API:

```bash
copy .env.example .env
```

Set `EXPO_PUBLIC_API_BASE_URL` to a URL your **phone** can reach (no trailing slash):

- Same Wi-Fi: `http://YOUR_PC_LAN_IP:3000`
- Or Cloudflare tunnel: `https://xxxx.trycloudflare.com`

3. In `backend-api`, set the same public URL as `PUBLIC_BASE_URL` in `.env.local` so video links work on the phone.

## Android test workflow (USB)

1. Enable **Developer options** → **USB debugging** on the phone. Connect USB. Confirm with:

```bash
adb devices
```

2. Start the backend (from `backend-api`):

```bash
npm run dev
```

3. Expose the API if the phone cannot use your LAN IP. Example with Cloudflare quick tunnel:

```bash
cloudflared tunnel --url http://localhost:3000
```

Put that HTTPS URL into both:

- `recipe-radar/.env` → `EXPO_PUBLIC_API_BASE_URL`
- `backend-api/.env.local` → `PUBLIC_BASE_URL`

Restart Metro / Next after changing env.

4. Build and install the **development client** (first time, or after native plugin changes):

```bash
cd recipe-radar
npm run android
```

This runs `expo run:android` (Gradle + install on the connected device/emulator).

5. Later JS-only changes: start Metro and reopen the installed app:

```bash
npx expo start --dev-client
```

Press `a` if needed, or open **recipe-radar** on the phone.

6. Test:

- Paste a TikTok cook link → **Cook**
- Or Share a TikTok link into **Recipe Radar** from the Android share sheet

## Scripts

| Script | Purpose |
|--------|---------|
| `npm start` / `npx expo start` | Metro bundler |
| `npm run android` | Native build + install (`expo run:android`) |
| `npm run lint` | ESLint |

## Project layout

- `app/index.tsx` — Cook / home (paste + share intent)
- `app/recipe.tsx` — Video, ingredients, timed steps
- `lib/api.ts` — `EXPO_PUBLIC_API_BASE_URL` helper
- `context/recipe-context.tsx` — shared recipe state between screens
