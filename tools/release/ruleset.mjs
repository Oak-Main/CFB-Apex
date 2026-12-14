import { ACCOUNT, DIGEST, OWNER_ID, REPOSITORY, REPOSITORY_ID, SHA, TARGETS, canonical, hash, requireThat, validTimestamp } from './policy.mjs';

export const LEDGER_RULESET_ID = 29479376;
const HOUR = 3600000;

// GitHub clients can render offsets differently. Compare the same instant at
// millisecond precision, while retaining every security-relevant rule field.
export function rulesetRevision(value) {
  const parts = typeof value === 'string' && value.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?(Z|[+-](\d{2}):(\d{2}))$/);
  requireThat(parts, 'HOLD_RULESET_REVISION');
  const civil = `${parts[1]}.${(parts[2] || '').padEnd(3, '0')}Z`;
  requireThat(Number.isFinite(Date.parse(civil)) && new Date(civil).toISOString() === civil && (parts[3] === 'Z' || (Number(parts[4]) < 24 && Number(parts[5]) < 60)) && Number.isFinite(Date.parse(value)), 'HOLD_RULESET_REVISION');
  return new Date(value).toISOString();
}

export function rulesetProjection(protection) {
  const {id, name, target, source_type, source, enforcement, conditions, rules} = protection ?? {};
  requireThat(id === LEDGER_RULESET_ID && name === 'cfb-apex-release-ledgers' && target === 'branch' && source_type === 'Repository' && source === REPOSITORY && enforcement === 'active', 'HOLD_LEDGER_UNPROTECTED');
  const refs = conditions?.ref_name;
  const expected = Object.values(TARGETS).map(t => `refs/heads/${t.branch}`).sort();
  requireThat(Array.isArray(refs?.include) && canonical([...refs.include].sort()) === canonical(expected) && Array.isArray(refs.exclude) && refs.exclude.length === 0, 'HOLD_LEDGER_UNPROTECTED');
  requireThat(Array.isArray(rules) && ['deletion', 'non_fast_forward'].every(type => rules.some(rule => rule?.type === type)), 'HOLD_LEDGER_UNPROTECTED');
  return {id, name, target, source_type, source, enforcement, conditions, rules, updated_at: rulesetRevision(protection.updated_at)};
}

/** The protected lease is an owner-admin assertion, not a GitHub signature. */
export function validateWriterLease(lease, context, {now, runStartedAt}) {
  requireThat(lease?.schema === 'cfb-apex-writer-lease/v1' && lease.repositoryId === REPOSITORY_ID && lease.accountId === ACCOUNT && lease.target === context.target && lease.runId === context.runId && lease.runAttempt === context.runAttempt && lease.sourceSha === context.sourceSha && lease.controllerSha === context.controllerSha && lease.operatorId === OWNER_ID, 'HOLD_UNCONTROLLED_WRITER');
  requireThat(DIGEST.test(context.inputSha256) && lease.candidateInputSha256 === context.inputSha256 && SHA.test(lease.preflightEvidenceCommit), 'HOLD_WRITER_EVIDENCE');
  requireThat(lease.releaseProtectionChangesPaused === true, 'HOLD_UNCONTROLLED_PROTECTION');
  const expiry = Date.parse(validTimestamp(lease.expiresAt));
  requireThat(Number.isFinite(now) && expiry > now && expiry - now <= HOUR, 'HOLD_WRITER_LEASE_EXPIRED');
  const witness = lease.ledgerRulesetWitness;
  requireThat(witness?.schema === 'cfb-apex-ruleset-witness/v1' && witness.rulesetId === LEDGER_RULESET_ID && Array.isArray(witness.bypassActors) && witness.bypassActors.length === 0 && DIGEST.test(witness.visibleSha256), 'HOLD_RULESET_WITNESS');
  const observed = Date.parse(validTimestamp(witness.observedAt));
  const started = Date.parse(validTimestamp(runStartedAt));
  requireThat(observed >= started && observed <= now && now - observed < HOUR && expiry <= observed + HOUR, 'HOLD_RULESET_WITNESS_EXPIRED');
  rulesetRevision(witness.updatedAt);
  return {leaseExpiresAt: expiry, authorization: {leaseSha256: hash(canonical(lease)), ledgerRulesetWitnessSha256: hash(canonical(witness))}};
}

export function verifyLedgerProtection(protection, witness) {
  const visible = rulesetProjection(protection);
  // A present field is authoritative. A witness can never override a bypass or
  // a malformed response. Omission is usable only with the checked owner lease.
  if (Object.hasOwn(protection, 'bypass_actors')) {
    requireThat(Array.isArray(protection.bypass_actors) && protection.bypass_actors.length === 0, 'HOLD_LEDGER_BYPASS');
  }
  requireThat(witness?.schema === 'cfb-apex-ruleset-witness/v1' && witness.rulesetId === LEDGER_RULESET_ID && Array.isArray(witness.bypassActors) && witness.bypassActors.length === 0, 'HOLD_RULESET_WITNESS');
  requireThat(rulesetRevision(witness.updatedAt) === visible.updated_at && witness.visibleSha256 === hash(canonical(visible)), 'HOLD_RULESET_CHANGED');
}
