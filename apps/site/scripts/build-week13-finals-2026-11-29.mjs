/**
 * Publishes every completed Week 13 game, Tuesday through Saturday, as a
 * verified final.
 *
 * Successor to build-week13-finals-2026-11-28.mjs (the Tuesday–Friday pass).
 * Captures the ESPN scoreboard for each Week 13 game date and the official
 * NCAA Week 13 FBS scoreboard. A game is published only when BOTH list it as
 * final with the same score; the line scores must sum to it. Every Week 13
 * game that is not final on both sources stays on the reviewed schedule and is
 * recorded in the evidence as pending, with each source's state, so the source
 * gate can tell a game that finished after this capture from one that was
 * skipped. Re-verifies the finals already on the board in the same pass so the
 * whole results review shares one capture time, and records every affected
 * team's overall record from the same ESPN capture.
 *
 *   node scripts/build-week13-finals-2026-11-29.mjs
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { ncaaInventory } from "./gameday-source-validation.mjs";

const SNAPSHOT = new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url);
const EVIDENCE_PATH = "data/cfb-2026/refresh/evidence/2026-11-29-week13-finals.json";
const EVIDENCE = new URL(`../${EVIDENCE_PATH}`, import.meta.url);
const SCRIPT = "week13-finals-2026-11-29";
const WEEK = 13;
const SLATE = 69;
const ESPN_DATES = ["20261124", "20261126", "20261127", "20261128"];
const espnUrl = (date) => `https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=${date}&groups=80&limit=200`;
const NCAA_URL = "https://www.ncaa.com/scoreboard/football/fbs/2026/13";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 CFB-Apex-verification/1.0";

async function capture(url) {
  const response = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/json;q=0.9,*/*;q=0.8" }, signal: AbortSignal.timeout(30_000) });
  assert.equal(response.status, 200, url);
  const body = await response.text();
  const checkedAt = new Date().toISOString();
  return { body, source: { url, checkedAt, status: response.status, sha256: createHash("sha256").update(body).digest("hex"), bytes: Buffer.byteLength(body) } };
}

const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
const espnCaptures = [];
for (const date of ESPN_DATES) espnCaptures.push({ date, ...(await capture(espnUrl(date))) });
const ncaaCapture = await capture(NCAA_URL);
const ncaa = ncaaInventory(ncaaCapture.body, 2026, WEEK);

const eventsById = new Map();
for (const { date, body } of espnCaptures) {
  for (const event of JSON.parse(body).events) eventsById.set(event.id, { event, date });
}

const ap = Object.fromEntries((snapshot.polls.find((poll) => poll.poll === "ap")?.rankings ?? []).map((row) => [row.team_slug, row.rank]));
const names = new Map();
for (const row of snapshot.playedGames) for (const team of row.teams ?? []) if (team.slug && team.name) names.set(team.slug, team.name);

const finals = [];
const pending = [];
const records = {};
const newPlayed = [];
const movedIds = new Set();

const ncaaUrlOf = (urls) => (urls ?? []).find((url) => /ncaa\.com\/game\/\d+$/.test(url));
const contestOf = (url) => ncaa.find((game) => game.contestId === Number(url.match(/(\d+)$/)[1]));

/** Final on both sources with the same score? Returns null when publishable, else why not. */
function holdReason(row, existing) {
  const hit = eventsById.get(row.provider_id);
  if (!hit) return "missing from the ESPN capture";
  const competition = hit.event.competitions[0];
  if (!(competition.status.type.state === "post" && competition.status.type.completed)) return `ESPN ${competition.status.type.state} (${competition.status.type.detail})`;
  const url = ncaaUrlOf(existing ? existing.meta.sources : row.timing_sources);
  if (!url) return "no NCAA contest";
  const contest = contestOf(url);
  if (contest?.gameState !== "F") return `NCAA ${contest?.gameState ?? "missing"}`;
  for (const side of ["home", "away"]) {
    const espnScore = Number(competition.competitors.find((team) => team.homeAway === side).score);
    const ncaaScore = contest.teams.find((team) => team.isHome === (side === "home")).score;
    if (espnScore !== ncaaScore) return `${side} score disagrees (ESPN ${espnScore}, NCAA ${ncaaScore})`;
  }
  return null;
}

function reviewGame(row, existing) {
  const { event, date } = eventsById.get(row.provider_id);
  const competition = event.competitions[0];
  assert.equal(row.neutral_site, false, `${row.provider_id} neutral-site ids are out of scope`);
  const ncaaUrl = ncaaUrlOf(existing ? existing.meta.sources : row.timing_sources);
  const contestId = Number(ncaaUrl.match(/(\d+)$/)[1]);
  const contest = contestOf(ncaaUrl);
  const home = existing ? existing.home_slug : row.home;
  const away = existing ? existing.away_slug : row.away;
  const gameId = existing ? existing.game_id : `${row.date}-${away}-at-${home}`;
  const teams = [["home", home], ["away", away]].map(([side, slug]) => {
    const primary = competition.competitors.find((team) => team.homeAway === side);
    const corroboration = contest.teams.find((team) => team.isHome === (side === "home"));
    const score = Number(primary.score);
    assert.equal(corroboration.score, score, `${gameId} ${side} score disagrees between ESPN and NCAA`);
    const periods = primary.linescores.map((period) => period.value);
    assert.equal(periods.reduce((sum, value) => sum + value, 0), score, `${gameId} ${side} line score sum`);
    const record = primary.records.find((entry) => entry.type === "total")?.summary;
    assert.match(record ?? "", /^\d+-\d+$/, `${gameId} ${side} record`);
    const name = names.get(slug) ?? primary.team.displayName;
    return { slug, side, espnId: primary.team.id, ncaaSlug: corroboration.seoname, name, score, periods, record };
  });
  const tv = existing ? existing.tv : row.tv;
  const networks = competition.broadcasts.flatMap((entry) => entry.names);
  const kickoff = existing ? existing.kickoff_utc : row.kickoff_utc;
  finals.push({
    gameId,
    providerId: event.id,
    ncaaId: contestId,
    officialRecap: existing ? existing.source_url : ncaaUrl,
    network: tv,
    espnNetworks: networks,
    networkListedByEspn: tv == null || networks.includes(tv),
    scheduledKickoff: kickoff,
    espnKickoff: event.date,
    ncaaKickoff: new Date(contest.startTimeEpoch * 1000).toISOString(),
    espnDate: date,
    teams,
  });
  for (const team of teams) records[team.slug] = team.record;
  return { teams, event, competition, ncaaUrl, date, contest, kickoff, tv };
}

const weekScheduled = snapshot.scheduledGames.filter((row) => row.week === WEEK);
const weekPlayed = snapshot.playedGames.filter((row) => row.week === WEEK);
assert.equal(weekScheduled.length + weekPlayed.length, SLATE, "Week 13 slate size");

for (const existing of weekPlayed) {
  const reason = holdReason({ provider_id: existing.provider_id }, existing);
  assert.equal(reason, null, `${existing.game_id}: an already-published final no longer verifies (${reason})`);
  reviewGame({ provider_id: existing.provider_id, neutral_site: existing.neutral_site }, existing);
}
for (const row of weekScheduled) {
  const gameId = `${row.date}-${row.away}-at-${row.home}`;
  const reason = holdReason(row, null);
  if (reason) {
    const event = eventsById.get(row.provider_id)?.event;
    const url = ncaaUrlOf(row.timing_sources);
    pending.push({
      gameId,
      providerId: row.provider_id,
      ncaaId: url ? Number(url.match(/(\d+)$/)[1]) : null,
      espnState: event ? `${event.competitions[0].status.type.state} ${event.competitions[0].status.type.detail}` : null,
      ncaaState: url ? contestOf(url)?.gameState ?? null : null,
      reason,
    });
    continue;
  }
  const { teams, event, competition, ncaaUrl, date, contest, kickoff, tv } = reviewGame(row, null);
  const home = teams.find((team) => team.side === "home");
  const away = teams.find((team) => team.side === "away");
  newPlayed.push({
    provider_id: row.provider_id,
    source_url: ncaaUrl,
    game_id: gameId,
    date: row.date,
    kickoff_utc: kickoff,
    week: WEEK,
    home_slug: row.home,
    away_slug: row.away,
    site: row.site,
    tv,
    neutral_site: false,
    verified_at: null,
    title: "Final",
    teams: [home, away].map((team) => ({ slug: team.slug, points: team.score, name: team.name })),
    meta: {
      as_of: row.date,
      sources: [espnUrl(date), ncaaUrl],
      conference_game: Boolean(competition.conferenceCompetition),
      line_score: Object.fromEntries([home, away].map((team) => [team.slug, team.periods])),
      pregame_ap_ranks: Object.fromEntries([home, away].map((team) => [team.slug, ap[team.slug] ?? null])),
      originally_scheduled_kickoff_utc: kickoff,
      listed_kickoff_observations: { espn: event.date, ncaa: new Date(contest.startTimeEpoch * 1000).toISOString(), actual_start: null },
      reviewed_status: { espn: { name: competition.status.type.name, state: competition.status.type.state, completed: competition.status.type.completed }, ncaa: "F" },
    },
    lines: [null, null],
  });
  movedIds.add(row.provider_id);
}

// Every NCAA final in the Week 13 FBS inventory is either published or pending
// with a recorded reason (ESPN not yet final, or a score disagreement).
const accounted = new Set([...finals.map((row) => row.ncaaId), ...pending.map((row) => row.ncaaId)]);
for (const game of ncaa.filter((row) => row.gameState === "F")) assert.ok(accounted.has(game.contestId), `NCAA final ${game.contestId} is not in the Week 13 slate`);
assert.equal(finals.length + pending.length, SLATE, "every Week 13 game is a final or pending");

const espnSources = espnCaptures.map(({ source }) => source);
const checkedAt = [...espnSources, ncaaCapture.source].map((source) => source.checkedAt).sort().at(-1);
const espnCheckedAt = espnSources.map((source) => source.checkedAt).sort().at(-1);

for (const row of newPlayed) row.verified_at = checkedAt;
snapshot.playedGames = snapshot.playedGames.map((row) => (row.week === WEEK ? { ...row, verified_at: checkedAt } : row));
const insertAt = snapshot.playedGames.findLastIndex((row) => row.week === WEEK) + 1;
snapshot.playedGames.splice(insertAt, 0, ...newPlayed.sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc) || a.game_id.localeCompare(b.game_id)));
snapshot.scheduledGames = snapshot.scheduledGames.filter((row) => !movedIds.has(row.provider_id));

const finalsCount = finals.length;
const openCount = pending.length;
const board = snapshot.board_weeks.find((row) => row.week === WEEK);
board.results_verified_at = checkedAt;
// Archive contract (reviewedWeekContractViolation, the Week 12 precedent): with
// every game a scored final the week carries a results date and no
// results_partial. While any game is pending the week stays partial.
const archive = openCount === 0;
if (archive) {
  assert.equal(finalsCount, SLATE, "an archive week publishes the whole slate");
  delete board.results_partial;
  board.note = `Week 13 archive: all ${SLATE} FBS-vs-FBS games are verified finals, each matched between ESPN and the NCAA scoreboard.`;
} else {
  board.results_partial = true;
  board.note = `Week 13 covers 69 FBS-vs-FBS games. ${finalsCount} are verified finals: every Tuesday–Friday game and ${finalsCount - 16} on Saturday. The other ${openCount} Saturday games retain the November 23 schedule review until ESPN and the NCAA both list them final.`;
}
snapshot.results_verified_at = checkedAt;
// The Week 13 sentence of the baseline note, whichever pass wrote it last, so a
// fresh re-capture of the same state can be re-run.
const weekSentence = /All 16 Tuesday–Friday finals are verified on the Week 13 board\.|Week 13 complete: all 69 FBS-vs-FBS games are verified finals\.|\d+ of 69 Week 13 games are verified finals on the Week 13 board\./;
assert.match(snapshot.baseline_note, weekSentence, "baseline note has no Week 13 sentence to update");
snapshot.baseline_note = snapshot.baseline_note.replace(weekSentence, archive
  ? `Week 13 complete: all ${SLATE} FBS-vs-FBS games are verified finals.`
  : `${finalsCount} of 69 Week 13 games are verified finals on the Week 13 board.`);
snapshot.team_records_review.partial_update = {
  as_of: espnCheckedAt,
  records: Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b))),
  source_url: espnUrl(ESPN_DATES.at(-1)),
  source_urls: espnSources.map((source) => source.url),
};
snapshot.refresh_log.push({
  applied_at: new Date().toISOString(),
  evidence_checked_at: checkedAt,
  script: SCRIPT,
  evidence: EVIDENCE_PATH,
  scope: archive
    ? `All ${SLATE} Week 13 finals (Tuesday–Saturday, Week 13 archived) and the ${Object.keys(records).length} teams' overall records`
    : `${finalsCount} Week 13 finals (all Tuesday–Friday games and ${finalsCount - 16} Saturday games), ${openCount} Saturday games pending, and the ${Object.keys(records).length} teams' overall records`,
});

const evidence = {
  checkedAt,
  espn: espnSources,
  ncaa: ncaaCapture.source,
  finals: finals.sort((a, b) => a.scheduledKickoff.localeCompare(b.scheduledKickoff) || a.gameId.localeCompare(b.gameId)),
  pending: pending.sort((a, b) => a.gameId.localeCompare(b.gameId)),
};
writeFileSync(EVIDENCE, `${JSON.stringify(evidence, null, 2)}\n`);
writeFileSync(SNAPSHOT, `${JSON.stringify(snapshot)}\n`);
console.log(JSON.stringify({
  checkedAt,
  finals: finalsCount,
  saturdayFinals: finalsCount - 16,
  networkNotOnEspn: finals.filter((row) => !row.networkListedByEspn).map((row) => `${row.gameId}: ${row.network} vs ${row.espnNetworks.join("/")}`),
  pending: pending.map((row) => `${row.gameId}: ${row.reason}`),
  teams: Object.keys(records).length,
}, null, 2));
