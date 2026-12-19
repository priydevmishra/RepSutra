# Decisions

Choices made where the spec was silent or where a spec item had to change. Newest at the bottom of each section.

## Tooling

- **No Turborepo.** `pnpm -r` runs typecheck/test/build across packages; one fewer dependency. `turbo.json` is not created.
- **Latest stable versions (Dec 2026):** React 19.3, Vite 8 (Rolldown), Tailwind 4.3, Hono 5, Vitest 5, TypeScript 5.9 (not 7, to keep the toolchain conservative), Capacitor 9.
- **Node 24 is required.** The Capacitor 9 CLI refuses older Node. Everything else works on Node 22.18+.
- **Extra dev-only dependencies** (not shipped to users): `typescript-eslint` + `@eslint/js` (needed for ESLint on TypeScript), `jsdom` + `fake-indexeddb` (web tests), `@types/*`, `workbox-window` (peer of `vite-plugin-pwa`; ~2 KB gzip, loaded only in the PWA build).
- **Shared packages ship TypeScript source** (no build step); Vite, Wrangler and Vitest compile it.

## Size budget

- **Client auth uses `@supabase/auth-js` instead of `@supabase/supabase-js`.** It is the auth module that supabase-js wraps (same version, same API). The full client pulled in realtime, storage, postgrest and functions (~35 KB gzip) we never use, because data goes through our API. auth-js (~23 KB gzip) is loaded lazily so it is not in the entry chunk.
- **Dexie is loaded lazily** (`getDb()`), ~30 KB gzip out of the entry chunk.
- **3D viewer uses plain three.js, not react-three-fiber/drei.** r3f imports all of three for its JSX catalog and drei's `Stage` pulled in environment loaders; that chunk was 269–291 KB gzip, over the 220 KB budget. Plain three with `GLTFLoader`, `MeshoptDecoder` and `OrbitControls` is 164 KB gzip. Same behaviour: lazy, one canvas, renders on demand, no pan, disposes GPU resources on close, falls back to the thumbnail.
- **Result:** entry 98 KB gzip (≤ 120), 3D 164 KB (≤ 220), CSS 4 KB (≤ 15), every lazy chunk ≤ 50 KB (checked file by file by `apps/web/scripts/check-chunks.mjs`, since size-limit sums globs).
- `size-limit` runs with `running: false` (no headless Chrome needed in CI).
- `@capacitor/preferences` is not installed: nothing needs it yet (localStorage + IndexedDB cover storage). Fewer plugins = smaller APK.

## Data model

- `template_exercises` gets `is_timed boolean` (reps field holds seconds/minutes, e.g. plank, cardio) and `swapped_from text` (flag for auto-swapped imports).
- `profiles.onboarded_at` marks a finished onboarding.
- `workout_sessions.updated_at` for last-write-wins.
- RLS on child tables (`gym_equipment`, `workout_templates`, `template_exercises`) also checks that the parent row belongs to the caller, not only `user_id`.
- `weekly_stats()` is deferred to phase 4 together with the weekly report.
- `available_exercises(gym)` exists in SQL; the API applies the same rule in TypeScript (`isAvailable` in `packages/shared`) so it is unit-tested and saves a round trip.
- Equipment `thumbnail_url` is null until real renders exist; the app draws a line pictogram per category.

## API

- Added `SUPABASE_ANON_KEY` (var) to the Worker: a client "acting as the caller" (RLS) needs the anon key plus the user's JWT.
- Added `GET /v1/plan/splits` (starter split list) and `GET /v1/exercises?all=1` (full catalog, for names in the plan editor and the 3D sheet).
- `/v1/sync` groups consecutive ops on the same table into one upsert to stay under the Workers free-plan limit of 50 subrequests; a failing group is retried row by row so only bad rows are rejected. `user_id` is always forced to the caller and only allow-listed columns are written.
- For workouts logged offline, `kcal_burned` is computed on the phone by the shared `sessionKcal` formula and sent through `/sync`. `PATCH /sessions/:id` (online path) computes it on the server with the same code.

## App

- Offline cache: one Dexie `cache` table keyed by name (`today`, `plan:<gym>`, `exercises:<gym>`, …) instead of separate `cache_today/cache_exercises/cache_plan` tables. Plus `last_sets` and `bests` for "previous" values and PRs offline.
- PRs on the summary screen are computed on the phone against the best known weight per exercise; an exercise with no history never shows a "PR".
- Outbox ops get strictly increasing timestamps so a session is always sent before its sets.
- Onboarding step 2 (goal) is included in full; it is short.
- Notification permission is requested when the user taps Finish in onboarding (step 6), if any reminder is on.
- Phase 1 schedules only workout reminders and the rest-timer notification. The other reminder toggles are stored and take effect in phase 2.
- Food and Progress tabs show a one-line "coming in an update" empty state.
- Abandon confirmation uses a bottom sheet, not `window.confirm`.

## Media

- **Exercise demo frames are not shipped yet.** The `free-exercise-db` images have open licence questions in that repo's issues (#2, #12), so the app shows a neutral placeholder. The `ExerciseDemo` component already supports two-frame animation once `media_frames` are set. Owner decision 4 is still open.

## Phase 2

- Daily logs (meals, water, sleep, weight) are written through the outbox like workouts, so they work offline. Screens add still-unsynced logs to the server totals (`withPending`), and cached reads refresh after each sync.
- Meal totals are always recomputed from the items by `sumItems` (client and `POST /meals`).
- `GET /meals/recent` returns the last distinct foods for one-tap logging. Favourites: `GET/POST/DELETE /favourites`, `POST /favourites/:id/use`.
- Day totals are summed in code from the raw logs for one local day (`dayBounds`). The `daily_totals` view (now with carbs and fat, migration 0002) stays for SQL reporting.
- Timezone maths uses `Intl` helpers in `packages/shared` (`zonedTime`, `dayBounds`, `localDate`) instead of `@date-fns/tz` (tested with a DST zone). `date-fns` is no longer imported by the app.
- Water shows litres rounded down to 0.1 L (2,950 ml → "2.9 L", matching the spec's examples).
- One `planReminders` function plans every local notification type for 7 days; it reschedules (debounced) when the plan, daily times, logged wake or today's food/water change. Water reminders for today are skipped when on pace. The bedtime notification carries a "Sleeping now" action.
- An open sleep log is kept in localStorage so "I'm up" works offline; one sleep log per wake-up day.
- Settings gained a Profile and goal sheet (body stats, goal, calorie override, sleep target).

## Phase 3

- `AIService` (`apps/api/src/services/ai.ts`) sits on a one-method `ChatProvider` interface; `xaiProvider` uses plain `fetch` to `https://api.x.ai/v1/chat/completions`. Swapping vendors means writing another provider.
- `XAI_MODEL` has no default: AI routes answer 503 until both `XAI_API_KEY` and `XAI_MODEL` are set (pick the model in the xAI console).
- If a reply has the right shape but fails a number check (meal plan not within ±10%), it is retried once and then corrected by code (proportional scaling) rather than thrown away.
- Cache key = sha256(kind + canonical JSON of {input, local day}). Fallback answers are never cached and don't count toward the daily cap. The cap counts today's `ai_suggestions` rows (local day).
- `ai_suggestions` is read and written with the service-role client (the table has no client policies), always filtered by the caller's verified `user_id`.
- `POST /ai/meal-plan` also accepts `slot` + `avoid` so "Swap" re-plans one meal.
- A favourite whose name matches the text exactly is returned without calling the AI.
