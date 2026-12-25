import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PORTAL_FEED, callsOn, describeDiff, emptyCandidates, mergeFeed, parseFeed, promoteCandidates } from "../lib/portal-intake.mjs";

// The fixture follows the published CollegeFootballData API description
// (GET /player/portal, PlayerTransfer). Its players are invented: no live
// response has been recorded, because that needs the owner's key.
const site = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => JSON.parse(readFileSync(join(site, path), "utf8"));
const fixture = "tests/fixtures/cfbd-player-portal-2027.json";
const publishedPath = "data/cfb-2026/portal/transfers-2027.json";
const teams = read("data/cfb-2026/teams.json").teams;
const slugs = new Set(teams.map((team) => team.slug));
const cycle = read("data/cfb-2026/portal/cycles.json").cycles.at(-1);
const payload = () => structuredClone(read(fixture));
const parse = (rows) => parseFeed(rows, { cycle, teams });
const today = "2027-01-10";

const official = { sources: ["https://auburntigers.com/news/fixture"], source_kinds: ["official"], source_publishers: ["Auburn Athletics"] };
const independent = {
  sources: ["https://ledger.example.com/a", "https://times.example.com/a"],
  source_kinds: ["independent", "independent"],
  source_publishers: ["Example Ledger", "Example Times"],
};
const review = (patch = {}) => ({ status: "entered", event_date: "2027-01-05", verified_at: "2027-01-06", ...official, ...patch });
const empty = { meta: { as_of: "2026-12-23", record_count: 0 }, transfers: [] };
const alpha = (patch) => ({ key: "auburn:fixture-alpha", first_seen: "2027-01-05", feed: parse(payload()).rows.get("auburn:fixture-alpha"), review: review(), ...patch });
const promote = (candidates, published = empty) => promoteCandidates({ ...emptyCandidates(cycle), candidates }, published, { cycle, slugs, today });

function run(script, args = [], env = {}) {
  const { CFBD_API_KEY: _key, ...clean } = process.env;
  return spawnSync(process.execPath, [join(site, "scripts", script), ...args], { encoding: "utf8", env: { ...clean, ...env } });
}

test("intake stops with a clear message when the key is missing", () => {
  for (const env of [{}, { CFBD_API_KEY: "  " }]) {
    const result = run("fetch-portal.mjs", [], env);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /CFBD_API_KEY is not set, so nothing was fetched/);
    assert.equal(result.stdout, "");
  }
});

test("the feed maps school names to programs and leaves out ratings and non-FBS origins", () => {
  const { rows, outside } = parse(payload());
  assert.deepEqual([...rows.keys()], ["auburn:fixture-alpha", "san-jose-state:fixture-bravo", "miami-fl:fixture-charlie-jr", "ulm:fixture-delta", "lsu:fixture-foxtrot"]);
  assert.equal(rows.get("san-jose-state:fixture-bravo").to_team_slug, "hawaii");
  assert.equal(rows.get("miami-fl:fixture-charlie-jr").to_team_slug, "miami-oh");
  assert.equal(rows.get("lsu:fixture-foxtrot").to_team_slug, null, "a non-FBS destination is named, not mapped");
  assert.equal(rows.get("lsu:fixture-foxtrot").destination, "Montana");
  assert.deepEqual([...outside], [["Montana", 1]]);
  assert.ok([...rows.values()].every((row) => !("rating" in row) && !("stars" in row)));
});

test("a response that does not match the published shape is refused", () => {
  assert.throws(() => parse({ error: "x" }), /did not return a list/);
  assert.throws(() => parse([{ ...payload()[0], season: 2026 }]), /is for season 2026, not 2027/);
  assert.throws(() => parse([{ ...payload()[0], origin: null }]), /no player name or origin/);
  assert.throws(() => parse([{ ...payload()[0], transferDate: "soon" }]), /unreadable transferDate/);
});

test("the diff names new, changed and withdrawn players", () => {
  const first = mergeFeed(emptyCandidates(cycle), parse(payload()), "2027-01-08");
  assert.equal(first.diff.added.length, 5);
  assert.ok(first.doc.candidates.every((candidate) => candidate.review === null), "the feed never writes a review");

  const again = mergeFeed(first.doc, parse(payload()), "2027-01-09");
  assert.deepEqual([again.diff.added.length, again.diff.changed.length, again.diff.withdrawn.length], [0, 0, 0]);

  const rows = payload();
  rows[0].destination = "Georgia"; // Alpha commits
  rows[1].eligibility = "Withdrawn"; // Bravo is marked withdrawn
  rows.splice(3, 1); // Delta drops out of the feed
  const reviewed = { ...first.doc, candidates: first.doc.candidates.map((candidate) => (candidate.key.startsWith("auburn") ? { ...candidate, review: review() } : candidate)) };
  const next = mergeFeed(reviewed, parse(rows), "2027-01-10");
  const text = describeDiff(next.diff).join("\n");
  assert.match(text, /New: 0\nChanged: 1\n {2}~ Fixture Alpha \(auburn\): no destination -> to Georgia; reviewed or published earlier, check again\nWithdrawn: 2/);
  assert.match(text, /- Fixture Bravo \(san-jose-state\)/);
  assert.match(text, /- Fixture Delta \(ulm\)/);
  const kept = next.doc.candidates.find((candidate) => candidate.key === "auburn:fixture-alpha");
  assert.deepEqual(kept.review, review(), "a person's review is never overwritten");
  assert.equal(kept.feed_changed_after_review, true);
});

test("a short response cannot withdraw most of the portal", () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({ ...payload()[0], lastName: `Player ${String.fromCharCode(97 + index)}` }));
  const { doc } = mergeFeed(emptyCandidates(cycle), parse(rows), today);
  assert.throws(() => mergeFeed(doc, parse(rows.slice(0, 2)), today), /dropped 10 of 12 known players; nothing was written/);
  assert.throws(() => mergeFeed(doc, parse([]), today), /dropped 12 of 12/);
});

test("two calls a day keeps the feed inside its monthly allowance", () => {
  const log = { calls: [{ date: today }, { date: "2027-01-09" }, { date: today }] };
  assert.equal(callsOn(log, today), 2);
  assert.equal(callsOn({}, today), 0);
  assert.equal(PORTAL_FEED.callsPerDay, 2);
  assert.ok(PORTAL_FEED.callsPerDay * 31 < 1000);
});

test("the fetch command writes candidates and never the published file", () => {
  const dir = mkdtempSync(join(tmpdir(), "cfb-portal-fetch-"));
  const before = readFileSync(join(site, publishedPath), "utf8");
  try {
    const out = join(dir, "candidates.json");
    const result = run("fetch-portal.mjs", ["--fixture", join(site, fixture), "--out", out]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /New: 5[\s\S]*Changed: 0\nWithdrawn: 0\nOutside the FBS dataset, skipped: Montana \(1\)[\s\S]*Nothing was published\./);
    assert.equal(JSON.parse(readFileSync(out, "utf8")).candidates.length, 5);
    const refused = run("fetch-portal.mjs", ["--fixture", join(site, fixture), "--out", join(site, publishedPath)]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /never writes to the published portal folder/);
    assert.equal(run("fetch-portal.mjs", ["--fixture", join(site, fixture)]).status, 1, "a fixture needs its own output file");
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.equal(readFileSync(join(site, publishedPath), "utf8"), before);
});

test("promotion is refused on one source, and the candidate stays with the reason", () => {
  const single = { sources: independent.sources.slice(0, 1), source_kinds: ["independent"], source_publishers: ["Example Ledger"] };
  const feedOnly = { sources: [PORTAL_FEED.url], source_kinds: ["feed"], source_publishers: [PORTAL_FEED.name] };
  const plusFeed = { sources: [single.sources[0], PORTAL_FEED.url], source_kinds: ["independent", "feed"], source_publishers: ["Example Ledger", PORTAL_FEED.name] };
  const cases = [
    [alpha({ review: null }), /data feed only: a feed counts as one source/],
    [alpha({ review: review(single) }), /one independent source \(example ledger\): a second independent publisher or an official source is required/],
    [alpha({ review: review(feedOnly) }), /data feed only/],
    [alpha({ review: review(plusFeed) }), /a data feed does not add a second source/],
    [alpha({ review: review({ event_date: "2027-01-02" }) }), /before the window opens on 2027-01-04/],
    [alpha({ review: review({ verified_at: "2027-02-01" }) }), /is in the future/],
    [alpha({ review: review({ status: "committed", to_team_slug: "montana" }) }), /destination montana is not a dataset team/],
    [alpha({ review: review({ player: "Somebody Else" }) }), /does not match the key/],
    [alpha({ feed_changed_after_review: true }), /the feed changed after the review/],
  ];
  for (const [candidate, reason] of cases) {
    const { result, candidates, published } = promote([candidate]);
    assert.equal(published.transfers.length, 0);
    assert.equal(candidates.candidates.length, 1);
    assert.match(candidates.candidates[0].reason, reason);
    assert.deepEqual(result.kept.map(({ key }) => key), [candidate.key]);
  }
});

test("two independent publishers or one official source publish a row, without the feed link", () => {
  for (const sources of [official, independent]) {
    const { published } = promote([alpha({ review: review(sources) })]);
    assert.equal(published.meta.record_count, 1);
    assert.equal(published.meta.as_of, "2027-01-06");
    assert.equal(published.transfers[0].id, "portal-2027-auburn-fixture-alpha");
    assert.equal(published.transfers[0].status, "entered");
  }
  const withFeed = { sources: [PORTAL_FEED.url, ...official.sources], source_kinds: ["feed", "official"], source_publishers: [PORTAL_FEED.name, "Auburn Athletics"] };
  assert.deepEqual(promote([alpha({ review: review(withFeed) })]).published.transfers[0].sources, official.sources);
});

test("a player keeps one row from plan to commitment, and can be taken down", () => {
  const plan = promote([alpha({ review: review({ status: "announced", event_date: "2026-12-20", verified_at: "2026-12-21" }) })]);
  assert.equal(plan.published.transfers[0].status, "announced");
  assert.equal(plan.candidates.candidates[0].published, "announced", "the feed half stays for the next diff");

  const step = (patch) => plan.candidates.candidates.map((candidate) => ({ ...candidate, review: review(patch) }));
  const committed = promote(step({ status: "committed", to_team_slug: "georgia", event_date: "2027-01-08", verified_at: "2027-01-09" }), plan.published);
  assert.equal(committed.result.updated.length, 1);
  assert.equal(committed.published.transfers.length, 1, "one row per player, so nobody is counted twice");
  assert.equal(committed.published.transfers[0].id, plan.published.transfers[0].id);

  const back = promote(step({ status: "announced", event_date: "2027-01-09", verified_at: "2027-01-09" }), committed.published);
  assert.match(back.result.kept[0].reason, /already says committed; a stated plan cannot replace it/);
  const stale = promote(step({ event_date: "2027-01-05", verified_at: "2027-01-06" }), committed.published);
  assert.match(stale.result.kept[0].reason, /older than the published record/);

  const down = promote(step({ status: "withdrawn", event_date: "2027-01-10", verified_at: "2027-01-10" }), committed.published);
  assert.equal(down.published.meta.record_count, 0);
  assert.equal(down.result.removed.length, 1);
});

test("the promote command checks its draft with the dataset loader and a dry run writes nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "cfb-portal-promote-test-"));
  try {
    const candidates = join(dir, "candidates.json");
    const published = join(dir, "published.json");
    const plan = review({ status: "announced", event_date: "2026-12-10", verified_at: "2026-12-11" });
    const doc = { ...emptyCandidates(cycle), candidates: [alpha({ review: plan }), { key: "lsu:fixture-foxtrot", feed: null, review: null }] };
    writeFileSync(candidates, JSON.stringify(doc));
    writeFileSync(published, JSON.stringify(empty));
    const args = ["--candidates", candidates, "--published", published];
    const dry = run("promote-portal.mjs", ["--dry-run", ...args]);
    assert.equal(dry.status, 0, dry.stderr);
    assert.match(dry.stdout, /Published: 1[\s\S]*Dry run: nothing was written\./);
    assert.equal(JSON.parse(readFileSync(published, "utf8")).transfers.length, 0);

    const real = run("promote-portal.mjs", args);
    assert.equal(real.status, 0, real.stderr);
    assert.match(real.stdout, /Kept as candidates: 1\n {2}lsu:fixture-foxtrot: no review recorded/);
    assert.equal(JSON.parse(readFileSync(published, "utf8")).transfers[0].status, "announced");
    const missing = run("promote-portal.mjs", ["--candidates", join(dir, "none.json"), "--published", published]);
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /no candidates file at .*Run npm run portal:fetch first/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
