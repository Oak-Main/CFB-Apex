import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { candidateInputs } from './inputs.mjs';

const repo = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const sourceSha = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const {inputSha256} = candidateInputs(repo, sourceSha);
const identity = {schema: 'cfb-apex-public-release/v1', sourceSha, inputSha256};
mkdirSync(resolve(repo, 'apps/site/lib'), {recursive: true});
writeFileSync(resolve(repo, 'apps/site/lib/release-identity.generated.json'), JSON.stringify(identity) + '\n');
console.log(`Release source ${sourceSha}; inputs ${inputSha256}`);
