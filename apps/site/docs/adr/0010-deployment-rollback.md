# ADR 0010 — Deployment and rollback

Updated December 14, 2026. Supersedes the original preview-only procedure.

Build once in a credential-free GitHub Actions job. The protected environment invokes a separately anchored, SHA-pinned publisher and supplies the production credential only to its trusted provider steps. Store signed intent before any traffic change and signed verified receipt after exact provider/public/source checks. The next release must match the latest authenticated receipt's deployment ID and one 100% version. A newer or manual deployment, split traffic, unknown signer, incomplete run, unavailable evidence, or unresolved intent stops the release.

Keep production state in protected append-only Git branches with retained signature bundles. This avoids dependence on expiring receipt artifacts. Use one-day build artifacts under the existing included storage allowance. No paid services or larger runners are required.

Bootstrap and reconciliation require a reviewed expiring manifest bound to exact input digest, current ledger head and provider identity. Recovery additionally proves the previous promotion was never sent or completed; a terminal workflow alone cannot prove an in-flight HTTP write has ended. Do not retry an ambiguous write, force traffic, silently adopt a newer deployment, or search backward for matching historical evidence.

Rollback is a reviewed revert PR producing a new current-main release through the same gates. Record the old known-good deployment/version in the incident and review resulting source/data behavior. Emergency out-of-band rollback requires explicit owner action and subsequent reviewed reconciliation; it is never automatic. If source freshness or unresolved provider work prevents safe activation, hold and investigate rather than override.

Operational procedure and limitations: `tools/release/README.md`.
