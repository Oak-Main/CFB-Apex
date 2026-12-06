import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { htmlText, isSourceEvidenceFresh } from "./gameday-source-validation.mjs";

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const snapshot = read("data/cfb-2026/refresh/verified-refresh.json");
const evidence = read("data/cfb-2026/refresh/evidence/2026-12-05-week14-finals.json");
const schedule = read("data/cfb-2026/refresh/evidence/2026-12-01-week14-championships.json");
function assertFreshCaptures(evidence, now) {
  for (const source of evidence.sources) {
    assert.ok(isSourceEvidenceFresh(source.checkedAt, now), "Expired or invalid capture: " + source.url);
  }
}

export function verifyWeek14Finals(snapshot, evidence, documents, gateStarted) {
  assertFreshCaptures(evidence, gateStarted);
  const week = snapshot.board_weeks.find(row => row.week === 14);
  assert.equal(week.schedule_verified_at, schedule.checkedAt);
  assert.equal(week.results_verified_at, evidence.checkedAt);
  assert.equal(snapshot.results_verified_at, evidence.checkedAt);
  assert.equal(evidence.checkedAt, evidence.sources.map(source => source.checkedAt).sort().at(-1));
  const hash = rows => createHash("sha256").update(JSON.stringify(rows)).digest("hex");
  assert.equal(hash(snapshot.playedGames.filter(row => row.week !== 14)), "c4d9d9f57759b01a0672d5759e676a9eb5653939a4c52c3b04f515b52f227b80");
  assert.equal(hash(snapshot.teamRecords), "dcd2d0176341c553bc9e302ccd41c02acf6bbcc8833dcf718c26d187b5bf26f8");
  assert.deepEqual(evidence.scoreboards, schedule.scoreboards);
  const teamRecords = snapshot.team_records_review?.follow_up;
  assert.equal(teamRecords?.as_of, evidence.checkedAt);
  assert.deepEqual(teamRecords?.source_urls, evidence.scoreboards);
  assert.deepEqual(teamRecords?.records, Object.fromEntries(evidence.finals.flatMap(final =>
    final.teams.map(team => [team.slug, team.record]))));

  const published = snapshot.playedGames.filter(row => row.week === 14);
  const remaining = snapshot.scheduledGames.filter(row => row.week === 14);
  const sorted = values => [...values].sort();
  assert.equal(week.results_partial, remaining.length > 0 ? true : undefined);
  assert.deepEqual(sorted(published.map(row => row.provider_id)), sorted(evidence.finals.map(row => row.providerId)));
  assert.deepEqual(sorted([...published, ...remaining].map(row => row.provider_id)), sorted(schedule.games.map(row => row.provider_id)));

  const requiredSources = new Set([...evidence.scoreboards, ...evidence.finals.flatMap(final => final.official.map(source => source.url))]);
  assert.equal(evidence.sources.length, requiredSources.size);
  assert.deepEqual(new Set(evidence.sources.map(source => source.url)), requiredSources);
  for (const source of evidence.sources) {
    assert.equal(source.status, 200);
    assert.ok(Number.isSafeInteger(source.bytes) && source.bytes > 0, source.url);
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
  }
  const events = new Map(evidence.scoreboards.flatMap(url => JSON.parse(documents.get(url)).events.map(event => [event.id, { event, url }])));
  assert.deepEqual(sorted(events.keys()), sorted(schedule.games.map(row => row.provider_id)));

  for (const proof of schedule.games) {
    const { event, url } = events.get(proof.provider_id);
    const competition = event.competitions[0];
    const teams = Object.fromEntries(competition.competitors.map(team => [team.homeAway, team]));
    assert.deepEqual([teams.away.team.id, teams.home.team.id, event.date, competition.neutralSite, competition.venue.fullName],
      [proof.away_id, proof.home_id, proof.kickoff, proof.neutral, proof.provider_venue], proof.provider_id);
    const final = evidence.finals.find(row => row.providerId === proof.provider_id);
    if (!final) {
      assert.equal(competition.status.type.completed, false, `Unreviewed final ${proof.provider_id}: verify the official result before release`);
      const fixture = remaining.find(row => row.provider_id === proof.provider_id);
      assert.deepEqual([fixture.away, fixture.home, fixture.kickoff_utc, fixture.neutral_site, fixture.site, fixture.tv, fixture.city, fixture.championship],
        [proof.away, proof.home, proof.kickoff, proof.neutral, proof.venue, proof.broadcast, proof.city, proof.conference], proof.provider_id);
      continue;
    }
    const row = published.find(game => game.provider_id === final.providerId);
    assert.equal(competition.status.type.state, "post", final.gameId);
    assert.equal(competition.status.type.completed, true, final.gameId);
    assert.deepEqual([row.game_id, row.away_slug, row.home_slug, row.kickoff_utc, row.neutral_site, row.site, row.tv, row.city, row.championship],
      [final.gameId, proof.away, proof.home, proof.kickoff, proof.neutral, proof.venue, proof.broadcast, proof.city, proof.conference], final.gameId);
    assert.equal(final.gameId, `${row.date}-${proof.away}-at-${proof.home}`);
    assert.equal(row.verified_at, evidence.checkedAt, final.gameId);
    assert.equal(row.source_url, final.official[0].url, final.gameId);
    assert.deepEqual(row.meta.sources, [url, ...final.official.map(source => source.url)], final.gameId);
    assert.deepEqual(final.teams.map(team => team.side), ["away", "home"], final.gameId);
    const period = final.teams[0].periods.length;
    const finalStatus = period === 4 ? "Final" : "Final/" + (period === 5 ? "OT" : (period - 4) + "OT");
    assert.equal(competition.status.period, period, final.gameId + ": ESPN final period");
    assert.equal(competition.status.type.shortDetail, finalStatus, final.gameId + ": ESPN final status");
    assert.equal(row.title, finalStatus, final.gameId + ": published final status");
    for (const source of final.official) {
      assert.ok(source.visibleText && htmlText(documents.get(source.url)).includes(source.visibleText),
        `${final.gameId}: official result no longer matches ${source.url}`);
    }
    for (const team of final.teams) {
      assert.equal(team.slug, proof[team.side], final.gameId);
      assert.equal(Number(teams[team.side].score), team.score, final.gameId);
      assert.match(team.record, /^\d+-\d+$/, team.slug);
      assert.equal(teams[team.side].records.find(record => record.type === "total")?.summary, team.record, team.slug);
      assert.equal(team.periods.length, period, team.slug + ": line score period count");
      assert.deepEqual(teams[team.side].linescores.map(period => period.value), team.periods, final.gameId);
      assert.equal(team.periods.reduce((sum, score) => sum + score, 0), team.score, final.gameId);
      assert.equal(row.teams.find(entry => entry.slug === team.slug)?.points, team.score, final.gameId);
      assert.deepEqual(row.meta.line_score[team.slug], team.periods, final.gameId);
    }
  }
  assertFreshCaptures(evidence, Date.now());
  return { finals: published.length, pending: remaining.length, checkedAt: evidence.checkedAt };
}

export async function fetchWeek14FinalsSource(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { accept: "text/html,application/json;q=0.9,*/*;q=0.8", "user-agent": "Mozilla/5.0 CFB-Apex-verification/1.0", "cache-control": "no-cache" },
        signal: AbortSignal.timeout(30_000),
      });
      const now = Date.now();
      const date = Date.parse(response.headers.get("date") ?? "");
      const age = Number(response.headers.get("age") ?? 0);
      if (response.status === 200 && date <= now + 60_000 && date > now - 7_200_000 &&
          Number.isFinite(age) && age >= 0 && age < 7200) {
        const body = Buffer.from(await response.arrayBuffer());
        if (body.length === 0) throw new Error("Empty response body: " + url);
        return { status: response.status, body };
      }
      await response.body?.cancel();
      throw new Error(`Invalid or stale HTTP response (${response.status}): ${url}`);
    } catch (error) {
      if (attempt === 2) throw error;
      await wait((attempt + 1) * 2000);
    }
  }
}

export async function checkWeek14Finals() {
  const gateStarted = Date.now();
  assertFreshCaptures(evidence, gateStarted);
  const documents = new Map(await Promise.all(evidence.sources.map(async ({ url }) => {
    const { body } = await fetchWeek14FinalsSource(url);
    return [url, body.toString("utf8")];
  })));
  const { finals, pending, checkedAt } = verifyWeek14Finals(snapshot, evidence, documents, gateStarted);
  console.log(`PASS: ${finals} official Week 14 finals and ${pending} remaining fixtures verified; ${checkedAt}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkWeek14Finals();
}
