# Contributing to Fibrion

Start with the [local setup](README.md#quick-start). For a bug report, include the steps to reproduce it, what you expected, and what you saw. For a visual issue, include the browser, viewport size, and reduced-motion setting. Remove personal details from screenshots and logs.

For a pull request, describe the change and how you tested it. Include a regression test for a game rule or scoring fix, or a before-and-after capture for a visual change. Keep credentials, local databases, and test output out of commits.

## Run locally

The default server creates an embedded PostgreSQL database in `.local/game` using PGlite and a signing key in `.local/game-secret`. Use one server per data directory. Local accounts use scrypt password hashes and send no email. Use a test email and a unique test password.

For an isolated session on a second port, run the following in a POSIX shell.

```sh
PTP_DATA_DIR=memory:// pnpm dev --hostname 127.0.0.1 --port 3214
```

Open [the isolated game](http://127.0.0.1:3214). Restarting discards the in-memory database and signing key. Guest records in browser storage can survive the restart, so use a fresh browser profile for a clean test. See [.env.example](.env.example) for optional settings.

To try the production build locally, stop the dev server, run `pnpm build`, then `pnpm start --hostname 127.0.0.1`. Next.js downloads Anybody, Jersey 10, and IBM Plex Mono at compile time and serves them locally.

## Add a service or prompt

If you're reporting a missing answer, include the prompt text, the spelling you tried, and the relevant product guide. This helps distinguish missing aliases from missing services.

1. Check the [AWS catalog](https://aws.amazon.com/products/) and the product documentation. Add the service to [the catalog](content/catalog.ts) under a stable key with its canonical name and common aliases. Keep old names as aliases when products are renamed.
2. For a new day, append a five-prompt array to [upcoming.ts](content/source/upcoming.ts). Follow the [opening sets](content/source/days.ts) and [source types](content/source/types.ts). Use five distinct categories, unique prompt text of at most 90 characters, and at least eight valid services per prompt. Assign each answer a seed tier from 1 (common) to 6 (rare).
3. Run the commands below from the repository root. Review and include the generated [day files](content/days) with the source changes. Restart the local server to reload the cached file list.

```sh
pnpm build:content
pnpm check:content
git diff -- content
```

The [generator](scripts/build-days.ts) expands normalized aliases and compact spellings. It rewrites scheduled files, so edit the sources and preserve past prompt order and IDs. Review the diff for unintended changes to earlier dates. The [validator](content/check.ts) checks structure, aliases, duplicate text, catalog membership, and date gaps. A reviewer still needs to confirm that each service fits its prompt.

### Schedule and CI

The game rotates through the available sets and wraps at the end. The [CI check](scripts/check-content.ts) also requires a file for today and at least 30 dates **after** today in UTC. A checkout can run locally even when this scheduling check fails. If the only error is a shortage of future days, append enough sets to cover the gap and regenerate the bank.

The repository includes the answer keys. The server omits them from the initial prompt response, but anyone with repository access can read them. Keep that distinction in mind when running a competition.

## Run checks

[GitHub Actions](.github/workflows/ci.yml) runs these checks on pushes and pull requests. Run the build before the client scan and browser tests.

```sh
pnpm check:content
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check:public
pnpm exec playwright install chromium
pnpm test:e2e
```

- **Client bundle** — `check:public` looks for selected answer strings and server-only identifiers in production assets. It covers a sample of known strings.
- **Browser tests** — Playwright starts a production server on port 3241 with in-memory storage. The [suite](tests/e2e/game.spec.ts) exercises gameplay, accounts, timeouts, accessibility, and sharing. Captures go to `test-results/frames`. Set `CHROME_PATH` to use an installed Chromium executable. Only set `PLAYWRIGHT_URL` for a disposable server, since tests write accounts and scores.
- **Performance** — After a production build, `pnpm test:lighthouse` starts a server on port 3242 and writes `.local/lighthouse.json`. Run `pnpm test:perf` to profile a throttled flight and check canvas counts across five games. Run `pnpm build` again to remove profiling instrumentation.

### Check interaction and accessibility

Try a narrow phone viewport and a desktop viewport. Use **Test ping** to check the route without changing a saved game. Press <kbd>Esc</kbd> to return to the title.

With VoiceOver or NVDA, tab to **Start run**, submit a valid response, then let a prompt time out. Listen for a single announcement of the result or drop reason. Check focus on the next question, open a result with <kbd>Enter</kbd>, and return with <kbd>Esc</kbd>. Repeat with reduced motion enabled.

For assets, rendering commands, and the scoring model, see [Game design](docs/design.md).
