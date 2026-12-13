import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { games, getGame, getConferenceHub, teams, reviewedScheduleStatus, verifiedRefresh } from "../lib/cfb-dataset.ts";
import { compareGameDates, easternDate, easternKickoff, sourceDateLabel } from "../lib/game-calendar.ts";
import { gameDaySnapshot, isReviewedGameDayRefresh, publicGame, reviewedWeekContractViolation } from "../lib/gameday-shared.ts";
import { reviewedProductionVersion, verifyProductionTarget } from "../scripts/verify-production-target.mjs";
import { verifyFullSeason } from "../scripts/full-season-validation.mjs";
import { clockWeek, parseWeekParam, selectBoardWeek } from "../lib/week-cutover.ts";
import { reconcileGameDay } from "../scripts/reconcile-gameday.mjs";
import { htmlText, isSourceEvidenceFresh, ncaaInventory, schoolBlocks, sourceScheduleStatus, tvPattern, withoutHtmlComments } from "../scripts/gameday-source-validation.mjs";

const evidence = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-11-08-week10-refresh.json", import.meta.url), "utf8"));
const now = Date.parse("2026-11-08T13:54:26.690Z");
const evidence15 = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-11-15-week11-refresh.json", import.meta.url), "utf8"));
const evidence22 = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-11-22-week12-refresh.json", import.meta.url), "utf8"));
const rawSnapshot = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));

// The November 15 release reviewed every Week 11 game as a final and brought
// in the Week 12 slate. Week 11 is therefore an archive in these tests; the
// preview-state checks moved to Week 12 (see also tests/week12.test.ts).
test("completed Week 9 and 10 archives precede Week 11 at the November cutover", () => {
  const archive9 = gameDaySnapshot(now, "9"), archive10 = gameDaySnapshot(now, "10"), upcoming = gameDaySnapshot(now, "11");
  assert.equal(gameDaySnapshot(Date.parse("2026-11-01T12:59:59Z")).selectedWeek, 9);
  assert.equal(gameDaySnapshot(Date.parse("2026-11-01T13:00:00Z")).selectedWeek, 10);
  assert.equal(gameDaySnapshot(Date.parse("2026-11-08T12:59:59Z")).selectedWeek, 10);
  assert.equal(gameDaySnapshot(Date.parse("2026-11-08T13:00:00Z")).selectedWeek, 11);
  assert.equal(archive9.selectedWeek, 9); assert.ok(archive9.explicit);
  assert.equal(archive9.games.length, evidence.inventories[9].expected);
  assert.ok(archive9.games.every(g => g.status === "final"));
  assert.equal(archive10.games.length, evidence.counts.week10Finals);
  assert.ok(archive10.games.every(g => g.status === "final"));
  assert.equal(upcoming.selectedWeek, 11); assert.ok(upcoming.explicit);
  assert.equal(upcoming.games.length, evidence.inventories[11].expected);
  assert.ok(upcoming.games.every(g => g.status === "final" && g.homeScore !== null && g.awayScore !== null));
  assert.deepEqual(upcoming.previousFinals, archive10.games);
  assert.equal(upcoming.revision, archive10.revision);
  assert.ok(upcoming.sourceDates.results, "Week 11 carries its own results verification time");
  // Week 11 keeps the results time the November 15 release recorded; the
  // November 22 release advanced only Week 12's.
  assert.equal(upcoming.sourceDates.results, rawSnapshot.board_weeks.find((row: { week: number }) => row.week === 11).results_verified_at);
  assert.notEqual(upcoming.sourceDates.results, verifiedRefresh?.results_verified_at);
  assert.equal(upcoming.sourceDates.previousResults, archive10.sourceDates.results);
});

test("every Week 11 and Week 12 fixture keeps its stable event as a final; the Week 13 slate has truthful TBA, venue, neutral flag and TV projection", () => {
  // Game ids never change: each fixture the November 8 release published is
  // the same event today, now a verified final, on its published venue.
  for (const row of evidence.schedule) {
    const game = games.find(g => g.id === `${row.date}-${row.away}-at-${row.home}`);
    assert.ok(game, `${row.date}-${row.away}-at-${row.home}`);
    assert.equal(game.week, 11); assert.equal(game.status, "final");
    assert.equal(game.homeTeamId, row.home); assert.equal(game.awayTeamId, row.away);
    assert.equal(game.venue, row.site); assert.equal(game.neutralSite, row.neutral_site);
  }
  // The same holds for the Week 12 fixtures the November 15 release published.
  for (const row of evidence15.schedule) {
    const published = rawSnapshot.playedGames.filter((g: { provider_id?: string }) => g.provider_id === row.provider_id);
    assert.equal(published.length, 1, row.provider_id);
    const game = games.find(g => g.id === published[0].game_id);
    assert.ok(game, published[0].game_id);
    assert.equal(game.week, 12); assert.equal(game.status, "final");
    assert.equal(game.homeTeamId, row.home); assert.equal(game.awayTeamId, row.away);
    assert.equal(game.venue, row.site); assert.equal(game.neutralSite, row.neutral_site);
  }
  for (const row of evidence22.schedule) {
    const game = games.find(g => g.week === 13 && g.homeTeamId === row.home && g.awayTeamId === row.away);
    assert.ok(game); assert.equal(game.venue, row.site); assert.equal(game.neutralSite, row.neutral_site);
    assert.equal(easternDate(game.date), row.date); assert.equal(game.broadcast, row.tv);
    if (row.kickoff_utc === null) { assert.equal(game.date, row.date); assert.match(game.kickoffLabel, /TBA/); assert.doesNotMatch(publicGame(game, now + 28 * 86400000).statusDetail ?? "", /Kickoff passed/); }
    else assert.equal(Date.parse(game.date), Date.parse(row.kickoff_utc));
  }
  assert.equal(games.filter(g => g.week === 13 && !g.date.includes("T")).length, evidence22.counts.kickoffTBAorDisputed);
});

test("week 9 and week 10 finals keep stable events, scores and Eastern playing dates", () => {
  for (const row of evidence.finals) {
    const game = games.find(g => g.id === row.game_id);
    assert.ok(game, row.game_id);
    assert.equal(game.status, "final");
    assert.equal(easternDate(game.date), row.date);
    assert.equal(game.venue, row.site); assert.equal(game.neutralSite, row.neutral_site);
    assert.equal(game.broadcast, row.tv);
    for (const team of row.teams) assert.equal(game[team.slug === row.home_slug ? "homeScore" : "awayScore"], team.points);
  }
  assert.equal(games.filter(g => (g.week === 9 || g.week === 10) && g.status !== "final").length, 0);
});

test("zero weeks, explicit archives and daylight-saving cutovers remain predictable", () => {
  const weeks = [{week:0,cutover_utc:"2026-08-23T13:00Z"},{week:9,cutover_utc:"2026-10-25T13:00Z"},{week:10,cutover_utc:"2026-11-01T14:00Z"}];
  assert.equal(selectBoardWeek(weeks, now, "0").week, 0);
  assert.equal(selectBoardWeek(weeks, Date.parse("2026-11-01T13:59:59Z")).week, 9);
  assert.equal(selectBoardWeek(weeks, Date.parse("2026-11-01T14:00Z")).week, 10);
  assert.equal(easternKickoff("2026-10-31", "20:00"), "2026-11-01T00:00:00.000Z");
  assert.equal(easternKickoff("2026-11-01", "20:00"), "2026-11-02T01:00:00.000Z");
  assert.equal(easternDate("2026-11-01T03:59:00Z"), "2026-10-31");
  assert.deepEqual(["2026-10-31", "2026-10-31T16:00Z", "2026-10-31T02:30Z"].sort(compareGameDates), ["2026-10-31T02:30Z", "2026-10-31T16:00Z", "2026-10-31"]);
});

test("corrected finals replace one stable event, reconcile records idempotently and preserve negative statistics", () => {
  const final = {provider_id:"one",game_id:"2026-10-24-a-at-b",teams:[{slug:"a",points:7},{slug:"b",points:0}],verified_at:"2026-10-25T10:00Z",meta:{},title:"Final/OT"};
  const snapshot = {playedGames:[final],scheduledGames:[],teamRecords:{a:"1-0",b:"0-1"},metrics:{value:-2.5},retainedBaseline:{conferenceStandings:[{rows:[{team_slug:"a"},{team_slug:"b"}]}]}};
  const review = {finals:[{...final,teams:[{slug:"a",points:7},{slug:"b",points:10}]}],scheduled:[],scheduleWeeks:[9],records:{a:"0-1",b:"1-0"},conferenceRecords:{a:"0-1",b:"1-0"},observedAt:"2026-10-25T11:00Z"};
  const corrected = reconcileGameDay(snapshot, review), repeated = reconcileGameDay(corrected, review);
  assert.equal(corrected.playedGames.length, 1); assert.equal(corrected.playedGames[0].game_id, final.game_id);
  assert.equal(corrected.playedGames[0].meta.correction_history.length, 1);
  assert.equal(corrected.playedGames[0].title, "Final/OT"); assert.equal(corrected.metrics.value, -2.5);
  assert.deepEqual(repeated, corrected); assert.deepEqual(corrected.teamRecords, review.records);
  assert.throws(() => reconcileGameDay(snapshot, {...review,finals:[review.finals[0],review.finals[0]]}), /Duplicate/);
  assert.equal(snapshot.playedGames[0].teams[1].points, 0);
});

test("postponed, canceled and delayed games never become scheduled or inferred finals", () => {
  const rivalry = games.find(g => g.id === "2026-12-12-navy-at-army");
  assert.ok(rivalry);
  const game = { ...rivalry, homeScore: undefined, awayScore: undefined };
  for (const status of ["postponed", "canceled", "delayed"] as const) {
    assert.equal(reviewedScheduleStatus(status), status);
    const projected = publicGame({...game,status,date:"2026-10-01T00:00Z"}, now);
    assert.equal(projected.status, status); assert.equal(projected.homeScore, null); assert.doesNotMatch(projected.statusDetail ?? "", /result not yet verified/);
  }
  const app = games.find(g => g.id === "2026-10-22-james-madison-at-appalachian-state");
  assert.equal(app?.homeScore, 34); assert.equal(app?.awayScore, 31); assert.match(app?.statusDetail ?? "", /OT/);
});

test("scheduled kickoff, listed time and unverified actual start remain separate", () => {
  const raw = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const row = raw.playedGames.find((g: {provider_id:string}) => g.provider_id === "401864527");
  assert.equal(Date.parse(row.kickoff_utc), Date.parse("2026-10-25T02:00Z"));
  assert.equal(Date.parse(row.meta.listed_kickoff_observations.espn), Date.parse("2026-10-25T02:20Z"));
  assert.equal(row.meta.listed_kickoff_observations.actual_start, null);
  assert.equal(row.meta.originally_scheduled_kickoff_utc, row.kickoff_utc);
});

test("poll publication and per-module source dates do not follow build or request time", () => {
  // Both clocks stay inside the Week 10 board week so the cutover does not
  // move the selection between the two snapshots.
  const week10Clock = Date.parse("2026-11-07T07:00:00Z");
  const first = gameDaySnapshot(week10Clock), later = gameDaySnapshot(week10Clock + 86400000);
  assert.deepEqual(first.sourceDates, later.sourceDates); assert.equal(first.revision, later.revision);
  // Each edition keeps its own release date: both are the November 22 editions.
  assert.deepEqual(first.polls.map(p => [p.poll, p.release_date]), [["ap", "2026-11-22"], ["coaches", "2026-11-22"]]);
  assert.equal(sourceDateLabel("2026-10-25"), "Oct 25, 2026");
  assert.match(verifiedRefresh?.metrics.through_games ?? "", /Through games Saturday, November 21, 2026/);
  assert.equal(first.injuries.week, 8); assert.notEqual(first.sourceDates.injuries, first.sourceDates.schedule);
});

test("the October 18 poll edition remains an archive when October 25 becomes current", () => {
  const raw = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const previous = raw.poll_history.find((p: {release_date:string}) => p.release_date === "2026-10-18").polls.find((p: {poll:string}) => p.poll === "ap");
  assert.equal(previous.rankings.find((r: {team_slug:string}) => r.team_slug === "byu").rank, 2);
  assert.equal(previous.others.find((r: {team_slug:string}) => r.team_slug === "oklahoma-state").points, 128);
});

test("malformed refreshes fail closed so callers retain the last-good version and source dates", () => {
  const lastGood = gameDaySnapshot(now);
  for (const response of [null, {...lastGood,games:[null]}, {...lastGood,weeks:[null]}, {...lastGood,revision:"bad"}, gameDaySnapshot(now,"8")]) {
    const retained = isReviewedGameDayRefresh(response, 9) ? response : lastGood;
    assert.equal(retained, lastGood); assert.deepEqual(retained.sourceDates, lastGood.sourceDates);
  }
});

test("school TV confirmation cannot borrow a network from another game card", () => {
  const html = '<section><article>Oct 31 Arizona ESPN</article><article>Oct 24 Iowa ABC</article></section>';
  const blocks = schoolBlocks(html, "31", ["Arizona"]);
  assert.deepEqual(blocks, ["Oct 31 Arizona ESPN"]);
  assert.ok(blocks.some(b => tvPattern("ESPN").test(b)));
  assert.ok(!blocks.some(b => tvPattern("ABC").test(b)));
});

test("refresh validation rejects unsupported statuses and invalid scores while retaining provisional scores", () => {
  const lastGood = gameDaySnapshot(now, "9"), game = lastGood.games[0];
  assert.ok(game);
  const refresh = (value: object) => ({...lastGood,games:[{...game,...value}]});
  for (const status of ["live-ish", "", "FINAL", null]) {
    const response = refresh({status});
    assert.equal(isReviewedGameDayRefresh(response, 9), false);
    assert.equal(isReviewedGameDayRefresh(response, 9) ? response : lastGood, lastGood);
  }
  for (const score of [0.5, -1, NaN, Infinity, "7", undefined]) {
    assert.equal(isReviewedGameDayRefresh(refresh({status:"final",homeScore:score,awayScore:7}), 9), false);
  }
  assert.equal(isReviewedGameDayRefresh(refresh({status:"final",homeScore:null,awayScore:7}), 9), false);
  assert.equal(isReviewedGameDayRefresh(refresh({status:"final",homeScore:0,awayScore:7}), 9), true);
  for (const status of ["scheduled", "delayed", "postponed", "canceled"]) {
    assert.equal(isReviewedGameDayRefresh(refresh({status,homeScore:null,awayScore:null}), 9), true);
  }
  const delayed = refresh({status:"delayed",homeScore:14,awayScore:0});
  assert.equal(isReviewedGameDayRefresh(delayed, 9), true);
  assert.equal(delayed.games[0].homeScore, 14);
  assert.equal(delayed.games[0].awayScore, 0);
});

test("reconciliation rejects duplicate logical inputs and replaces a changed provider ID once", () => {
  const final = {provider_id:"old",game_id:"2026-10-24-a-at-b",teams:[{slug:"a",points:7},{slug:"b",points:0}],verified_at:"2026-10-25T10:00Z"};
  const snapshot = {playedGames:[final],scheduledGames:[],teamRecords:{a:"1-0",b:"0-1"},retainedBaseline:{conferenceStandings:[{rows:[{team_slug:"a"},{team_slug:"b"}]}]}};
  const review = {finals:[{...final,provider_id:"new"}],scheduled:[],scheduleWeeks:[9],records:{a:"1-0",b:"0-1"},conferenceRecords:{a:"1-0",b:"0-1"},observedAt:"2026-10-25T11:00Z"};
  const replaced = reconcileGameDay(snapshot, review);
  assert.equal(replaced.playedGames.length, 1);
  assert.equal(replaced.playedGames[0].provider_id, "new");
  assert.deepEqual(reconcileGameDay(replaced, review), replaced);
  assert.throws(() => reconcileGameDay(snapshot, {...review,finals:[final,{...final,provider_id:"other"}]}), /Duplicate logical/);
  const scheduled = {provider_id:"fixture",date:"2026-10-31",away:"a",home:"b",game_status:"scheduled"};
  assert.throws(() => reconcileGameDay(snapshot, {...review,finals:[],scheduled:[scheduled,{...scheduled,provider_id:"other-fixture"}]}), /Duplicate logical/);
  const overlap = {...scheduled,date:"2026-10-24"};
  assert.throws(() => reconcileGameDay(snapshot, {...review,scheduled:[overlap]}), /Duplicate logical/);
  assert.equal(snapshot.playedGames[0].provider_id, "old");
  assert.equal(snapshot.scheduledGames.length, 0);
});

test("provider schedule mapping preserves delayed and rejects an unknown state", () => {
  for (const [name, expected] of [["STATUS_SCHEDULED","scheduled"],["STATUS_TIME_TBD","scheduled"],["Delayed","delayed"],["STATUS_DELAYED","delayed"],["STATUS_POSTPONED","postponed"],["STATUS_CANCELED","canceled"],["Cancelled","canceled"]]) {
    assert.equal(sourceScheduleStatus(name), expected);
  }
  assert.throws(() => sourceScheduleStatus("STATUS_UNKNOWN"), /Unsupported source schedule status/);
});

test("NCAA JSON extraction follows HTML script parsing and ignores lookalike attributes", () => {
  const payload = JSON.stringify({scoreboard:{seasonYear:"2026",currentDate:{week:"09"},initialGames:[{contestId:123}]}});
  for (const tag of ["script", "SCRIPT", "ScRiPt"]) {
    const html = `<script data-note="prefix-drupal-settings-json">invalid</script><${tag} data-drupal-selector="drupal-settings-json" type="application/json">${payload}</${tag} >`;
    assert.deepEqual(ncaaInventory(html, 2026, 9), [{contestId:123}]);
  }
  assert.throws(() => ncaaInventory("<script>not settings</script>", 2026, 9), /settings missing/);
  assert.throws(() => ncaaInventory(`<script id="drupal-settings-json">${payload}</script>`, 2026, 8));
  assert.equal(htmlText("<SCRIPT>Oct 31 Wrong ESPN</SCRIPT ><p>Oct 31 Arizona &amp; State</p>"), "Oct 31 Arizona & State");
});

test("unknown TV labels are literal regular-expression input", () => {
  for (const label of ["ESPN(2)", "Channel\\\\One", "A+B", "toString"]) assert.ok(tvPattern(label).test(label));
  assert.equal(tvPattern("ESPN(2)").test("ESPN2"), false);
  assert.equal(tvPattern("A.B").test("AxB"), false);
  assert.ok(tvPattern("MW+").test("Mountain West Network"));
  assert.ok(tvPattern("ESPN+").test("ESPN Plus"));
});

test("source evidence retains the strict two-hour gate after current observations are compared", () => {
  const clock = Date.parse("2026-10-26T14:00:00Z");
  assert.equal(isSourceEvidenceFresh("2026-10-26T12:00:00.001Z", clock), true);
  assert.equal(isSourceEvidenceFresh("2026-10-26T12:00:00Z", clock), false);
  assert.equal(isSourceEvidenceFresh("2026-10-25T14:00:00Z", clock), false);
  assert.equal(isSourceEvidenceFresh("2026-10-26T14:00:00.001Z", clock), false);
  assert.equal(isSourceEvidenceFresh("invalid", clock), false);
});

test("smoke matching removes HTML comment nodes while preserving script text and template content", () => {
  const normalized = withoutHtmlComments('<main>WEEK <!--react marker-->9</main><template><!--hidden marker--><p>Archive</p></template><script>const marker = "<!--literal-->";</script>');
  assert.ok(normalized.includes("WEEK 9"));
  assert.ok(normalized.includes("<p>Archive</p>"));
  assert.ok(normalized.includes('const marker = "<!--literal-->";'));
  assert.equal(normalized.includes("<!--react marker-->"), false);
  assert.equal(normalized.includes("<!--hidden marker-->"), false);
});

test("the smoke contract accepts the refreshed weeks and rejects the stale two-final contract", () => {
  // Regression: the pre-release smoke asserted Week 9 = 2 finals + 54
  // scheduled and everything else all-final. Against the refreshed release
  // those predicates are false — they would have rejected a correct release.
  const week9 = gameDaySnapshot(now, "9"), week10 = gameDaySnapshot(now, "10"), week11 = gameDaySnapshot(now, "11"), week12 = gameDaySnapshot(now, "12"), week13 = gameDaySnapshot(now, "13");
  const oldWeek9 = week9.games.filter(g => g.status === "final").length === 2 && week9.games.filter(g => g.status === "scheduled").length === 54;
  assert.equal(oldWeek9, false, "stale Week 9 two-final contract must fail against the refreshed release");
  // Week 13 was partial when this regression was written; it is now a reviewed
  // archive, so the contract is derived from each week's own state, not assumed.
  assert.equal(week13.weeks.find(row => row.week === 13)?.results_partial, undefined);
  assert.ok(week13.games.every(g => g.status === "final"));
  // The derived contract accepts the reviewed states of all five weeks.
  for (const [week, snapshot] of [[9, week9], [10, week10], [11, week11], [12, week12], [13, week13]] as const) {
    assert.equal(reviewedWeekContractViolation(week, snapshot.weeks.find(row => row.week === week), snapshot.games), null, `Week ${week}`);
  }
  // And rejects states that would breach it, in either direction.
  const flippedArchive = structuredClone(week9);
  (flippedArchive.games[0] as { status: string }).status = "scheduled";
  assert.match(reviewedWeekContractViolation(9, flippedArchive.weeks.find(row => row.week === 9), flippedArchive.games) ?? "", /Archive week 9/);
  const flippedWeek13 = structuredClone(week13);
  (flippedWeek13.games[0] as { status: string }).status = "scheduled";
  assert.match(reviewedWeekContractViolation(13, flippedWeek13.weeks.find(row => row.week === 13), flippedWeek13.games) ?? "", /Archive week 13/);
  // A partial week needs an unscored fixture; an all-final board cannot claim to be partial.
  const week13Meta = week13.weeks.find(row => row.week === 13);
  assert.match(reviewedWeekContractViolation(13, { ...week13Meta, results_partial: true }, week13.games) ?? "", /Partial week 13/);
  assert.match(reviewedWeekContractViolation(13, {}, week13.games) ?? "", /Preview week 13/);
  const unreviewed = structuredClone(week9);
  unreviewed.weeks = unreviewed.weeks.filter(row => row.week !== 9);
  assert.match(reviewedWeekContractViolation(9, unreviewed.weeks.find(row => row.week === 9), unreviewed.games) ?? "", /not a reviewed board week/);
});

test("both sides of the November 8 13:00Z cutover: Week 11 default, Weeks 9-10 accessible, reset restores the clock week", () => {
  const preCutover = Date.parse("2026-11-08T12:59:59Z");
  const atCutover = Date.parse("2026-11-08T13:00:00Z");
  const postCutover = Date.parse("2026-11-09T12:00:00Z");
  // Default follows the server clock on both sides.
  assert.equal(gameDaySnapshot(preCutover).selectedWeek, 10);
  assert.equal(gameDaySnapshot(atCutover).selectedWeek, 11);
  assert.equal(gameDaySnapshot(postCutover).selectedWeek, 11);
  assert.equal(gameDaySnapshot(postCutover).explicit, false, "the default is not an explicit choice");
  // After the cutover, the archived weeks stay reachable by explicit request.
  for (const week of ["9", "10"] as const) {
    const archive = gameDaySnapshot(postCutover, week);
    assert.equal(archive.selectedWeek, Number(week));
    assert.equal(archive.explicit, true);
    assert.ok(archive.games.every(g => g.status === "final"), `Week ${week} archive after cutover`);
  }
  // Week 11 was the preview at this cutover; the November 15 release reviewed
  // all of it, so the explicit Week 11 board is now an archive of finals.
  const week11 = gameDaySnapshot(postCutover, "11");
  assert.ok(week11.games.every(g => g.status === "final"), "Week 11 reviewed finals");
  // Reset/default restoration: with an explicit archive selected, the clock
  // week the reset link points at is the post-cutover default (Week 11);
  // without an explicit choice the selection already is the clock week.
  const weeks = gameDaySnapshot(postCutover).weeks;
  assert.equal(clockWeek(weeks, { week: 9, serverNow: postCutover, explicit: true }), 11);
  assert.equal(clockWeek(weeks, { week: 11, serverNow: postCutover, explicit: false }), 11);
  assert.equal(clockWeek(weeks, selectBoardWeek(weeks, preCutover)), 10);
  // Manual week switching: reviewed weeks resolve, unreviewed or malformed
  // parameters are rejected so the API answers 400 rather than guessing.
  assert.equal(parseWeekParam("9", weeks), 9);
  assert.equal(parseWeekParam("10", weeks), 10);
  assert.equal(parseWeekParam("11", weeks), 11);
  assert.equal(parseWeekParam("12", weeks), 12);
  assert.equal(parseWeekParam("13", weeks), 13);
  assert.equal(parseWeekParam("14", weeks), 14);
  assert.equal(parseWeekParam("99", weeks), null);
  assert.equal(parseWeekParam("8junk", weeks), null);
  assert.equal(parseWeekParam("", weeks), null);
  assert.equal(parseWeekParam("-1", weeks), null);
});

test("November 8 release separates verified week 9/10 finals, the week 11 slate and 138 whole-team records", async () => {
  const snapshot = gameDaySnapshot(now, "9");
  assert.equal(snapshot.games.length, 56);
  assert.equal(snapshot.games.filter(g => g.status === "final").length, 56);
  assert.equal(snapshot.games.filter(g => g.status === "scheduled").length, 0);
  const week10 = gameDaySnapshot(now, "10"), week11 = gameDaySnapshot(now, "11");
  assert.equal(week10.games.length, 62); assert.ok(week10.games.every(g => g.status === "final"));
  assert.equal(week11.games.length, 67); assert.ok(week11.games.every(g => g.status === "final"));
  for (const [id, away, home] of [["2026-10-27-delaware-at-western-kentucky",35,21],["2026-10-27-sam-houston-at-missouri-state",3,24],["2026-11-07-miami-fl-at-notre-dame",24,31]] as const) {
    const game = week10.games.find(g => g.id === id) ?? snapshot.games.find(g => g.id === id); assert.ok(game, id);
    assert.equal(game.awayScore, away); assert.equal(game.homeScore, home); assert.equal(game.status, "final");
  }
  const keys = [...snapshot.games, ...week10.games].map(g => `${easternDate(g.date)}:${g.awayTeamId}:${g.homeTeamId}`);
  assert.equal(new Set(keys).size, 118);
  assert.equal(new Set(evidence.primaryRecords.map((r: {slug:string}) => r.slug)).size, 138);
  assert.equal(verifiedRefresh?.teamRecords.lsu, "6-5", "includes LSU's FCS win");
  assert.equal(verifiedRefresh?.teamRecords.delaware, "6-5");
  const ap = snapshot.polls.find(p => p.poll === "ap"); assert.ok(ap);
  assert.equal(ap.release_date, "2026-11-22");
  assert.deepEqual([...new Set(ap.rankings.map(r => r.rank))].sort((a, b) => a - b), Array.from({ length: 25 }, (_, i) => i + 1));
  assert.equal(ap.rankings.find(r => r.rank === 1)?.team_slug, "georgia");
  const { noNames } = await import("../lib/no-names.ts");
  assert.ok(noNames.filter(p => p.stars == null).every(p => p.howAcquired === "unknown"));
  const injury = snapshot.injuries.contextNotes.find(r => r.player === "Julian Sayin" && r.source_as_of === "2026-10-27");
  assert.ok(injury); assert.match(injury.note, /not an official Week 9 game-day designation/);
  assert.equal(snapshot.injuries.asOf, "2026-10-22");
  assert.ok(!snapshot.injuries.officialReports.some(r => r.game_date === "2026-10-31"));
});


test("complete season inventory includes FCS records, restores omitted finals and preserves duplicate URLs", () => {
  const snapshot = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const audit = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-11-22-full-season-audit.json", import.meta.url), "utf8"));
  // The November 22 audit ends with Week 12. The partial Week 13 results
  // are checked separately with their own evidence and source gate.
  const audited = {
    ...snapshot,
    playedGames: snapshot.playedGames.filter((game: { week: number }) => game.week <= audit.counts.ncaa_weeks),
  };
  const result = verifyFullSeason(audited, audit);
  assert.deepEqual([result.completed, result.fbsFinals, result.fcsFinals, result.records], [822, 695, 127, 138]);
  assert.ok(getConferenceHub("cusa")?.tvGamesThisWeek.every(({game}) => game.status === "scheduled" && Date.parse(game.date) >= Date.now()));
  assert.equal(teams.filter(t => t.subdivision === "P4").length, 67);
  assert.equal(teams.find(t => t.slug === "boise-state")?.subdivision, "G5", "legacy internal non-P4 category renders Other FBS, including the Pac-12");
  assert.equal(getGame("2026-11-07-miami-fl-at-notre-dame")?.status, "final");
  assert.equal(getGame("2026-11-07-oregon-at-ohio-state")?.status, "final");
  assert.equal(getGame("2026-09-03-umass-at-rutgers")?.provenance.sourceAsOf, "2026-09-03");
  assert.equal(getGame("2026-09-03-umass-at-rutgers")?.provenance.verifiedAt, snapshot.playedGames.find((g: { game_id: string }) => g.game_id === "2026-09-03-umass-at-rutgers").verified_at);
  for (const [alias, canonical] of Object.entries(snapshot.gameAliases)) assert.equal(getGame(alias)?.id, canonical);
  assert.equal(games.filter(g => g.status === "final" && [g.homeTeamId, g.awayTeamId].includes("memphis") && [g.homeTeamId, g.awayTeamId].includes("unlv")).length, 1);
  const missing = structuredClone(audited); missing.playedGames.pop();
  assert.throws(() => verifyFullSeason(missing, audit));
  const duplicate = structuredClone(audited); duplicate.playedGames.push(duplicate.playedGames[0]);
  assert.throws(() => verifyFullSeason(duplicate, audit), /row count/);
  const replacement = structuredClone(audited); replacement.playedGames[1].provider_id = replacement.playedGames[0].provider_id;
  assert.throws(() => verifyFullSeason(replacement, audit), /Duplicate provider identity/);
});


test("production guard refuses newer versions, split traffic and invalid provider evidence", () => {
  const old = { id: "older", created_on: "2026-10-20T00:00:00Z", versions: [{ version_id: "607ca0f2-0000-4000-8000-000000000000", percentage: 100 }] };
  const reviewed = { id: "reviewed", created_on: "2026-10-25T20:00:00Z", versions: [{ version_id: reviewedProductionVersion, percentage: 100 }] };
  assert.equal(verifyProductionTarget([old, reviewed], reviewedProductionVersion).deploymentId, "reviewed");
  const newer = { ...old, id: "newer", created_on: "2026-10-28T22:00:00Z" };
  assert.throws(() => verifyProductionTarget([reviewed, newer], reviewedProductionVersion), /differs/);
  assert.throws(() => verifyProductionTarget([{ ...reviewed, versions: [{ version_id: reviewedProductionVersion, percentage: 50 }] }], reviewedProductionVersion), /differs/);
  assert.throws(() => verifyProductionTarget([], reviewedProductionVersion), /No provider/);
  assert.throws(() => verifyProductionTarget([{ ...reviewed, created_on: "unknown" }], reviewedProductionVersion), /timestamp/);
});
