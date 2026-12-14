import { hash, matchProduction, requireThat, validateTransition } from './policy.mjs';

/** Shared by the real promotion phase and deterministic failure/race fixtures. */
export async function assertPromotionReady(context, io) {
  const authority = await io.authority();
  const ledger = await io.readIntent();
  requireThat(ledger.head === context.intentCommit && hash(ledger.bytes) === context.intentSha256 && ledger.record.kind === 'promotion-intent', 'HOLD_LEDGER_CHANGED');
  let transition;
  if (context.transition) {
    const bytes = await io.readTransition();
    requireThat(hash(bytes) === context.transition.sha256, 'HOLD_TRANSITION_CHANGED');
    transition = JSON.parse(bytes);
    validateTransition(transition, {...context.transition.validation, now: io.now()});
  }
  const freshness = await io.freshness();
  // Cloudflare has no compare-and-swap here; the independently checked writer lease is mandatory.
  matchProduction(await io.current(), context.before);
  requireThat(await io.main() === context.sourceSha, 'HOLD_STALE_CANDIDATE');
  const now = io.now();
  requireThat(Number.isFinite(authority.leaseExpiresAt) && now < authority.leaseExpiresAt, 'HOLD_WRITER_LEASE_EXPIRED');
  if (context.transition) validateTransition(transition, {...context.transition.validation, now});
  if (freshness?.expiresAt) requireThat(now < freshness.expiresAt, 'HOLD_SOURCE_EVIDENCE_EXPIRED');
}
