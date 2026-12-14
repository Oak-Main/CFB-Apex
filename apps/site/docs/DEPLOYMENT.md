# Site deployment

The public target remains the Cloudflare Worker `cfb-apex`, built from Vinext `dist/server` modules with `dist/client` assets. The existing apex/www custom domains, canonical redirect, Images binding and feature flags are preserved. Production now follows the [controlled release procedure](../../../tools/release/README.md).

## Verification and publication

The unprivileged site job runs `npm run verify`, Cloudflare type generation, credential-free deployment dry run, applicable source-freshness gate and full site and build-tool dependency audits. It packages the exact tested output once. A separate reusable publisher pinned to a reviewed commit checks the complete artifact, GitHub run/attempt, current-main merge mapping, owner environment approval and writer lease.

A signed durable intent precedes the one traffic-changing request. The active deployment ID and single 100% version must match authenticated expected state before promotion. After promotion, `/api/release` must expose the exact source/input identity without caching; existing homepage, rankings, GameDay and archives are checked; a final provider read must still match. Only then is a signed receipt persisted. A failed/ambiguous attempt blocks the next ordinary release.

Direct `npm run deploy:production` refuses to deploy. The production credential belongs only to the protected environment. Source freshness is rechecked at promotion time, with an exemption only for an exact live data revision match. Do not restamp reviewed sports data to satisfy a gate.

## Rollback and reader quality

Rollback is an explicitly reviewed revert PR with normal build, receipt and live checks. Out-of-band emergency work requires recording its identity and reviewed reconciliation; automatic retry/rollback is prohibited. Keep existing public-launch and commercial feature gates in their reviewed state. This release changes release control and reader-quality presentation, not data-provider rights, canonicals, robots, advertising or email-send activation.

After publication, perform signed-out refresh and cold navigation on desktop and narrow screens. Check standings containment/order, all ranking controls, source-date labels, methodology anchors, final-game broadcast archive navigation and correction draft preparation without sending mail. A prepared draft is not a delivered report.

Production publication is dispatch-only on current `main`: use `deploy-site.yml`, leave `transition` blank for an ordinary release, then issue the exact-run owner lease and approve the protected environment. PR and push jobs verify code; only dispatches retain the one-day artifact. Bootstrap and reconciliation use the reviewed transition filename.
