import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { htmlTables, htmlText, isSourceEvidenceFresh } from "./gameday-source-validation.mjs";

const read = (path) => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
export const evidencePath = "data/cfb-2026/refresh/evidence/2026-12-09-week15-army-navy.json";
const guideUrl = "https://armynavygame.com/news/2026/12/07/how-to-follow-the-127th-army-navy-game-presented-by-usaa";
const espnUrl = "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=20261212&groups=80&limit=200";

export async function observeWeek15() {
  const poll = read("data/cfb-2026/polls/2026-12-06-coaches.json");
  const [guide, espn, afca] = await Promise.all([guideUrl, espnUrl, poll.source_urls[0]].map(async (requestedUrl) => {
    const response = await fetch(requestedUrl, { signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, requestedUrl);
    const body = await response.text();
    return { body, requestedUrl, url: response.url, status: response.status, checkedAt: new Date().toISOString(),
      sha256: createHash("sha256").update(body).digest("hex"), bytes: Buffer.byteLength(body) };
  }));

  assert.match(htmlText(guide.body), /Saturday, Dec\. 12 at MetLife Stadium.{0,100}kicks off at 3 p\.m\. on CBS/i);
  const events = JSON.parse(espn.body).events;
  assert.equal(events.length, 1, "Expected one FBS fixture on December 12");
  const [event] = events;
  assert.equal(event.season.year, 2026);
  assert.equal(event.week.number, 15);
  assert.equal(Date.parse(event.date), Date.parse("2026-12-12T20:00:00Z"));
  const [game] = event.competitions;
  assert.equal(game.status.type.state, "pre", "Army?Navy needs a new status review");
  assert.equal(game.status.type.completed, false);
  assert.equal(game.neutralSite, true);
  assert.equal(game.venue.fullName, "MetLife Stadium");
  assert.ok(game.broadcasts.some(row => row.names.includes("CBS")));
  const teams = Object.fromEntries(game.competitors.map(row => [row.homeAway, row]));
  assert.deepEqual(
    [teams.away.team.id, teams.home.team.id, teams.away.records.find(row => row.type === "total").summary, teams.home.records.find(row => row.type === "total").summary],
    ["2426", "349", "5-6", "6-5"],
  );

  const publishedOn = new Date(poll.release_date + "T12:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
  assert.ok(htmlText(afca.body).includes(publishedOn), "AFCA edition date");
  const ballot = htmlTables(afca.body).find(table => table[0]?.[1] === "School (1st votes)");
  assert.equal(ballot?.length, 26, "AFCA Top 25 table");
  const rows = ballot.slice(1).map(([rank, school, points, previous, record]) => {
    const match = school.match(/^(.+?)(?: \((\d+)\))?$/);
    const names = { "Miami (Fla.)": "Miami", "Southern California": "USC", Mississippi: "Ole Miss" };
    return [Number(rank), names[match[1]] ?? match[1], Number(points.replaceAll(",", "")), Number(previous) || null, record, Number(match[2] ?? 0)];
  });
  assert.equal(new Set(poll.rankings.map(row => row.team_slug)).size, 25);
  assert.deepEqual(rows, poll.rankings.map(row => [row.rank, row.team, row.points, row.previous_rank, row.record, row.first_place_votes]));
  const others = htmlText(afca.body).match(/Others receiving votes:\s*(.+?)\.\s+For more information/i)?.[1];
  assert.ok(others, "AFCA receiving-votes section");
  const votes = [...others.matchAll(/(?:^|; )(.+?) \(\d+-\d+\) (\d+)(?=;|$)/g)]
    .map(([, name, count]) => [name === "Texas-San Antonio" ? "UTSA" : name, Number(count)]);
  assert.deepEqual(votes, poll.others.map(row => [row.team, row.points]));

  return {
    checkedAt: new Date().toISOString(),
    sources: [guide, espn, afca].map(({ body, ...receipt }) => receipt),
    fixture: { provider_id: event.id, week: 15, date: "2026-12-12", away: "navy", home: "army",
      kickoff_utc: event.date, kickoff_status: "confirmed", time_et: "15:00", site: game.venue.fullName,
      tv: "CBS", neutral_site: true, game_status: "scheduled", source_url: guideUrl },
    coachesRelease: poll.release_date,
  };
}

export async function verifyWeek15() {
  const receipt = read(evidencePath);
  const now = Date.now();
  assert.ok(isSourceEvidenceFresh(receipt.checkedAt, now), "Recheck the Week 15 source receipt before release");
  const observed = await observeWeek15();
  assert.equal(receipt.sources.length, observed.sources.length, "Expected three source receipts");
  for (const [index, row] of receipt.sources.entries()) {
    assert.equal(row.requestedUrl, observed.sources[index].requestedUrl);
    assert.equal(row.url, observed.sources[index].url);
    assert.equal(row.status, 200);
    assert.match(row.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isInteger(row.bytes) && row.bytes > 0);
    assert.ok(isSourceEvidenceFresh(row.checkedAt, now) && Date.parse(row.checkedAt) <= Date.parse(receipt.checkedAt));
  }
  const snapshot = read("data/cfb-2026/refresh/verified-refresh.json");
  const schedule = snapshot.scheduledGames.filter(row => row.week === 15);
  assert.deepEqual(schedule, [{ ...observed.fixture, verified_at: receipt.checkedAt }]);
  assert.deepEqual(receipt.fixture, observed.fixture);
  assert.equal(receipt.coachesRelease, observed.coachesRelease);
  assert.equal(snapshot.board_weeks.find(row => row.week === 15)?.schedule_verified_at, receipt.checkedAt);
  console.log(JSON.stringify({ acceptance: "PASS", checkedAt: observed.checkedAt, fixture: observed.fixture.provider_id, coachesRelease: observed.coachesRelease, sources: observed.sources }));
}
