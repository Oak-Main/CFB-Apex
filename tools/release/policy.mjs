import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const strictPattern = pattern => Object.freeze({test: value => typeof value === 'string' && pattern.test(value)});
export const UUID = strictPattern(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
export const SHA = strictPattern(/^[0-9a-f]{40}$/);
export const DIGEST = strictPattern(/^[0-9a-f]{64}$/);
export const REPOSITORY = 'Oak-Main/CFB-Apex';
export const REPOSITORY_ID = 1318732659;
export const ACCOUNT = '820e7cee61fccc60d14c8e20bc686942';
export const ENVIRONMENT = 'cfb-apex-production';
export const OWNER_ID = 264014544;
export const PUBLISHER = '.github/workflows/production-publisher.yml';
export const TARGETS = Object.freeze({
  site: {worker: 'cfb-apex', workflow: '.github/workflows/deploy-site.yml', sourceConfig: 'apps/site/wrangler.deploy.jsonc', branch: 'release-state/cfb-apex', url: 'https://cfbapex.com'},
  'data-api': {worker: 'cfb-apex-data', workflow: '.github/workflows/deploy-data-api.yml', sourceConfig: 'apps/data-api/wrangler.toml', branch: 'release-state/cfb-apex-data', url: 'https://cfb-apex-data.kevynsgrin.workers.dev'},
});

export function requireThat(condition, reason) {
  if (!condition) throw new Error(reason);
}
export function hash(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}
export function targetFor(name) {
  requireThat(Object.hasOwn(TARGETS, name), 'HOLD_UNKNOWN_TARGET');
  return TARGETS[name];
}
export function validTimestamp(value) {
  requireThat(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value), 'HOLD_TIMESTAMP');
  const seconds = value.replace(/\.\d+Z$/, 'Z');
  requireThat(Number.isFinite(Date.parse(seconds)) && new Date(seconds).toISOString().replace('.000Z', 'Z') === seconds, 'HOLD_TIMESTAMP');
  return value;
}
export function validateDeployment(row) {
  requireThat(row && UUID.test(row.id), 'HOLD_DEPLOYMENT_ID');
  validTimestamp(row.created_on);
  requireThat(row.strategy === 'percentage', 'HOLD_TRAFFIC_STRATEGY');
  requireThat(Array.isArray(row.versions) && row.versions.length > 0, 'HOLD_TRAFFIC');
  const seen = new Set();
  for (const v of row.versions) {
    requireThat(v && UUID.test(v.version_id) && !seen.has(v.version_id), 'HOLD_VERSION_ID');
    requireThat(typeof v.percentage === 'number' && Number.isFinite(v.percentage) && v.percentage >= 0 && v.percentage <= 100, 'HOLD_TRAFFIC');
    seen.add(v.version_id);
  }
  return row;
}
/** This adapter accepts ONLY the unfiltered direct API first page, latest first. */
export function currentDeployment(envelope, request) {
  requireThat(request?.accountId === ACCOUNT && targetFor(request.target).worker === request.worker && request.page === 1 && request.filtered === false, 'HOLD_PROVIDER_SCOPE');
  requireThat(envelope?.success === true && Array.isArray(envelope.errors) && envelope.errors.length === 0, 'HOLD_PROVIDER_ERROR');
  requireThat(envelope.result_info?.page === 1, 'HOLD_PROVIDER_PAGE');
  const rows = envelope.result?.deployments;
  requireThat(Array.isArray(rows) && rows.length > 0, 'HOLD_EMPTY_PROVIDER');
  const ids = new Set();
  for (const row of rows) { validateDeployment(row); requireThat(!ids.has(row.id), 'HOLD_DUPLICATE_DEPLOYMENT'); ids.add(row.id); }
  return rows[0];
}
export function singleVersion(row) {
  validateDeployment(row);
  requireThat(row.versions.length === 1 && row.versions[0].percentage === 100, 'HOLD_SPLIT_TRAFFIC');
  return row.versions[0].version_id;
}
export function matchProduction(active, expected) {
  requireThat(expected && UUID.test(expected.deploymentId) && UUID.test(expected.versionId), 'HOLD_EXPECTED_IDENTITY');
  const versionId = singleVersion(active);
  requireThat(active.id === expected.deploymentId && versionId === expected.versionId, 'HOLD_PRODUCTION_CHANGED');
  return {deploymentId: active.id, versionId, percentage: 100, createdAt: active.created_on};
}
export function validateRun(run, target, {completed = false, attempt, sourceSha} = {}) {
  const t = targetFor(target);
  requireThat(run?.repository?.id === REPOSITORY_ID && run.repository.full_name === REPOSITORY, 'HOLD_REPOSITORY');
  requireThat(run.head_repository?.id === REPOSITORY_ID && run.head_branch === 'main', 'HOLD_SOURCE_REF');
  requireThat(['push', 'workflow_dispatch'].includes(run.event), 'HOLD_EVENT');
  requireThat(run.path === t.workflow, 'HOLD_CALLER');
  requireThat(SHA.test(run.head_sha) && run.head_sha === sourceSha && run.run_attempt === attempt, 'HOLD_RUN_ATTEMPT');
  if (completed) requireThat(run.status === 'completed' && run.conclusion === 'success', 'HOLD_PRODUCER_STATUS');
  return run;
}
export function validateRecord(record, {target, parentSha, controllerSha, ledgerRoot}) {
  const t = targetFor(target);
  requireThat(record?.schema === 'cfb-apex-release/v1' && record.target === target && record.ledgerBranch === t.branch && record.accountId === ACCOUNT && record.worker === t.worker && record.repositoryId === REPOSITORY_ID && record.environment === ENVIRONMENT, 'HOLD_RECORD_SCOPE');
  requireThat(record.ledgerParentSha === parentSha && SHA.test(parentSha), 'HOLD_LEDGER_PARENT');
  requireThat(record.ledgerRoot === ledgerRoot && SHA.test(ledgerRoot), 'HOLD_LEDGER_ROOT');
  requireThat(record.controllerSha === controllerSha && SHA.test(controllerSha), 'HOLD_SIGNER');
  requireThat(SHA.test(record.sourceSha) && DIGEST.test(record.inputSha256) && DIGEST.test(record.payloadSha256), 'HOLD_RECORD_DIGEST');
  requireThat(typeof record.runId === 'string' && /^[1-9]\d*$/.test(record.runId) && Number.isSafeInteger(record.runAttempt) && record.runAttempt > 0, 'HOLD_RECORD_RUN');
  requireThat(record.operationId === `${record.runId}:${record.runAttempt}:${target}`, 'HOLD_OPERATION_ID');
  requireThat(['promotion-intent', 'verified-release', 'aborted-before-send'].includes(record.kind), 'HOLD_RECORD_KIND');
  requireThat(UUID.test(record.before?.deploymentId) && UUID.test(record.before?.versionId) && UUID.test(record.candidateVersionId), 'HOLD_RECORD_IDENTITY');
  validTimestamp(record.observedAt);
  if (record.authorization !== undefined) requireThat(DIGEST.test(record.authorization?.leaseSha256) && DIGEST.test(record.authorization?.ledgerRulesetWitnessSha256), 'HOLD_RECORD_AUTHORIZATION');
  if (record.kind === 'verified-release') {
    requireThat(UUID.test(record.after?.deploymentId) && record.after?.versionId === record.candidateVersionId && record.after?.percentage === 100, 'HOLD_RECEIPT_TRAFFIC');
    requireThat(record.publicChecks?.releaseIdentity === true && record.publicChecks?.content === true && record.publicChecks?.finalProviderRead === true, 'HOLD_PUBLIC_CHECKS');
    requireThat(record.intentCommit === parentSha && SHA.test(record.intentCommit) && DIGEST.test(record.intentSha256), 'HOLD_INTENT_LINK');
  }
  return record;
}
export function validateTransition(m, {target, inputSha256, now, ledgerHead, mode = 'bootstrap', predecessorSha256}) {
  const t = targetFor(target);
  requireThat(m?.schema === 'cfb-apex-transition/v1' && m.target === target && m.accountId === ACCOUNT && m.worker === t.worker && m.repositoryId === REPOSITORY_ID, 'HOLD_TRANSITION_SCOPE');
  requireThat(['bootstrap', 'reconcile'].includes(mode) && m.mode === mode && m.ledgerHead === ledgerHead && SHA.test(ledgerHead), 'HOLD_TRANSITION_MODE');
  requireThat(m.candidateInputSha256 === inputSha256 && DIGEST.test(inputSha256), 'HOLD_TRANSITION_INPUT');
  requireThat(typeof m.reason === 'string' && m.reason.length >= 20 && typeof m.operationId === 'string' && /^[a-z0-9-]{8,100}$/.test(m.operationId), 'HOLD_TRANSITION_REASON');
  validTimestamp(m.expiresAt);
  requireThat(Number.isFinite(now) && Date.parse(m.expiresAt) > now && Date.parse(m.expiresAt) - now <= 7 * 86400000, 'HOLD_TRANSITION_EXPIRED');
  requireThat(UUID.test(m.expected?.deploymentId) && UUID.test(m.expected?.versionId), 'HOLD_TRANSITION_EXPECTED');
  requireThat(SHA.test(m.predecessorSourceSha), 'HOLD_TRANSITION_LINEAGE');
  if (mode === 'reconcile') requireThat(DIGEST.test(predecessorSha256) && m.predecessorSha256 === predecessorSha256 && m.previousProducerDrained === true, 'HOLD_RECONCILIATION_EVIDENCE');
  return m;
}
export function decideRelease({active, evidence, candidate, mainSha, lineage, writerControlled}) {
  requireThat(writerControlled === true, 'HOLD_UNCONTROLLED_WRITER');
  requireThat(SHA.test(candidate.sourceSha) && candidate.sourceSha === mainSha, 'HOLD_STALE_CANDIDATE');
  requireThat(evidence.authenticated === true, 'HOLD_UNAUTHENTICATED_EVIDENCE');
  requireThat(evidence.kind !== 'promotion-intent', 'HOLD_UNRESOLVED_INTENT');
  requireThat(['verified-release', 'bootstrap', 'reconcile'].includes(evidence.kind), 'HOLD_UNUSABLE_EVIDENCE');
  matchProduction(active, evidence.expected);
  if (evidence.kind === 'verified-release' && evidence.sourceSha === candidate.sourceSha) {
    requireThat(evidence.payloadSha256 === candidate.payloadSha256, 'HOLD_SAME_SOURCE_DIFFERENT_BYTES');
    return 'NOOP';
  }
  requireThat(lineage === true, 'HOLD_SOURCE_LINEAGE');
  return 'PROMOTE';
}
export function parseUploadOutput(text, worker) {
  requireThat(Object.values(TARGETS).some(target => target.worker === worker), 'HOLD_UPLOAD_WORKER');
  requireThat(typeof text === 'string' && text.length < 1024 * 1024, 'HOLD_UPLOAD_OUTPUT');
  const rows = text.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const uploads = rows.filter(row => row.type === 'version-upload');
  requireThat(uploads.length === 1 && uploads[0].version === 1 && uploads[0].worker_name === worker && UUID.test(uploads[0].version_id), 'HOLD_UPLOAD_IDENTITY');
  requireThat(!rows.some(row => /error|fail/.test(row.type ?? '')), 'HOLD_UPLOAD_FAILURE');
  return uploads[0].version_id;
}
export function assertSame(actual, expected, reason) {
  try { assert.deepEqual(actual, expected); } catch { throw new Error(reason); }
}

/** Evaluate only the verified certificate returned by gh, never unsigned bundle fields. */
export function verifyCertificate(results, record) {
  requireThat(Array.isArray(results) && results.length === 1, 'HOLD_SIGNATURE_RESULTS');
  const result = results[0].verificationResult;
  const cert = result?.signature?.certificate;
  requireThat(cert?.sourceRepositoryIdentifier === String(REPOSITORY_ID) && cert.sourceRepositoryOwnerIdentifier === '305854005', 'HOLD_SIGNATURE_REPOSITORY');
  requireThat(cert.runInvocationURI === `https://github.com/${REPOSITORY}/actions/runs/${record.runId}/attempts/${record.runAttempt}`, 'HOLD_SIGNATURE_ATTEMPT');
  return true;
}
export function verifyIntentLink(receipt, intent, bytes) {
  requireThat(intent?.kind === 'promotion-intent' && receipt.intentSha256 === hash(bytes), 'HOLD_INTENT_LINK');
  for (const field of ['target', 'ledgerBranch', 'repositoryId', 'accountId', 'worker', 'environment', 'operationId', 'runId', 'runAttempt', 'sourceSha', 'inputSha256', 'payloadSha256', 'controllerSha', 'ledgerRoot', 'candidateVersionId', 'artifactId', 'artifactDigest', 'before', 'evidence', 'authorization']) {
    requireThat(canonical(receipt[field]) === canonical(intent[field]), 'HOLD_INTENT_LINK');
  }
}

/** An old run ending is not proof that its HTTP write has ended. */
export function assertRecoveryResolution(manifest, previous, proof) {
  requireThat(manifest.mode === 'reconcile', 'HOLD_RECOVERY_MODE');
  if (previous.kind === 'verified-release') {
    requireThat(manifest.resolution === 'verified-but-unsuccessful-run' && manifest.predecessorSourceSha === previous.sourceSha, 'HOLD_RECOVERY_MODE');
    requireThat(manifest.expected.deploymentId === previous.after.deploymentId && manifest.expected.versionId === previous.after.versionId, 'HOLD_RECOVERY_IDENTITY');
  } else {
    requireThat(previous.kind === 'promotion-intent', 'HOLD_IN_FLIGHT_UNRESOLVED');
    requireThat(proof && manifest.resolution === proof.resolution, 'HOLD_IN_FLIGHT_UNRESOLVED');
    requireThat(manifest.predecessorSourceSha === (proof.resolution === 'not-sent' ? previous.evidence?.sourceSha : previous.sourceSha), 'HOLD_RECOVERY_LINEAGE');
    const expected = proof.resolution === 'not-sent' ? previous.before : proof.resolution === 'completed-promotion' ? proof : null;
    requireThat(expected && manifest.expected.deploymentId === expected.deploymentId && manifest.expected.versionId === expected.versionId, 'HOLD_RECOVERY_IDENTITY');
  }
}

/** A committed provider operation is attributable only by the exact intent annotation and candidate. */
export function providerCompletion(record, intentCommit, active) {
  requireThat(SHA.test(intentCommit) && active?.annotations?.['workers/message'] === `CFB Apex ${record.operationId} intent:${intentCommit}`, 'HOLD_IN_FLIGHT_UNRESOLVED');
  requireThat(singleVersion(active) === record.candidateVersionId, 'HOLD_RECOVERY_IDENTITY');
  return {resolution: 'completed-promotion', deploymentId: active.id, versionId: record.candidateVersionId};
}
