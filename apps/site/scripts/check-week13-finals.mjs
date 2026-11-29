import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { isSourceEvidenceFresh, ncaaInventory } from "./gameday-source-validation.mjs";

// Freshly re-verifies every published Week 13 final against the ESPN
// scoreboard for its date and the official NCAA Week 13 FBS scoreboard. The
// evidence is the latest Week 13 finals pass (Tuesday–Friday on 2026-11-28,
// then Tuesday–Saturday on 2026-11-29).
const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const snapshot = read("data/cfb-2026/refresh/verified-refresh.json");
const evidencePath = snapshot.refresh_log.at(-1)?.evidence;
assert.match(evidencePath ?? "", /^data\/cfb-2026\/refresh\/evidence\/2026-11-2[89]-week13-finals\.json$/, "latest refresh is not a Week 13 finals pass");
const evidence = read(evidencePath);
// Games not final on both sources at capture time. Older evidence has none.
const pending = evidence.pending ?? [];
assert.ok(Array.isArray(evidence.espn) && evidence.espn.length > 0, "ESPN evidence missing");
const sources = [...evidence.espn, evidence.ncaa];
const gateStarted = Date.now();
for (const source of sources) {
  assert.equal(source.status, 200, source.url);
  assert.match(source.sha256, /^[a-f0-9]{64}$/, source.url);
  assert.ok(Number.isSafeInteger(source.bytes) && source.bytes > 0, source.url);
  assert.ok(isSourceEvidenceFresh(source.checkedAt, gateStarted), `${source.url}: invalid, future or expired capture time`);
}
assert.equal(Date.parse(evidence.checkedAt), Math.max(...sources.map((source) => Date.parse(source.checkedAt))), "Results date must match the latest verified capture");

const targetIds = evidence.finals.map((row) => row.gameId);
assert.equal(new Set(targetIds).size, targetIds.length, "duplicate reviewed final");
assert.deepEqual(snapshot.playedGames.filter((row) => row.week === 13).map((row) => row.game_id).sort(), [...targetIds].sort());
if (evidence.pending) {
  // Every Week 13 game is either a reviewed final or pending with its reason.
  assert.equal(targetIds.length + pending.length, 69, "Week 13 slate accounting");
  const scheduled = new Set(snapshot.scheduledGames.filter((row) => row.week === 13).map((row) => row.provider_id));
  assert.deepEqual([...scheduled].sort(), pending.map((row) => row.providerId).sort(), "pending games are exactly the open schedule");
  for (const row of pending) assert.ok(typeof row.reason === "string" && row.reason.length > 0, `${row.gameId}: pending without a reason`);
}
const week = snapshot.board_weeks.find((row) => row.week === 13);
// A pass that leaves nothing pending archives the week (no results_partial);
// otherwise, and for the older Tuesday–Friday evidence, the week is partial.
const archived = Array.isArray(evidence.pending) && pending.length === 0;
if (archived) {
  assert.equal(week?.results_partial, undefined, "an archived Week 13 carries no results_partial");
  assert.equal(targetIds.length, 69, "an archived Week 13 publishes all 69 games");
  assert.equal(snapshot.scheduledGames.filter((row) => row.week === 13).length, 0, "an archived Week 13 has no open fixture");
} else {
  assert.equal(week?.results_partial, true);
}
assert.equal(week.results_verified_at, evidence.checkedAt);
assert.equal(snapshot.results_verified_at, evidence.checkedAt);
const partialRecords = snapshot.team_records_review?.partial_update;
assert.equal(partialRecords?.as_of, evidence.espn.map((source) => source.checkedAt).sort().at(-1));
assert.deepEqual(partialRecords.source_urls, evidence.espn.map((source) => source.url));
assert.ok(partialRecords.source_urls.includes(partialRecords.source_url));
assert.deepEqual(partialRecords.records, Object.fromEntries(evidence.finals.flatMap((final) =>
  final.teams.map((team) => [team.slug, team.record])).sort(([a], [b]) => a.localeCompare(b))));

async function fetchRecent(source) {
  let response;
  let body;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(source.url, {
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 CFB-Apex-verification/1.0",
          accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(30_000),
      });
      assert.equal(response.status, 200, source.url);
      body = await response.text();
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      await wait((attempt + 1) * 2_000);
    }
  }
  const now = Date.now();
  assert.ok(isSourceEvidenceFresh(source.checkedAt, now), `${source.url}: capture exceeded two hours`);
  const age = Number(response.headers.get("age") ?? 0);
  const date = Date.parse(response.headers.get("date") ?? "");
  assert.ok(Number.isFinite(age) && age >= 0 && age < 7200, `${source.url}: response Age exceeded two hours`);
  assert.ok(date <= now + 60_000 && date > now - 7_200_000, `${source.url}: stale or missing HTTP Date`);
  return body;
}

const bodies = await Promise.all(sources.map(fetchRecent));
const official = bodies.pop();
const espnEvents = new Map();
evidence.espn.forEach((source, index) => {
  for (const event of JSON.parse(bodies[index]).events) espnEvents.set(event.id, { event, url: source.url });
});
const ncaa = ncaaInventory(official, 2026, 13);
// Every NCAA final in the Week 13 FBS inventory has been reviewed, or was not
// final on both sources when the evidence was captured (it stays scheduled
// until the next pass; it is reported here, never published unreviewed).
const finishedSince = [];
for (const contest of ncaa.filter((row) => row.gameState === "F")) {
  if (evidence.finals.some((final) => final.ncaaId === contest.contestId)) continue;
  const held = pending.find((row) => row.ncaaId === contest.contestId);
  assert.ok(held, `NCAA final ${contest.contestId} is not on the reviewed board`);
  finishedSince.push(held.gameId);
}
const networkNotes = [];
for (const final of evidence.finals) {
  const hit = espnEvents.get(final.providerId);
  assert.ok(hit, `${final.gameId}: missing from ESPN capture`);
  const { event, url } = hit;
  const competition = event.competitions[0];
  assert.equal(competition?.status.type.state, "post", final.gameId);
  assert.equal(competition.status.type.completed, true, final.gameId);
  assert.equal(Date.parse(event.date), Date.parse(final.espnKickoff), final.gameId);
  const networks = competition.broadcasts.flatMap((row) => row.names);
  if (final.network != null) {
    // A published network must be one ESPN lists; any disagreement fails loudly.
    assert.ok(networks.includes(final.network), `${final.gameId}: published network ${final.network} is not listed by ESPN (${networks.join("/")})`);
  } else {
    networkNotes.push(`${final.gameId}: no published network; ESPN lists ${networks.join("/") || "none"}`);
  }
  const contest = ncaa.find((row) => row.contestId === final.ncaaId);
  assert.equal(contest?.gameState, "F", final.gameId);
  assert.equal(contest.startTimeEpoch * 1000, Date.parse(final.ncaaKickoff), final.gameId);
  const published = snapshot.playedGames.find((row) => row.game_id === final.gameId);
  assert.ok(published, final.gameId);
  assert.equal(published.provider_id, final.providerId);
  assert.equal(published.kickoff_utc, final.scheduledKickoff);
  assert.equal(published.tv, final.network);
  assert.equal(published.source_url, final.officialRecap);
  assert.equal(published.verified_at, evidence.checkedAt);
  assert.ok(published.meta.sources.includes(url), `${final.gameId}: ESPN source`);
  assert.ok(published.meta.sources.includes(`https://www.ncaa.com/game/${final.ncaaId}`), `${final.gameId}: NCAA source`);
  assert.ok(!snapshot.scheduledGames.some((row) => row.provider_id === final.providerId), final.gameId);
  for (const team of final.teams) {
    const primary = competition.competitors.find((row) => row.homeAway === team.side);
    const corroboration = contest.teams.find((row) => row.isHome === (team.side === "home"));
    assert.equal(primary?.team.id, team.espnId, final.gameId);
    assert.equal(corroboration?.seoname, team.ncaaSlug, final.gameId);
    assert.match(team.record, /^\d+-\d+$/, team.slug);
    assert.equal(primary.records.find((row) => row.type === "total")?.summary, team.record, team.slug);
    assert.equal(Number(primary.score), team.score, final.gameId);
    assert.equal(corroboration.score, team.score, final.gameId);
    assert.deepEqual(primary.linescores.map((row) => row.value), team.periods, final.gameId);
    assert.equal(team.periods.reduce((sum, score) => sum + score, 0), team.score, final.gameId);
    assert.equal(published[`${team.side}_slug`], team.slug, final.gameId);
    assert.equal(published.teams.find((row) => row.slug === team.slug)?.points, team.score, final.gameId);
    assert.deepEqual(published.meta.line_score[team.slug], team.periods, final.gameId);
  }
}
console.log(JSON.stringify({ acceptance: "PASS", scope: `${targetIds.length} Week 13 finals, ${pending.length} pending`, gameIds: targetIds, pending: pending.map((row) => row.gameId), finishedSince, networkNotes, checkedAt: new Date().toISOString() }));
