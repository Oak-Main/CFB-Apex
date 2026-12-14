import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIGEST, requireThat, validTimestamp } from './policy.mjs';

export function assertSourceFreshness(expected, snapshot, receipt, liveRevision, now) {
  requireThat(DIGEST.test(expected.current?.revision), 'HOLD_DATA_REVISION');
  if (liveRevision === expected.current.revision) return {mode: 'UNCHANGED_DATA'};
  const sources = receipt.sources ?? receipt.raw_sources;
  requireThat(Array.isArray(sources) && sources.length > 0, 'HOLD_SOURCE_RECEIPT');
  const entry = snapshot.refresh_log?.at(-1);
  const dates = [receipt.checkedAt, entry?.evidence_checked_at ?? entry?.applied_at, ...sources.map(row => row.checkedAt)];
  for (const date of dates) {
    validTimestamp(date);
    requireThat(now >= Date.parse(date) && now - Date.parse(date) < 7200000, 'HOLD_SOURCE_EVIDENCE_EXPIRED');
  }
  return {mode: 'FRESH_DATA', expiresAt: Math.min(...dates.map(Date.parse)) + 7200000};
}

/** Candidate source checks ran without production credentials. Recheck expiry at the actual promotion boundary. */
export async function verifyGameDayFreshness(payload, sourceSha, fetcher = fetch, now = Date.now()) {
  const read = name => JSON.parse(readFileSync(join(payload, 'evidence', name)));
  let liveRevision;
  try {
    const response = await fetcher(`https://cfbapex.com/api/gameday?release-preflight=${sourceSha}&at=${now}`, {redirect: 'error', signal: AbortSignal.timeout(20000), headers: {'Cache-Control': 'no-cache'}});
    if (response.ok && /no-store/.test(response.headers.get('cache-control') || '') && (!response.headers.has('age') || response.headers.get('age') === '0')) liveRevision = (await response.json()).revision;
  } catch { /* Missing live evidence must satisfy the fresh-source path. */ }
  return assertSourceFreshness(read('gameday.json'), read('snapshot.json'), read('source-receipt.json'), liveRevision, now);
}
