# Hosting Fibrion on AWS Amplify

[Local play](../README.md#quick-start) works without AWS. Hosting can incur charges for builds, compute, database capacity, mail, previews, and data transfer. Review your account's pricing and [budget alerts](#monthly-budget-alerts) before enabling builds.

## Choose the build configuration

| Configuration | Build | Output |
| --- | --- | --- |
| [Amplify Gen 3](../amplify.jsonc) | `pnpm check:content` then `pnpm build:amplify` | `.amplify` |
| [Amplify Hosting build specification](../amplify.yml) | `pnpm check:content` then `pnpm build` | `.next` |

The Gen 3 configuration enables email sign-in with verification. The [Next.js configuration](../next.config.ts) loads the adapter when `PTP_ADAPTER=1` and bundles the day files and SQL migrations with the game API. The separate Hosting build specification selects Node 22, while [repository CI](../.github/workflows/ci.yml) uses Node 24. Check the runtime and package manager in the target environment.

### Inspect a Gen 3 package locally

Run these commands from the repository root after [installing dependencies](../README.md#quick-start).

```sh
pnpm check:content
pnpm build:amplify
pnpm check:public .amplify/static
```

If the schedule check fails, see [Schedule and CI](../CONTRIBUTING.md#schedule-and-ci). Inspect `.amplify/deployment-manifest.json`, `.amplify/compute/default/content/days`, and `.amplify/static/textures`. Packaging alone provisions no resources. Rebuild with the environment settings for the target branch.

## Configure the backend

Connect the release branch using the [Amplify quickstart](https://docs.amplify.aws/react/start/quickstart/). Keep the production database and secrets isolated from previews. Review [branch isolation and migrations](https://docs.aws.amazon.com/amplify/latest/userguide/backend-how-it-works.html) before enabling [pull request previews](https://docs.aws.amazon.com/amplify/latest/userguide/pr-previews.html). For a public repository, keep untrusted pull request builds away from deployment credentials and production data.

| Setting | Scope and purpose |
| --- | --- |
| `PTP_SECRET` | Server runtime. Generate a unique value per environment with `openssl rand -hex 32`. Keep it stable across instances. It signs clocks and receipts and derives session digests and rate-limit keys. |
| `PTP_REQUIRE_AMPLIFY=1` | Server runtime. Reject startup of the database layer if the managed backend is missing. |
| `PTP_ORIGIN` | Build and runtime. Set your public HTTPS origin for Open Graph URLs, origin checks, and the verification callback at `/?verified=1`. |
| `AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY` | Branch-specific Amplify backend SDK settings. |
| `PTP_DATA_DIR` | Leave unset with managed PostgreSQL. The local PGlite directory and in-memory options are for development and testing. |

Keep secrets out of `NEXT_PUBLIC_*`, source control, and public assets. The [Hosting build specification](../amplify.yml) copies matching environment variables into `.env.production`. Review the variables available to that build and restrict access to artifacts and logs.

Use managed PostgreSQL for persistent scores and accounts. The [database adapter](../lib/server/database.ts) can use process-local memory in an AWS execution environment when a data directory is supplied without a managed backend. Instances do not share that state, and a restart can erase it.

## Verify a hosted preview

1. Confirm that the compute role can [connect to PostgreSQL](https://docs.aws.amazon.com/amplify/latest/userguide/backend-database-connect.html). Verify that the [game tables](../migrations/20261216000000_game.sql) and [run and clock tables](../migrations/20261216000100_runs.sql) exist in the intended branch database.
2. Configure trusted site origins and [email verification](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-password.html). Finish a guest game, register, verify the email, and sign in using the original browser. Confirm the best verified guest score appears once.
3. Verify that the proxy sets trusted host and client address headers. The [game route](../app/api/game/route.ts) reads the last `X-Forwarded-For` entry, falling back to `X-Real-IP`. Per minute, it allows 120 submissions per player and per IP, 240 starts per IP, and 10 authentication attempts per IP.
4. Check duplicate submission handling, private response headers, and prompt cache expiry at midnight UTC. Inspect the initial network responses for unintended answer keys, seed tiers, credentials, or personal data.
5. Test the clipboard summary and [share PNG](../app/api/og/route.tsx). Verify the preview's backend isolation and review costs before promoting the build.

## Monthly budget alerts

[The optional CloudFormation template](../amplify/budget.yml) creates an account-wide monthly cost budget. Supply `AlertEmail` and deploy it once per billing account, separately from app builds. It emails the recipient when actual costs exceed USD 1 and USD 5. **Alerts do not cap spending.**

For manual setup instead, open **Billing and Cost Management → Budgets → Create budget**. Choose a monthly cost budget of USD 5 and two absolute actual-cost thresholds of USD 1 and USD 5. Confirm the email recipient on each alert. See [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) for details.
