import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { candidateInputs } from './inputs.mjs';
import { inventory, verifyBundle } from './bundle.mjs';
import { canonical, hash, requireThat, targetFor } from './policy.mjs';

const [target, directory] = process.argv.slice(2);
const targetConfig = targetFor(target);
const repo = process.cwd(), out = resolve(directory), payload = resolve(out, 'payload');
requireThat(!existsSync(out), 'HOLD_PACKAGE_ALREADY_EXISTS');
mkdirSync(payload, {recursive: true});
const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const {inputSha256} = candidateInputs(repo, sourceSha);
if (target === 'site') {
  mkdirSync(resolve(payload, 'dist'));
  for (const directory of ['server', 'client']) cpSync(resolve(repo, 'apps/site/dist', directory), resolve(payload, 'dist', directory), {recursive: true});
  mkdirSync(resolve(payload, 'evidence'));
  cpSync('apps/site/data/cfb-2026/refresh/verified-refresh.json', resolve(payload, 'evidence/snapshot.json'));
  const snapshot = JSON.parse(readFileSync(resolve(payload, 'evidence/snapshot.json')));
  const evidencePath = snapshot.refresh_log.at(-1)?.evidence;
  requireThat(typeof evidencePath === 'string' && /^data\/cfb-2026\/refresh\/evidence\/[a-zA-Z0-9_-]+\.json$/.test(evidencePath), 'HOLD_SOURCE_RECEIPT_PATH');
  cpSync(resolve(repo, 'apps/site', evidencePath), resolve(payload, 'evidence/source-receipt.json'));
  const {gameDaySnapshot} = await import(pathToFileURL(resolve(repo, 'apps/site/lib/gameday-shared.ts')).href);
  const now = Date.now();
  const current = gameDaySnapshot(now);
  const weeks = current.weeks.map(row => gameDaySnapshot(now, String(row.week)));
  writeFileSync(resolve(payload, 'evidence/gameday.json'), JSON.stringify({current, weeks}));
} else {
  cpSync('apps/data-api/.wrangler/release', resolve(payload, 'dist'), {recursive: true});
  // Source maps and README are not Worker modules or deployable data.
  for (const name of ['README.md', 'index.js.map']) rmSync(resolve(payload, 'dist', name), {force: true});
  cpSync('apps/data-api/public', resolve(payload, 'public'), {recursive: true});
}
const files = inventory(payload);
const config = readFileSync(resolve(repo, 'tools/release/config', `${target}.json`));
const manifest = {schema: 'cfb-apex-build/v1', target, sourceSha, inputSha256, configSha256: hash(config), sourceConfigSha256: hash(readFileSync(resolve(repo, targetConfig.sourceConfig))), payloadSha256: hash(canonical(files)), files};
verifyBundle(payload, manifest, manifest);
writeFileSync(resolve(out, 'manifest.json'), canonical(manifest) + '\n');
console.log(JSON.stringify({sourceSha, inputSha256, payloadSha256: manifest.payloadSha256, files: files.length, bytes: files.reduce((n, f) => n + f.bytes, 0)}));
