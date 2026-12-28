<h1 align="center">
  <img src="docs/images/fibrion.webp" width="100%" alt="Fibrion — Rare AWS answers go farther. Pip stands on the launch pad in Singapore.">
</h1>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-to-play">How to play</a> ·
  <a href="docs/design.md">Game design</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="docs/deployment.md">Deploy</a>
</p>

**Fibrion** is a daily AWS trivia game. You have **15 seconds** to name a service that fits each prompt. The rarer your answer, the farther Pip travels along a fiber cable from Singapore. Where can you land in **five prompts**?

<p align="center">
  <a href="docs/images/prompt.webp"><img src="docs/images/prompt.webp" width="49%" alt="Pip waits in Singapore while the timer counts down on a question about continuous data pipelines."></a>
  <a href="docs/images/boost.webp"><img src="docs/images/boost.webp" width="49%" alt="A rare answer gives Pip a boost through a submarine cable beneath the Arctic shelf."></a>
</p>

## Quick start

Use [Node.js 24](https://nodejs.org/) and [pnpm 12.23.0](https://pnpm.io/installation). Local play needs no AWS account, API keys, or separate database. The first compilation needs access to Google Fonts.

```sh
git clone https://github.com/RickMoreno04/fibrion.git
cd fibrion
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open [Fibrion](http://127.0.0.1:3000) and choose **Start run** to play as a guest. For a hands-off tour, **Test ping** takes Pip to Northern California without recording a score.

## How to play

1. **Name one service.** Type your answer and press <kbd>Enter</kbd> or tap **Ping**. Several services can fit the same prompt.
2. **Watch Pip travel.** Each point adds 10 meters. A common answer can earn 5 points, while the rarest earns 80. A miss or timeout adds zero and keeps your distance intact.
3. **See where you landed.** Your total determines which of [34 Regions](content/regions.json) Pip reaches. Select a result to review it, **Replay** to watch the trip, or **Play again** for another set.

Play as often as you like. Finish one run each day to keep your streak going. Guest progress stays in your browser. Sign in from the same browser to add today's best verified score to the leaderboard. Your public player name changes at midnight UTC.

Distances are game units. Network routes, latency, and hop counts are simulated. See the [scoring guide](docs/design.md#scoring-and-distance) for the full breakdown.

## Inside Fibrion

| Area | Where to start |
| --- | --- |
| Game and controls | [Next.js App Router](app) and [React game components](components/game) |
| Pip and the route | [Canvas drawing](components/game/drawPip.ts), [GSAP timelines](lib/timeline), and [Three.js effects](components/game/Hd2dCompositor.ts) |
| Questions and scoring | [Service catalog](content/catalog.ts), [prompt sets](content/source), and [rarity tiers](lib/tiers.ts) |
| Accounts and scores | [Game API](app/api/game/route.ts), [PGlite and PostgreSQL](lib/server/database.ts), and [migrations](migrations) |

The [design guide](docs/design.md) follows a run from the first prompt to the results screen. For local storage, testing, or new questions, see the [contributor guide](CONTRIBUTING.md). Hosting is optional and covered in the [Amplify guide](docs/deployment.md).

## Contributing

Found a valid service the game missed? [Open an issue](https://github.com/RickMoreno04/fibrion/issues) with the prompt, the spelling you tried, and a link to the AWS documentation. Leave out account details and private data.

The question bank includes answers and future prompts. If you want to play without spoilers, try a run before browsing the content files.

## Credits and license

Fibrion is an independent project with no affiliation with AWS. See [artwork and data credits](docs/design.md#artwork-and-data-credits) for sources and attribution.

No open-source license has been selected for Fibrion's original code or artwork. Third-party materials retain their own terms.
