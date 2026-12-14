/** Real adapter boundaries with injected GitHub/Cloudflare responses and gh verifier. No network or cryptographic verification is claimed by these fixtures. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { github } from '../github.mjs';
import { cloudflare } from '../cloudflare.mjs';
import { ACCOUNT, ENVIRONMENT, PUBLISHER, REPOSITORY, REPOSITORY_ID, canonical, hash, targetFor } from '../policy.mjs';

const fixed = Object.freeze({
  root: '01'.repeat(20), intentCommit: '02'.repeat(20), receiptCommit: '03'.repeat(20),
  latestTree: '04'.repeat(20), parentTree: '05'.repeat(20),
  latestRecordBlob: '06'.repeat(20), bundleBlob: '07'.repeat(20),
  parentRecordBlob: '08'.repeat(20), parentBundleBlob: '09'.repeat(20),
  source: '0a'.repeat(20), controller: '0b'.repeat(20), predecessor: '0c'.repeat(20),
  unrelated: '0d'.repeat(20), input: 'a'.repeat(64), payload: 'b'.repeat(64),
  deploymentBefore: '11111111-1111-4111-8111-111111111111',
  versionBefore: '22222222-2222-4222-8222-222222222222',
  candidateVersion: '33333333-3333-4333-8333-333333333333',
  deploymentAfter: '44444444-4444-4444-8444-444444444444',
  runId: '880000123', attempt: 2,
});
const token = 'synthetic-test-credential-only';
const encode = value => Buffer.from(canonical(value) + '\n');
const json = (value, status = 200) => new Response(JSON.stringify(value), {status, headers: {'Content-Type': 'application/json'}});
const blobEntry = (path, sha) => ({path, sha, mode: '100644', type: 'blob'});

function ledgerFixture(t, target = 'site') {
  // Guard against a future adapter change accidentally bypassing the injected fetcher.
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('UNEXPECTED_REAL_NETWORK'); });
  const previousAllowlist = process.env.CFB_PREDECESSOR_CONTROLLERS;
  process.env.CFB_PREDECESSOR_CONTROLLERS = '[]';
  const directory = mkdtempSync(join(tmpdir(), 'cfb-ledger-read-'));
  t.after(() => {
    if (previousAllowlist === undefined) delete process.env.CFB_PREDECESSOR_CONTROLLERS;
    else process.env.CFB_PREDECESSOR_CONTROLLERS = previousAllowlist;
    rmSync(directory, {recursive: true, force: true});
  });
  const policy = targetFor(target);
  const before = {deploymentId: fixed.deploymentBefore, versionId: fixed.versionBefore, percentage: 100, createdAt: '2026-12-14T11:00:00.123456Z'};
  const intent = {
    schema: 'cfb-apex-release/v1', kind: 'promotion-intent', target,
    ledgerBranch: policy.branch, repositoryId: REPOSITORY_ID, accountId: ACCOUNT,
    worker: policy.worker, environment: ENVIRONMENT, ledgerRoot: fixed.root,
    ledgerParentSha: fixed.root, controllerSha: fixed.controller,
    sourceSha: fixed.source, inputSha256: fixed.input, payloadSha256: fixed.payload,
    runId: fixed.runId, runAttempt: fixed.attempt,
    operationId: `${fixed.runId}:${fixed.attempt}:${target}`,
    before, candidateVersionId: fixed.candidateVersion, observedAt: '2026-12-14T12:00:00.000Z',
    artifactId: 7654321, artifactDigest: `sha256:${'c'.repeat(64)}`,
    evidence: {authenticated: true, kind: 'verified-release', expected: before, sourceSha: fixed.predecessor, payloadSha256: 'd'.repeat(64), predecessorSha256: 'e'.repeat(64)},
  };
  const receipt = {
    ...structuredClone(intent), kind: 'verified-release', ledgerParentSha: fixed.intentCommit,
    intentCommit: fixed.intentCommit, intentSha256: hash(encode(intent)),
    after: {deploymentId: fixed.deploymentAfter, versionId: fixed.candidateVersion, percentage: 100, createdAt: '2026-12-14T12:00:01.123456Z'},
    observedAt: '2026-12-14T12:00:30.000Z',
    publicChecks: {releaseIdentity: true, content: true, finalProviderRead: true},
  };
  const state = {
    head: fixed.receiptCommit, record: receipt, intent,
    commit: {sha: fixed.receiptCommit, tree: {sha: fixed.latestTree}, parents: [{sha: fixed.intentCommit}]},
    parentCommit: {sha: fixed.intentCommit, tree: {sha: fixed.parentTree}, parents: [{sha: fixed.root}]},
    tree: {truncated: false, tree: [blobEntry('record.json', fixed.latestRecordBlob), blobEntry('bundle.json', fixed.bundleBlob)]},
    parentTree: {truncated: false, tree: [blobEntry('record.json', fixed.parentRecordBlob), blobEntry('bundle.json', fixed.parentBundleBlob)]},
    run: {id: Number(fixed.runId), repository: {id: REPOSITORY_ID, full_name: REPOSITORY}, head_repository: {id: REPOSITORY_ID}, head_branch: 'main', head_sha: fixed.source, event: 'push', path: policy.workflow, run_attempt: fixed.attempt, status: 'completed', conclusion: 'success'},
    certificate: {sourceRepositoryIdentifier: String(REPOSITORY_ID), sourceRepositoryOwnerIdentifier: '305854005', runInvocationURI: `https://github.com/${REPOSITORY}/actions/runs/${fixed.runId}/attempts/${fixed.attempt}`},
    bundle: Buffer.from('{"syntheticVerifierFixture":true}\n'),
    requests: [], verifierCalls: [], verifierError: null,
  };
  const asBlob = bytes => ({encoding: 'base64', size: bytes.length, content: bytes.toString('base64').match(/.{1,60}/g).join('\n') + '\n'});
  const fetcher = async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://api.github.com');
    assert.equal(options.method, 'GET', 'readLedger must never mutate GitHub');
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    const prefix = `/repos/${REPOSITORY}`;
    assert.ok(parsed.pathname.startsWith(prefix + '/'));
    const path = parsed.pathname.slice(prefix.length) + parsed.search;
    state.requests.push(path);
    if (path === `/git/ref/heads/${policy.branch}`) return json({object: {sha: state.head}});
    if (path === `/compare/${fixed.root}...${state.head}`) return json({status: 'ahead', merge_base_commit: {sha: fixed.root}});
    if (path === `/git/commits/${state.head}`) return json(state.commit);
    if (path === `/git/trees/${fixed.latestTree}`) return json(state.tree);
    if (path === `/git/blobs/${fixed.latestRecordBlob}`) return json(asBlob(encode(state.record)));
    if (path === `/git/blobs/${fixed.bundleBlob}`) return json(asBlob(state.bundle));
    if (path === `/actions/runs/${fixed.runId}/attempts/${fixed.attempt}`) return json(state.run);
    if (path === `/git/commits/${fixed.intentCommit}`) return json(state.parentCommit);
    if (path === `/git/trees/${fixed.parentTree}`) return json(state.parentTree);
    if (path === `/git/blobs/${fixed.parentRecordBlob}`) return json(asBlob(encode(state.intent)));
    throw new Error(`Unexpected fixture request: ${path}`);
  };
  const verifyAttestation = (args, options) => {
    state.verifierCalls.push(args);
    const recordPath = join(directory, 'record.json'), bundlePath = join(directory, 'bundle.json');
    // This asserts the security policy passed to the real gh subprocess boundary.
    assert.deepEqual(args, ['attestation', 'verify', recordPath, '--bundle', bundlePath, '--repo', REPOSITORY, '--signer-workflow', `${REPOSITORY}/${PUBLISHER}`, '--signer-digest', state.record.controllerSha, '--source-ref', 'refs/heads/main', '--source-digest', state.record.sourceSha, '--deny-self-hosted-runners', '--format', 'json']);
    assert.equal(options.env.GH_TOKEN, token);
    assert.deepEqual(readFileSync(recordPath), encode(state.record), 'verify the exact bytes fetched from the ledger');
    assert.deepEqual(readFileSync(bundlePath), state.bundle, 'verify the retained bundle paired with that record');
    if (state.verifierError) throw state.verifierError;
    return Buffer.from(JSON.stringify([{verificationResult: {signature: {certificate: state.certificate}}}]));
  };
  const adapter = github(token, fetcher, verifyAttestation);
  return {state, read: options => adapter.readLedger(target, fixed.root, directory, fixed.controller, options)};
}

for (const target of ['site', 'data-api']) test(`readLedger accepts ${target} receipt only after verifier, producer, and actual-parent checks`, {concurrency: false}, async t => {
  const f = ledgerFixture(t, target), result = await f.read();
  assert.equal(result.head, fixed.receiptCommit);
  assert.equal(result.root, false);
  assert.deepEqual(result.record, f.state.record);
  assert.equal(result.producer.conclusion, 'success');
  assert.equal(f.state.verifierCalls.length, 1);
  assert.ok(f.state.requests.includes(`/git/commits/${fixed.intentCommit}`));
  assert.ok(f.state.requests.includes(`/git/blobs/${fixed.parentRecordBlob}`));
});

test('readLedger cannot turn a verifier process failure into authenticated evidence', {concurrency: false}, async t => {
  const f = ledgerFixture(t), failure = new Error('synthetic cryptographic rejection');
  f.state.verifierError = failure;
  await assert.rejects(f.read(), error => error === failure);
  assert.equal(f.state.verifierCalls.length, 1);
  assert.ok(!f.state.requests.includes(`/git/commits/${fixed.intentCommit}`));
});

for (const [name, change, reason] of [
  ['repository identity', {sourceRepositoryIdentifier: '1'}, 'HOLD_SIGNATURE_REPOSITORY'],
  ['repository owner', {sourceRepositoryOwnerIdentifier: '1'}, 'HOLD_SIGNATURE_REPOSITORY'],
  ['signed attempt', {runInvocationURI: `https://github.com/${REPOSITORY}/actions/runs/${fixed.runId}/attempts/1`}, 'HOLD_SIGNATURE_ATTEMPT'],
]) test(`readLedger rejects wrong ${name} from the verified certificate`, {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  Object.assign(f.state.certificate, change);
  await assert.rejects(f.read(), {message: reason});
  assert.equal(f.state.verifierCalls.length, 1);
});

for (const [name, change, reason] of [
  ['failed producer', {status: 'completed', conclusion: 'failure'}, 'HOLD_PRODUCER_STATUS'],
  ['cancelled producer', {status: 'completed', conclusion: 'cancelled'}, 'HOLD_PRODUCER_STATUS'],
  ['unfinished producer', {status: 'in_progress', conclusion: null}, 'HOLD_PRODUCER_STATUS'],
  ['different API attempt', {run_attempt: 1}, 'HOLD_RUN_ATTEMPT'],
]) test(`readLedger rejects ${name} despite otherwise valid receipt evidence`, {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  Object.assign(f.state.run, change);
  await assert.rejects(f.read(), {message: reason});
  assert.equal(f.state.verifierCalls.length, 0);
});

test('readLedger rejects a signed record attached to a different actual Git parent', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.commit.parents = [{sha: fixed.unrelated}];
  await assert.rejects(f.read(), {message: 'HOLD_LEDGER_PARENT'});
  assert.equal(f.state.verifierCalls.length, 0);
});

test('readLedger rejects an intentCommit different from its receipt Git parent', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.record.intentCommit = fixed.unrelated;
  await assert.rejects(f.read(), {message: 'HOLD_INTENT_LINK'});
});

test('readLedger rejects changed parent intent bytes after successful receipt verification', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.intent.observedAt = '2026-12-14T12:00:00.001Z';
  await assert.rejects(f.read(), {message: 'HOLD_INTENT_LINK'});
  assert.equal(f.state.verifierCalls.length, 1);
});

test('readLedger rejects changed intent identity even when the receipt names its new byte hash', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.intent.candidateVersionId = fixed.versionBefore;
  f.state.record.intentSha256 = hash(encode(f.state.intent));
  await assert.rejects(f.read(), {message: 'HOLD_INTENT_LINK'});
  assert.equal(f.state.verifierCalls.length, 1);
});

test('readLedger rejects a merge-shaped parent intent instead of accepting a replay link', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.parentCommit.parents.push({sha: fixed.unrelated});
  await assert.rejects(f.read(), {message: 'HOLD_INTENT_TREE'});
});

test('readLedger never scans backward past the latest unresolved signed intent', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.head = fixed.intentCommit;
  f.state.record = f.state.intent;
  f.state.commit = {sha: fixed.intentCommit, tree: {sha: fixed.latestTree}, parents: [{sha: fixed.root}]};
  f.state.run.status = 'in_progress'; f.state.run.conclusion = null;
  await assert.rejects(f.read(), {message: 'HOLD_UNRESOLVED_INTENT'});
  assert.equal(f.state.verifierCalls.length, 1);
  assert.ok(!f.state.requests.includes(`/git/commits/${fixed.receiptCommit}`));
  const permittedForCurrentRun = await f.read({allowPending: true});
  assert.equal(permittedForCurrentRun.record.kind, 'promotion-intent');
  assert.equal(permittedForCurrentRun.producer.status, 'in_progress');
});

test('readLedger reconciliation can inspect terminal failed evidence but still refuses a running producer', {concurrency: false}, async t => {
  const f = ledgerFixture(t);
  f.state.run.conclusion = 'failure';
  const result = await f.read({allowPending: true, reconcile: true});
  assert.equal(result.producer.conclusion, 'failure');
  // This result is for the separately reviewed reconciliation path; ordinary consumption still fails.
  await assert.rejects(f.read(), {message: 'HOLD_PRODUCER_STATUS'});
  f.state.run.status = 'in_progress'; f.state.run.conclusion = null;
  await assert.rejects(f.read({allowPending: true, reconcile: true}), {message: 'HOLD_PREVIOUS_PRODUCER_RUNNING'});
});

function providerFixture(t, target = 'site') {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('UNEXPECTED_REAL_NETWORK'); });
  const state = {calls: [], failure: null, resultId: fixed.deploymentAfter};
  const adapter = cloudflare(target, token, async (url, options) => {
    state.calls.push({url: String(url), options});
    if (state.failure) throw state.failure;
    return json({success: true, errors: [], result: {id: state.resultId}});
  });
  const operation = {intentCommit: fixed.intentCommit, operationId: `${fixed.runId}:${fixed.attempt}:${target}`};
  return {state, operation, promote: () => adapter.promoteOnce(fixed.candidateVersion, operation)};
}

for (const target of ['site', 'data-api']) test(`promoteOnce sends one ${target} activation with exact intent annotation and no force`, {concurrency: false}, async t => {
  const f = providerFixture(t, target);
  assert.equal(await f.promote(), fixed.deploymentAfter);
  assert.equal(f.state.calls.length, 1);
  const {url, options} = f.state.calls[0];
  assert.equal(url, `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/workers/scripts/${targetFor(target).worker}/deployments`);
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(JSON.parse(options.body), {strategy: 'percentage', versions: [{version_id: fixed.candidateVersion, percentage: 100}], annotations: {'workers/message': `CFB Apex ${f.operation.operationId} intent:${fixed.intentCommit}`}});
});

test('promoteOnce does not retry when the provider may have committed but its response was lost', {concurrency: false}, async t => {
  const f = providerFixture(t), lostResponse = new Error('synthetic timeout after provider commit');
  f.state.failure = lostResponse;
  await assert.rejects(f.promote(), error => error === lostResponse);
  assert.equal(f.state.calls.length, 1, 'uncertainty must propagate after the single request');
});

test('promoteOnce does not retry a successful response without a usable deployment identity', {concurrency: false}, async t => {
  const f = providerFixture(t);
  f.state.resultId = '-'.repeat(36);
  await assert.rejects(f.promote(), {message: 'HOLD_AMBIGUOUS_PROMOTION'});
  assert.equal(f.state.calls.length, 1);
});

test('promoteOnce sends nothing when intent commit or operation metadata is invalid', {concurrency: false}, async t => {
  const f = providerFixture(t);
  f.operation.intentCommit = 'not-a-commit';
  await assert.rejects(f.promote(), {message: 'HOLD_UPLOAD_IDENTITY'});
  f.operation.intentCommit = fixed.intentCommit; f.operation.operationId = 'manual';
  await assert.rejects(f.promote(), {message: 'HOLD_UPLOAD_IDENTITY'});
  f.operation.operationId = `${fixed.runId}:${fixed.attempt}:data-api`;
  await assert.rejects(f.promote(), {message: 'HOLD_UPLOAD_IDENTITY'});
  assert.equal(f.state.calls.length, 0);
});

test('GitHub adapter rejects traversal without rejecting the SHA compare route', async () => {
  let calls = 0;
  const gh = github(token, async () => {calls++; return json({status:'ahead',merge_base_commit:{sha:fixed.root}});});
  for (const path of ['/git/../secrets','/git/./refs','//other.example/path','https://other.example/']) await assert.rejects(gh.api(path), {message:'HOLD_API_PATH'});
  assert.equal(calls,0);
  assert.equal(await gh.ancestor(fixed.root,fixed.source),true);
  assert.equal(calls,1);
});
