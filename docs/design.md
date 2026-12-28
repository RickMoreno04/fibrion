# How Fibrion works

[README](../README.md) · [Contributing](../CONTRIBUTING.md) · [Deployment](deployment.md)

A prompt can have many right answers. For example, the [opening set](../content/source/days.ts) asks players to name an AWS database. Both Amazon DynamoDB and Amazon Neptune qualify. At their starting tiers, DynamoDB moves Pip 50 meters and Neptune moves Pip 350 meters. The player has 15 seconds to decide whether to go with the first service that comes to mind or risk looking for a rarer one.

## One run, five prompts

[Game.tsx](../components/game/Game.tsx) coordinates the prompts, travel, verdicts, and results. Each phase gives the player one task.

1. **Launch.** Pip starts in Singapore. **Start run** requests a server clock. **Test ping** plays five scripted examples without submitting answers or changing progress.
2. **Answer.** The [console](../components/game/Console.tsx) focuses the input and shows the remaining seconds. Refreshing an active prompt preserves its original start time.
3. **Travel.** Pip drops into the cable once and stays underground between prompts. A rare answer can trigger up to four progressively faster boosts. A miss leaves Pip at the previous distance.
4. **Review.** The [verdict](../components/game/VerdictCard.tsx) explains the score. Press Enter or tap to advance early. The next timer starts after the verdict, so watching a long boost costs no answering time.
5. **Arrive.** After prompt five, Pip surfaces at the final destination. Hover over or focus a [summary row](../components/game/Summary.tsx) to preview that stop. Select the row for its verdict or select Pip for the highest-scoring answer. Escape closes the review.

![A tier-four answer adds 350 meters in two boosts, bringing Pip to Osaka at 650 meters.](images/verdict.webp)

## Scoring and distance

The server [normalizes the answer](../lib/normalize.ts) and matches it against that prompt's aliases. A service can be common for one prompt and rare for another. Misses and timeouts earn zero points.

| Tier | Verdict | Share at full live scoring | Points | Distance | Boosts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | Cache hit | 30% or more | 5 | 50 m | 0 |
| 2 | Next door | 15% to under 30% | 10 | 100 m | 0 |
| 3 | Long haul | 8% to under 15% | 20 | 200 m | 1 |
| 4 | Far away | 3% to under 8% | 35 | 350 m | 2 |
| 5 | Other side of the world | 1% to under 3% | 55 | 550 m | 3 |
| 6 | Orbit | Under 1% | 80 | 800 m | 4 |

Each answer starts with a curated tier. At 50 valid signed-in submissions for the prompt, Fibrion starts displaying measured shares. The [scoring function](../lib/tiers.ts) gradually shifts the weight from the curated tier to the live tier, rounding the result to the nearest integer. At 500 submissions the live share determines the entire tier. Guests see the same scoring model but do not change those counts.

The [Region ladder](../lib/journey.ts) orders destinations by great-circle distance from Singapore. Every point adds 10 game meters. Malaysia unlocks at 250 m, Tokyo at 700 m, and Northern California at 2,000 m. Five Orbit answers give the maximum of 400 points and take Pip 4,000 m to Querétaro. Network kilometers, hops, and latency are separate simulated statistics.

![A completed run from Singapore to Northern California. The five answers earned 10, 20, 35, 55, and 80 points for a total of 2,000 meters.](images/results.webp)

## Daily play and saved progress

The [server](../lib/server/game.ts) selects a set by UTC date. Each retry moves five sets forward, wrapping around the catalog. **Play again** creates a fresh run ID. **Replay** reads the saved answers without submitting them again. Midnight UTC starts a new leaderboard and changes each player's public pseudonym.

- **Guest play.** [Browser storage](../lib/browserRun.ts) holds the latest run, today's best completed run, the streak, and up to 30 recent totals. The server scores answers and stores temporary clock and rate-limit records. Signing in on the same browser can import today's best verified guest run.
- **Signed-in play.** PostgreSQL stores completed runs, including submitted answers, and counts normalized unmatched answers to improve matching. Each player has one daily best. Ties share a rank. Completing more runs on the same UTC day cannot extend the streak twice.
- **Sharing.** The public feed and [clipboard summary](../lib/share.ts) omit answers. The [share image](../app/api/og/route.tsx) renders a route from five tier digits. It provides no proof of a verified score.

Keep personal information out of the answer box. The [contributor guide](../CONTRIBUTING.md#schedule-and-ci) explains which question data is visible in the repository.

## Rendering the journey

The [network scene](../components/game/Network.tsx) combines pre-rendered server halls with a live Canvas 2D route. [Pip](../components/game/drawPip.ts) uses a 36-pixel grid. The tail, paws, antenna, and expression move independently. [Biomes](../lib/biomes.ts) carry the route across city skylines, reefs, kelp forests, and ice.

[GSAP](../lib/timeline/pingSequence.ts) coordinates the journey with the [distance calculation](../lib/timeline/run.ts). Motion handles panel transitions. The [Three.js compositor](../components/game/Hd2dCompositor.ts) adds light around Pip, glow, and underwater effects when WebGL is available. The scene can fall back to Canvas 2D.

The interface pairs color with text, point values, and distance. A live region announces each result. Reduced motion skips the intro and shortens the journey while preserving scores and verdicts. See the [accessibility checks](../CONTRIBUTING.md#check-interaction-and-accessibility).

## Server API

The [route handler](../app/api/game/route.ts) and [client schemas](../lib/api.ts) define the contract. Game requests use `/api/game?op=…`. POST requests use JSON and return private, uncached responses.

| Method | Operation | Result |
| --- | --- | --- |
| GET | `today&round=0` | UTC date, game number, and five prompt IDs and texts. Shared cache expires at midnight UTC. |
| GET | `recent` | Up to 50 recent signed-in pings and today's count. Cached for up to 15 seconds. |
| GET | `leaderboard&day=YYYY-MM-DD` | Up to 50 daily bests with ranks and pseudonyms. |
| POST | `start` | Locks the start time for this prompt and returns a player-bound token. |
| POST | `submit` | Checks the token and previous receipt, consumes the clock once, and returns a result and updated receipt. |
| POST | `profile`, `auth`, `logout` | Reads progress, registers or signs in a player, optionally imports a guest score, or ends a session. |

The visible clock runs for 15 seconds. The server allows three more seconds for delivery, then records a timeout. A signed receipt binds the player, day, round, run ID, and results. Sessions use a seven-day HTTP-only cookie with a server-side digest. See [security.ts](../lib/server/security.ts) and the [proxy checklist](deployment.md#verify-a-hosted-preview).

## Artwork and data credits

The game ships with ready-to-serve assets. Regeneration is optional.

- **Halls.** The [Three.js scene](../scripts/hall.mjs) renders server racks, light strips, and floor reflections. With Playwright Chromium installed, `pnpm render:hall` regenerates the default wide and portrait views. `node scripts/render-hall.mjs --regions` regenerates six regional pairs. Set `CHROME_PATH` to use a local Chromium binary.
- **Country scenes.** The [illustration notes and source sheets](art/centers/README.md) document the verdict backgrounds. Run `node scripts/centers.mjs` to package them. The [early concepts](art/network.md) show how the environments evolved.
- **Earth textures.** NASA Earth Observatory provides [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) by Reto Stöckli, [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) by Joshua Stevens and NASA Earth Observatory, and [GEBCO elevation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/topography-bathymetry-maps/). Install [KTX-Software](https://github.com/KhronosGroup/KTX-Software) with `toktx` on PATH or set `TOKTX`. Run `pnpm textures` to regenerate the [KTX2 and WebP files](../public/textures).
- **Maps.** Coastlines, borders, and water masks come from [Natural Earth](https://www.naturalearthdata.com/) via [World Atlas](https://github.com/topojson/world-atlas). The share image uses d3-geo. The [Basis Universal transcoder](../public/basis/README.md) ships with Three.js.
- **AWS names.** See the [service catalog](https://aws.amazon.com/products/) and [AWS Region list](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html). Fibrion is independent of AWS.

The [texture script](../scripts/textures.mjs) caches sources in `.local/nasa` or `SOURCE_DIR` and writes 2K, 4K, and 8K variants. It uses ETC1S for color and cloud layers and UASTC for water and elevation. Larger cloud layers are upsampled from 2K. Use new URLs when replacing hosted assets covered by [immutable caching](../next.config.ts).

The [README banner](images/fibrion.webp) and [GitHub social preview](images/social-preview.png) use the Singapore hall, Pip, and the game's Anybody and IBM Plex Mono typefaces. The 1280 × 640 PNG fits GitHub's repository social preview setting.
