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

## Phase 4

- `weekly_stats(user, week_start, target_kcal, target_protein, target_water)` is a `security invoker` SQL function: callers see only what RLS lets them see; the cron calls it with the service role. Targets are computed in code (rest-day targets, so gym-day extras don't inflate "within 10%") and passed in, keeping every formula in `packages/shared`. Bedtime/wake averages use a circular mean so 23:30 and 00:30 average to 00:00.
- Server reminders (`reminders` rows) exist only when `notify_channel` is `telegram` or `both`. They are rebuilt by `PUT /me/reminders` (toggles) and whenever `PUT /me` changes channel, timezone or daily times; rows keep the toggles as `enabled`. Times come from `serverReminderTimes`, which uses the same `dayTimeline` as the local notifications. Gym reminders are stored with the gym time and skipped by the cron on rest days. Regular breakfast/lunch/dinner reminders stay local-only (the DB type list has only pre/post-workout meals).
- When the channel is `telegram` only, the app cancels its own local reminders (rest timer excepted) so nothing arrives twice.
- Cron (`*/15`): ≤ 20 due reminders, all claimed in one `notification_log` upsert (`ignoreDuplicates` on the unique key) so a retried run never sends twice; one Telegram message per chat per run (several due texts are joined) to respect 1 msg/s/chat; one batch upsert moves `next_fire_at`. Reminders more than 2 h late (outage) are logged `stale` instead of being sent at the wrong time. Statuses: `sent`, `failed`, `muted`, `rest_day`, `stale`, `no_channel`. Reminder texts are built from data loaded once per run (no per-reminder queries), so ~2 subrequests per reminder plus ~8 fixed fit the free plan's 50. Weekly reports run after reminders, only as many as the remaining budget allows (≤ 5). The due-reminders query doubles as the Supabase keepalive.
- `@date-fns/tz` is still not used: `nextLocalOccurrence` / `dueReportWeek` build on the `Intl` helpers (tested with a DST zone).
- Telegram bot commands reuse the normal API routes in-process (`asUser`): the webhook resolves the user from the linked chat and calls `/water`, `/sleep/*`, `/today`, `/ai/*`, `/meals`, `/sessions/:id` with the service-role client and that user's id. Every route filters by `user_id`, so there is no second implementation of logging logic. `ate …` replies with Log/Cancel buttons; Log re-parses the original text (a cache hit, so numbers match what was shown) and stores the meal with the slot closest to now.
- Webhook: 401 without the `X-Telegram-Bot-Api-Secret-Token` header matching `TG_WEBHOOK_SECRET`; otherwise always 200. Link codes are 12 characters from the share alphabet, valid 10 minutes, single use; linking a chat frees it from any earlier account. `/stop` sets `channel_links.muted_until` to the end of the local day.
- Report Share uses the Web Share API with plain text (clipboard fallback) instead of rendering a PNG: drawing SVG charts to a canvas reliably inside the Android WebView needed more code than the feature is worth for v1.
- "Report ready": a card on Today until the report is opened, plus one immediate local notification per report on the next app open. Telegram users also get a short message from the cron.
- Progress › Training: `GET /training` returns weekly volume per primary muscle (this vs last week), workouts per week (8 weeks) and PRs set inside the window, computed by the pure `trainingSummary`.
- The meal-plan API test now plans for tomorrow: today's past slots are skipped by design, so the old test failed when run late in the evening.

## Phase 5

- Health Connect uses `@capgo/capacitor-health` 9.x (MPL-2.0, used unmodified), the maintained community plugin whose major version tracks Capacitor 9 (the older `capacitor-health-connect` stops at Capacitor 5). Dependency outside §3.2 because the spec asks for a community plugin; it is imported lazily and only on Android.
- The plugin's manifest declares read/write permissions for ~25 health types; the app manifest removes all but `READ_SLEEP` and `READ_STEPS` (`tools:node="remove"`), so the Play health declaration and the permission sheet stay minimal. Nothing is written to Health Connect.
- Sleep comes as stage segments; `mergeSleepSamples` (shared, tested) joins non-awake segments less than 60 min apart and drops naps under 2 h. `POST /health/import` keeps one log per wake-up day and never overwrites a manual log (button, notification, Telegram, prompt). Steps go to a new `daily_steps` table (migration 0004, RLS own rows), one row per local day; Today shows "Steps today" when present. Steps are not added to calories burned.
- Sync runs on app open/resume at most every 30 min and from Settings › Health Connect › Sync now (last 7 days).
- Split sharing: `POST /splits/share` stores the week's structure (exercise ids, sets, reps, rest, timed flag; no weights) under a 6-character code; insert runs as the user (RLS `owner_id`). `POST /splits/import` reads the code with the service role (the table has no select policy, so codes cannot be listed), validates the payload, and maps each day with `remapToGym`: unavailable exercises are swapped and keep `swapped_from` (the editor shows "swapped"); ones with no alternative are dropped and counted.
- `GET /me/export` reads every user table as the user (RLS) into one JSON file. In the Android WebView, which cannot download blobs or share files without extra plugins, the JSON is copied to the clipboard instead; browsers download it or use the share sheet.
- `DELETE /me` deletes the auth user with the service role; every table cascades from `auth.users`. The app then clears its local database and storage and signs out. The confirm sheet has no artificial delay.
- `public/privacy.html` is a plain privacy page for the store listing and Health Connect rationale.
- Real Blender models and a fuller equipment catalog are asset work for the owner (pipeline in `assets-pipeline/`). The 3D exercise animation seam is `ExerciseDemo({ exerciseId, … })`, unchanged.

## Visual refresh: 3D equipment and premium UI (owner request, 2026-12-19)

- **Procedural equipment models.** No `.glb` files exist yet, so `features/equipment/machines.ts` builds all 26 seed items from three.js primitives at real scale (graphite clear-coat frames, brushed aluminium, chrome, steel plate stacks, rubber, upholstery with sheen, one accent on pins and knobs). The viewer prefers a real `model_url` when one is set and falls back to the procedural model if it fails, so the 3D button now shows on every card (spec §17.2 said hide it when `model_url` is null).
- **Viewer motion.** `stage.ts` adds a small `RoomEnvironment` for reflections, one soft shadow key light, a rim light and a contact shadow. While the sheet is open the model turns slowly and its moving parts do a slow rep (arms, weight stack, sled, pedals, belt). It pauses while dragging and when the tab is hidden, and with `prefers-reduced-motion` it renders on demand only. This runs a frame loop only while the sheet is open; the spec's "frameloop demand" is kept for reduced motion. Still one live WebGL canvas.
- **Thumbnails are bundled.** `public/equipment/<id>.webp` (480 px, transparent, each ≤ 30 KB, ~590 KB total) are rendered from the same models by `scripts/render-thumbs.mjs` (headless Chrome against `pnpm dev`, page `scripts/thumbs/`). They are not precached by the service worker and load lazily. A hosted `thumbnail_url` still wins. Re-render after changing a model.
- **Size impact.** 3D chunk 165 → 177 KB gzip (≤ 220), entry 105 KB (unchanged, ≤ 120), CSS 4 → 6 KB (≤ 15).
- **Design tokens refined** (deviation from §6.1 values, same rules): off-white/near-black page with a separate card surface, hairline translucent borders, soft elevation shadows on cards, buttons and the segmented control (§6.1 said no shadows except the sheet), frosted top bar, bottom nav and footers, radii 18/14/12, a 24/40 px section/big-number scale with tight tracking, an 11 px uppercase overline style, and an accent-tinted (not solid) selected chip. Still the system font stack (Segoe UI Variable first on Windows), no web fonts, one accent, status colours only for meaning, motion 150–200 ms transform/opacity only.

## Today's session and 3D exercise demos (owner request, 2026-12-19)

- **New Session tab** (`/session`, 5th bottom-nav item, also linked from the Today card). It lists today's plan exercises with the machine each one uses (equipment thumbnail + name, sets × reps); chips preview other workout days. Rest days say so and point to the chips or the plan.
- **Demo sheet.** Tapping an exercise opens `ExerciseGuideSheet`: the animated 3D demo, then "How to do it" steps and "Watch out for" cues with an English / हिंदी toggle (remembered per device in `localStorage`). Steps and cues for all 52 seed exercises live client-side in `features/session/guide.ts`; custom exercises show their own instructions plus general safety cues (Hindi mode notes the steps are English-only).
- **Procedural figure, not Blender assets.** `features/session/rig.ts` builds a stylised muscular mannequin from three.js primitives (lathe limbs with muscle bulges, V-taper torso shells, abs, delts) and poses it with two-bone IK: each key pose names hand-grip and ankle targets plus elbow/knee pole directions, so hands stay on bars and feet stay planted. `patterns.ts` has ~40 movement patterns (press, fly, hinge, squat, row, pull-up, curl, gait, cycling, rowing…) mapped from exercise ids, with a name-based guess for custom exercises and an idle stance as the last fallback. `props.ts` adds simple equipment (bench, barbell, dumbbells, cables and pulleys, pads, treadmill, bike, rower) that follows the hands and feet.
- **Same seam.** `ExerciseDemo` still prefers `media_frames` when present; without frames it lazy-loads `HumanDemo3D` (falls back to the placeholder without WebGL). The workout player gets the demo too, non-interactive and capped at 30 fps. One WebGL canvas at a time; it stops drawing when the tab is hidden, and with reduced motion it starts paused (play button in the sheet).
- **Chunks.** three.js now sits in a named shared `three-*.js` chunk used by both the equipment viewer and the demo (`manualChunks` on `stage.ts`). Size checks: viewer (three + viewer) 171 KB, demo (three + figure) 155 KB, both ≤ 220 KB; entry 89 KB; Session screen chunk 15 KB.

## Realistic body and red "working muscles" in the 3D demos (owner request, 2026-12-20)

- The demo figure is now a realistic human: `apps/web/public/models/human.glb` (507 KB, ~250 KB
  gzip, fetched only when a demo opens). It is built offline by
  `assets-pipeline/human/build_human.py` from MakeHuman's base mesh, targets, skeleton and
  weights, which are **CC0** (no attribution needed). One smooth skinned mesh, 74 bones, no joint
  seams; shoes are the convex hull of each foot; shorts, waistband, socks and shoes are drawn per
  pixel in the shader from rest-pose heights, so their edges stay crisp.
- The body's joints are fitted to the procedural rig (hips 0.92 m, rig limb lengths), so every
  existing pose drives it unchanged. The procedural rig still solves each pose invisibly and keeps
  the props working; `features/session/humanModel.ts` copies the result onto the body (IK from the
  body's own shoulders/hips, spine/neck bends spread over its vertebrae, finger curl, palm roll)
  and reports the body's real hands back to the props. Patterns can set `fist` and `palm`.
- If the body file fails to load, the procedural mannequin is shown as before.
- Working muscles: the GLB bakes 16 muscle regions (two strongest per vertex). `muscles.ts` maps
  each seed exercise to main movers (deep red) and helpers (orange-red); custom exercises fall back
  to their muscle words. The glow swells once per rep. The guide sheet lists them under "Where you
  feel the strain" / "ज़ोर कहाँ पड़ता है".
- The GLB is parsed directly (fixed layout, quantised attributes) instead of GLTFLoader, keeping
  the demo chunk at ~17 KB gzip. It is not precached by the service worker.
