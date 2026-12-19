import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { htmlTables, htmlText, isSourceEvidenceFresh } from "./gameday-source-validation.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = path => JSON.parse(readFileSync(root + path, "utf8"));
const digest = value => createHash("sha256").update(value).digest("hex");
const fingerprint = value => digest(JSON.stringify(value));
const snapshotPath = "data/cfb-2026/refresh/verified-refresh.json";
const pollPath = "data/cfb-2026/polls/2026-12-06-ap.json";
const script = "week15-ap-2026-12-06";
const archives = ["2026-11-29-ap", "2026-11-29-coaches", "2026-12-06-coaches"]
  .map(name => read("data/cfb-2026/polls/" + name + ".json"));
const previous = new Map(archives[0].rankings.map(row => [row.team_slug, row.rank]));
const names = new Map([...archives[0].rankings, ...archives[0].others].map(row => [row.team, row.team_slug]));
names.set("Georgia Southern", "georgia-southern");
const urls = [
  "https://www.ncaa.com/rankings/football/fbs/associated-press",
  "https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings?seasons=2026",
  "https://www.cbssports.com/college-football/rankings/ap/",
];

// Scope is the December 6 AP edition only. Fingerprints cover the complete
// pre-refresh snapshot and dated editions at cf63e139, independent of EOL.
export function checkScope(snapshot, editions = archives) {
  const log = snapshot.refresh_log;
  const base = log.at(-1)?.script === script ? log.slice(0, -1) : log;
  assert.equal(fingerprint({ ...snapshot, refresh_log: base }), "77263a4dd1d3959f22807fe2171bb5f97cbec0601cc91a4a432d2db99678dc60", "Non-AP snapshot change");
  assert.equal(fingerprint(editions), "e55f90cce221ce05ff6dc4330ea845bf0613e259aa7b83b61524095cdf8f0edf", "Archived or Coaches ballot changed");
}

function byTeam(rows) {
  return [...rows].sort((a, b) => a.team.localeCompare(b.team, "en"));
}

export function checkBallot(poll, espn, ncaa, cbs) {
  assert.equal(poll.poll, "ap");
  assert.equal(poll.name, "AP Top 25");
  assert.equal(poll.release_date, "2026-12-06");
  assert.deepEqual(poll.source_urls, urls);
  assert.equal(espn.type, "ap");
  assert.equal(espn.name, poll.name);
  assert.equal(espn.date, "2026-12-06T08:00Z");
  assert.equal(poll.rankings.length, 25);
  assert.equal(poll.others.length, 11);
  assert.equal(espn.ranks.length, 25);
  const all = [...poll.rankings, ...poll.others];
  assert.equal(new Set(all.map(row => row.team_slug)).size, 36);
  for (const row of all) {
    assert.ok(names.has(row.team) && names.get(row.team) === row.team_slug);
    assert.ok(Number.isInteger(row.points) && row.points > 0);
  }
  assert.equal(all.reduce((sum, row) => sum + row.points, 0), 66 * 325);
  assert.equal(poll.rankings.reduce((sum, row) => sum + row.first_place_votes, 0), 66);
  const ncaaRows = [], cbsRows = [];
  for (const [index, row] of poll.rankings.entries()) {
    const incoming = espn.ranks[index];
    const prior = previous.get(row.team_slug) ?? null;
    assert.equal(incoming.current, index + 1);
    assert.equal(incoming.previous, prior ?? 0);
    assert.deepEqual(row, {
      rank: incoming.current, team_slug: names.get(incoming.team.location), team: incoming.team.location,
      points: incoming.points, record: incoming.recordSummary, first_place_votes: incoming.firstPlaceVotes,
      previous_rank: prior, tied: false,
    });
    const votes = row.first_place_votes ? " (" + row.first_place_votes + ")" : "";
    const ncaaName = ({ Miami: "Miami (FL)", USC: "Southern Cal" })[row.team] ?? row.team;
    const cbsName = ({ Miami: "Miami (Fla.)", "Boise State": "Boise St." })[row.team] ?? row.team;
    // NCAA lists New Mexico's prior vote position (27). It was outside the Top 25.
    ncaaRows.push([String(row.rank), ncaaName + votes, row.points.toLocaleString("en-US"), row.record, String(prior ?? 27)]);
    cbsRows.push([String(row.rank), cbsName + votes, String(row.points)]);
  }
  assert.deepEqual(ncaa.ranked, ncaaRows);
  // CBS continues to update season win/loss totals after the dated poll.
  // ESPN and the NCAA archive must still agree exactly on the poll-date record.
  // Use CBS to corroborate the dated ranks, teams and votes, and reject records
  // that cannot be a cumulative postseason extension of the archived record.
  assert.deepEqual(cbs.ranked.map(([rank, team, , points]) => [rank, team, points]), cbsRows);
  for (const [index, cells] of cbs.ranked.entries()) {
    assert.match(cells[2], /^\d+-\d+$/);
    const [wins, losses] = cells[2].split('-').map(Number);
    const [archivedWins, archivedLosses] = poll.rankings[index].record.split('-').map(Number);
    assert.ok(wins >= archivedWins && losses >= archivedLosses &&
      wins + losses - archivedWins - archivedLosses <= 4, `Invalid CBS season record for ${cells[1]}`);
  }
  const others = byTeam(poll.others.map(({ team, points }) => ({ team, points })));
  assert.deepEqual(byTeam(espn.others.map(row => ({ team: row.team.location, points: row.points }))), others);
  assert.deepEqual(byTeam(ncaa.others), others);
  assert.deepEqual(byTeam(cbs.others), others);
}

export function readTable(html, agency) {
  const ncaa = agency === "ncaa";
  const text = htmlText(html);
  assert.match(text, ncaa ? /Through Games DEC\. 5, 2026/i : /Updated Dec 6, 2026/i);
  const tables = htmlTables(html).filter(t => t[0]?.[0]?.toLowerCase() === "rank");
  assert.equal(tables.length, 1);
  const ranked = tables[0].slice(1).map(cells => ncaa ? cells : [cells[0], cells[1], cells[3], cells[4]]);
  const votes = text.split(/Others receiving votes:?\s+/i)[1];
  assert.ok(votes);
  const pattern = ncaa ? /^([A-Za-z ]+?) (\d+)(?:, |(?= |$))/ : /^([A-Za-z ]+?) \((\d+)\) \d+-\d+(?:; ?|$)/;
  const others = [];
  let rest = votes;
  for (let match = rest.match(pattern); match; match = rest.match(pattern)) {
    others.push({ team: match[1], points: Number(match[2]) });
    rest = rest.slice(match[0].length);
  }
  return { ranked, others };
}

async function observe(poll) {
  const docs = await Promise.all(urls.map(async url => {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, url);
    const body = await response.text();
    return { body, url, checkedAt: new Date().toISOString(), status: response.status,
      sha256: digest(body), bytes: Buffer.byteLength(body) };
  }));
  const ap = JSON.parse(docs[1].body).rankings.filter(row => row.type === "ap");
  assert.equal(ap.length, 1);
  checkBallot(poll, ap[0], readTable(docs[0].body, "ncaa"), readTable(docs[2].body, "cbs"));
  return { checkedAt: new Date().toISOString(), edition: poll.release_date, ballotSha256: fingerprint(poll),
    sources: docs.map(({ body, ...metadata }) => metadata) };
}

export function logEntry(receipt) {
  return { applied_at: receipt.checkedAt, evidence_checked_at: receipt.checkedAt, script,
    evidence: "data/cfb-2026/refresh/evidence/2026-12-06-week15-ap-" + fingerprint(receipt).slice(0, 16) + ".json",
    scope: "Week 15 AP poll only. Scores, schedules, records and other ballots retain their own dates." };
}

export function checkEvidence(entry, receipt, poll, now) {
  assert.deepEqual(entry, logEntry(receipt));
  assert.equal(receipt.edition, poll.release_date);
  assert.equal(receipt.ballotSha256, fingerprint(poll));
  assert.ok(isSourceEvidenceFresh(receipt.checkedAt, now), "Recapture AP evidence before release");
  assert.deepEqual(receipt.sources.map(row => row.url), urls);
  for (const source of receipt.sources) {
    assert.equal(source.status, 200);
    assert.ok(isSourceEvidenceFresh(source.checkedAt, now) && Date.parse(source.checkedAt) <= Date.parse(receipt.checkedAt));
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isSafeInteger(source.bytes) && source.bytes > 0);
  }
}

export function publishEvidence(snapshot, receipt, poll, io) {
  checkScope(snapshot);
  const entry = logEntry(receipt);
  checkEvidence(entry, receipt, poll, Date.now());
  const log = snapshot.refresh_log.filter(row => row.script !== script);
  const next = { ...snapshot, refresh_log: [...log, entry] };
  // Write immutable evidence first. The snapshot is the single commit point.
  // A failed or competing writer cannot leave a pointer to missing evidence.
  io.create(entry.evidence, JSON.stringify(receipt, null, 2) + "\n");
  const temp = snapshotPath + "." + randomUUID() + ".tmp";
  try {
    io.create(temp, JSON.stringify(next) + "\n");
    assert.equal(fingerprint(io.read(snapshotPath)), fingerprint(snapshot), "Concurrent snapshot change");
    assert.equal(fingerprint(io.read(pollPath)), fingerprint(poll), "Concurrent AP change");
    assert.deepEqual(io.read(entry.evidence), receipt);
    io.replace(temp, snapshotPath);
  } finally {
    io.cleanup(temp);
  }
}

export async function verifyWeek15Ap(capture = false) {
  const snapshot = read(snapshotPath);
  const poll = read(pollPath);
  checkScope(snapshot);
  if (!capture) {
    const entry = snapshot.refresh_log.at(-1);
    assert.match(entry.evidence, /^data\/cfb-2026\/refresh\/evidence\/2026-12-06-week15-ap-[a-f0-9]{16}\.json$/);
    checkEvidence(entry, read(entry.evidence), poll, Date.now());
  }
  const receipt = await observe(poll);
  if (capture) {
    publishEvidence(snapshot, receipt, poll, {
      create: (path, data) => writeFileSync(root + path, data, { flag: "wx" }),
      read, replace: (from, to) => renameSync(root + from, root + to),
      cleanup: path => rmSync(root + path, { force: true }),
    });
  }
  console.log(JSON.stringify({ acceptance: "PASS", checkedAt: receipt.checkedAt, edition: receipt.edition,
    ranked: poll.rankings.length, others: poll.others.length, sources: urls, capture }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifyWeek15Ap(process.argv[2] === "--capture");
}
