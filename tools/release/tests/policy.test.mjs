import assert from 'node:assert/strict';
import test from 'node:test';
import { ACCOUNT, ENVIRONMENT, REPOSITORY, REPOSITORY_ID, currentDeployment, decideRelease, matchProduction, parseUploadOutput, singleVersion, validateRecord, validateRun, validateTransition, validTimestamp } from '../policy.mjs';

const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
const sha = 'a'.repeat(40), oldSha = 'b'.repeat(40), digest = 'c'.repeat(64);
const row = (id = ids[0], version = ids[1]) => ({id, strategy: 'percentage', created_on: '2026-12-14T12:00:00.123456Z', versions: [{version_id: version, percentage: 100}]});
const envelope = rows => ({success: true, errors: [], result: {deployments: rows}, result_info: {page: 1}});
const request = {accountId: ACCOUNT, target: 'site', worker: 'cfb-apex', page: 1, filtered: false};
const expected = {deploymentId: ids[0], versionId: ids[1]};

test('API first page stays authoritative, including microseconds and equal timestamps', () => {
  const rows = [row(), {...row(ids[2]), created_on: '2026-12-14T12:00:00.123455Z'}];
  assert.equal(currentDeployment(envelope(rows), request), rows[0]);
  rows[1].created_on = rows[0].created_on;
  assert.equal(currentDeployment(envelope(rows), request), rows[0]);
  assert.equal(matchProduction(rows[0], expected).percentage, 100);
});
for (const [name, change] of [
  ['empty', e => e.result.deployments.splice(0)],
  ['API error', e => {e.success = false;}],
  ['error array', e => e.errors.push({message: 'denied'})],
  ['missing page', e => {delete e.result_info;}],
  ['page two', e => {e.result_info.page = 2;}],
  ['duplicate deployment', e => e.result.deployments.push(structuredClone(e.result.deployments[0]))],
  ['invalid UUID', e => {e.result.deployments[0].id = '-'.repeat(36);}],
  ['numeric timestamp', e => {e.result.deployments[0].created_on = 1797250000000;}],
  ['invalid calendar date', e => {e.result.deployments[0].created_on = '2026-02-30T12:00:00Z';}],
  ['unknown strategy', e => {e.result.deployments[0].strategy = 'weighted';}],
  ['invalid historical row', e => e.result.deployments.push({...row(ids[2]), created_on: 'unknown'})],
]) test(`rejects provider evidence: ${name}`, () => {
  const data = envelope([row()]); change(data);
  assert.throws(() => currentDeployment(data, request), /HOLD_/);
});
for (const change of [{accountId: 'elsewhere'}, {target: 'elsewhere'}, {worker: 'cfb-apex-data'}, {page: 2}, {filtered: true}]) test(`rejects request scope ${JSON.stringify(change)}`, () => {
  assert.throws(() => currentDeployment(envelope([row()]), {...request, ...change}), /HOLD_/);
});
for (const [name, versions] of [
  ['50/50', [{version_id: ids[1], percentage: 50}, {version_id: ids[2], percentage: 50}]],
  ['99/1', [{version_id: ids[1], percentage: 99}, {version_id: ids[2], percentage: 1}]],
  ['100/0', [{version_id: ids[1], percentage: 100}, {version_id: ids[2], percentage: 0}]],
  ['duplicate', [{version_id: ids[1], percentage: 50}, {version_id: ids[1], percentage: 50}]],
  ['string percentage', [{version_id: ids[1], percentage: '100'}]],
  ['missing percentage', [{version_id: ids[1]}]],
  ['empty', []],
]) test(`rejects ${name} traffic`, () => assert.throws(() => singleVersion({...row(), versions}), /HOLD_/));
test('same version under a new deployment ID never matches the old receipt', () => assert.throws(() => matchProduction(row(ids[2]), expected), /PRODUCTION_CHANGED/));
test('a historical matching row never hides newer work', () => assert.throws(() => matchProduction(currentDeployment(envelope([row(ids[2], ids[2]), row()]), request), expected), /PRODUCTION_CHANGED/));
test('structured upload requires exactly one typed version identity', () => {
  const upload = {type: 'version-upload', version: 1, worker_name: 'cfb-apex', version_id: ids[1]};
  const text = JSON.stringify(upload);
  assert.equal(parseUploadOutput(`{"type":"session"}\n${text}`, 'cfb-apex'), ids[1]);
  for (const value of ['', '{}', JSON.stringify({...upload, version_id: '-'.repeat(36)}), `${text}\n${text}`, `{"type":"error"}\n${text}`, JSON.stringify({...upload, version_id: null}), JSON.stringify({...upload, version: 2}), JSON.stringify({...upload, worker_name: 'cfb-apex-data'}), JSON.stringify({type: 'version-upload', version_id: ids[1]})]) assert.throws(() => parseUploadOutput(value, 'cfb-apex'));
  assert.throws(() => parseUploadOutput(text));
});
const run = () => ({repository: {id: REPOSITORY_ID, full_name: REPOSITORY}, head_repository: {id: REPOSITORY_ID}, head_branch: 'main', head_sha: sha, event: 'push', path: '.github/workflows/deploy-site.yml', run_attempt: 1, status: 'completed', conclusion: 'success'});
for (const [name, mutation] of [
  ['repository', r => {r.repository.id = 1;}], ['fork', r => {r.head_repository.id = 1;}],
  ['branch dispatch', r => {r.head_branch = 'feature'; r.event = 'workflow_dispatch';}],
  ['pull request', r => {r.event = 'pull_request';}], ['caller', r => {r.path = '.github/workflows/elsewhere.yml';}],
  ['attempt mismatch', r => {r.run_attempt = 2;}], ['head mismatch', r => {r.head_sha = oldSha;}],
  ['in progress', r => {r.status = 'in_progress';}], ['cancelled', r => {r.conclusion = 'cancelled';}], ['failed', r => {r.conclusion = 'failure';}],
]) test(`receipt producer rejects ${name}`, () => { const r = run(); mutation(r); assert.throws(() => validateRun(r, 'site', {completed: true, attempt: 1, sourceSha: sha}), /HOLD_/); });
test('intent may precede completion, while a receipt may not', () => {
  const r = {...run(), status: 'in_progress', conclusion: null};
  assert.doesNotThrow(() => validateRun(r, 'site', {attempt: 1, sourceSha: sha}));
  assert.throws(() => validateRun(r, 'site', {completed: true, attempt: 1, sourceSha: sha}));
});
const input = () => ({active: row(), evidence: {kind: 'verified-release', authenticated: true, expected, sourceSha: oldSha, payloadSha256: digest}, candidate: {sourceSha: sha, payloadSha256: digest}, mainSha: sha, lineage: true, writerControlled: true});
for (const [name, mutation, reason] of [
  ['unresolved intent', x => {x.evidence.kind = 'promotion-intent';}, 'UNRESOLVED_INTENT'],
  ['unauthenticated', x => {x.evidence.authenticated = false;}, 'UNAUTHENTICATED'],
  ['stale main', x => {x.mainSha = oldSha;}, 'STALE_CANDIDATE'],
  ['divergent history', x => {x.lineage = false;}, 'SOURCE_LINEAGE'],
  ['uncontrolled writer', x => {x.writerControlled = false;}, 'UNCONTROLLED_WRITER'],
]) test(`decision rejects ${name}`, () => {const x = input(); mutation(x); assert.throws(() => decideRelease(x), new RegExp(reason));});
test('exact source and payload no-op; same source with changed bytes holds', () => {
  const x = input(); x.evidence.sourceSha = sha;
  assert.equal(decideRelease(x), 'NOOP');
  x.candidate.payloadSha256 = 'd'.repeat(64);
  assert.throws(() => decideRelease(x), /SAME_SOURCE_DIFFERENT_BYTES/);
});
const now = Date.parse('2026-12-14T12:00:00Z');
const transition = () => ({schema:'cfb-apex-transition/v1', target:'site', accountId:ACCOUNT, worker:'cfb-apex', repositoryId:REPOSITORY_ID, mode:'bootstrap', ledgerHead:oldSha, candidateInputSha256:digest, reason:'Reviewed initial transition from the legacy release.', operationId:'bootstrap-site-20261214', expiresAt:'2026-12-15T12:00:00Z', expected, predecessorSourceSha:oldSha});
for (const [name, change] of [
  ['expiry equals now', {expiresAt:'2026-12-14T12:00:00Z'}], ['expired', {expiresAt:'2026-12-13T12:00:00Z'}], ['too far ahead', {expiresAt:'2026-12-22T12:00:00Z'}], ['changed input', {candidateInputSha256:'d'.repeat(64)}], ['changed ledger', {ledgerHead:sha}], ['wrong mode', {mode:'adopt-latest'}],
]) test(`transition rejects ${name}`, () => assert.throws(() => validateTransition({...transition(), ...change}, {target:'site', inputSha256:digest, now, ledgerHead:oldSha}), /HOLD_/));
test('reviewed bootstrap needs exact digest and predecessor identity', () => assert.equal(validateTransition(transition(), {target:'site', inputSha256:digest, now, ledgerHead:oldSha}).expected.deploymentId, ids[0]));
test('record cannot change branch, parent, signer, or claim skipped public checks', () => {
  const record = {schema:'cfb-apex-release/v1', kind:'verified-release', target:'site', ledgerBranch:'release-state/cfb-apex', accountId:ACCOUNT, worker:'cfb-apex', repositoryId:REPOSITORY_ID, environment:ENVIRONMENT, ledgerParentSha:oldSha, ledgerRoot:oldSha, controllerSha:sha, sourceSha:sha, inputSha256:digest, payloadSha256:digest, runId:'123', runAttempt:1, operationId:'123:1:site', before:expected, candidateVersionId:ids[2], observedAt:'2026-12-14T12:00:00Z', after:{deploymentId:ids[2],versionId:ids[2],percentage:100}, intentCommit:oldSha,intentSha256:digest,publicChecks:{releaseIdentity:true,content:true,finalProviderRead:true}};
  const c = {target:'site',parentSha:oldSha,controllerSha:sha,ledgerRoot:oldSha};
  assert.doesNotThrow(() => validateRecord(record, c));
  for (const change of [{ledgerBranch:'elsewhere'}, {ledgerParentSha:sha}, {controllerSha:oldSha}, {publicChecks:{releaseIdentity:false,content:true,finalProviderRead:true}}, {runAttempt:2}]) assert.throws(() => validateRecord({...record,...change}, c), /HOLD_/);
});
test('date validation preserves exact provider precision and rejects coercion', () => {
  assert.equal(validTimestamp('2026-12-14T12:00:00.123456789Z'), '2026-12-14T12:00:00.123456789Z');
  for (const value of [null, 0, ['2026-12-14T12:00:00Z'], '2026-02-29T12:00:00Z', '2026-12-14T25:00:00Z']) assert.throws(() => validTimestamp(value));
});
