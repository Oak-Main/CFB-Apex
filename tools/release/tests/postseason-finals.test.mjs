import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readPublishedFinals } from '../../../apps/site/lib/postseason-finals.ts';

// The live site rereads this file from main, so merging it publishes it.
// This runs in the required release-validation check to stop a bad row there.
test('the published postseason finals file has no invalid rows', () => {
  const file = new URL('../../../apps/site/data/postseason-finals.json', import.meta.url);
  const {problems} = readPublishedFinals(JSON.parse(readFileSync(file, 'utf8')), Date.now());
  assert.deepEqual(problems, []);
});
