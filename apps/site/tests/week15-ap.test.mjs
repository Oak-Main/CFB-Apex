import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkBallot, checkEvidence, checkScope, logEntry, publishEvidence, readTable } from "../scripts/check-week15-ap.mjs";

const read = name => JSON.parse(readFileSync(new URL("../data/cfb-2026/" + name + ".json", import.meta.url)));
const poll = read("polls/2026-12-06-ap");
const snapshot = read("refresh/verified-refresh");
const archives = ["2026-11-29-ap", "2026-11-29-coaches", "2026-12-06-coaches"].map(name => read("polls/" + name));
const voted = poll.others.map(({ team, points }) => ({ team, points }));
const fixture = {
  poll,
  espn: {
    type: "ap", name: "AP Top 25", date: "2026-12-06T08:00Z",
    ranks: poll.rankings.map(row => ({
      current: row.rank, team: { location: row.team }, points: row.points, recordSummary: row.record,
      previous: row.previous_rank ?? 0, firstPlaceVotes: row.first_place_votes,
    })),
    others: voted.map(row => ({ team: { location: row.team }, points: row.points })),
  },
  ncaa: { ranked: [], others: voted.toReversed() },
  cbs: { ranked: [], others: voted },
};
for (const row of poll.rankings) {
  const votes = row.first_place_votes ? " (" + row.first_place_votes + ")" : "";
  const name = row.team + votes;
  fixture.ncaa.ranked.push([String(row.rank), name.replace(/^Miami$/, "Miami (FL)").replace(/^USC$/, "Southern Cal"),
    row.points.toLocaleString("en-US"), row.record, String(row.previous_rank ?? 27)]);
  fixture.cbs.ranked.push([String(row.rank), name.replace(/^Miami$/, "Miami (Fla.)").replace("Boise State", "Boise St."),
    row.record, String(row.points)]);
}
const compare = ({ poll, espn, ncaa, cbs }) => checkBallot(poll, espn, ncaa, cbs);
test("agree on Top 25 and all receiving votes, independent of order", () => {
  compare(fixture);
  assert.deepEqual(poll.rankings.slice(0, 4).map(row => row.points), [1641, 1591, 1505, 1465]);
  assert.equal(poll.rankings[24].previous_rank, null);
});
for (const [label, corrupt] of Object.entries({
  "wrong edition": f => f.poll.release_date = "2026-11-29",
  "missing source": f => f.poll.source_urls.pop(),
  "wrong ESPN poll": f => f.espn.type = "cfp",
  "wrong date": f => f.espn.date = "2026-11-29T08:00Z",
  "truncated Top 25": f => f.espn.ranks.pop(),
  "rank disagreement": f => f.espn.ranks[0].current++,
  "record disagreement": f => f.espn.ranks[1].recordSummary = "12-0",
  "previous rank disagreement": f => f.espn.ranks[3].previous++,
  "vote disagreement": f => f.espn.ranks[0].firstPlaceVotes++,
  "missing points": f => f.poll.rankings[6].points--,
  "wrong team link": f => f.poll.rankings[1].team_slug = "utah-state",
  "duplicate club": f => f.poll.others[6] = f.poll.others[1],
  "missing vote recipient": f => f.espn.others.pop(),
  "wrong NCAA rank": f => f.ncaa.ranked[1][0] = "4",
  "wrong NCAA points": f => f.ncaa.ranked[3][2] = "1,420",
  "wrong NCAA previous": f => f.ncaa.ranked[24][4] = "22",
  "wrong NCAA record": f => f.ncaa.ranked[1][3] = "12-0",
  "wrong CBS record": f => f.cbs.ranked[0][2] = "11-1",
  "impossible CBS record": f => f.cbs.ranked[0][2] = "17-1",
  "wrong CBS points": f => f.cbs.ranked[0][3] = "1600",
  "wrong CBS recipient": f => f.cbs.others = f.cbs.others.slice(1),
  "wrong NCAA recipient": f => f.ncaa.others = [],
})) {
  test("reject " + label, () => {
    const input = structuredClone(fixture);
    corrupt(input);
    assert.throws(() => compare(input));
  });
}

test("CBS may display subsequent games while the dated archive remains exact", () => {
  const input = structuredClone(fixture);
  input.cbs.ranked[7][2] = "11-3";
  input.cbs.ranked[9][2] = "11-2";
  input.cbs.ranked[12][2] = "10-3";
  compare(input);
  assert.equal(input.poll.rankings[9].record, "10-2");
});

test("dated NCAA and CBS tables retain vote recipients with equal points", () => {
  const table = "<table><tr><th>Rank</th></tr><tr><td>1</td><td>Georgia (57)</td><td>-</td><td>12-1</td><td>1641</td></tr></table>";
  const a = readTable(table + "Through Games DEC. 5, 2026 Others receiving votes: Liberty 10, Jacksonville State 10", "ncaa");
  const b = readTable(table + "Updated Dec 6, 2026 Others Receiving Votes Liberty (10) 11-2; Jacksonville State (10) 10-3;", "cbs");
  assert.equal(a.others.length, 2);
  assert.deepEqual(a.others, b.others);
  assert.throws(() => readTable(table + "Updated Nov 29, 2026", "cbs"));
});

function evidence(now) {
  const checkedAt = new Date(now).toISOString();
  return { checkedAt, edition: poll.release_date, ballotSha256: createHash("sha256").update(JSON.stringify(poll)).digest("hex"),
    sources: poll.source_urls.map(url => ({ url, checkedAt, status: 200, sha256: "a".repeat(64), bytes: 10 })) };
}
for (const [label, corrupt] of Object.entries({
  expired: r => r.sources[0].checkedAt = "2026-12-14T08:00:00Z",
  future: r => r.checkedAt = "2026-12-14T10:00:01Z",
  missing: r => r.sources.pop(),
  redirected: r => r.sources[0].url += "?other",
  rejected: r => r.sources[1].status = 403,
  malformed: r => r.sources[0].sha256 = "x",
  empty: r => r.sources[0].bytes = 0,
  unrelated: r => r.ballotSha256 = "b".repeat(64),
})) {
  test("reject " + label + " evidence", () => {
    const now = Date.parse("2026-12-14T10:00:00Z");
    const receipt = evidence(now);
    checkEvidence(logEntry(receipt), receipt, poll, now);
    corrupt(receipt);
    assert.throws(() => checkEvidence(logEntry(receipt), receipt, poll, now));
  });
}

test("protect dated editions and the full pre-refresh snapshot", () => {
  checkScope(snapshot);
  assert.throws(() => checkScope({ ...snapshot, results_verified_at: null }));
  assert.throws(() => checkScope({ ...snapshot, teamRecords: {} }));
  assert.throws(() => checkScope({ ...snapshot, playedGames: [] }));
  for (const row of archives) assert.throws(() => checkScope(snapshot, archives.filter(edition => edition !== row)));
});

for (const fault of ["write failure", "concurrent snapshot", "concurrent ballot", "damaged receipt", "rename failure", "none"]) {
  test("capture transaction with " + fault, () => {
    const files = new Map();
    let committed;
    const io = {
      create(path, bytes) {
        if (fault === "write failure") throw Error("write failure");
        files.set(path, JSON.parse(bytes));
      },
      read(path) {
        if (path.endsWith("verified-refresh.json")) return fault === "concurrent snapshot" ? {} : snapshot;
        if (path.endsWith("-ap.json")) return fault === "concurrent ballot" ? {} : poll;
        return fault === "damaged receipt" ? {} : files.get(path);
      },
      replace(temp) {
        if (fault === "rename failure") throw Error("rename failure");
        committed = files.get(temp);
      },
      cleanup(path) { files.delete(path); },
    };
    const receipt = evidence(Date.now());
    const publish = () => publishEvidence(snapshot, receipt, poll, io);
    if (fault === "none") {
      publish();
      checkScope(committed);
      assert.deepEqual(files.get(committed.refresh_log.at(-1).evidence), receipt);
    } else {
      assert.throws(publish);
      assert.equal(committed, undefined);
    }
    assert.ok([...files.keys()].every(path => !path.endsWith(".tmp")));
  });
}
