import { execFileSync } from 'node:child_process';
import { canonical, hash, requireThat, SHA } from './policy.mjs';

export function candidateInputs(repo, sourceSha) {
  requireThat(SHA.test(sourceSha), 'HOLD_SOURCE_SHA');
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], {maxBuffer: 128 * 1024 * 1024});
  const files = git('ls-tree', '-r', '-z', sourceSha).toString('utf8').split('\0').filter(Boolean).map(row => {
    const match = row.match(/^(\d+) blob ([0-9a-f]{40})\t(.+)$/s);
    requireThat(match, 'HOLD_INPUT_TYPE');
    const [, mode, blob, path] = match;
    requireThat(mode === '100644' || mode === '100755', 'HOLD_INPUT_MODE');
    requireThat(!path.includes('\\') && !path.includes('\n') && !path.includes('\r'), 'HOLD_INPUT_PATH');
    return {mode, blob, path};
  }).filter(row => !row.path.startsWith('.release/transitions/'));
  // UTF-8 byte ordering is independent of locale and OS.
  files.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  const ids = [...new Set(files.map(row => row.blob))];
  const bytes = execFileSync('git', ['-C', repo, 'cat-file', '--batch'], {input: ids.join('\n') + '\n', maxBuffer: 256 * 1024 * 1024});
  const digests = new Map();
  let offset = 0;
  for (const id of ids) {
    const newline = bytes.indexOf(10, offset);
    requireThat(newline > offset, 'HOLD_GIT_BATCH');
    const header = bytes.subarray(offset, newline).toString('ascii').split(' ');
    requireThat(header[0] === id && header[1] === 'blob' && /^\d+$/.test(header[2]), 'HOLD_GIT_BATCH');
    const size = Number(header[2]);
    offset = newline + 1;
    requireThat(bytes.length > offset + size && bytes[offset + size] === 10, 'HOLD_GIT_BATCH');
    digests.set(id, hash(bytes.subarray(offset, offset + size)));
    offset += size + 1;
  }
  requireThat(offset === bytes.length, 'HOLD_GIT_BATCH');
  const rows = files.map(({mode, blob, path}) => ({path, mode, sha256: digests.get(blob)}));
  return {inputSha256: hash(canonical(rows)), files: rows};
}
