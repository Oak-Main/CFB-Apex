import assert from 'node:assert/strict';
import { parse, serialize } from 'parse5';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { requireThat, targetFor } from './policy.mjs';

const clean = html => {
  const document = parse(html);
  const visit = node => {
    if (node.childNodes) {
      node.childNodes = node.childNodes.filter(child => child.nodeName !== '#comment');
      for (const child of node.childNodes) visit(child);
    }
    if (node.content) visit(node.content);
  };
  visit(document);
  return serialize(document);
};
async function get(url, type = 'json') {
  const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(15000), headers: {'Cache-Control': 'no-cache', Accept: type === 'json' ? 'application/json' : 'text/html'}});
  assert.equal(response.status, 200, url);
  return {response, data: type === 'json' ? await response.json() : clean(await response.text())};
}
function noStore(response) {
  assert.match(response.headers.get('cache-control') || '', /no-store/);
  const age = response.headers.get('age');
  assert.ok(age === null || Number(age) === 0, 'A no-store response has cached Age');
  const serverDate = response.headers.get('date');
  assert.ok(serverDate && Math.abs(Date.now() - Date.parse(serverDate)) < 300000, 'Missing/stale HTTP Date');
}
function expectedAt(snapshot, now) {
  const out = structuredClone(snapshot);
  for (const game of [...out.games, ...out.previousFinals]) {
    if (game.status === 'scheduled' && game.date.includes('T') && Date.parse(game.date) < now) game.statusDetail = 'Kickoff passed; result not yet verified in this reviewed snapshot.';
  }
  return out;
}
export async function verifyPublic(target, manifest, payload, {attempts = 12, pause = ms => new Promise(r => setTimeout(r, ms))} = {}) {
  const origin = targetFor(target).url;
  const query = `release=${manifest.sourceSha}&inputs=${manifest.inputSha256}`;
  let lastError, identity;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const result = await get(`${origin}/api/release?${query}&cold=${attempt}`);
      noStore(result.response);
      assert.deepEqual(result.data, {schema: 'cfb-apex-public-release/v1', sourceSha: manifest.sourceSha, inputSha256: manifest.inputSha256});
      identity = true; break;
    } catch (error) { lastError = error; }
    if (attempt + 1 < attempts) await pause(10000);
  }
  assert.ok(identity, `Exact release identity did not propagate: ${lastError?.message}`);
  if (target === 'site') {
    const snapshot = JSON.parse(readFileSync(resolve(payload, 'evidence/snapshot.json')));
    const expected = JSON.parse(readFileSync(resolve(payload, 'evidence/gameday.json')));
    const now = Date.now();
    const activeWeek = expected.current.weeks.filter(w => Date.parse(w.cutover_utc) <= now).at(-1)?.week;
    const wantedCurrent = expected.weeks.find(w => w.selectedWeek === activeWeek);
    requireThat(wantedCurrent, 'HOLD_SMOKE_ACTIVE_WEEK');
    const home = await get(`${origin}/?${query}`, 'html');
    noStore(home.response);
    assert.ok(home.data.includes(snapshot.reference_date) && home.data.includes(snapshot.retrieved_at), 'Homepage snapshot identity');
    assert.ok(home.data.includes(`WEEK ${activeWeek}`), 'Homepage board week');
    const rankings = await get(`${origin}/rankings?${query}`, 'html');
    const poll = wantedCurrent.polls.find(p => p.poll === 'ap');
    const rendered = [...rankings.data.matchAll(/<tr><td><b>(\d+)<\/b><\/td><td><a href="\/teams\/([^"]+)">/g)].slice(0, 5).map(([,rank, slug]) => [Number(rank), slug]);
    assert.deepEqual(rendered, poll.rankings.slice(0, 5).map(row => [row.rank, row.team_slug]), 'AP top five');
    assert.ok(!/\b0\s+others receiving votes/i.test(rankings.data));
    const played = snapshot.playedGames.find(row => row.home_slug === 'alabama' && row.away_slug === 'georgia' && row.date === '2026-10-10');
    requireThat(played, 'HOLD_SMOKE_GAME');
    const game = await get(`${origin}/games/${played.game_id}?${query}`, 'html');
    assert.ok(game.data.includes(played.kickoff_utc.slice(0, 10)), 'Game source date');
    const marquee = snapshot.board_weeks.find(row => row.marquee_game_id)?.marquee_game_id;
    if (marquee) await get(`${origin}/games/${marquee}?${query}`, 'html');
    const current = await get(`${origin}/api/gameday?${query}`); noStore(current.response);
    assert.equal(current.data.revision, wantedCurrent.revision); assert.equal(current.data.selectedWeek, activeWeek);
    for (const wanted of expected.weeks.filter(w => w.selectedWeek >= 11)) {
      const week = wanted.selectedWeek, actual = await get(`${origin}/api/gameday?week=${week}&${query}`);
      noStore(actual.response);
      assert.equal(actual.data.revision, wanted.revision); assert.equal(actual.data.season, 2026); assert.equal(actual.data.selectedWeek, week);
      const adjusted = expectedAt(wanted, now);
      for (const key of ['weeks', 'games', 'previousFinals', 'teams', 'polls', 'sourceDates', 'partialRecordReview']) assert.deepEqual(actual.data[key], adjusted[key], `Week ${week}: ${key}`);
      const meta = wanted.weeks.find(row => row.week === week);
      const isFinal = game => game.status === 'final' && game.homeScore !== null && game.awayScore !== null;
      const isFixture = game => game.status === 'scheduled' && game.homeScore === null && game.awayScore === null;
      if (meta.results_partial) assert.ok(meta.results_verified_at && actual.data.games.some(isFinal) && actual.data.games.some(isFixture) && actual.data.games.every(g => isFinal(g) || isFixture(g)));
      else if (meta.results_verified_at) assert.ok(actual.data.games.length && actual.data.games.every(isFinal), `Week ${week}: archive parity`);
      else assert.ok(actual.data.games.length && actual.data.games.every(isFixture), `Week ${week}: preview parity`);
      const page = await get(`${origin}/gameday?week=${week}&${query}`, 'html');
      assert.ok(page.data.includes(`WEEK ${week}`) && page.data.includes(wanted.sourceDates.schedule));
    }
  } else {
    const health = await get(`${origin}/api/health?${query}`); assert.equal(health.data.teams, 138);
    const teams = (await get(`${origin}/api/teams?${query}`)).data;
    assert.equal(teams.teams.length, 138);
    for (const name of ['Red Mesa', 'Blue Ridge State', 'fixture-pack']) assert.ok(!JSON.stringify(teams).includes(name));
    for (const slug of ['ohio-state', 'clemson']) assert.ok(teams.teams.some(team => team.slug === slug));
    const rankings = (await get(`${origin}/api/rankings?${query}`)).data;
    const ap = rankings.polls.find(row => row.poll === 'ap'); assert.ok(ap.rankings.length >= 25 && ap.rankings.every(row => row.team_slug));
    const raw = await get(`${origin}/v1/teams.json?${query}`); assert.ok(raw.response.headers.get('access-control-allow-origin'));
    const home = await get(`${origin}/?${query}`, 'html'); assert.ok(home.data.includes('Southeastern Conference'));
  }
  return {releaseIdentity: true, content: true};
}
