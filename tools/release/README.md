# CFB Apex production releases

## Contract

The owner approves a reviewed current-main source and an exact workflow attempt. A credential-free job tests and packages that source. An independently anchored reusable publisher consumes the artifact by numeric ID, checks its archive digest, safely extracts it, and verifies every payload file. Candidate scripts never run in a production-credential step. The publisher uses its own pinned Wrangler and deployment configuration.

Normal release authority is the **latest** authenticated successful receipt in `release-state/cfb-apex` or `release-state/cfb-apex-data`. The authenticated provider's first, unfiltered deployment page must show exactly that deployment ID and exactly one version at 100%. A manual deployment of the same version still has a different deployment ID and blocks. Newer releases, split traffic, unknown signers, expired artifacts, unsuccessful producer attempts, and unresolved promotion intents block. Never search history for an older match.

Before the single traffic-changing POST, the publisher signs and durably appends an intent. It rereads its exact head/hash, current main, provider identity, source freshness and approval expiry. Git updates use direct-child commits and `force:false`; only one competing child wins. A provider timeout is ambiguous and receives no retry. Public source identity, content/archive parity and a final provider read must pass before the verified receipt is signed and appended. Consumers also require the exact producer attempt to finish successfully.

Cloudflare has no deployment CAS. An inactive upload can update reserved service-group metadata, but changes no traffic. The owner must pause independent CLI/dashboard writers and drain queued/running legacy jobs before issuing a lease. Repository concurrency and the signed ledger coordinate compliant publishers; they cannot exclude an independent account administrator.

## Independent anchors

Protected environment: `cfb-apex-production`, custom branch policy exactly `main`, required reviewer user ID `264014544` (owner). Main requires a PR and the `release-validation` check. The publisher also checks the source's merged-PR mapping and current-main identity.

Environment variables:

| Variable | Meaning |
|---|---|
| `CFB_CONTROLLER_SHA` | Reviewed full 40-character publisher commit; reusable caller pins the same commit |
| `CFB_PREDECESSOR_CONTROLLERS` | JSON array of previously reviewed signer digests; initially `[]`; never accepted from candidate manifest |
| `CFB_SITE_LEDGER_ROOT` | Exact owner-reviewed site root commit |
| `CFB_DATA_LEDGER_ROOT` | Exact owner-reviewed data API root commit |
| `CFB_WRITER_LEASE` | Exact-run lease below |

The environment holds `CLOUDFLARE_API_TOKEN`. The old repository secret must be removed after the environment copy passes its read-only probe and all old queued/running jobs are drained. Repository secrets are captured when a run is queued. Do not revoke a shared Cloudflare token without checking other repositories. The one-time cutover seals the token to a fixed GitHub environment public key; plaintext never leaves the runner. Remove the cutover workflow after migration.

Both ledger branches use active `cfb-apex-release-ledgers` rules with `non_fast_forward` and `deletion`, exact branch names, no exclusions and no bypass actors. A root commit contains only a reviewed `cfb-apex-ledger-root/v1` record with repository/target/account/worker identity. Later commits contain `record.json` and its retained Sigstore `bundle.json`, one parent each. The signed record binds branch, root and actual parent. Receipt checks additionally verify the parent intent's bytes and operation fields.

## Release requests

PRs and relevant main pushes run credential-free verification. Production publication is requested explicitly with `workflow_dispatch` on current `main`, using `deploy-site.yml` or `deploy-data-api.yml`. Initial releases name their reviewed bootstrap manifest; ordinary releases leave `transition` blank. Each dispatch builds and tests its own artifact, then waits for the protected environment approval. Main pushes cannot publish. Only dispatches retain a one-day build artifact; main builds still validate the package.

Both callers pin controller commit `c10550c73407c712712e8d34a302f23ae80d923d`. Updating the publisher requires a separately reviewed controller anchor and caller update. Never substitute a moving branch reference.

## Owner lease

After read-only provider/main/queue checks, set the environment variable to:

```json
{
  "schema": "cfb-apex-writer-lease/v1",
  "repositoryId": 1318732659,
  "accountId": "820e7cee61fccc60d14c8e20bc686942",
  "target": "site",
  "runId": "EXACT_RUN_ID",
  "runAttempt": 1,
  "sourceSha": "REVIEWED_CURRENT_MAIN_SHA",
  "controllerSha": "APPROVED_CONTROLLER_SHA",
  "operatorId": 264014544,
  "expiresAt": "ISO_UTC_WITHIN_ONE_HOUR",
  "preflightEvidenceCommit": "REVIEWED_MAIN_ANCESTOR_SHA"
}
```

Then approve that exact pending environment deployment. Site and data API serialize through the same production concurrency group; approve and lease one target at a time. The job snapshots the lease. Clearing or editing the variable does **not** revoke an already running job; cancel it, drain it, and investigate any persisted intent. The actual promotion guard rechecks the absolute expiry immediately before the POST.

## Reviewed transition manifests

Put active manifests in `.release/transitions/<name>.json`; dispatch the caller with that filename. Ordinary releases leave `transition` blank. Manifest-only pushes run validation and do not deploy. A metadata-only PR receives the validation check. The manifest expires within seven days and binds repository, account, worker, target, current ledger head, candidate input digest, expected deployment/version, predecessor source and a human-readable reason.

Input digest algorithm: enumerate tracked regular files via `git ls-tree -rz`, accept modes `100644` and `100755`, omit only `.release/transitions/**`, SHA-256 each blob, sort by UTF-8 path bytes, hash canonical JSON objects `{path,mode,sha256}`. Symlinks and submodules fail. This is a reviewed source-content digest, not proof of a hermetic build. The reviewed build must not read transition metadata/history; actual source SHA and complete payload hashes independently bind its result. Build jobs remove transition files from the worktree. Deployment config edits require a new reviewed controller; they cannot silently change the publisher config.

Bootstrap is allowed only at the independently anchored root. It does not manufacture a historical authenticated receipt; the owner reviews legacy source/run/provider evidence explicitly.

Reconciliation appends to the existing head. It never rewrites or resets history. It requires a terminal previous attempt, exact predecessor record hash, exact provider identity, candidate digest and a typed resolution:

| Resolution | Required evidence |
|---|---|
| `not-sent` | Authenticated exact-attempt job steps show the trusted promotion step was skipped; expected provider equals its before identity; source equals the prior intent's evidence source |
| `completed-promotion` | Successful trusted promotion step plus authenticated log with its exact deployment ID, or a currently active single-version deployment whose annotation binds the exact intent commit and candidate version; source equals the prior intent's candidate source |
| `verified-but-unsuccessful-run` | Signed verified receipt exists but producer did not finish successfully; expected provider/source equal that receipt |

A completed/cancelled run plus a GET showing the old deployment is **not** proof that a delayed POST cannot apply. That case stays `HOLD_IN_FLIGHT_UNRESOLVED`. Missing or invalid signatures also stay blocked. The operator must obtain provider-confirmed resolution before a reviewed recovery can proceed. The exact promotion step name is part of recovery proof and must remain compatible across approved controller versions.

Rollback uses a reviewed revert PR and a new current-main release through the same tests. No automatic rollback follows a public-check failure. If an owner performs emergency out-of-band work, record its exact identity and use reviewed reconciliation; the ordinary flow must reject it.

## Freshness and public acceptance

`/api/release` returns `sourceSha` and `inputSha256` with `Cache-Control: no-store`. The publisher verifies those exact values and the existing homepage, rankings, GameDay/archive and API checks. Changed GameDay data must satisfy the existing source gate in the unprivileged build and retain evidence younger than two hours immediately before promotion. An exact fresh live data revision match retains the existing unchanged-data exemption. Dates are never silently refreshed.

The site and data API use different Workers and public endpoints. Data API smoke verification requires a real base URL and cannot skip successfully. The publisher's fixed URL was obtained from the authenticated account subdomain, not inferred from the account name.

## Tests and operating cost

Run `node --test tools/release/tests/*.test.mjs`, the site `npm run verify`, and the root data checks. Focused fixtures exercise real payload/ZIP/Git/artifact/promotion-guard helpers; `flow.test.mjs` separately checks the orchestration model. Before cutover, run real credential-free pack/unpack/trusted-config dry runs. A model test is not represented as a production end-to-end test.

Use public standard GitHub runners and existing Cloudflare services. Build artifacts are bounded to 100 MiB and retained one day. Receipts and signature bundles are small Git records and survive artifact expiration. Check the existing included storage allowance before cutover; no paid service, new plan, paid reviewer or larger runner is required.

## Initial cutover order

1. Merge the verified implementation while callers remain build-only; obtain immutable controller SHA.
2. Set protected environment anchors and create/protect ledger roots.
3. Seal the existing credential to the pinned environment key, install ciphertext, run the owner-approved environment read probe.
4. Drain all legacy queued/running production jobs; delete old repository production secrets.
5. Merge immutable caller references and reviewed bootstrap manifests; remove the temporary cutover workflow.
6. Dispatch each target, inspect successful build, set exact-run lease and approve its environment job.
7. Require successful exact attempt, durable receipt, direct authenticated provider match and signed-out refreshed/cold public checks before marking the release complete.
