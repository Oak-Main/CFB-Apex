import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { htmlText, isSourceEvidenceFresh, sourceScheduleStatus } from "./gameday-source-validation.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const snapshot = read("data/cfb-2026/refresh/verified-refresh.json");
const evidence = read("data/cfb-2026/refresh/evidence/2026-12-01-week14-championships.json");
const fixtures = snapshot.scheduledGames.filter((game) => game.week === 14);
const board = snapshot.board_weeks.find((week) => week.week === 14);
assert.equal(fixtures.length, 10);
assert.equal(evidence.games.length, fixtures.length);
assert.equal(board.schedule_verified_at, evidence.checkedAt);
assert.equal(board.results_verified_at, undefined);
// A schedule-only release cannot change archived scores or pregame rankings.
const archiveHash = createHash("sha256").update(JSON.stringify(snapshot.playedGames)).digest("hex");
assert.equal(archiveHash, "c4d9d9f57759b01a0672d5759e676a9eb5653939a4c52c3b04f515b52f227b80");
const now = Date.now();
const documents = new Map(await Promise.all(evidence.sources.map(async (source) => {
  assert.ok(isSourceEvidenceFresh(source.checkedAt, now), `Expired or invalid capture: ${source.url}`);
  assert.equal(source.status, 200);
  assert.match(source.sha256, /^[a-f0-9]{64}$/);
  const response = await fetch(source.url, { headers: { accept: "text/html,application/json;q=0.9,*/*;q=0.8", "user-agent": "Mozilla/5.0 CFB-Apex-verification/1.0" }, signal: AbortSignal.timeout(30_000) });
  assert.equal(response.status, 200, source.url);
  return [source.url, await response.text()];
})));
const events = new Map(evidence.scoreboards.flatMap((url) => JSON.parse(documents.get(url)).events.map((event) => [event.id, event])));
assert.deepEqual([...events.keys()].sort(), fixtures.map((row) => row.provider_id).sort(), "Week 14 FBS inventory changed");
for (const row of fixtures) {
  const proof = evidence.games.find((game) => game.provider_id === row.provider_id);
  const event = events.get(row.provider_id);
  const competition = event.competitions[0];
  const team = (side) => competition.competitors.find((value) => value.homeAway === side).team.id;
  assert.equal(sourceScheduleStatus(event.status.type.name), "scheduled", row.provider_id);
  assert.deepEqual([team("away"), team("home"), event.date, competition.neutralSite, competition.venue.fullName],
    [proof.away_id, proof.home_id, proof.kickoff, proof.neutral, proof.provider_venue]);
  assert.ok(competition.broadcasts.flatMap((broadcast) => broadcast.names).includes(proof.provider_broadcast), row.provider_id);
  assert.deepEqual([row.away, row.home, row.kickoff_utc, row.neutral_site, row.site, row.tv],
    [proof.away, proof.home, proof.kickoff, proof.neutral, proof.venue, proof.broadcast]);
  assert.equal(row.source_url, proof.official[0]);
  const official = proof.official.map((url) => htmlText(documents.get(url)).toLowerCase()).join(" ");
  assert.ok(official.includes(row.site.toLowerCase()), `Unconfirmed venue: ${row.site}`);
  assert.ok(official.includes(row.tv.toLowerCase()), `Unconfirmed broadcaster: ${row.tv}`);
}
console.log("PASS: ten championship games verified against the daily ESPN boards and official sources; prior results unchanged.");

const ap = read("data/cfb-2026/polls/2026-11-29-ap.json");
const [ncaa, provider] = await Promise.all(ap.source_urls.map(async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  assert.equal(response.status, 200, url);
  return response.text();
}));
const ballot = JSON.parse(provider).rankings.find((poll) => poll.name === "AP Top 25");
assert.equal(ballot.date.slice(0, 10), ap.release_date);
assert.equal(ballot.ranks.length, 25);
assert.deepEqual(ap.rankings.map((row) => [row.rank, row.team, row.record, row.points, row.first_place_votes, row.previous_rank]),
  ballot.ranks.map((row) => [row.current, row.team.location, row.recordSummary, row.points, row.firstPlaceVotes, row.previous || null]));
assert.deepEqual(ap.others.map((row) => [row.team, row.points]), ballot.others.map((row) => [row.team.location, row.points]));
const ncaaRows = [...ncaa.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
  .map((match) => [...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) => htmlText(cell[1]).trim()))
  .filter((cells) => cells.length);
assert.equal(ncaaRows.length, ap.rankings.length);
for (const [i, cells] of ncaaRows.entries()) {
  const row = ap.rankings[i];
  assert.deepEqual([Number(cells[0]), Number(cells[2].replaceAll(",", "")), cells[3]], [row.rank, row.points, row.record]);
}
console.log("PASS: November 29 AP release matches NCAA and ESPN. The committee has its own edition.");
