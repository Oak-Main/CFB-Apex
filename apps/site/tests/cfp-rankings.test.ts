import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pollTables, teams } from "../lib/cfb-dataset.ts";
import { cfpPollTable, cfpRankings } from "../lib/cfp-rankings.ts";
import { buildEdition, checkTrends, impliedPreviousRank, parseCapture, previousRank } from "../scripts/build-cfp-rankings.mjs";

const doc = JSON.parse(readFileSync(new URL("../data/cfb-2026/cfp/selection-committee-rankings.json", import.meta.url), "utf8"));
const latest = doc.editions[0];

test("the site reads the latest committee edition on file, row for row", () => {
  assert.equal(doc.source, "https://collegefootballplayoff.com/rankings");
  const dates: string[] = doc.editions.map((row: { release_date: string }) => row.release_date);
  assert.deepEqual(dates, [...dates].sort().reverse(), "editions newest first");
  assert.equal(cfpRankings.release_date, latest.release_date);
  assert.equal(cfpRankings.retrieved_at, latest.receipt.retrieved_at);
  assert.equal(cfpRankings.source, latest.receipt.url);
  assert.equal(cfpRankings.games_through, latest.games_through ?? null);
  assert.deepEqual(
    cfpRankings.rankings.map((row) => [row.rank, row.team, row.team_slug, row.record]),
    latest.rankings.map((row: { rank: number; team: string; team_slug: string; record: string }) => [row.rank, row.team, row.team_slug, row.record]),
  );
});

test("every edition is 25 distinct site teams in rank order with a receipt", () => {
  const slugs = new Set(teams.map((team) => team.slug));
  for (const edition of doc.editions) {
    assert.match(edition.release_date, /^2026-(11|12)-\d\d$/);
    assert.equal(new Date(`${edition.release_date}T12:00:00Z`).getUTCDay(), edition.release_date === "2026-12-06" ? 0 : 2, "the committee releases on Tuesdays, and on Selection Day");
    assert.equal(edition.rankings.length, 25);
    edition.rankings.forEach((row: { rank: number; team_slug: string; record: string }, index: number) => {
      assert.equal(row.rank, index + 1);
      assert.ok(slugs.has(row.team_slug), row.team_slug);
      assert.match(row.record, /^\d{1,2}-\d{1,2}$/);
    });
    assert.equal(new Set(edition.rankings.map((row: { team_slug: string }) => row.team_slug)).size, 25);
    if (edition.games_through) {
      const [year, month, day] = edition.release_date.split("-").map(Number);
      assert.equal(edition.receipt.url, `https://collegefootballplayoff.com/news/${year}/${month}/${day}/rankings`);
      assert.match(edition.games_through, /^2026-\d\d-\d\d$/);
      assert.ok(edition.games_through <= edition.release_date);
    } else {
      assert.equal(edition.receipt.url, doc.source);
    }
    assert.match(edition.receipt.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Date.parse(edition.receipt.retrieved_at) >= Date.parse(`${edition.release_date}T00:00:00Z`), "retrieved on or after the release date");
  }
});

test("previous ranks come from the prior edition on file and agree with the source's trend markers", () => {
  const previous = doc.editions[1];
  if (previous) checkTrends(latest, previous);
  for (const row of latest.rankings) {
    const shown = cfpPollTable.rankings.find((entry) => entry.team_slug === row.team_slug);
    assert.equal(shown?.previous_rank ?? null, previousRank(row, previous), row.team_slug);
  }
  if (previous) {
    const before = new Set(previous.rankings.map((entry: { team_slug: string }) => entry.team_slug));
    const entered = cfpPollTable.rankings.filter((entry) => entry.previous_rank === null).map((entry) => entry.team_slug);
    assert.deepEqual(entered, latest.rankings.filter((row: { team_slug: string }) => !before.has(row.team_slug)).map((row: { team_slug: string }) => row.team_slug));
    assert.equal(entered.length, previous.rankings.filter((row: { team_slug: string }) => !latest.rankings.some((entry: { team_slug: string }) => entry.team_slug === row.team_slug)).length, "as many teams entered as left");
  }
});

test("the committee table publishes no points or votes and stays out of the poll bundle", () => {
  assert.equal(cfpPollTable.poll, "cfp");
  assert.equal(cfpPollTable.name, "CFP Selection Committee Rankings");
  assert.ok(cfpPollTable.rankings.every((row) => row.points === null && row.first_place_votes === null && row.tied === false));
  assert.deepEqual(cfpPollTable.others, []);
  assert.ok(pollTables.every((poll) => poll.poll !== "cfp"));
});

test("the capture parser reads the selected edition and refuses a short table", () => {
  const row = (rank: number, team: string, record: string, trend: string) =>
    `<span class="x text-center">${rank}</span><img alt="${team}"><span class="y font-bold">${record}</span><span aria-label="Trend: ${trend}" role="img"></span>`;
  const html = `<button aria-pressed="true">Nov. 24</button><button aria-pressed="false">Nov. 17</button><h2>Full Rankings</h2>${row(1, "Georgia", "10-1", "no change")}${row(2, "Texas A&amp;M", "9-2", "up 3")}<h2>Related News</h2>`;
  const parsed = parseCapture(html);
  assert.equal(parsed.release_date, "2026-11-24");
  assert.deepEqual(parsed.rows, [
    { rank: 1, team: "Georgia", record: "10-1", trend: "no change" },
    { rank: 2, team: "Texas A&M", record: "9-2", trend: "up 3" },
  ]);
  const berth = parseCapture(html.replace('text-center">1</span>', 'text-center">1*</span>'));
  assert.deepEqual(berth.rows, [{ ...parsed.rows[0], playoff_berth: true }, parsed.rows[1]]);
  assert.throws(() => buildEdition(parsed, new Set(["georgia", "texas-am"])), /25 teams/);
  assert.equal(impliedPreviousRank({ rank: 2, source_trend: "up 3" }), 5);
  assert.equal(impliedPreviousRank({ rank: 9, source_trend: "down 4" }), 5);
  assert.equal(impliedPreviousRank({ rank: 7, source_trend: "no change" }), 7);
});

test("a dated release reads only the numbered table and its games-through heading", () => {
  const source = "https://collegefootballplayoff.com/news/2026/12/1/rankings";
  const html = `<link rel="canonical" href="${source}">
    <p>Alabama moves to No. 1.</p><table><tr><td>1</td><td>Alabama</td></tr></table>
    <em>GAMES PLAYED THROUGH SATURDAY, NOVEMBER 28</em>
    <table><tr><th>CURRENT<br>RANK</th><th>CHANGE</th><th>PREV. RANK</th><th>TEAM</th><th>OVERALL RECORD</th></tr>
    <tr><td>1</td><td>--</td><td>1</td><td>Georgia</td><td>11-1</td></tr>
    <tr><td>6</td><td>▲1</td><td>7</td><td>Miami</td><td>11-1</td></tr>
    <tr><td>23</td><td>NEW</td><td>NR</td><td>Auburn</td><td>8-4</td></tr></table>`;
  const parsed = parseCapture(html);
  assert.ok("games_through" in parsed, "expected a dated release");
  assert.equal(parsed.source, source);
  assert.equal(parsed.release_date, "2026-12-01");
  assert.equal(parsed.games_through, "2026-11-28");
  assert.deepEqual(parsed.rows, [
    { rank: 1, team: "Georgia", record: "11-1", trend: "no change" },
    { rank: 6, team: "Miami", record: "11-1", trend: "up 1" },
    { rank: 23, team: "Auburn", record: "8-4", trend: "new" },
  ]);
  const marked = parseCapture(html.replace("<td>1</td><td>--", "<td>1*</td><td>--"));
  assert.deepEqual(marked.rows, [{ ...parsed.rows[0], playoff_berth: true }, ...parsed.rows.slice(1)]);
  assert.throws(() => parseCapture(html.replace("<td>1</td><td>--", "<td>1**</td><td>--")), /invalid committee rank/);
  assert.deepEqual(parseCapture(html.replace("NEW", "--")).rows, parsed.rows);
  assert.throws(() => buildEdition(parsed, new Set()), /25 teams/);
  const oldHeading = "<em>GAMES PLAYED THROUGH SATURDAY, NOVEMBER 21</em>";
  assert.deepEqual(parseCapture(oldHeading + html + oldHeading), parsed);
  assert.throws(() => parseCapture(html.replace("CURRENT<br>RANK", "PREDICTION")), /numbered committee rankings table/);
  assert.throws(() => parseCapture(html.replace("SATURDAY", "SUNDAY")), /games-through date/);
  assert.throws(() => parseCapture(html.replace("▲1", "▼1")), /previous rank/);
});

test("the final committee edition distinguishes ranked berth holders from the No. 12 ranked team", () => {
  const final = doc.editions.find((edition: { release_date: string }) => edition.release_date === "2026-12-06");
  assert.ok(final);
  assert.deepEqual(final.rankings.filter((row: { playoff_berth?: boolean }) => row.playoff_berth).map((row: { rank: number }) => row.rank),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assert.equal(final.rankings[11].team, "USC");
});

test("the retained December 1 edition matches the committee's numbered table", () => {
  const edition = doc.editions.find((entry: { release_date: string }) => entry.release_date === "2026-12-01");
  assert.ok(edition);
  assert.equal(edition.games_through, "2026-11-28");
  assert.equal(edition.receipt.url, "https://collegefootballplayoff.com/news/2026/12/1/rankings");
  assert.deepEqual(edition.rankings.map((row: { team: string; record: string }) => [row.team, row.record]), [
    ["Georgia", "11-1"], ["Utah", "12-0"], ["Texas", "10-2"], ["Notre Dame", "11-1"], ["Tennessee", "10-2"],
    ["Miami", "11-1"], ["Wake Forest", "11-1"], ["BYU", "10-2"], ["Texas Tech", "11-1"], ["Iowa", "10-2"],
    ["Indiana", "10-2"], ["USC", "9-3"], ["Alabama", "9-3"], ["UCLA", "10-2"], ["Oklahoma", "8-4"],
    ["Arizona", "9-3"], ["Oregon", "8-4"], ["Houston", "9-3"], ["Florida", "8-4"], ["Ohio State", "8-4"],
    ["Ole Miss", "8-4"], ["Washington", "8-4"], ["Auburn", "8-4"], ["Kentucky", "8-4"], ["Wisconsin", "8-4"],
  ]);
});
