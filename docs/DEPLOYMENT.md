# Deploying CFB Apex and the data API

Production uses the controlled release flow in [tools/release/README.md](../tools/release/README.md). The site Worker `cfb-apex` and data Worker `cfb-apex-data` remain separate targets. Both use one protected production environment and a shared writer group because the legacy account credential can edit both.

## Release sequence

A current-main merge runs source checks, tests and credential-free builds. Request publication explicitly through `workflow_dispatch` on current `main`; an ordinary release leaves `transition` blank. The dispatch builds its own exact-run artifact and waits for protected environment approval. The pinned publisher receives only the tested artifact, its numeric artifact ID and independently anchored controller/environment state. GitHub requires owner approval before releasing the environment credential to the pinned publisher. The trusted prepare step then validates the exact-run writer lease before any provider operation. Promotion requires the latest signed receipt to match the exact active provider deployment and one version at 100%.

The credential belongs in the protected `cfb-apex-production` environment, not repository secrets. Missing credentials or unavailable verification fail. The old manual `npm run deploy` entrypoint refuses production writes. Do not restore repository-secret or local CLI deployment instructions as a shortcut.

The data build preserves ETL validation and 138-team/fixture-exclusion checks. The data API public base is `https://cfb-apex-data.kevynsgrin.workers.dev`, confirmed through the authenticated Cloudflare account subdomain. Smoke tests never skip successfully for a missing URL.

## Local development and verification

```bash
npm ci
npm run build
npm run typecheck
npm test
node --test tools/release/tests/*.test.mjs
npm run dev
```

Credential-free compilation uses the pinned toolchain and an **absolute** output path with Wrangler 4.173.1. Publish only the packaged, verified output through the controlled workflow. A normal release must not refresh a source-code UUID pin.

## What it serves

| Path | Returns |
|---|---|
| `/` | A server-rendered browser over the dataset — open it to see real teams |
| `/browse/:slug` | One team: starters, staff, schedule, injuries, roster |
| `/v1/**` | The raw artifacts, byte-for-byte as committed (`/v1/teams.json`, `/v1/rosters/clemson.json`, …) |
| `/api/health` | Liveness plus the build manifest |
| `/api/routes` | The endpoint list |
| `/api/teams` | All 138 programs |
| `/api/teams/:slug` | Full profile — roster, depth chart, schedule, staff, SOS, polls, injuries |
| `/api/conferences`, `/api/conferences/:slug` | Conferences and membership |
| `/api/rankings` | AP and Coaches Top 25 |
| `/api/scoreboard` | 2026 games played so far |
| `/api/schedule?from=YYYY-MM-DD` | Upcoming games across all teams |
| `/api/sos/:season` | Strength of schedule (2026 or 2025) |
| `/api/stats/historical/:season` | Team, individual and advanced stats for one season |
| `/api/injuries` | Latest availability report |
| `/api/search?q=` | Team lookup |

## Configuration and rollback

`apps/data-api/wrangler.toml` remains the reviewed build configuration. The publisher uses `tools/release/config/data-api.json`, with the same current compatibility settings and variables, plus exact public source/input identity. Changes to candidate deployment configuration require a reviewed controller update; routing, origins, paid resources and independent service settings are not implicitly changed by publication.

The dataset stays in Worker static assets. No KV, R2 or database is added. Preserve existing cache behavior for data resources and existing browse-page indexing restrictions. `/api/release` is intentionally uncached so release verification can identify the actual source.

Use a reviewed revert PR for rollback. A manual emergency deployment invalidates ordinary receipt matching and requires an explicit reviewed reconciliation. Never auto-rollback after failed verification or retry an ambiguous traffic-changing request. See the release README for pending-intent recovery and exclusive-writer limitations.
