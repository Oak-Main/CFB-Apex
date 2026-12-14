import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { candidateInputs } from './inputs.mjs';
import { SHA, requireThat, validateTransition } from './policy.mjs';

const repo = process.cwd();
const head = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
const base = process.env.CFB_BASE_SHA;
requireThat(SHA.test(base), 'HOLD_TRANSITION_DIFF_BASE');
const changed = execFileSync('git', ['diff', '--name-only', '--diff-filter=ACMR', base, head, '--', '.release/transitions/'], {encoding:'utf8'}).trim().split('\n').filter(Boolean);
const {inputSha256} = candidateInputs(repo, head);
for (const file of changed) {
  requireThat(/^\.release\/transitions\/[a-z0-9-]+\.json$/.test(file) && existsSync(file), 'HOLD_TRANSITION_PATH');
  const manifest = JSON.parse(readFileSync(resolve(repo,file)));
  validateTransition(manifest, {target:manifest.target, mode:manifest.mode, inputSha256, ledgerHead:manifest.ledgerHead, predecessorSha256:manifest.predecessorSha256, now:Date.now()});
}
console.log(`PASS: ${changed.length} changed transition manifests checked for schema, candidate inputs and expiry. Publisher independently authenticates provider and ledger evidence.`);
