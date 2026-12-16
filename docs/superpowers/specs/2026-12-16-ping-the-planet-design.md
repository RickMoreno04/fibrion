# Ping the planet: design (short)

The full product spec is `BUILD_PROMPT.md` (sections 1-19). This note records only the
decisions taken on top of it.

## Intent
Rebuild `prototype/ping-the-planet.html` as a production Next.js app: same look and motion,
answers kept server-side, 30+ days of real AWS content, free-tier Amplify hosting, and
share output that never reveals answers.

## Approaches considered (backend)
1. **Local stand-in now (picked by the owner).** All game logic in Next.js route handlers
   (`app/api/game/*`). Data through a small Postgres store (`lib/server/store.ts`):
   in-process PGlite locally, Amplify Gen 3 managed Postgres when deployed. Same SQL
   migrations in both. Sign-in and deploy wired once the AWS CLI is updated and `aws login` works.
2. Stop before backend: build frontend + mock API, then wait for AWS. Rejected: it delays
   the parts that make answers safe (server-side matching) and the real rarity data.
3. Gen 2 (DynamoDB + Lambda functions). Rejected: the aws-amplify skill recommends Gen 3,
   and the scaffold already has the Gen 3 packages.

## Environment facts (2026-12-16)
- AWS CLI 2.39.4 lacks `aws amplifygen3` (brew has 2.43.7). No AWS credentials. Docker installed, not running.
- No KTX2 encoder installed. WebP via `sharp` first; KTX2 if an encoder can be added.
- Two prototype copies: `prototype/` is the newer one and is the source of truth.

## Calls left to the builder
- Day 1 (#001) is 2026-12-17, the first content day.
- The token for startPrompt is an HMAC (server secret) over day, promptId, playerKey and start.
- Live-feed "pings today" uses the real count plus a seeded baseline until traffic exists.
