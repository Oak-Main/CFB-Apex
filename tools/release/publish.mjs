import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertRecoveryResolution, ACCOUNT, ENVIRONMENT, REPOSITORY_ID, SHA, canonical, decideRelease, hash, matchProduction, parseUploadOutput, requireThat, singleVersion, targetFor, validateTransition } from './policy.mjs';
import { github, verifyAuthority } from './github.mjs';
import { cloudflare } from './cloudflare.mjs';
import { candidateInputs } from './inputs.mjs';
import { verifyBundle } from './bundle.mjs';
import { verifyPublic } from './smoke.mjs';
import { verifyGameDayFreshness } from './freshness.mjs';
import { assertPromotionReady } from './promotion-guard.mjs';

const controller = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const temp = resolve(process.env.RUNNER_TEMP || '.wrangler', 'cfb-release');
mkdirSync(temp, {recursive: true});
const stateFile = resolve(temp, 'context.json');
const write = (name, value) => writeFileSync(resolve(temp, name), canonical(value) + '\n');
const read = name => JSON.parse(readFileSync(resolve(temp, name)));
const gh = github(process.env.GH_TOKEN);
const phase = process.argv[2];
const context = phase === 'prepare' ? {
  target: process.env.CFB_TARGET,
  sourceSha: process.env.GITHUB_SHA,
  runId: process.env.GITHUB_RUN_ID,
  runAttempt: Number(process.env.GITHUB_RUN_ATTEMPT),
  controllerSha: process.env.CFB_CONTROLLER_SHA,
  ledgerRoot: process.env.CFB_LEDGER_ROOT,
} : JSON.parse(readFileSync(stateFile));
const target = targetFor(context.target);
requireThat(SHA.test(context.controllerSha) && execFileSync('git', ['-C', controller, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim() === context.controllerSha, 'HOLD_CONTROLLER_CHECKOUT');

if (phase === 'prepare') {
  requireThat(SHA.test(context.ledgerRoot), 'HOLD_LEDGER_ROOT');
  const candidateRepo = resolve(process.env.GITHUB_WORKSPACE, 'candidate');
  requireThat(execFileSync('git', ['-C', candidateRepo, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim() === context.sourceSha, 'HOLD_CANDIDATE_CHECKOUT');
  const {inputSha256} = candidateInputs(candidateRepo, context.sourceSha);
  context.inputSha256 = inputSha256;
  const authority = await verifyAuthority(gh, context);
  const zip = resolve(temp, 'build.zip'), unpacked = resolve(temp, 'build');
  context.artifact = await gh.downloadArtifact(process.env.CFB_ARTIFACT_ID, context, zip);
  execFileSync('python3', [resolve(controller, 'tools/release/unzip.py'), zip, unpacked], {stdio: 'pipe'});
  const configBytes = readFileSync(resolve(controller, `tools/release/config/${context.target}.json`));
  context.manifest = verifyBundle(resolve(unpacked, 'payload'), JSON.parse(readFileSync(resolve(unpacked, 'manifest.json'))), {target: context.target, sourceSha: context.sourceSha, inputSha256, configSha256: hash(configBytes), sourceConfigSha256: hash(readFileSync(resolve(controller, target.sourceConfig)))});
  context.payload = resolve(unpacked, 'payload');
  const transitionName = process.env.CFB_TRANSITION;
  const transitionRequested = Boolean(transitionName);
  const ledger = await gh.readLedger(context.target, context.ledgerRoot, resolve(temp, 'predecessor'), context.controllerSha, {allowPending: transitionRequested, reconcile: transitionRequested});
  let evidence;
  if (ledger.root || transitionRequested) {
    const name = transitionName;
    requireThat(typeof name === 'string' && /^[a-z0-9-]+\.json$/.test(name), 'HOLD_BOOTSTRAP_MANIFEST_REQUIRED');
    const bytes = readFileSync(resolve(candidateRepo, '.release/transitions', name));
    const mode = ledger.root ? 'bootstrap' : 'reconcile';
    const validation = {target: context.target, inputSha256, ledgerHead: ledger.head, mode, ...(ledger.root ? {} : {predecessorSha256: hash(ledger.bytes)})};
    const manifest = validateTransition(JSON.parse(bytes), {...validation, now: Date.now()});
    if (!ledger.root) assertRecoveryResolution(manifest, ledger.record, ledger.record.kind === 'promotion-intent' ? await gh.promotionEvidence(ledger.record, ledger.head, await cloudflare(context.target, process.env.CLOUDFLARE_API_TOKEN).current()) : null);
    context.transition = {name, sha256: hash(bytes), validation};
    evidence = {authenticated: true, kind: mode, expected: manifest.expected, sourceSha: manifest.predecessorSourceSha, transitionSha256: hash(bytes), transitionOperation: manifest.operationId};
  } else {
    const previous = ledger.record;
    evidence = {authenticated: true, kind: previous.kind, expected: previous.after, sourceSha: previous.sourceSha, payloadSha256: previous.payloadSha256, predecessorSha256: hash(ledger.bytes)};
  }
  if (context.target === 'site') await verifyGameDayFreshness(context.payload, context.sourceSha);
  const cf = cloudflare(context.target, process.env.CLOUDFLARE_API_TOKEN);
  const before = await cf.current();
  const decision = decideRelease({active: before, evidence, candidate: context.manifest, mainSha: await gh.currentMain(), lineage: await gh.ancestor(evidence.sourceSha, context.sourceSha), writerControlled: true});
  context.decision = decision;
  context.evidence = evidence;
  context.ledgerHead = ledger.head;
  context.before = matchProduction(before, evidence.expected);
  if (decision === 'NOOP') {
    write('context.json', context);
    writeFileSync(process.env.GITHUB_OUTPUT, 'noop=true\n', {flag: 'a'});
    console.log('NOOP: exact source, payload and authenticated active receipt already match.');
  } else {
    const config = JSON.parse(configBytes);
    if (context.target === 'data-api') Object.assign(config.vars, {CFB_RELEASE_SOURCE_SHA: context.sourceSha, CFB_RELEASE_INPUT_SHA256: inputSha256});
    // Only this trusted config is used; candidate configuration is never executed.
    const configPath = resolve(temp, 'build/payload/release.wrangler.json');
    writeFileSync(configPath, JSON.stringify(config));
    const output = resolve(temp, 'upload.jsonl');
    requireThat(!existsSync(output), 'HOLD_STALE_UPLOAD_OUTPUT');
    const env = {PATH: process.env.PATH, HOME: process.env.HOME, CI: 'true', WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_ACCOUNT_ID: ACCOUNT, CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN, WRANGLER_OUTPUT_FILE_PATH: output};
    execFileSync(process.execPath, [resolve(controller, 'tools/release/node_modules/wrangler/bin/wrangler.js'), 'versions', 'upload', '--config', configPath, '--tag', context.sourceSha.slice(0, 16), '--message', `CFB Apex ${context.runId}/${context.runAttempt}`], {env, cwd: context.payload, stdio: 'pipe', maxBuffer: 4 * 1024 * 1024, timeout: 180000});
    context.candidateVersionId = parseUploadOutput(readFileSync(output, 'utf8'), target.worker);
    context.intent = {
      schema: 'cfb-apex-release/v1', kind: 'promotion-intent', target: context.target, ledgerBranch: target.branch,
      repositoryId: REPOSITORY_ID, accountId: ACCOUNT, worker: target.worker, environment: ENVIRONMENT,
      operationId: `${context.runId}:${context.runAttempt}:${context.target}`, runId: context.runId, runAttempt: context.runAttempt,
      sourceSha: context.sourceSha, inputSha256, payloadSha256: context.manifest.payloadSha256,
      controllerSha: context.controllerSha, ledgerRoot: context.ledgerRoot, ledgerParentSha: ledger.head,
      before: context.before, candidateVersionId: context.candidateVersionId, observedAt: new Date().toISOString(),
      evidence, artifactId: context.artifact.id, artifactDigest: context.artifact.digest,
      authorization: authority.authorization,
    };
    write('intent.json', context.intent);
    write('context.json', context);
    writeFileSync(process.env.GITHUB_OUTPUT, 'noop=false\n', {flag: 'a'});
    console.log(`Inactive version prepared: ${context.candidateVersionId}. No traffic changed.`);
  }
} else if (phase === 'persist-intent') {
  const result = await gh.appendLedger(context.target, context.ledgerHead, resolve(temp, 'intent.json'), process.env.CFB_BUNDLE_PATH);
  context.intentCommit = result.head;
  context.intentSha256 = result.recordSha256;
  write('context.json', context);
  // Verify the just-written signed bytes via a fresh API read before allowing activation.
  const check = await gh.readLedger(context.target, context.ledgerRoot, resolve(temp, 'intent-readback'), context.controllerSha, {allowPending: true});
  requireThat(check.head === context.intentCommit && hash(check.bytes) === context.intentSha256 && check.record.kind === 'promotion-intent', 'HOLD_INTENT_READBACK');
  console.log(`Durable signed intent: ${context.intentCommit}`);
} else if (phase === 'promote') {
  const cf = cloudflare(context.target, process.env.CLOUDFLARE_API_TOKEN);
  await assertPromotionReady(context, {
    authority: () => verifyAuthority(gh, context),
    freshness: () => context.target === 'site' ? verifyGameDayFreshness(context.payload, context.sourceSha) : Promise.resolve(),
    readIntent: () => gh.readLedger(context.target, context.ledgerRoot, resolve(temp, 'final-intent'), context.controllerSha, {allowPending: true}),
    readTransition: () => readFileSync(resolve(process.env.GITHUB_WORKSPACE, 'candidate/.release/transitions', context.transition.name)),
    current: () => cf.current(), main: () => gh.currentMain(), now: Date.now,
  });
  context.deploymentId = await cf.promoteOnce(context.candidateVersionId, {intentCommit: context.intentCommit, operationId: context.intent.operationId});
  write('context.json', context);
  const active = await cf.current();
  requireThat(active.id === context.deploymentId && singleVersion(active) === context.candidateVersionId, 'HOLD_POSTFLIGHT_IDENTITY');
  console.log(`Promotion requested once; provider identity verified: ${context.deploymentId}`);
} else if (phase === 'verify') {
  const checks = await verifyPublic(context.target, context.manifest, context.payload);
  const cf = cloudflare(context.target, process.env.CLOUDFLARE_API_TOKEN);
  const after = matchProduction(await cf.current(), {deploymentId: context.deploymentId, versionId: context.candidateVersionId});
  const ledger = (await gh.api(`/git/ref/heads/${target.branch}`)).object.sha;
  requireThat(ledger === context.intentCommit, 'HOLD_LEDGER_CHANGED');
  context.receipt = {...context.intent, kind: 'verified-release', ledgerParentSha: context.intentCommit, intentCommit: context.intentCommit, intentSha256: context.intentSha256, after, observedAt: new Date().toISOString(), publicChecks: {...checks, finalProviderRead: true}};
  write('receipt.json', context.receipt);
  write('context.json', context);
  console.log('Exact public source, content, archive and final provider checks passed.');
} else if (phase === 'persist-receipt') {
  const result = await gh.appendLedger(context.target, context.intentCommit, resolve(temp, 'receipt.json'), process.env.CFB_BUNDLE_PATH);
  requireThat(result.durable === true, 'HOLD_RECEIPT_NOT_DURABLE');
  // Consumers additionally require this exact workflow attempt to finish successfully.
  write('completion.json', {acceptance: 'PASS', sourceSha: context.sourceSha, target: context.target, deploymentId: context.deploymentId, versionId: context.candidateVersionId, ledgerCommit: result.head, receiptSha256: result.recordSha256});
  console.log(readFileSync(resolve(temp, 'completion.json'), 'utf8'));
} else throw new Error('Unknown trusted publisher phase');
