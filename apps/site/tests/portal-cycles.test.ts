import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  PORTAL_SOURCE_RULE,
  loadPortalDataset,
  playerSlugFor,
  sourceVerdict,
  validatePublishedRow,
} from "../lib/portal-cycles.mjs";
import {
  PORTAL_ENTRY_STATUSES,
  PORTAL_STATUSES,
  PORTAL_STATUS_LABELS,
  portalEnteredTotal,
  portalRowsFor,
  portalStatusCounts,
  portalTotalsFor,
  portalWindowState,
} from "../lib/portal-status.mjs";
import {
  currentPortalCycle,
  getTeamBySlug,
  latestPortalRecordFor,
  portalAsOf,
  portalCountsFor,
  portalCycleFor,
  portalCycles,
  portalEvents,
  portalLedgerCycle,
  portalLedgerCycleFor,
  portalRecords,
  portalRecordsFor,
  teams,
} from "../lib/cfb-dataset.ts";
import { retiredPlayerSlugs } from "../lib/corrected-player-slugs.ts";
import { easternDate } from "../lib/game-calendar.ts";
import { homepageData } from "../lib/homepage-data.ts";
import { portalWindow, portalWindowStatus } from "../lib/portal-window.ts";
import { portalBoardDescription, portalTeamDescription, searchMetadataFor } from "../lib/search-metadata.ts";
import { portalBoardHeading, portalTeamHeading } from "../lib/portal-titles.ts";
import {
  parseOnParam,
  portalBoardData,
  portalLastVerified,
  portalLastVerifiedChange,
  previousPortalCycle,
  resolvePortalRoute,
  selectPortalView,
} from "../lib/portal-view.ts";
import { getTeamHubData } from "../lib/team-hub.ts";

/** Narrows a value the dataset is known to hold, so a missing one fails the test by name. */
function must<T>(value: T | null | undefined, what: string): T {
  assert.ok(value, `${what} is missing`);
  return value;
}

/* ------------------------------------------------------------ published model */

test("portal cycles keep the 2026 compilation intact and make 2027 the current cycle", () => {
  assert.deepEqual(portalCycles.map((cycle) => cycle.id), ["2026", "2027"]);
  assert.equal(currentPortalCycle?.id, "2027");
  assert.equal(currentPortalCycle?.label, "2027 cycle");
  // The NCAA's own table, opened and recorded in data/cfb-2026/portal/cycles.json.
  assert.equal(currentPortalCycle?.opens, "2027-01-04");
  assert.equal(currentPortalCycle?.closes, "2027-01-13");
  assert.match(currentPortalCycle?.windowSourceUrl ?? "", /^https:\/\/www\.ncaa\.org\//);
  assert.match(currentPortalCycle?.windowChecked ?? "", /^\d{4}-\d{2}-\d{2}$/);
  // The NCAA's table only says that exceptions may apply, so each one shown
  // carries the page that states it, and 2026 claims none.
  const exceptions = currentPortalCycle?.windowExceptions ?? [];
  assert.deepEqual(exceptions.map((row) => row.who), ["Teams that play a postseason game after January 8", "Teams that hire a new head coach on or after January 4"]);
  const exceptionPages = new Set((currentPortalCycle?.windowExceptionSources ?? []).map((page) => page.url));
  assert.ok(exceptionPages.size >= 2, "the guide links the pages that state the exceptions");
  exceptions.forEach((row) => {
    assert.match(row.source, /^https:\/\//, row.who);
    assert.ok(exceptionPages.has(row.source), `${row.source} is among the linked pages`);
  });
  assert.deepEqual(portalCycleFor("2026")?.windowExceptions, []);

  const archive = portalCycleFor("2026");
  assert.ok(archive);
  assert.equal(archive.recordCount, 694);
  assert.equal(archive.asOf, "2026-09-07");
  const newestWithMoves = [...portalCycles].reverse().find((cycle) => portalEvents.some((event) => event.cycleId === cycle.id));
  assert.equal(portalLedgerCycle?.id, newestWithMoves?.id, "stated plans and open entries never relabel the recorded moves");
  assert.equal(portalAsOf, newestWithMoves?.asOf);
  assert.equal(portalRecordsFor("2026").length, 694);
  // The 2027 file grows by promotion; whatever is in it met the source rule.
  const published = portalRecordsFor("2027");
  assert.equal(published.length, currentPortalCycle?.recordCount);
  for (const record of published) {
    assert.ok(
      sourceVerdict({ sources: record.sources, source_kinds: record.sourceKinds, source_publishers: record.sourcePublishers }).ok,
      record.player,
    );
    assert.match(record.verifiedAt ?? "", /^\d{4}-\d{2}-\d{2}$/, record.player);
  }
});

test("every 2026 row is still a dated move to a dataset team with its original id", () => {
  assert.ok(portalEvents.length >= 600);
  const events2026 = portalEvents.filter((event) => event.cycleId === "2026");
  assert.equal(events2026.length, 694);
  const datasetSlugs = new Set(teams.map((team) => team.slug));
  events2026.forEach((event, index) => {
    assert.equal(event.id, `portal-2026-${index + 1}`);
    assert.match(event.eventDate, /^\d{4}-\d{2}-\d{2}$/, event.player);
    assert.ok(event.toTeamId && datasetSlugs.has(event.toTeamId), `${event.player}: destination must be a dataset team`);
  });
  // Four players agreed to a move and never joined the new team; every other row is a completed move.
  assert.deepEqual(
    events2026.filter((event) => event.status !== "enrolled").map((event) => [event.player, event.status]).sort(),
    [["Ayden Bussell", "committed"], ["Dae'Quan Wright", "committed"], ["Hardley Gilmore", "committed"], ["Zxavian Harris", "committed"]],
  );
  for (const [retired, corrected] of retiredPlayerSlugs()) {
    assert.equal(latestPortalRecordFor(retired), undefined, `${retired} has no record of its own`);
    assert.ok(latestPortalRecordFor(corrected), `${retired} redirects to a player with a record`);
  }
  const ids = new Set(portalRecords.map((record) => record.id));
  assert.equal(ids.size, portalRecords.length, "record ids are unique across cycles");
  assert.ok(latestPortalRecordFor("cole-adams"), "a player page still finds its record");
});

test("routes resolve to the current board, an archive, or a program ledger", () => {
  assert.equal(resolvePortalRoute()?.kind, "board");
  assert.equal(resolvePortalRoute()?.cycle.id, "2027");
  assert.equal(resolvePortalRoute("2026")?.kind, "board");
  assert.equal(resolvePortalRoute("2026")?.cycle.id, "2026");
  assert.equal(resolvePortalRoute("2027")?.kind, "current-alias", "/transfer-portal/2027 is the tracker itself");
  const auburn = resolvePortalRoute("auburn");
  assert.equal(auburn?.kind, "team");
  assert.equal(auburn?.team.slug, "auburn");
  assert.equal(auburn?.cycle.id, "2027", "a program ledger shows the current cycle");
  assert.equal(resolvePortalRoute("not-a-team"), null);

  const current = must(currentPortalCycle, "the current cycle");
  assert.equal(previousPortalCycle(current)?.id, "2026");
  const oldest = must(portalCycleFor("2026"), "the oldest cycle");
  assert.equal(previousPortalCycle(oldest), null, "the oldest cycle has no earlier one");
  const board = portalBoardData(current);
  assert.equal(board.records.length, current.recordCount);
  assert.equal(board.previousCycle?.id, "2026");
  assert.equal(board.previousRecords.length, 694);
});

test("the server date decides before, during and after; ?on= previews one date", () => {
  const window = { opens: "2027-01-04", closes: "2027-01-13" };
  assert.equal(portalWindowState(window, "2026-12-23"), "before");
  assert.equal(portalWindowState(window, "2027-01-03"), "before");
  assert.equal(portalWindowState(window, "2027-01-04"), "during");
  assert.equal(portalWindowState(window, "2027-01-13"), "during");
  assert.equal(portalWindowState(window, "2027-01-14"), "after");
  assert.throws(() => portalWindowState(window, "January 4, 2027"), /not a calendar date/);

  const live = selectPortalView(Date.parse("2026-12-23T23:30:00Z"));
  assert.equal(live.today, "2026-12-23", "the calendar date is Eastern, not UTC");
  assert.equal(live.previewDate, null);
  const preview = selectPortalView(Date.parse("2026-12-23T12:00:00Z"), "2027-02-01");
  assert.equal(preview.today, "2027-02-01");
  assert.equal(preview.previewDate, "2027-02-01");
  assert.equal(parseOnParam("2027-13-01"), null, "month 13 is not a date");
  assert.equal(parseOnParam("2027-02-30"), null, "February 30 is not a date");
  assert.equal(parseOnParam("tomorrow"), null);
  assert.equal(parseOnParam(["2027-01-05", "2027-01-06"]), "2027-01-05");
  const ignored = selectPortalView(Date.parse("2026-12-23T12:00:00Z"), "not-a-date");
  assert.equal(ignored.previewDate, null, "an invalid ?on= falls back to the server date");
});

/* ------------------------------------------------- a stated plan is not an entry */

const movement = [
  { fromTeamId: "auburn", toTeamId: null, status: "announced" },
  { fromTeamId: "auburn", toTeamId: null, status: "entered" },
  { fromTeamId: "auburn", toTeamId: "lsu", status: "committed" },
  { fromTeamId: "auburn", toTeamId: "georgia", status: "enrolled" },
  { fromTeamId: "ole-miss", toTeamId: "auburn", status: "committed" },
  { fromTeamId: "texas", toTeamId: "texas-am", status: "enrolled" },
];

test("plans to enter are listed apart and never counted as entered, incoming or outgoing", () => {
  assert.deepEqual(PORTAL_STATUSES, ["announced", "entered", "committed", "enrolled"]);
  assert.deepEqual(PORTAL_ENTRY_STATUSES, ["entered", "committed", "enrolled"]);
  assert.ok(!PORTAL_ENTRY_STATUSES.includes("announced"));
  assert.equal(PORTAL_STATUS_LABELS.announced, "Plans to enter");
  assert.equal(PORTAL_STATUS_LABELS.entered, "Entered portal");

  // Five players have entered; a sixth only said he plans to.
  assert.equal(portalEnteredTotal(movement), 5);
  assert.deepEqual(portalStatusCounts(movement), { announced: 1, entered: 1, committed: 2, enrolled: 2 });

  const auburn = portalTotalsFor(movement, "auburn");
  assert.deepEqual(auburn, { incoming: 1, outgoing: 3, net: -2, announced: 1 });
  const ledger = portalRowsFor(movement, "auburn");
  assert.equal(ledger.incoming.length, 1);
  assert.equal(ledger.outgoing.length, 3);
  assert.equal(ledger.announced.length, 1);
  assert.equal(ledger.announced[0].status, "announced");
  assert.deepEqual(
    ledger.outgoing.map((record) => record.status),
    ["entered", "committed", "enrolled"],
  );
  // The script field names follow the same rule.
  const scriptRows = movement.map((record) => ({ from: record.fromTeamId, to: record.toTeamId, status: record.status }));
  assert.deepEqual(portalTotalsFor(scriptRows, "auburn"), auburn);
});

test("program counts are per cycle and never a sum of cycles", () => {
  const auburn2026 = portalCountsFor("auburn", "2026");
  assert.ok(auburn2026.incoming > 0 && auburn2026.outgoing > 0);
  assert.deepEqual(portalCountsFor("auburn", "2027"), portalTotalsFor(portalRecordsFor("2027"), "auburn"));
  assert.deepEqual(portalCountsFor("auburn", "1999"), { incoming: 0, outgoing: 0, net: 0, announced: 0 });
  // A stated plan is counted on its own wherever one is published.
  const synthetic = [{ from: "auburn", to: null, status: "announced" }];
  assert.equal(portalTotalsFor(synthetic, "auburn").outgoing, 0);
  assert.equal(portalTotalsFor(synthetic, "auburn").announced, 1);

  // The team hub and the home page describe the newest cycle with completed
  // moves: the program's own on its hub, any program's on the home page.
  for (const slug of ["auburn", "michigan", "baylor"]) {
    const hub = getTeamHubData(must(getTeamBySlug(slug), slug)).portal;
    assert.equal(hub?.cycleLabel, portalLedgerCycleFor(slug)?.label);
    assert.ok((hub?.incoming.length ?? 0) + (hub?.outgoing.length ?? 0) > 0, `${slug}: the hub keeps its last recorded moves`);
  }
  const ledger = must(portalLedgerCycle, "a cycle with moves");
  assert.equal(homepageData.portalCycleLabel, ledger.label, "the home lane names the cycle its moves come from");
  const lead = must(homepageData.portalCounts[0], "the busiest program");
  const { incoming, outgoing } = portalCountsFor(lead.teamSlug, ledger.id);
  // The lane prints an unrecorded side as unpublished, never as zero.
  assert.deepEqual([lead.incoming, lead.outgoing], [incoming || null, outgoing || null]);
});

/* ------------------------------------------------------- publication rule */

const slugs = new Set(["auburn", "lsu", "georgia", "ole-miss"]);
const currentCycle = { id: "2027", enforceSources: true, window: { opens: "2027-01-04" } };
const twoIndependent = {
  sources: ["https://ledger.example.com/entry", "https://times.example.com/entry"],
  source_kinds: ["independent", "independent"],
  source_publishers: ["Example Ledger", "Example Times"],
};
const oneOfficial = {
  sources: ["https://auburntigers.com/news/entry"],
  source_kinds: ["official"],
  source_publishers: ["Auburn Athletics"],
};

function candidate(patch: Record<string, unknown> = {}) {
  return {
    player: "Test Player",
    position: "WR",
    from_team_slug: "auburn",
    to_team_slug: null,
    status: "entered",
    event_date: "2027-01-05",
    snaps_prior_season: null,
    notes: null,
    confidence: "high",
    verified_at: "2027-01-06",
    ...twoIndependent,
    ...patch,
  };
}

test("promotion needs two independent publishers or one official source; a feed is one source", () => {
  assert.ok(sourceVerdict(twoIndependent).ok);
  assert.ok(sourceVerdict(oneOfficial).ok);
  const feed = { sources: ["https://feed.example.com/rows"], source_kinds: ["feed"], source_publishers: ["Example Feed"] };
  const refused = sourceVerdict({ ...twoIndependent, sources: [twoIndependent.sources[0], feed.sources[0]], source_kinds: ["independent", "feed"], source_publishers: ["Example Ledger", "Example Feed"] });
  assert.equal(refused.ok, false, "a data feed does not add a second source");
  assert.match(refused.reason ?? "", /data feed does not add a second source/);
  const samePublisher = sourceVerdict({ ...twoIndependent, source_publishers: ["Example Ledger", "Example Ledger"] });
  assert.equal(samePublisher.ok, false, "two links from one publisher count as one source");
  const single = sourceVerdict({ ...twoIndependent, sources: [twoIndependent.sources[0]], source_kinds: ["independent"], source_publishers: ["Example Ledger"] });
  assert.equal(single.ok, false);
  assert.match(single.reason ?? "", /second independent publisher or an official source/);
  assert.equal(sourceVerdict(feed).ok, false, "a feed alone never publishes a row");
  assert.equal(sourceVerdict({ sources: [] }).ok, false);
});

test("a published row that fails the rule is refused with its reason", () => {
  const context = { slugs };
  assert.equal(validatePublishedRow(candidate(), currentCycle, context).player, "Test Player");
  assert.equal(validatePublishedRow(candidate(oneOfficial), currentCycle, context).status, "entered");

  const feedOnly = { sources: ["https://feed.example.com/rows"], source_kinds: ["feed"], source_publishers: ["Example Feed"] };
  assert.throws(() => validatePublishedRow(candidate(feedOnly), currentCycle, context), /Invalid portal row, 2027 row Test Player \(auburn\): cannot be published: data feed only/);
  const oneSource = { ...twoIndependent, sources: [twoIndependent.sources[0]], source_kinds: ["independent"], source_publishers: ["Example Ledger"] };
  assert.throws(() => validatePublishedRow(candidate(oneSource), currentCycle, context), /one independent source/);
  assert.throws(() => validatePublishedRow(candidate({ verified_at: null }), currentCycle, context), /verified_at .* is required/);
  assert.throws(() => validatePublishedRow(candidate({ verified_at: "2027-01-04" }), currentCycle, context), /is before event_date/);

  // Nobody enters before the window opens without a documented exception.
  assert.throws(() => validatePublishedRow(candidate({ event_date: "2027-01-02", verified_at: "2027-01-03" }), currentCycle, context), /before the window opens/);
  const excused = candidate({ event_date: "2027-01-02", verified_at: "2027-01-03", exception: { reason: "Graduate transfer with a documented release", source: "https://auburntigers.com/news/release" } });
  assert.equal(validatePublishedRow(excused, currentCycle, context).event_date, "2027-01-02");
  assert.throws(() => validatePublishedRow(candidate({ event_date: "2027-01-02", exception: { reason: "Because", source: "http://example.com" } }), currentCycle, context), /before the window opens/);
  // Saying you plan to enter before the window is not entering.
  assert.equal(validatePublishedRow(candidate({ status: "announced", event_date: "2026-12-20", verified_at: "2026-12-21" }), currentCycle, context).status, "announced");

  // Status and destination must agree.
  assert.throws(() => validatePublishedRow(candidate({ to_team_slug: "lsu" }), currentCycle, context), /status entered cannot carry a destination/);
  assert.throws(() => validatePublishedRow(candidate({ status: "committed" }), currentCycle, context), /status committed needs a destination/);
  assert.throws(() => validatePublishedRow(candidate({ status: "rumored" }), currentCycle, context), /status must be one of/);
  assert.throws(() => validatePublishedRow(candidate({ status: "committed", to_team_slug: "not-a-school" }), currentCycle, context), /is not a dataset team/);
  assert.throws(() => validatePublishedRow(candidate({ event_date: "2027-02-30" }), currentCycle, context), /event_date must be/);
  assert.throws(() => validatePublishedRow(candidate({ confidence: "certain" }), currentCycle, context), /confidence must be/);
});

test("the compiled 2026 cycle keeps its own rule: at least one recorded source", () => {
  const compiled = { id: "2026", enforceSources: false, window: { opens: "2026-01-02" } };
  const context = { slugs: new Set(teams.map((team) => team.slug)) };
  const legacy = {
    player: "Compiled Player", position: "WR", from_team_slug: "auburn", to_team_slug: "lsu", status: "enrolled",
    event_date: "2026-01-10", confidence: "high", sources: ["https://example.com/report"],
  };
  assert.equal(validatePublishedRow(legacy, compiled, context).status, "enrolled");
  assert.throws(() => validatePublishedRow({ ...legacy, sources: [] }, compiled, context), /at least one source URL is required/);
});

test("the loader fails closed on a bad cycle file and never renumbers rows", () => {
  const scratch = (cycles: unknown[], rows: unknown[], recordCount = rows.length) => {
    const dir = mkdtempSync(join(tmpdir(), "cfb-portal-cycles-"));
    writeFileSync(join(dir, "cycles.json"), JSON.stringify({ schema: "cfb-apex/portal-cycles@1", current: (cycles as { id: string }[]).at(-1)?.id, cycles }));
    writeFileSync(join(dir, "transfers-2027.json"), JSON.stringify({ meta: { as_of: "2027-01-06", record_count: recordCount }, transfers: rows }));
    return dir;
  };
  const cycle = { id: "2027", season: 2027, label: "2027 cycle", file: "transfers-2027.json", window: { opens: "2027-01-04", closes: "2027-01-13" }, source_rule: PORTAL_SOURCE_RULE };
  const options = { slugs };

  let dir = scratch([cycle], [candidate(), candidate({ player: "Second Player", status: "announced", event_date: "2027-01-01", verified_at: "2027-01-02" })]);
  try {
    const loaded = loadPortalDataset({ portalDir: dir, ...options });
    assert.equal(loaded.current.id, "2027");
    assert.deepEqual(loaded.events.map((event) => event.id), ["portal-2027-1", "portal-2027-2"]);
    assert.deepEqual(loaded.events.map((event) => event.status), ["entered", "announced"]);
    assert.equal(loaded.cycles[0].recordCount, 2);
    assert.equal(loaded.cycles[0].lastVerifiedChange, "2027-01-06");
    // Names become stable player-page addresses.
    assert.equal(playerSlugFor("Cole Adams"), "cole-adams");
    assert.equal(playerSlugFor("D’Anton Bell Jr."), "danton-bell-jr");
  } finally { rmSync(dir, { recursive: true, force: true }); }

  dir = scratch([cycle], [candidate({ sources: [] })]);
  try {
    assert.throws(() => loadPortalDataset({ portalDir: dir, ...options }), /2027 row Test Player \(auburn\): cannot be published: no source recorded/);
  } finally { rmSync(dir, { recursive: true, force: true }); }

  dir = scratch([cycle], [candidate()], 2);
  try {
    assert.throws(() => loadPortalDataset({ portalDir: dir, ...options }), /record_count \(2\) does not match 1 rows/);
  } finally { rmSync(dir, { recursive: true, force: true }); }

  dir = scratch([cycle, { ...cycle, id: "2028", season: 2028 }], [candidate()]);
  try {
    assert.throws(() => loadPortalDataset({ portalDir: dir, ...options }), /transfers-2027\.json is listed twice/);
  } finally { rmSync(dir, { recursive: true, force: true }); }

  dir = scratch([{ ...cycle, season: 2028 }], [candidate()]);
  try {
    assert.throws(() => loadPortalDataset({ portalDir: dir, ...options }), /duplicate or mismatched season/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* ------------------------------------------------------------ search and headings */

test("titles, headings and descriptions name the cycle and the window state from the data", () => {
  const current = must(currentPortalCycle, "the current cycle");
  const archive = must(portalCycleFor("2026"), "the 2026 cycle");
  const auburn = must(getTeamBySlug("auburn"), "Auburn");
  assert.equal(portalBoardHeading(current, current), "CFB Transfer Portal: 2027 Window Dates");
  assert.equal(portalBoardHeading(archive, current), "CFB Transfer Portal: 2026 Cycle Records");
  assert.equal(portalTeamHeading(auburn), "Auburn portal ledger");

  const before = searchMetadataFor("transfer-portal", undefined, { today: "2026-12-23" });
  // Main's title; the year is read from the current cycle, not typed in.
  assert.equal(before?.title, "2027 CFB Transfer Portal Dates and Tracker | CFB Apex");
  assert.match(before?.description ?? "", /tracker for 2027\. The NCAA window opens Jan 4, 2027\./);
  const [year, month, day] = current.lastVerifiedChange.split("-").map(Number);
  const verified = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  assert.ok(before?.description.endsWith(`${verified}.`), "the date comes from the data");
  assert.doesNotMatch(before?.description ?? "", /…/, "a description is never a truncated sentence");
  const during = searchMetadataFor("transfer-portal", undefined, { today: "2027-01-05" });
  assert.match(during?.description ?? "", /The NCAA window (?:closes|is open through) Jan 13, 2027\./);
  const after = searchMetadataFor("transfer-portal", undefined, { today: "2027-02-01" });
  assert.match(after?.description ?? "", /The NCAA window closed Jan 13, 2027\./);

  const records = searchMetadataFor("transfer-portal", "2026");
  assert.equal(records?.title, "2026 College Football Transfer Portal Records | CFB Apex");
  assert.match(records?.description ?? "", /All 694 dated moves .* compiled Sep 7, 2026\./);

  assert.equal(searchMetadataFor("transfer-portal", "auburn")?.title, "Auburn Transfer Portal Tracker | CFB Apex");
  const window = { team: "Auburn", season: "2027", opens: "2027-01-04", closes: "2027-01-13", incoming: 0, outgoing: 0, earlier: { season: "2026", incoming: 33, outgoing: 17 }, lastChange: null, updated: "2026-12-23" };
  assert.equal(
    portalTeamDescription({ ...window, state: "before" }),
    "Auburn transfer portal. No sourced 2027 records yet; the NCAA window opens Jan 4, 2027. The 2026 cycle lists 33 incoming and 17 outgoing moves.",
  );
  assert.match(portalTeamDescription({ ...window, state: "after" }), /the NCAA window closed Jan 13, 2027\./);
  // A program with a stated plan has a record, so its page never says it has none.
  const planned = portalTeamDescription({ ...window, state: "before", announced: 1 });
  assert.match(planned, /1 stated plan to enter for 2027; the NCAA window/);
  assert.doesNotMatch(planned, /No sourced/);
});

test("a count of one reads as one player", () => {
  const input = { season: "2027", opens: "2027-01-04", closes: "2027-01-13", updated: "2027-01-04", state: "during" as const };
  assert.match(portalBoardDescription({ ...input, entered: 1 }), / 1 player has entered\./);
  assert.match(portalBoardDescription({ ...input, entered: 2 }), / 2 players have entered\./);
  assert.match(portalBoardDescription({ ...input, entered: 0, announced: 1 }), / 1 player has said they plan to enter\./);
});

test("main's countdown and the cycle model state the same window on the same day", () => {
  const current = must(currentPortalCycle, "the current cycle");
  // lib/portal-window.ts is typed by hand for the home page card. The tracker
  // is driven by cycles.json, so the two may never disagree.
  assert.equal(portalWindow.opens, current.opens);
  assert.equal(portalWindow.closes, current.closes);
  assert.equal(portalWindow.checkedOn, current.windowChecked);
  assert.equal(portalWindow.official, current.windowSourceUrl);

  const instants = [
    ["2026-12-24T18:00:00Z", "before"],
    ["2027-01-03T23:30:00Z", "before"],
    ["2027-01-04T05:00:00Z", "during"],
    ["2027-01-13T18:00:00Z", "during"],
    ["2027-01-14T05:00:00Z", "after"],
  ] as const;
  for (const [instant, state] of instants) {
    const today = easternDate(new Date(instant).toISOString());
    assert.equal(portalWindowState(current, today), state, instant);
    const countdown = portalWindowStatus(Date.parse(instant));
    const expected = state === "before" ? /^Opens (in \d+ days|tomorrow)$/ : state === "during" ? /^(Open now|Last day)/ : /^Closed/;
    assert.match(countdown, expected, `${instant}: ${countdown}`);
  }
  assert.equal(portalWindowStatus(Date.parse("2027-01-03T23:30:00Z")), "Opens tomorrow");
  assert.equal(portalWindowStatus(Date.parse("2027-01-13T18:00:00Z")), "Last day · closes today");
});

test("every program gets a whole description in every window state, whatever the counts", () => {
  const states = ["before", "during", "after"] as const;
  const countPairs = [[0, 0], [1, 0], [0, 1], [3, 1], [12, 34], [41, 11], [148, 96]];
  const earlier = [null, { season: "2026", incoming: 0, outgoing: 0 }, { season: "2026", incoming: 33, outgoing: 17 }, { season: "2026", incoming: 148, outgoing: 96 }];
  const updates = ["2026-12-23", "2027-01-06", "2027-01-13"];
  const plans = [0, 1, 12];
  let checked = 0;
  const bounded = (value: string) => value.length >= 120 && value.length <= 155 && !value.includes("…");
  for (const state of states) {
    for (const entered of [0, 1, 5, 312]) {
      for (const updated of updates) {
        for (const announced of [...plans, 312]) {
          const board = portalBoardDescription({ season: "2027", state, opens: "2027-01-04", closes: "2027-01-13", entered, announced, updated });
          checked += 1;
          assert.ok(bounded(board), `${state} ${entered} ${updated} (${board.length}): ${board}`);
          assert.match(board, /for 2027\./, "the board description names the cycle");
        }
      }
    }
    for (const team of teams) {
      for (const [incoming, outgoing] of countPairs) {
        for (const previous of earlier) {
          for (const updated of updates) {
            for (const announced of plans) {
              const text = portalTeamDescription({ team: team.shortName, season: "2027", state, opens: "2027-01-04", closes: "2027-01-13", incoming, outgoing, announced, earlier: previous, lastChange: incoming || outgoing ? updated : null, updated });
              checked += 1;
              assert.ok(bounded(text), `${state} ${team.shortName} ${incoming}/${outgoing} (${text.length}): ${text}`);
            }
          }
        }
      }
    }
  }
  assert.ok(checked > 30000);
});

test("a program's last verified change names the cycle it came from", () => {
  for (const team of teams) {
    const own = portalRecords.filter((record) => record.fromTeamId === team.slug || record.toTeamId === team.slug);
    const dates = own.map((record) => record.verifiedAt ?? portalCycleFor(record.cycleId)?.asOf ?? "").sort();
    const last = portalLastVerified(team.slug);
    assert.equal(last?.date, dates.at(-1), team.slug);
    assert.equal(portalLastVerifiedChange(team.slug), dates.at(-1) ?? null, team.slug);
    if (last) assert.ok(own.some((record) => record.cycleId === last.cycle.id), team.slug);
  }
  const withoutMoves = teams.find((team) => portalRecords.every((record) => record.fromTeamId !== team.slug && record.toTeamId !== team.slug));
  if (withoutMoves) assert.equal(portalLastVerified(withoutMoves.slug), null);
});
