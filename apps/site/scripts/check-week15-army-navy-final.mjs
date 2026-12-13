import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { htmlTables, htmlText, isSourceEvidenceFresh } from "./gameday-source-validation.mjs";

const snapshotPath = "data/cfb-2026/refresh/verified-refresh.json";
const receiptPath = "data/cfb-2026/refresh/evidence/2026-12-12-week15-army-navy-final.json";
const previewPath = "data/cfb-2026/refresh/evidence/2026-12-09-week15-army-navy.json";
const read = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const write = (path, value, space) => writeFileSync(new URL("../" + path, import.meta.url), JSON.stringify(value, null, space) + "\n");
const sources = [
  "https://goarmywestpoint.com/sports/football/stats/2026/navy/boxscore/20144",
  "https://navysports.com/sports/football/stats/2026/army/boxscore/27704",
  "https://navysports.com/news/2026/12/12/football-navy-falls-to-army-27-24-in-highest-scoring-army-navy-game-in-21-years.aspx",
];
const gameId = "2026-12-12-navy-at-army";
const providerId = "401862844";
const expectedLines = { navy: [7, 10, 7, 0, 24], army: [7, 10, 0, 10, 27] };
const records = { navy: "5-7", army: "7-5" };

async function observeFinal() {
  const docs = await Promise.all(sources.map(async requestedUrl => {
    const response = await fetch(requestedUrl, { signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, requestedUrl);
    const body = await response.text();
    return { body, requestedUrl, url: response.url, status: response.status, checkedAt: new Date().toISOString(),
      sha256: createHash("sha256").update(body).digest("hex"), bytes: Buffer.byteLength(body) };
  }));
  for (const doc of docs.slice(0, 2)) {
    const table = htmlTables(doc.body).find(rows => rows[0]?.length === 6 && /Total/i.test(rows[0].at(-1)) &&
      rows.some(row => /^(?:NAV )?Navy$/.test(row[0])) && rows.some(row => /Army West Point$/.test(row[0])));
    assert.ok(table, "Missing school line-score table: " + doc.url);
    assert.deepEqual(table.find(row => /^(?:NAV )?Navy$/.test(row[0])).slice(1).map(Number), expectedLines.navy);
    assert.deepEqual(table.find(row => /Army West Point$/.test(row[0])).slice(1).map(Number), expectedLines.army);
    const summary = htmlText(doc.body);
    assert.match(summary, /MetLife Stadium/);
    assert.match(summary, /12\/12\/2026|December 12, 2026/);
  }
  const recap = htmlText(docs[2].body);
  assert.match(recap, /Navy Falls to Army 27-24/i);
  assert.match(recap, /Navy finished the season 5-7, while Army improved to 7-5/i);
  return { checkedAt: new Date().toISOString(), sources: docs.map(({ body, ...receipt }) => receipt) };
}

function finalRow(fixture, checkedAt) {
  return {
    provider_id: providerId, source_url: sources[0], game_id: gameId,
    date: fixture.date, kickoff_utc: fixture.kickoff_utc, week: fixture.week,
    home_slug: fixture.home, away_slug: fixture.away, site: fixture.site, city: "East Rutherford, NJ",
    tv: fixture.tv, neutral_site: fixture.neutral_site, verified_at: checkedAt, title: "Final",
    teams: [
      { slug: "army", points: expectedLines.army.at(-1), name: "Army Black Knights" },
      { slug: "navy", points: expectedLines.navy.at(-1), name: "Navy Midshipmen" },
    ],
    meta: {
      as_of: fixture.date, sources, conference_game: false,
      line_score: { navy: expectedLines.navy.slice(0, -1), army: expectedLines.army.slice(0, -1) },
      originally_scheduled_kickoff_utc: fixture.kickoff_utc,
    },
    lines: [null, null],
  };
}

function resultRecords(checkedAt) {
  return { as_of: checkedAt, source_url: sources[2], source_urls: sources, records };
}

export async function verifyWeek15Final() {
  const snapshot = read(snapshotPath);
  const receipt = read(receiptPath);
  const preview = read(previewPath);
  const gateStarted = Date.now();
  assert.ok(isSourceEvidenceFresh(receipt.checkedAt, gateStarted), "Army–Navy final receipt must be refreshed before publishing");
  const fresh = await observeFinal();
  assert.equal(receipt.sources.length, sources.length);
  for (const [index, stored] of receipt.sources.entries()) {
    assert.equal(stored.requestedUrl, fresh.sources[index].requestedUrl);
    assert.equal(stored.url, fresh.sources[index].url);
    assert.equal(stored.status, 200);
    assert.ok(isSourceEvidenceFresh(stored.checkedAt, gateStarted) && Date.parse(stored.checkedAt) <= Date.parse(receipt.checkedAt));
    assert.match(stored.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isSafeInteger(stored.bytes) && stored.bytes > 0);
  }
  assert.deepEqual(snapshot.scheduledGames.filter(row => row.week === 15), []);
  assert.deepEqual(snapshot.playedGames.filter(row => row.week === 15), [finalRow(preview.fixture, receipt.checkedAt)]);
  const board = snapshot.board_weeks.find(row => row.week === 15);
  assert.equal(board.schedule_verified_at, preview.checkedAt);
  assert.equal(board.results_verified_at, receipt.checkedAt);
  assert.equal(snapshot.results_verified_at, receipt.checkedAt);
  assert.deepEqual(snapshot.team_records_review.result_update, resultRecords(receipt.checkedAt));
  console.log(JSON.stringify({ acceptance: "PASS", checkedAt: fresh.checkedAt, fixture: providerId, sources: fresh.sources }));
}

async function capture() {
  const preview = read(previewPath);
  const snapshot = read(snapshotPath);
  const existing = snapshot.playedGames.filter(row => row.week === 15);
  if (existing.length) {
    assert.deepEqual(existing, [finalRow(preview.fixture, existing[0].verified_at)]);
    assert.deepEqual(snapshot.scheduledGames.filter(row => row.week === 15), []);
  } else {
    assert.deepEqual(snapshot.scheduledGames.filter(row => row.week === 15), [{ ...preview.fixture, verified_at: preview.checkedAt }]);
  }
  const receipt = await observeFinal();
  const { checkedAt } = receipt;
  snapshot.scheduledGames = snapshot.scheduledGames.filter(row => row.provider_id !== providerId);
  snapshot.playedGames = [...snapshot.playedGames.filter(row => row.provider_id !== providerId), finalRow(preview.fixture, checkedAt)];
  const board = snapshot.board_weeks.find(row => row.week === 15);
  board.results_verified_at = checkedAt;
  board.note = "Army beat Navy 27–24 in the only Week 15 FBS game at neutral-site MetLife Stadium.";
  snapshot.results_verified_at = checkedAt;
  snapshot.audit_applied_at = checkedAt;
  snapshot.team_records_review.result_update = resultRecords(checkedAt);
  const script = "week15-army-navy-final-2026-12-12";
  snapshot.refresh_log = snapshot.refresh_log.filter(row => row.script !== script);
  snapshot.refresh_log.push({ applied_at: checkedAt, evidence_checked_at: checkedAt, script,
    evidence: receiptPath, scope: "Verify the Army–Navy final and preserve the original fixture time and earlier boards." });
  write(receiptPath, receipt, 2);
  write(snapshotPath, snapshot);
  console.log(JSON.stringify({ acceptance: "PASS", capture: checkedAt, fixture: providerId, sources: receipt.sources }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await capture();
}
