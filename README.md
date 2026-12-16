# Ping the planet

An AWS quiz with unlimited five-prompt runs and a daily leaderboard. Launch from Singapore and enter one service in 15 seconds per prompt. Rare answers go farther. Routes, latency and hop counts are simulated.

## Run on this computer

Use Node.js 24 or newer and pnpm 12.23.0. The lockfile records the dependency versions. The development and production compilers need access to Google Fonts for Anybody, Jersey 10 and IBM Plex Mono. The built app serves its fonts, server hall, location thumbnails and reef artwork locally.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open [the game](http://127.0.0.1:3000) or [the rules and credits](http://127.0.0.1:3000/about). To use a different port, append `--port 3214`. For a production run, use `pnpm build` followed by `pnpm start --hostname 127.0.0.1`.

There is no AWS setup for local play. On first use the server initializes embedded PostgreSQL with PGlite in `.local/game` and creates a signing key in `.local/game-secret`. Run one server per data directory. Set `PTP_DATA_DIR=memory://` for an isolated, disposable server. The local account form uses test email addresses and scrypt password hashes. No verification email leaves this computer. Use a unique test password. Local data stays out of the hosted database.

### Play and review

Select **Test ping** to watch five sample answers carry Pip from Singapore to Northern California. The totals climb through 100, 300, 650, 1,200 and 2,000 m. The preview never submits answers or changes saved runs, scores or streaks. Choose **Replay test** at the end or press Escape anytime to return to the title.

Pip descends once, accumulates 10 metres per point across five answers, and surfaces once after the last answer. The [distance table](lib/journey.ts) orders 34 Regions by great-circle distance from Singapore. The five-answer total selects the highest threshold reached, including on a final miss. Malaysia unlocks at 250 m, Tokyo at 700 m, Northern California at 2,000 m and Querétaro at 4,000 m. Each rare answer can launch again up to four times without warning. Travel speeds increase with each boost. Misses add no metres. Replay uses the saved answers and the same route. Network kilometres are reported separately.

The [landscape](components/game/landscape.ts) draws regional skylines and the ocean changes between reefs, deep water and kelp forests. Run `node scripts/render-hall.mjs --regions` to regenerate the six regional Three.js halls and their portrait views. The Singapore canopy hall appears on the title screen and at departure in both modes.

The results screen shows your arrival hall and total distance. Use the speaker to enable sound effects for the session. Open the menu for the scoring guide and daily leaderboard. The home icon returns to the title after a game. Visit [the title screen](http://127.0.0.1:3214/?regions=1#title) directly on port 3214 to keep your results and see the opening screen.

* Choose **Play again** for a fresh timed set with a new run ID. Each set has its own score. **Replay** watches your previous trip without submitting answers.
* Skip the startup animation with a tap or key. It plays once per UTC day. Reduced motion skips the intro, camera flights, flashes and digit animation.
* Press Enter to submit. The clock starts on the server and survives a refresh. A verdict advances automatically. Press Enter or tap to move on sooner.
* Hover or focus a summary row to see Pip at that stop. Select a row to open its verdict, or select Pip to revisit your best ping. Escape closes it. Replay uses the saved results and never submits again.
* A completed run counts toward your streak once per UTC day. Guests keep their latest run, daily best, streak and 30 recent totals in browser storage. Signing in on the same browser submits the best verified guest score for that day and keeps the longer streak. The local streak only affects the displayed day count. Signed-in runs are saved in PostgreSQL. Each player has one daily leaderboard entry under a pseudonym. A lower score never replaces a higher one.

## Daily content

The initial schedule covers December 16, 2026 through January 20, 2027 UTC. December 16 is preview #000. December 17 is #001. The title and launch date live in [lib/config.ts](lib/config.ts). The app switches days at midnight UTC. The first run follows the schedule. Each retry advances five sets through the 36-set catalog, wrapping around at the end. The active UTC date controls ranking and streaks throughout.

1. Check a service name against the [AWS catalog](https://aws.amazon.com/products/) and its product guide. Add a stable key, a canonical name and common spellings to [content/catalog.ts](content/catalog.ts). Keep prior names as aliases when a service changes names. See the [AWS Transform MGN announcement](https://aws.amazon.com/about-aws/whats-new/2026/06/aws-transform-mgn-rebrand/) and [Quick Sight history](https://docs.aws.amazon.com/quick/latest/userguide/doc-history.html).
2. Append a five-prompt array to [content/source/upcoming.ts](content/source/upcoming.ts), following [the opening sets](content/source/days.ts). The initial rotation in [sets.ts](content/source/sets.ts) uses four different prompts per topic with a shared answer pool. Keep each day varied and include at least eight answers per prompt. Tiers run from 1 to 6. Avoid changing past questions or their ordering after launch.
3. Run `pnpm build:content` and then `pnpm check:content`. Review the generated files under `content/days/`. The script expands normalized aliases, including compact spellings. Regeneration replaces the scheduled JSON files.
4. Keep at least 30 dates strictly after today. With this initial batch, add another set by December 22, 2026 to keep CI green. The check covers schema, day and prompt IDs, gaps, duplicate dates, categories, aliases, repeated text and catalog membership. An editor still needs to review product availability and whether answers fit a prompt.

The [GitHub Actions workflow](.github/workflows/ci.yml) validates content on pushes and pull requests. Keep the repository private so future answer banks stay private. The web server reads one day at a time. The public bundle contains the city and Region lists.

## Architecture and privacy

The [Three.js scene](scripts/hall.mjs) builds the cabinets, LEDs, ceiling trays, light strips and launch pad, then renders a separate reflection pass for the floor. Run `pnpm render:hall` with Playwright Chromium installed to regenerate [the wide view](public/art/hall.webp) and [the portrait view](public/art/hall-mobile.webp). Use `CHROME_PATH` to select a local Chromium executable. The game uses these pre-rendered views so it can run without WebGL. Both cameras place the pad at 65% of the viewport height. The [country illustrations](docs/art/centers/README.md) appear in the desktop verdict strip.

Next.js App Router and strict TypeScript run the game on one route. A Canvas 2D layer follows a [fiber path](lib/timeline/fiber.ts) between the departure and arrival platforms. The game loads individual WebP backgrounds as needed and draws Pip on a 36-pixel grid. GSAP timelines in [lib/timeline](lib/timeline) coordinate the route and interface, including Flip for the chip-to-card transition. Motion handles panel transitions. Desktop verdicts use a route strip with Pip. The share image uses d3-geo with Natural Earth data.

The [game route](app/api/game/route.ts) uses the contracts in [lib/api.ts](lib/api.ts). All private requests use same-origin JSON and no-store responses. The anonymous UUID lives in browser storage. Signed-in sessions use a seven-day HTTP-only cookie with a server-side digest. The server stores account runs, aggregate counts and normalized unmatched answers for signed-in play only. Guest answers are scored in memory. The browser receives a signed receipt binding the run, player, round, day and results. Temporary hashed clock and rate-limit records contain no scores or answers. Do not enter private information in the answer box.

| Request | Purpose |
| --- | --- |
| `GET /api/game?op=today&round=0` | Date, day number and five prompt IDs and texts. Shared cache expires at UTC midnight. |
| `GET /api/game?op=recent` | Latest 50 signed-in pings and daily count. Polled every 15 seconds. |
| `GET /api/game?op=leaderboard&day=YYYY-MM-DD` | Top 50 signed-in daily bests. Uncached. |
| `POST /api/game?op=start` | Supply a UUID, round and previous receipt to lock a prompt start and return a signed, player-bound token. |
| `POST /api/game?op=submit` | Validate the token and receipt, score once and return the accepted answer and next receipt. |
| `POST /api/game?op=profile`, `auth`, `logout` | Restore progress, sign in or register, optionally claim a guest run and end a session. |
| `GET /api/og?d=2026-12-17&p=singapore-sg.56120` | Generate a 1200×630 PNG from a city ID and five tier digits. |

The server grants three seconds for delivery after the visible 15-second clock. An expired attempt can only finalize a timeout. A rolling limit permits 120 submissions per minute per player and per IP, 240 starts per IP and ten authentication requests per IP. Only digests identify rate buckets. The proxy must supply a trustworthy final forwarded client address. Check this on the first hosted preview. The database migration keeps tables in a private schema with keyed lookups and a 50-slot ring for the feed.

Only valid signed-in submissions affect rarity. The first 49 use the editorial seed. At 50, the game starts showing live statistics and gradually increases the weight of live tiers to 100% at 500. See [lib/tiers.ts](lib/tiers.ts). The public feed and clipboard text omit answers. The [share image](http://127.0.0.1:3000/api/og?d=2026-12-17&p=singapore-sg.56120) is for display, never for score verification.

## Checks

```sh
pnpm check:content
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:public
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:lighthouse
pnpm test:perf
```

Playwright uses a temporary production server on port 3241 with a fresh in-memory database. It checks mocked flights and real registration, score persistence, timeouts, location privacy, keyboard input, reduced motion, axe and sharing. Captures go to `test-results/frames` at 375×812, 768×1024, 1280×800 and 1920×1080. Use `CHROME_PATH` to select an installed Chromium executable. Set `PLAYWRIGHT_URL` only for a disposable test server, since the suite writes accounts and scores.

The client scan looks for known private identifiers and sample answers in the production files. Lighthouse uses port 3242 and saves the mobile report in `.local/lighthouse.json`. The performance script samples a tier-five flight at 4× CPU slowdown and checks which canvases remain on screen after each of five games. Rebuild normally after profiling. Browser emulation cannot establish frame rates on physical target devices.

For a manual screen-reader pass, start VoiceOver or NVDA, tab to Start, submit a valid response and allow a timeout. Listen for one announcement of rank, destination, latency and points, or the drop reason. Check that the next question receives focus, that summary rows open with Enter and that Escape returns to the list. Repeat with reduced motion.

## Earth assets

The generated files in [public/textures](public/textures) are ready to serve. To rebuild, install [KTX-Software](https://github.com/KhronosGroup/KTX-Software) with `toktx` on PATH or set `TOKTX` to its executable. Run `pnpm textures`. The [pipeline](scripts/textures.mjs) caches sources in `.local/nasa` or `SOURCE_DIR`, projects a land mask, then produces 2K, 4K and 8K KTX2 and WebP files. Day, night and cloud layers use ETC1S. Water and elevation use UASTC. The original NASA cloud layer is 2K, so larger cloud variants are upsampled. The browser selects 2K or 4K by physical display width and loads clouds last. The Basis transcoder in `public/basis` comes from Three.js. Change asset URLs when replacing textures on a hosted site because of immutable caching.

NASA Earth Observatory supplies [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), [night lights](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) and [elevation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/topography-bathymetry-maps/). Water, borders and route maps use [Natural Earth](https://www.naturalearthdata.com/) through [World Atlas](https://github.com/topojson/world-atlas). Region codes follow the [AWS Region list](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html). The game is independent of AWS.

## Amplify deployment files

**Local status** — No repository has been connected, no branch has been published and no AWS resources or billing alerts have been created. These steps are for a future release.

The project targets Amplify Gen 3 with managed PostgreSQL and optional verified email accounts. [amplify.jsonc](amplify.jsonc) sets the build commands and enables email sign-in. [The initial migration](migrations/20261216000000_game.sql) creates the game tables and indexes. [The second migration](migrations/20261216000100_runs.sql) adds completed account runs and short-lived clocks. [The Next.js adapter configuration](next.config.ts) includes the server-only day files in the compute bundle. [AWS describes how backend branches isolate data and apply migrations](https://docs.aws.amazon.com/amplify/latest/userguide/backend-how-it-works.html).

### Prepare and inspect a local package

```sh
pnpm check:content
pnpm build:amplify
pnpm check:public .amplify/static
```

Inspect `.amplify/deployment-manifest.json`, `.amplify/compute/default/content/days` and `.amplify/static/textures`. Building the package does not provision or deploy anything. Rebuild on the target platform with that branch’s environment settings. Leave `.amplify/`, `.local/`, private references, test outputs and environment files out of source control.

### When a hosted release is authorized

1. Select the account and Region and check the Billing console. Configure the monthly alerts below before enabling builds. Choose the smallest suitable database capacity and retention settings. Build minutes, data transfer, image generation, mail, compute, preview branches and database usage can incur charges. Free Tier terms vary by account.
2. Connect a private GitHub repository in Amplify Gen 3. Configure the production environment to track the release branch and the preview environment to track feature branches. In the preview settings, enable deployments on pull requests. Verify the first PR gets a URL and an isolated backend. See the [Amplify quickstart](https://docs.amplify.aws/react/start/quickstart/) and [pull request settings](https://docs.aws.amazon.com/amplify/latest/userguide/pr-previews.html).
3. Set the following per environment. Keep secrets in Amplify runtime configuration and out of browser-exposed variables. Each environment should have a different secret. Avoid sharing production keys with PR builds.

| Variable | Value and scope |
| --- | --- |
| `PTP_SECRET` | Server runtime. Generate with `openssl rand -hex 32`. Keep it stable. It signs clocks and score receipts and derives anonymous IDs, rate keys and session digests. |
| `PTP_REQUIRE_AMPLIFY` | Server runtime. Set to `1` to fail closed if the managed backend is unavailable. |
| `PTP_ORIGIN` | Build and server runtime. Public HTTPS site origin for Open Graph URLs and the verification callback at `/?verified=1`. |
| `AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Amplify supplies the branch-specific values for the backend SDK. |
| `PTP_DATA_DIR` | Local use only. Leave unset in Amplify. |

4. Verify the compute role can [connect to the backend database](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database-connect.html). The server uses short-lived credentials and a small pg pool. Confirm both migrations applied, configure the trusted site origins and test [email verification](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html). New hosted accounts must verify the email link and then return to the game to sign in. Use the original browser to import a guest score.
5. Test a preview with a guest game, account merge, duplicate submission, public cache headers, per-IP limit, clipboard and PNG. Check the browser network log before the first answer and confirm there are no answer aliases, seed tiers, secrets or precise user coordinates. Review the preview and costs before releasing.

### Monthly budget alerts

[amplify/budget.yml](amplify/budget.yml) is an optional CloudFormation template for a standalone account-wide monthly cost budget. It takes one parameter, `AlertEmail`, and sends actual-cost notifications when spend exceeds USD 1 and USD 5. Deploy it once per billing account, separately from app and preview builds. It does not cap or stop spending.

For manual setup, open **Billing and Cost Management → Budgets → Create budget**. Choose a monthly cost budget with a fixed USD 5 amount. Add two actual-cost alerts with absolute USD thresholds of 1 and 5. Enter the recipient address on both alerts, save and confirm both thresholds and recipients in the budget details. Use either method to avoid duplicate notifications. Review [AWS Budgets guidance](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) and check current Free Tier eligibility in Billing.
