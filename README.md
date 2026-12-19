# RepSutra

Personal gym companion: pick your gym's equipment, build a weekly split, run workouts with a rest timer, offline first. Android APK (Capacitor) + PWA, Cloudflare Worker API, Supabase.

Status: **phase 1** (customizable workout app as APK). See `DECISIONS.md` for choices made along the way.

## Layout

```
apps/web        React 19 + Vite app, also the Capacitor Android project (apps/web/android)
apps/api        Hono API on Cloudflare Workers
packages/shared formulas, plan logic, valibot schemas (all numbers come from here)
packages/seed   equipment / exercises / splits JSON → supabase/seed.sql
supabase        migration + generated seed
```

## Requirements

- Node 24+, pnpm 10 (`corepack enable`)
- Android Studio (bundles the SDK and JDK) for the APK

## Setup

1. `pnpm install`
2. **Supabase** (region Mumbai): enable Email OTP, set the email template to show `{{ .Token }}`. Run the files in `supabase/migrations/` in order, then `supabase/seed.sql` in the SQL editor (or `supabase db push`).
3. **Web env:** copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in.
4. **API:** in `apps/api/wrangler.jsonc` set `SUPABASE_URL` and `SUPABASE_ANON_KEY`, then:
   ```
   cd apps/api
   npx wrangler login
   npx wrangler secret put SUPABASE_SERVICE_KEY
   npx wrangler deploy
   ```
   Point `VITE_API_URL` at the deployed Worker URL (or `https://api.repsutra.com` once the domain is set up).
5. **AI (optional):** `npx wrangler secret put XAI_API_KEY` and set `XAI_MODEL` in `wrangler.jsonc`.
6. **Telegram (optional):** create a bot with @BotFather, then:
   ```
   npx wrangler secret put TG_BOT_TOKEN
   npx wrangler secret put TG_WEBHOOK_SECRET      # any long random string
   ```
   Set `TG_BOT_USERNAME` (without @) in `wrangler.jsonc` vars, deploy, and register the webhook once:
   ```
   curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     -d url=https://api.repsutra.com/v1/telegram/webhook \
     -d secret_token=<TG_WEBHOOK_SECRET>
   ```
   The 15-minute cron (reminders, weekly reports, keepalive) is enabled in `wrangler.jsonc`.

## Checks

```
pnpm typecheck && pnpm test && pnpm build && pnpm size
pnpm lint
```

## Android APK

Windows PowerShell, from `apps/web` (Linux/macOS: `./gradlew` instead of `.\gradlew.bat`):

```powershell
pnpm android            # vite build --mode native + cap sync android
cd android
.\gradlew.bat assembleRelease
# APK: android\app\build\outputs\apk\release\app-release.apk
```

Signing: create the keystore once and keep it **outside the repo**, backed up:

```powershell
keytool -genkey -v -keystore repsutra-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias repsutra
```

Copy `android/keystore.properties.example` to `android/keystore.properties` and fill it in. Before every shared build, bump `versionCode` (+1) and `versionName` in `android/app/build.gradle`, build with `VERSION_CODE=<same number>` set so the app knows its own version, and set `LATEST_VERSION_CODE` / `LATEST_APK_URL` on the Worker so older installs see "Update available".

To rename the app, change `APP_NAME` / `APP_ID` in `packages/shared/src/app.ts`, `apps/web/capacitor.config.ts` and `applicationId` in `android/app/build.gradle` **before the first APK is shared**.

## Play Store build

From `apps/web` (Linux/macOS: `./gradlew`):

```powershell
pnpm android
cd android
.\gradlew.bat bundleRelease
# AAB: android\app\build\outputs\bundle\release\app-release.aab
```

Upload the `.aab` in Play Console (use Play App Signing; keep the upload keystore backed up). Before the first upload:

- Host `apps/web/public/privacy.html` at `https://repsutra.com/privacy` (it ships with the web build) and use that URL in the store listing. The same URL is set in `android/app/src/main/res/values/strings.xml` for Health Connect.
- Health Connect: Play requires a declaration for health permissions. The app requests only `READ_SLEEP` and `READ_STEPS`; every other permission the plugin declares is removed in `AndroidManifest.xml`.
- Data safety form: email (account), health and fitness data (sleep, steps, workouts, food), not shared with third parties except AI text sent to xAI for estimates.

## Distribution

Attach the APK to a GitHub Release on the owner's repo. Google's developer verification for sideloaded apps expands globally in 2027: register the package name in the Android Developer Console (limited-distribution account, up to 20 devices) before then.
