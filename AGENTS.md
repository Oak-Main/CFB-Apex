# Agent instructions

## Code Review Rules

### Secrets and deploy safety
- Flag any committed secret, token, API key or .env content as P0.
- Flag changes to deploy or routing config (wrangler files, .github/workflows, redirects, DNS or route settings) that the PR description does not explain.

### Search traffic
- Flag removed or altered canonical tags, meta robots, sitemap, robots.txt, redirects or JSON-LD structured data, unless the PR says that is its purpose.
- Flag internal links or call-to-action links that no longer resolve.

### Scope
- In PRs described as visual, UI or polish work, flag any change to calculation logic, data pipelines or formulas.
- Leave formatting and lint issues to CI.

## Master AEO Contract Addendum
- Oak & Main Master AEO Contract rules are documented in `.agent/rules/aeo-contract.md`.
- Existing repository rules above (Secrets and deploy safety, Search traffic, Scope) and `apps/site/AGENTS.md` take strict precedence whenever any guidance overlaps or conflicts.
- Any PR modifying `apps/site/wrangler*.jsonc`, `.github/workflows/*.yml`, or additive JSON-LD structured data MUST explicitly document those changes and their purpose in the PR description.
- Preserve Worker separation (`apps/site` deploys `cfb-apex`; `apps/data-api` deploys `cfb-apex-data`), explicit non-affiliation with the NCAA, CFP, FBS conferences, and member schools, and all verified 2026 FBS ETL/dataset scripts untouched.
