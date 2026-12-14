import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ACCOUNT, ENVIRONMENT, OWNER_ID, PUBLISHER, REPOSITORY, REPOSITORY_ID, SHA, canonical, hash, requireThat, targetFor, validateRecord, validateRun, verifyCertificate, verifyIntentLink, providerCompletion } from './policy.mjs';

export function github(token, fetcher = fetch, verifyAttestation = (args, options) => execFileSync('gh', args, options)) {
  requireThat(typeof token === 'string' && token.length > 10, 'HOLD_GITHUB_CREDENTIAL');
  const base = `https://api.github.com/repos/${REPOSITORY}`;
  async function api(path, method = 'GET', body) {
    requireThat(typeof path === 'string' && /^\/[A-Za-z0-9_./?=&-]+$/.test(path) && !path.startsWith('//') && !path.split(/[/?]/).some(segment => segment === '.' || segment === '..'), 'HOLD_API_PATH');
    const response = await fetcher(base + path, {method, redirect: 'error', signal: AbortSignal.timeout(30000), headers: {Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json'}, ...(body === undefined ? {} : {body: JSON.stringify(body)})});
    requireThat(response.ok, `HOLD_GITHUB_HTTP_${response.status}`);
    return response.status === 204 ? null : response.json();
  }
  async function run(id, attempt) { return api(`/actions/runs/${id}/attempts/${attempt}`); }
  async function currentMain() { return (await api('/git/ref/heads/main')).object.sha; }
  async function ancestor(baseSha, headSha) {
    requireThat(SHA.test(baseSha) && SHA.test(headSha), 'HOLD_ANCESTRY_SHA');
    const compare = await api(`/compare/${baseSha}...${headSha}`);
    return ['ahead', 'identical'].includes(compare.status) && compare.merge_base_commit?.sha === baseSha;
  }
  async function readBlob(sha) {
    requireThat(SHA.test(sha), 'HOLD_BLOB_SHA');
    const row = await api(`/git/blobs/${sha}`);
    requireThat(row.encoding === 'base64' && row.size < 1024 * 1024, 'HOLD_LEDGER_BLOB');
    return Buffer.from(row.content.replaceAll('\n', ''), 'base64');
  }
  async function readLedger(target, rootSha, directory, controllerSha, {allowPending = false, reconcile = false} = {}) {
    const branch = targetFor(target).branch;
    requireThat(SHA.test(rootSha), 'HOLD_LEDGER_ROOT');
    const head = (await api(`/git/ref/heads/${branch}`)).object.sha;
    requireThat(await ancestor(rootSha, head), 'HOLD_LEDGER_HISTORY');
    const commit = await api(`/git/commits/${head}`);
    const tree = await api(`/git/trees/${commit.tree.sha}`);
    requireThat(tree.truncated === false && tree.tree.every(row => row.type === 'blob' && row.mode === '100644'), 'HOLD_LEDGER_TREE');
    const entry = tree.tree.find(row => row.path === 'record.json');
    requireThat(entry, 'HOLD_LEDGER_RECORD');
    const bytes = await readBlob(entry.sha), record = JSON.parse(bytes);
    if (head === rootSha) {
      requireThat(record.schema === 'cfb-apex-ledger-root/v1' && record.repositoryId === REPOSITORY_ID && record.target === target && record.accountId === ACCOUNT && record.worker === targetFor(target).worker, 'HOLD_LEDGER_ROOT_RECORD');
      return {head, root: true, record, bytes};
    }
    requireThat(commit.parents.length === 1, 'HOLD_LEDGER_PARENTS');
    const priorControllers = JSON.parse(process.env.CFB_PREDECESSOR_CONTROLLERS || '[]');
    requireThat(Array.isArray(priorControllers) && priorControllers.every(sha => SHA.test(sha)) && priorControllers.length <= 10, 'HOLD_CONTROLLER_ALLOWLIST');
    requireThat([controllerSha, ...priorControllers].includes(record.controllerSha), 'HOLD_SIGNER');
    validateRecord(record, {target, parentSha: commit.parents[0].sha, controllerSha: record.controllerSha, ledgerRoot: rootSha});
    const bundle = tree.tree.find(row => row.path === 'bundle.json');
    requireThat(bundle && tree.tree.length === 2, 'HOLD_ATTESTATION_BUNDLE');
    mkdirSync(directory, {recursive: true});
    const recordPath = resolve(directory, 'record.json'), bundlePath = resolve(directory, 'bundle.json');
    writeFileSync(recordPath, bytes); writeFileSync(bundlePath, await readBlob(bundle.sha));
    const producer = validateRun(await run(record.runId, record.runAttempt), target, {completed: record.kind === 'verified-release' && !reconcile, attempt: record.runAttempt, sourceSha: record.sourceSha});
    // The bundle is retained in Git, independent of Actions artifact expiry.
    const verified = JSON.parse(verifyAttestation(['attestation', 'verify', recordPath, '--bundle', bundlePath, '--repo', REPOSITORY, '--signer-workflow', `${REPOSITORY}/${PUBLISHER}`, '--signer-digest', record.controllerSha, '--source-ref', 'refs/heads/main', '--source-digest', producer.head_sha, '--deny-self-hosted-runners', '--format', 'json'], {env: {...process.env, GH_TOKEN: token}, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024}).toString('utf8'));
    verifyCertificate(verified, record);
    if (record.kind === 'verified-release') {
      const parentCommit = await api(`/git/commits/${commit.parents[0].sha}`);
      const parentTree = await api(`/git/trees/${parentCommit.tree.sha}`);
      requireThat(parentCommit.parents.length === 1 && parentTree.truncated === false && parentTree.tree.length === 2 && parentTree.tree.every(row => row.type === 'blob' && row.mode === '100644'), 'HOLD_INTENT_TREE');
      const parentEntry = parentTree.tree.find(row => row.path === 'record.json');
      requireThat(parentEntry, 'HOLD_INTENT_LINK');
      const parentBytes = await readBlob(parentEntry.sha), intent = JSON.parse(parentBytes);
      validateRecord(intent, {target, parentSha: parentCommit.parents[0].sha, controllerSha: record.controllerSha, ledgerRoot: rootSha});
      verifyIntentLink(record, intent, parentBytes);
    }
    if (reconcile) requireThat(producer.status === 'completed' && producer.conclusion !== null, 'HOLD_PREVIOUS_PRODUCER_RUNNING');
    if (!allowPending) requireThat(record.kind === 'verified-release', 'HOLD_UNRESOLVED_INTENT');
    return {head, root: false, record, bytes, producer};
  }
  async function appendLedger(target, expectedHead, recordPath, bundlePath) {
    const branch = targetFor(target).branch;
    const bytes = readFileSync(recordPath), record = JSON.parse(bytes);
    requireThat(record.ledgerParentSha === expectedHead && SHA.test(expectedHead), 'HOLD_LEDGER_PARENT');
    requireThat((await api(`/git/ref/heads/${branch}`)).object.sha === expectedHead, 'HOLD_LEDGER_CHANGED');
    const entries = [];
    for (const [path, contents] of [['record.json', bytes], ['bundle.json', readFileSync(bundlePath)]]) {
      const blob = await api('/git/blobs', 'POST', {content: contents.toString('base64'), encoding: 'base64'});
      entries.push({path, mode: '100644', type: 'blob', sha: blob.sha});
    }
    const tree = await api('/git/trees', 'POST', {tree: entries});
    const commit = await api('/git/commits', 'POST', {message: `${record.kind}: ${record.operationId}`, tree: tree.sha, parents: [expectedHead]});
    // Two direct children of the same head cannot both win this fast-forward update.
    await api(`/git/refs/heads/${branch}`, 'PATCH', {sha: commit.sha, force: false});
    requireThat((await api(`/git/ref/heads/${branch}`)).object.sha === commit.sha, 'HOLD_LEDGER_PERSISTENCE');
    return {head: commit.sha, durable: true, recordSha256: hash(bytes)};
  }
  async function promotionEvidence(record, intentCommit, active) {
    const jobs = await api(`/actions/runs/${record.runId}/attempts/${record.runAttempt}/jobs?per_page=100`);
    requireThat(jobs.total_count <= 100 && jobs.jobs?.length === jobs.total_count, 'HOLD_RECOVERY_JOBS');
    const matches = jobs.jobs.flatMap(job => (job.steps || []).filter(step => step.name === 'Promote once after final identity checks').map(step => ({job, step})));
    requireThat(matches.length === 1, 'HOLD_RECOVERY_STEP');
    const {job, step} = matches[0];
    requireThat(job.run_id === Number(record.runId) && job.head_sha === record.sourceSha && job.status === 'completed', 'HOLD_RECOVERY_JOB');
    if (step.conclusion === 'skipped') return {resolution: 'not-sent'};
    try { return providerCompletion(record, intentCommit, active); } catch { /* Only exact committed provider evidence is usable; otherwise require a successful step and its authenticated log. */ }
    requireThat(step.conclusion === 'success', 'HOLD_IN_FLIGHT_UNRESOLVED');
    const response = await fetcher(base + `/actions/jobs/${job.id}/logs`, {redirect: 'manual', signal: AbortSignal.timeout(30000), headers: {Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json'}});
    let body;
    if (response.status === 200) body = await response.text();
    else {
      requireThat(response.status === 302, 'HOLD_RECOVERY_LOGS');
      const location = new URL(response.headers.get('location'));
      requireThat(location.protocol === 'https:' && !location.username && !location.password, 'HOLD_RECOVERY_LOG_URL');
      const download = await fetcher(location, {redirect: 'error', signal: AbortSignal.timeout(30000)});
      requireThat(download.ok, 'HOLD_RECOVERY_LOGS'); body = await download.text();
    }
    requireThat(body.length < 5 * 1024 * 1024, 'HOLD_RECOVERY_LOG_SIZE');
    const ids = [...body.matchAll(/Promotion requested once; provider identity verified: ([0-9a-f-]{36})/g)].map(match => match[1]);
    requireThat(ids.length === 1, 'HOLD_RECOVERY_LOG_ID');
    return {resolution: 'completed-promotion', deploymentId: ids[0], versionId: record.candidateVersionId};
  }
  async function downloadArtifact(id, context, destination) {
    requireThat(/^\d+$/.test(String(id)), 'HOLD_ARTIFACT_ID');
    const meta = await api(`/actions/artifacts/${id}`);
    const wanted = `cfb-build-${context.target}-${context.runId}-${context.runAttempt}`;
    requireThat(meta.name === wanted && meta.expired === false && meta.workflow_run?.id === Number(context.runId) && meta.workflow_run.head_sha === context.sourceSha && meta.size_in_bytes <= 105000000 && /^sha256:[0-9a-f]{64}$/.test(meta.digest), 'HOLD_ARTIFACT_METADATA');
    const start = await fetcher(base + `/actions/artifacts/${id}/zip`, {redirect: 'manual', signal: AbortSignal.timeout(30000), headers: {Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json'}});
    requireThat(start.status === 302, 'HOLD_ARTIFACT_REDIRECT');
    const location = new URL(start.headers.get('location'));
    requireThat(location.protocol === 'https:' && !location.username && !location.password, 'HOLD_ARTIFACT_URL');
    // The signed storage URL is fetched WITHOUT the GitHub credential.
    const response = await fetcher(location, {redirect: 'error', signal: AbortSignal.timeout(60000)});
    requireThat(response.ok, 'HOLD_ARTIFACT_DOWNLOAD');
    const bytes = Buffer.from(await response.arrayBuffer());
    requireThat(bytes.length <= 105000000 && `sha256:${hash(bytes)}` === meta.digest, 'HOLD_ARTIFACT_DIGEST');
    writeFileSync(destination, bytes);
    return meta;
  }
  return {api, run, currentMain, ancestor, readLedger, appendLedger, downloadArtifact, promotionEvidence};
}

/** The gate is an exact-run owner approval plus an expiring operational writer lease. */
export async function verifyAuthority(gh, context, {checkOidc = true} = {}) {
  const t = targetFor(context.target);
  validateRun(await gh.run(context.runId, context.runAttempt), context.target, {attempt: context.runAttempt, sourceSha: context.sourceSha});
  requireThat(await gh.currentMain() === context.sourceSha, 'HOLD_STALE_CANDIDATE');
  const main = await gh.api('/branches/main');
  requireThat(main.protected === true, 'HOLD_MAIN_UNPROTECTED');
  const env = await gh.api(`/environments/${ENVIRONMENT}`);
  requireThat(env.deployment_branch_policy?.custom_branch_policies === true && env.protection_rules.some(rule => rule.type === 'required_reviewers' && rule.reviewers.some(reviewer => reviewer.type === 'User' && reviewer.reviewer.id === OWNER_ID)), 'HOLD_ENVIRONMENT_POLICY');
  const branches = await gh.api(`/environments/${ENVIRONMENT}/deployment-branch-policies`);
  requireThat(branches.branch_policies?.length === 1 && branches.branch_policies[0].name === 'main' && branches.branch_policies[0].type === 'branch', 'HOLD_ENVIRONMENT_BRANCH');
  const reviews = await gh.api(`/actions/runs/${context.runId}/approvals`);
  requireThat(reviews.some(row => row.state === 'approved' && row.user?.id === OWNER_ID && row.environments?.some(e => e.id === env.id)), 'HOLD_OWNER_RELEASE_REVIEW');
  const prs = await gh.api(`/commits/${context.sourceSha}/pulls`);
  requireThat(prs.some(pr => pr.merged_at && pr.merge_commit_sha === context.sourceSha && pr.base?.ref === 'main' && pr.base.repo?.id === REPOSITORY_ID), 'HOLD_MERGE_MAPPING');
  const lease = JSON.parse(process.env.CFB_WRITER_LEASE || 'null');
  requireThat(lease?.schema === 'cfb-apex-writer-lease/v1' && lease.repositoryId === REPOSITORY_ID && lease.accountId === ACCOUNT && lease.target === context.target && lease.runId === context.runId && lease.runAttempt === context.runAttempt && lease.sourceSha === context.sourceSha && lease.controllerSha === context.controllerSha && lease.operatorId === OWNER_ID, 'HOLD_UNCONTROLLED_WRITER');
  const expiry = Date.parse(lease.expiresAt);
  requireThat(Number.isFinite(expiry) && expiry > Date.now() && expiry - Date.now() <= 3600000 && SHA.test(lease.preflightEvidenceCommit), 'HOLD_WRITER_LEASE_EXPIRED');
  // Confirm the lease's preflight evidence is an immutable reviewed main ancestor.
  requireThat(await gh.ancestor(lease.preflightEvidenceCommit, context.sourceSha), 'HOLD_WRITER_EVIDENCE');
  const rulesets = await gh.api('/rulesets?includes_parents=true');
  const rule = rulesets.find(row => row.name === 'cfb-apex-release-ledgers' && row.enforcement === 'active');
  requireThat(rule, 'HOLD_LEDGER_UNPROTECTED');
  const protection = await gh.api(`/rulesets/${rule.id}`);
  requireThat(protection.bypass_actors?.length === 0 && protection.conditions?.ref_name?.exclude?.length === 0 && protection.conditions.ref_name.include.includes(`refs/heads/${t.branch}`) && ['deletion', 'non_fast_forward'].every(type => protection.rules.some(row => row.type === type)), 'HOLD_LEDGER_UNPROTECTED');
  if (checkOidc) {
    const requestUrl = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
    requireThat(requestUrl.protocol === 'https:', 'HOLD_OIDC_URL');
    requestUrl.searchParams.set('audience', 'cfb-apex-release');
    const response = await fetch(requestUrl, {redirect: 'error', signal: AbortSignal.timeout(15000), headers: {Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}`}});
    requireThat(response.ok, 'HOLD_OIDC_REQUEST');
    const jwt = (await response.json()).value;
    // This token comes directly from the authenticated GitHub HTTPS endpoint.
    const claims = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));
    requireThat(claims.iss === 'https://token.actions.githubusercontent.com' && claims.aud === 'cfb-apex-release' && Number(claims.repository_id) === REPOSITORY_ID && claims.repository === REPOSITORY && claims.ref === 'refs/heads/main' && claims.sha === context.sourceSha && claims.run_id === context.runId && Number(claims.run_attempt) === context.runAttempt && claims.environment === ENVIRONMENT, 'HOLD_OIDC_CONTEXT');
    requireThat(claims.job_workflow_ref === `${REPOSITORY}/${PUBLISHER}@${context.controllerSha}` && claims.job_workflow_sha === context.controllerSha && claims.workflow_ref === `${REPOSITORY}/${t.workflow}@refs/heads/main` && claims.runner_environment === 'github-hosted', 'HOLD_SIGNER');
  }
  return {leaseExpiresAt: expiry};
}
