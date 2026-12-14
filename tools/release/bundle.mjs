import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { canonical, DIGEST, hash, requireThat, SHA, targetFor } from './policy.mjs';

export const MAX_BYTES = 100 * 1024 * 1024;
export function safePath(path) {
  return typeof path === 'string' && path.length < 512 && !path.includes('\\') && !/[\x00-\x1f\x7f:]/.test(path) && !path.startsWith('/') && path.split('/').every(x => x && x !== '.' && x !== '..');
}
export function inventory(root) {
  const files = [];
  const visit = (path = '') => {
    for (const name of readdirSync(join(root, path))) {
      const relative = path ? `${path}/${name}` : name;
      requireThat(safePath(relative), 'HOLD_BUNDLE_PATH');
      const full = join(root, relative), stat = lstatSync(full);
      requireThat(!stat.isSymbolicLink(), 'HOLD_BUNDLE_SYMLINK');
      if (stat.isDirectory()) visit(relative);
      else {
        requireThat(stat.isFile() && stat.size <= 25 * 1024 * 1024, 'HOLD_BUNDLE_TYPE_OR_SIZE');
        files.push({path: relative, bytes: stat.size, sha256: hash(readFileSync(full))});
      }
    }
  };
  visit();
  files.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  requireThat(files.length > 0 && files.length <= 20000 && files.reduce((sum, row) => sum + row.bytes, 0) <= MAX_BYTES, 'HOLD_BUNDLE_LIMIT');
  return files;
}
export function verifyBundle(root, manifest, context) {
  targetFor(context.target);
  requireThat(manifest?.schema === 'cfb-apex-build/v1' && manifest.target === context.target && manifest.sourceSha === context.sourceSha && SHA.test(manifest.sourceSha), 'HOLD_BUILD_SCOPE');
  requireThat(DIGEST.test(manifest.inputSha256) && manifest.inputSha256 === context.inputSha256 && manifest.configSha256 === context.configSha256 && manifest.sourceConfigSha256 === context.sourceConfigSha256, 'HOLD_BUILD_INPUTS');
  const rows = inventory(root);
  requireThat(canonical(rows) === canonical(manifest.files), 'HOLD_BUNDLE_DIGEST');
  requireThat(hash(canonical(rows)) === manifest.payloadSha256, 'HOLD_PAYLOAD_DIGEST');
  const allowed = context.target === 'site' ? /^(dist\/(server|client)\/|evidence\/(gameday|snapshot|source-receipt)\.json$)/ : /^(dist\/|public\/)/;
  requireThat(rows.every(row => allowed.test(row.path)), 'HOLD_BUNDLE_EXTRA_FILE');
  requireThat(rows.some(row => row.path === (context.target === 'site' ? 'dist/server/index.js' : 'dist/index.js')), 'HOLD_BUNDLE_ENTRY');
  const paths = new Set(rows.map(row => row.path));
  const required = context.target === 'site' ? ['evidence/gameday.json', 'evidence/snapshot.json', 'evidence/source-receipt.json'] : ['public/v1/index.json', 'public/v1/teams.json', 'public/v1/conferences.json', 'public/_headers'];
  requireThat(required.every(path => paths.has(path)), 'HOLD_BUNDLE_REQUIRED_FILE');
  if (context.target === 'site') {
    requireThat(rows.some(row => /^dist\/client\/.*\.js$/.test(row.path)) && rows.some(row => /^dist\/client\/.*\.css$/.test(row.path)), 'HOLD_CLIENT_ASSETS');
    const expected = JSON.parse(readFileSync(join(root, 'evidence/gameday.json')));
    const snapshot = JSON.parse(readFileSync(join(root, 'evidence/snapshot.json')));
    const receipt = JSON.parse(readFileSync(join(root, 'evidence/source-receipt.json')));
    requireThat(DIGEST.test(expected.current?.revision) && Array.isArray(expected.weeks) && expected.weeks.length > 0 && Array.isArray(snapshot.playedGames) && Array.isArray(snapshot.board_weeks) && receipt && typeof receipt === 'object', 'HOLD_BUNDLE_EVIDENCE');
  } else {
    const index = JSON.parse(readFileSync(join(root, 'public/v1/index.json')));
    const teams = JSON.parse(readFileSync(join(root, 'public/v1/teams.json')));
    requireThat(index.datasets?.core?.counts?.teams === 138 && teams.teams?.length === 138, 'HOLD_BUNDLE_DATASET');
  }
  return manifest;
}
