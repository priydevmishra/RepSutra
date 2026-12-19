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
2. **Supabase** (region Mumbai): enable Email OTP, set the email template to show `{{ .Token }}`. Run `supabase/migrations/0001_init.sql` then `supabase/seed.sql` in the SQL editor (or `supabase db push`).
3. **Web env:** copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in.
4. **API:** in `apps/api/wrangler.jsonc` set `SUPABASE_URL` and `SUPABASE_ANON_KEY`, then:
   ```
   cd apps/api
   npx wrangler login
   npx wrangler secret put SUPABASE_SERVICE_KEY
   npx wrangler deploy
   ```
   Point `VITE_API_URL` at the deployed Worker URL (or `https://api.repsutra.com` once the domain is set up).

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

## Distribution

Attach the APK to a GitHub Release on the owner's repo. Google's developer verification for sideloaded apps expands globally in 2027: register the package name in the Android Developer Console (limited-distribution account, up to 20 devices) before then.
