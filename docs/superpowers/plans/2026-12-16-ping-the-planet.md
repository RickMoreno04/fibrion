# Ping the planet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the daily AWS-services word game from `BUILD_PROMPT.md` as a Next.js app whose look and motion match `prototype/ping-the-planet.html`, with answers kept server-side.

**Architecture:** One client route renders a full-viewport R3F canvas (static globe parts declarative, dynamic arcs/rings/labels through an imperative `GlobeController`) under a DOM UI driven by a reducer state machine; GSAP timelines in `lib/timeline/` sequence both. Game rules live in pure `lib/*.ts` modules; server logic in `lib/server/*` behind Next.js route handlers, storing data in Postgres (PGlite locally, Amplify Gen 3 managed Postgres when deployed) through one SQL layer.

**Tech Stack:** Next.js 16 (App Router, TS strict, webpack), React 19, three 0.186 + R3F 9 + drei 10, three's EffectComposer (bloom), GSAP 3 + @gsap/react + Flip, Motion 12, Tailwind 4, d3-geo + topojson-client + world-atlas, Zod 4, PGlite / pg, Vitest 4, Playwright + axe-core, sharp (texture pipeline).

**Spec:** `BUILD_PROMPT.md` (product spec) and `docs/superpowers/specs/2026-12-16-ping-the-planet-design.md` (decisions on top).

## Global Constraints

- Title lives in one constant: `TITLE = "Ping the planet"` in `lib/config.ts`.
- Timer 15 s per prompt; server window 15 s + 3 s grace; verdict auto-advance after ~2.2 s readable; no "Next" buttons.
- Day rolls over at 00:00 UTC; day number = days since launch day (2026-12-17) + 1, shown `#014`.
- Tier table (rank, seed share, points, color): 1 Cache hit 38% 5 `#8fb0ff`; 2 Next door 24% 10 `#3ddcff`; 3 Long haul 16% 20 `#2fe3b4`; 4 Far away 11% 35 `#ffb547`; 5 Other side of the world 8% 55 `#ff6fb5`; 6 Orbit 3% 80 `#ffffff`; 0 Packet dropped 0 `#ff4a2e`.
- `ms = round(4 + km/95)` (cache hit 3, orbit 540); `hops = max(3, round(3 + km/1800))` (cache hit 1, orbit uses km 2000).
- `N_MIN = 50`, `N_FULL = 500`; share cutoffs .30/.15/.08/.03/.01 — all in one config object.
- Answer banks never reach the browser; nothing but city ids leaves the browser for location; no IP geolocation.
- Copy strings exactly as section 13; sentence case; no ALL-CAPS or tracked labels.
- Design tokens exactly as section 12.1; fonts Anybody (wdth 50–150, wght 200–900) + IBM Plex Mono 300/400/500 via `next/font/google`.
- Never animate one element with both GSAP and Motion.
- Reduced motion per section 10.9. DPR capped at 2.
- Breakpoint 900 px; test sizes 375×812, 768×1024, 1280×800, 1920×1080.

## Review Focus

- **Reload mid-game:** the player reloads during prompt 3 → the game resumes at prompt 3 (answered prompts shown in the pips), and the server keeps the first start time, so a reload never buys a fresh 15 s. Test in Task 9 (`startPrompt reuses the first start time`) and Task 7 (`resumes at first unanswered prompt`).
- **Double submit:** Enter pressed twice, or Enter at the same moment the timer fires → exactly one submission; the server answers a repeat with 409. Test in Task 9 (`rejects a second answer`) and Task 7 (`submit is ignored while submitting`).
- **Odd input:** `"Amazon  S3 "`, `"AWS Lambda"`, curly apostrophes, `"aws"` alone, `""`, a 500-char string → normalized or dropped, never a crash; server caps answers at 80 chars. Test in Task 2 (`normalize` cases) and Task 9 (`long answer is dropped`).
- **UTC rollover mid-game:** start at 23:59:50 UTC, submit at 00:00:05 → scored against the token's day, not the new day. Test in Task 9 (`token day governs across midnight`).
- **No WebGL:** the canvas fails to create → the DOM game still plays (plain space background). Test in Task 12 e2e (`plays without WebGL`).

---

### Task 1: Scaffold, tokens, fonts, config

**Files:** Create `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (placeholder), `lib/config.ts`.

**Interfaces — Produces:** `TITLE`, `LAUNCH_DAY = "2026-12-17"`, `PROMPT_SECONDS = 15`, `GRACE_SECONDS = 3`, `VERDICT_HOLD_MS = 2200`, `RARITY = { N_MIN, N_FULL, shareCutoffs: [.30,.15,.08,.03,.01] }` from `lib/config.ts`. CSS variables from 12.1 on `:root`, mirrored as Tailwind 4 `@theme` colors (`space`, `panel`, `line`, `signal`, `ember`, `t1`…`t6`). Font CSS vars `--font-display`, `--font-mono`.

- [ ] Write configs; `next.config.ts` traces `content/days/**` into API routes (`outputFileTracingIncludes`).
- [ ] Run `pnpm typecheck && pnpm build` → passes; `pnpm dev` serves `/` with the space background and both fonts.

### Task 2: Pure game rules

**Files:** Create `lib/normalize.ts`, `lib/tiers.ts`, `lib/geo.ts`, `lib/destinations.ts`, `lib/day.ts`, `lib/home.ts`, `lib/share.ts`; tests `tests/unit/{normalize,tiers,geo,destinations,day,home,share}.test.ts`.

**Interfaces — Produces:**
- `normalize(s: string): string` (section 6.2 exactly).
- `type Tier = 0|1|2|3|4|5|6`; `TIERS: Record<Tier, { rank: string; seedShare: number; points: number; color: string; emoji: string }>`; `liveTierFromShare(share): Tier`; `decideTier(seedTier, count, total): Tier`; `latencyMs(km): number`; `hopsFor(km): number`; `statsFor(tier, km): { ms, km, hops }` (tier 1 → 3/0/1, tier 6 → 540/2000/hops(2000), tier 0 → 0/0/0); `seedRarerThan(tier): number` (sum of rarer… prototype `rarerThan`); `buildCurve(shares: number[]): number[]` (≤ 24 buckets, most → least common).
- `type LatLon = { lat: number; lon: number }`; `llToVec3(lat, lon, r) → {x,y,z}`; `vec3ToLL(v) → LatLon`; `kmBetween(a, b): number`; `slerpPath(a, b, n, lift, r) → {x,y,z}[]`; `sunPosition(date: Date): LatLon`.
- `pickDestinations(home: LatLon, regions: Region[]): Record<2|3|4|5, Region & { km: number }>` (section 6.3 code).
- `utcDay(d: Date): string`, `dayNumber(day: string): number`, `formatDayNumber(n) → "#014"`, `msToNextUtcMidnight(d): number`, `formatCountdown(ms) → "hh:mm:ss"`.
- `guessHome(tz: string, offsetMinutes: number, cities: City[]): City`; `nearestCity(lat, lon, cities): City`.
- `buildShareText({ number, homeCity, results }): string` (section 15 format; emoji per tier).

- [ ] Tests first: `normalize` (`"Amazon S3"→"s3"`, `"  AWS   Lambda "→"lambda"`, `"Lambda@Edge"→"lambda@edge"`, curly `’`→`'`, `""→""`); `decideTier` at total 0, 49 (seed), 50 (seed, w=0), 275 (w=.5 blend, rounded), 500 and 900 (live) and each share cutoff; `pickDestinations` for Manila, London, New York, São Paulo, Sydney → four distinct regions with strictly increasing km, all > 350; every city in `cities.json` yields four distinct; `latencyMs(9000)=99`, `hopsFor(0)=3`, `statsFor(1,…)` and `statsFor(6,…)`; `sunPosition` on 2026-06-21 12:00Z lat ≈ +23.4 (±0.6), lon ≈ 0; 2026-12-21 lat ≈ −23.4; 2026-03-20 lat ≈ 0 (±1.5); `formatCountdown(3_723_000)="01:02:03"`; `dayNumber("2026-12-17")=1`; `guessHome("Asia/Manila", -480, …)` → Manila, unknown tz with offset 0 → a city near lat 15, lon 0; `buildShareText` contains no answer strings and matches the section 15 sample.
- [ ] Run `pnpm test` → fail; implement; run → pass.

### Task 3: Content schema, regions, cities, check script

**Files:** Create `content/schema.ts`, `content/regions.json`, `content/cities.json`, `content/aws-products.json` (snapshot of official names from aws.amazon.com/products), `scripts/check-content.ts`, 3 sample days; test `tests/unit/content.test.ts`.

**Interfaces — Produces:** Zod `Answer`, `Prompt`, `Day` (section 7.1), `Region = { code, city, lat, lon }`, `City = { id, city, country, cc, lat, lon, tz? }`; `checkContent(dir, today): string[]` (returns errors) used by the script.

- [ ] Tests: `checkContent` flags a schema miss, a duplicate date, a gap, < 8 answers, an alias repeated in one prompt, < 30 future days, and a name absent from `aws-products.json`.
- [ ] `pnpm check:content` exits 1 on errors, 0 when clean.

### Task 4: Texture pipeline

**Files:** Create `scripts/textures.mjs`; outputs `public/textures/{day,night,water,elevation,clouds}-{2k,4k,8k}.webp` (+ `.ktx2` if an encoder is available), `public/geo/{land-110m,countries-110m}.json`.

- [ ] Script downloads NASA Blue Marble (Dec), Black Marble 2016, Blue Marble topography, cloud layer; rasterizes the water mask from Natural Earth land via d3-geo SVG → sharp; resizes to 8192/4096/2048 wide equirectangular; clouds get alpha = luminance.
- [ ] Run `pnpm textures` → files exist; 4K day < 2.5 MB.

### Task 5: Globe scene

**Files:** Create `lib/scene/controller.ts`, `components/globe/{GlobeScene,Earth,Atmosphere,Clouds,Borders,Stars,RegionMarkers,HomePin,Satellite,Labels}.tsx`, `components/globe/shaders/{earth,atmosphere,clouds,arc}.glsl.ts`, `components/globe/Arc.ts`, `components/globe/GhostArcs.ts`.

**Interfaces — Produces (`GlobeController`):** `state: { rot, target, follow, followK, spin, dist, stage: {x,y}, lights }`; `baseDist(): number`; `aimAt(v: Vector3, k = .75)`; `setHome(home: LatLon)`; `homeVec(): Vector3`; `regionVec(r: LatLon): Vector3`; `satLocal(): Vector3`; `ring(v, color, size, dur?)`; `beam(v, color, height, keep?)`; `arc(curve, color, radius, opts) → ArcHandle { uniforms, dispose() }`; `greatArc(a, b, lift) → Curve3`; `orbitCurve(home, sat) → Curve3`; `ghostPing(opts?) → GhostInfo | null`; `cometHead(color) / hideHead()`; `pulseSat()`; `project(v, always?) → { x, y, visible }`; `addAnchor(el, v, always?) / removeAnchor(el)`; `onReady: Promise<void>`. Exposed through `getController()` in `lib/scene/controller.ts`.

- [ ] Port shaders from the prototype (section 11.2–11.6 formulas); camera 34° FOV; rotation easing; real sun; bloom .75/.55/.7, ACES 1.05; DPR ≤ 2; textures 4K desktop / 2K phone, clouds after first frame; procedural stars.
- [ ] Verify by screenshot against `references/prototype-screens/01` (eclipse) and `02` (landing).

### Task 6: DOM chrome, landing, boot intro

**Files:** Create `components/game/{TopBar,ProgressPips,LocationChip,LiveFeed,Landing,SkipIntro,RollingNumber}.tsx`, `lib/timeline/bootIntro.ts`, `lib/rolling.ts`; test `tests/unit/rolling.test.ts`.

**Interfaces — Produces:** `rollingColumns(prev: string, next: string): { rebuild: boolean; digits: (number | string)[] }` (pure digit math for `RollingNumber`); `<RollingNumber value: string | number className? />`; `buildBootIntro(ctrl, el: IntroEls, opts: { reduced: boolean }): gsap.core.Timeline`; `introSeenToday(): boolean` / `markIntroSeen()` (`ptp:introSeen=YYYY-MM-DD`).

- [ ] Test `rollingColumns` (same length → no rebuild; "999"→"1,000" rebuild; separators static).
- [ ] Intro timeline per 10.1 table; skip on click/key/tap → `progress(1)`; same-day return skips.

### Task 7: Game state machine with mock API

**Files:** Create `components/game/{Game,Console,TimeBar,Hud,DestChip,VerdictCard,RouteMiniMap,RarityCurve,Summary}.tsx`, `components/game/state.ts`, `lib/api.ts`, `lib/mockApi.ts`, `lib/timeline/{pingSequence,chipToCard,summary}.ts`; tests `tests/unit/state.test.ts`.

**Interfaces — Consumes:** Tasks 2, 5, 6. **Produces:** `type Phase = "boot"|"intro"|"landing"|"prompt"|"pinging"|"verdict"|"summary"`; `reducer(state, action)` with actions `ready`, `introDone`, `start`, `promptShown`, `submit`, `result`, `arrived`, `advance`, `resume(results)`; API types from section 14.3 in `lib/api.ts` with `createApi(baseUrl)` and `createMockApi(bank)`.

- [ ] Tests: `advance` from verdict 4 → summary; `submit` while `pinging` is ignored; `resume([r0,r1])` → prompt index 2; all five → summary.
- [ ] Ping sequence, fly-in (tier ≥ 4), dropped path, tier 1 path, chip→card FLIP morph with blur stagger, auto-advance, summary hover/click reopen, Esc closes.

### Task 8: Content — 36 days

**Files:** Create `content/days/2026-12-17.json` … `2027-01-21.json` (180 prompts), generated by `scripts/build-days.ts` from `content/source/prompts.ts`.

- [ ] Each prompt ≥ 8 answers obvious → obscure, aliases for common spellings, categories varied within a day, names verified against `content/aws-products.json`.
- [ ] `pnpm check:content` → 0 errors.

### Task 9: Server: store, tokens, endpoints

**Files:** Create `migrations/0001_init.sql`, `lib/server/{db,store,token,content,game,rateLimit,validate}.ts`, `app/api/game/{today,start,submit,recent,leaderboard,me}/route.ts`; tests `tests/unit/server-game.test.ts` (runs on PGlite in memory).

**Interfaces — Produces:** `getToday(day)`, `startPrompt({ promptId, playerKey })`, `submitAnswer(req, ip)` → `SubmitRes` (section 14.3); `recentPings()`, `leaderboard(day)`, `playerDay(playerKey, day)`.

- [ ] Tests: valid answer increments counts and returns seed tier below 50; invalid logs `unmatched` and returns tier 0 + "404"; second answer → 409; expired token (> 18 s) → recorded as timeout drop; `startPrompt reuses the first start time`; `token day governs across midnight`; `long answer is dropped`; 11th submit in a minute → 429; `getToday` payload contains no alias or answer name.
- [ ] Swap `createMockApi` for `createApi` in the app.

### Task 10: Live rarity, auth, streaks

**Files:** Modify `lib/server/game.ts`; create `lib/server/auth.ts`, `components/game/SignIn.tsx`, `lib/streak.ts`; tests `tests/unit/streak.test.ts`.

- [ ] Curve and rarerThan from live counts once total ≥ 50.
- [ ] Streak rules (6.5); anonymous in localStorage; on sign-in merge today's anonymous results and keep the better streak. Amplify Gen 3 email auth wired when the backend exists (blocked on AWS access).

### Task 11: Sharing and OG image

**Files:** Create `app/api/og/route.tsx`, modify `Summary.tsx`.

- [ ] OG: 1200×630, Equal Earth map with the five arcs in tier colors, score, `#014`, title, no answers. Test that the encoded `p` param carries only tiers and destinations.

### Task 12: Responsive, a11y, reduced motion, perf, e2e

**Files:** Create `tests/e2e/{intro,landing,game,keyboard,reduced-motion,a11y,no-webgl}.spec.ts`.

- [ ] Section 12.4 layout at four sizes; aria-live verdict; axe no serious issues; reduced-motion path; leak check (geometry/texture counts stable after 5 games via `renderer.info`).

### Task 13: Deploy, budgets, README, About

**Files:** Create `amplify.jsonc` (via CLI), `README.md`, `app/about/page.tsx`, `.github/workflows/ci.yml`.

- [ ] CI runs lint, typecheck, unit, `check:content`. README documents Amplify Gen 3 deploy, $1/$5 Budgets alerts, free-tier caveat. Deploy waits for the owner's AWS login and explicit go-ahead.
