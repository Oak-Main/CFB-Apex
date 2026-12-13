import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { boardWeeks, games, getGame, pollTables, reviewedPublicGameId, verifiedRefresh } from "../lib/cfb-dataset.ts";
import { correctedGameId, retiredGameIds } from "../lib/retired-game-ids.ts";
import { easternDate } from "../lib/game-calendar.ts";
import { gameDaySnapshot, reviewedWeekContractViolation } from "../lib/gameday-shared.ts";
import { clockWeek, parseWeekParam, selectBoardWeek } from "../lib/week-cutover.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const evidence = read("data/cfb-2026/refresh/evidence/2026-11-22-week12-refresh.json");
const raw = read("data/cfb-2026/refresh/verified-refresh.json");
// The latest Week 13 finals pass (Tuesday–Saturday, every game final on ESPN
// and the NCAA), and the Tuesday–Friday pass it superseded.
const finalsPass = read("data/cfb-2026/refresh/evidence/2026-11-29-week13-finals.json");
const tuesdayToFriday = read("data/cfb-2026/refresh/evidence/2026-11-28-week13-finals.json");
const latestEspnCheck = finalsPass.espn.map((source: { checkedAt: string }) => source.checkedAt).sort().at(-1);
// A fixed clock after the recorded finals check.
const now = Date.parse(finalsPass.checkedAt) + 60_000;

test("Week 13 becomes the default at 14:00Z on November 22 and Week 12 stays an explicit archive", () => {
  const week13 = boardWeeks.find((row) => row.week === 13);
  assert.deepEqual(
    { start: week13?.start, end: week13?.end, label: week13?.label, cutover: week13?.cutover_utc },
    { start: "2026-11-23", end: "2026-11-29", label: "Nov 24–28", cutover: "2026-11-22T14:00:00Z" },
  );
  assert.equal(week13?.results_verified_at, finalsPass.checkedAt);
  // Every game is a verified final, so Week 13 is a reviewed archive.
  assert.equal(week13?.results_partial, undefined);
  assert.deepEqual(boardWeeks.filter((row) => row.week <= 14).map((row) => row.week), [6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.equal(gameDaySnapshot(Date.parse("2026-11-22T13:59:59Z")).selectedWeek, 12);
  assert.equal(gameDaySnapshot(Date.parse("2026-11-22T14:00:00Z")).selectedWeek, 13);
  assert.equal(gameDaySnapshot(now).selectedWeek, 13);
  assert.equal(gameDaySnapshot(now).explicit, false);
  const archive = gameDaySnapshot(now, "12");
  assert.equal(archive.selectedWeek, 12);
  assert.ok(archive.explicit);
  const weeks = gameDaySnapshot(now).weeks;
  assert.equal(clockWeek(weeks, { week: 12, serverNow: now, explicit: true }), 13);
  assert.equal(clockWeek(weeks, selectBoardWeek(weeks, Date.parse("2026-11-22T13:59:59Z"))), 12);
  assert.equal(parseWeekParam("13", weeks), 13);
  assert.equal(parseWeekParam("14", weeks), 14);
  assert.equal(parseWeekParam("99", weeks), null);
});

test("all 66 Week 12 games are verified finals with stable ids, scores and quarter sums", () => {
  const archive = gameDaySnapshot(now, "12");
  assert.equal(archive.games.length, 66);
  assert.equal(evidence.finals.length, 66);
  assert.equal(reviewedWeekContractViolation(12, archive.weeks.find((row) => row.week === 12), archive.games), null);
  assert.equal(new Set(evidence.finals.map((row: { provider_id: string }) => row.provider_id)).size, 66);
  assert.equal(new Set(evidence.finals.map((row: { game_id: string }) => row.game_id)).size, 66);
  for (const row of evidence.finals) {
    // Each provider event maps to exactly one published final with the same id.
    const published = raw.playedGames.filter((g: { provider_id?: string }) => g.provider_id === row.provider_id);
    assert.equal(published.length, 1, `${row.provider_id} published once`);
    assert.equal(published[0].game_id, row.game_id);
    assert.deepEqual(published[0].teams.map((t: { slug: string; points: number }) => [t.slug, t.points]), row.teams.map((t: { slug: string; points: number }) => [t.slug, t.points]));
    const game = games.find((g) => g.id === row.game_id);
    assert.ok(game, row.game_id);
    assert.equal(game.week, 12);
    assert.equal(game.status, "final");
    assert.equal(easternDate(game.date), row.date);
    assert.equal(game.venue, row.site);
    for (const team of row.teams) {
      assert.equal(game[team.slug === row.home_slug ? "homeScore" : "awayScore"], team.points);
      assert.equal(row.meta.line_score[team.slug].reduce((a: number, b: number) => a + b, 0), team.points, `${row.game_id} quarter sum`);
    }
    assert.equal(row.meta.reviewed_status.espn.completed, true);
    assert.equal(row.meta.reviewed_status.ncaa, "F");
  }
  assert.equal(raw.scheduledGames.filter((row: { week: number }) => row.week === 12).length, 0);
  assert.equal(raw.playedGames.filter((row: { week: number }) => row.week === 12).length, 66);
});

test("Oklahoma State at Arizona State keeps its published id and kickoff after starting 15 minutes later", () => {
  const game = getGame("2026-11-21-oklahoma-state-at-arizona-state");
  assert.equal(game?.status, "final");
  assert.equal(game?.date, "2026-11-22T03:30Z");
  assert.equal(easternDate(game?.date ?? ""), "2026-11-21");
  const row = raw.playedGames.find((g: { provider_id: string }) => g.provider_id === "401856870");
  assert.equal(row.game_id, "2026-11-21-oklahoma-state-at-arizona-state");
  assert.equal(row.date, "2026-11-21");
  assert.equal(row.meta.originally_scheduled_kickoff_utc, "2026-11-22T03:15Z");
  assert.deepEqual(evidence.rescheduled.map((r: { provider_id: string }) => r.provider_id), ["401856870"]);
  // No Week 12 final rests on a school page: both boards list every one as final.
  assert.deepEqual(evidence.school_corroborations, []);
});

test("four Week 12 FBS-vs-FCS finals are verified and stay outside the board", () => {
  assert.equal(evidence.fcs_finals.length, 4);
  assert.equal(raw.excludedGames.filter((row: { week: number }) => row.week === 12).length, 4);
  assert.equal(gameDaySnapshot(now, "12").games.length, 66);
});

test("Week 13 is an archive: all 69 games are verified finals, Tuesday–Friday unchanged", () => {
  const board = gameDaySnapshot(now, "13");
  assert.equal(board.games.length, 69);
  const finals = board.games.filter((g) => g.status === "final");
  const scoreline = (g: (typeof finals)[number]) => [g.id, g.awayTeamId, g.homeTeamId, g.awayScore, g.homeScore, g.broadcast];
  // The 16 Tuesday–Friday finals, unchanged since their own pass.
  assert.deepEqual(finals.filter((g) => easternDate(g.date) < "2026-11-28").map(scoreline).sort(), [
    ["2026-11-24-kent-state-at-eastern-michigan", "kent-state", "eastern-michigan", 12, 17, "ESPN+"],
    ["2026-11-24-miami-oh-at-western-michigan", "miami-oh", "western-michigan", 28, 24, "ESPN2"],
    ["2026-11-26-tcu-at-texas-tech", "tcu", "texas-tech", 27, 48, "ESPN"],
    ["2026-11-27-air-force-at-new-mexico", "air-force", "new-mexico", 19, 42, "CW"],
    ["2026-11-27-appalachian-state-at-south-alabama", "appalachian-state", "south-alabama", 13, 20, "ESPN+"],
    ["2026-11-27-buffalo-at-akron", "buffalo", "akron", 17, 9, "CBSSN"],
    ["2026-11-27-florida-at-florida-state", "florida", "florida-state", 26, 10, "ABC"],
    ["2026-11-27-minnesota-at-wisconsin", "minnesota", "wisconsin", 5, 28, "NBC"],
    ["2026-11-27-mississippi-state-at-ole-miss", "mississippi-state", "ole-miss", 17, 41, "ABC"],
    ["2026-11-27-nebraska-at-iowa", "nebraska", "iowa", 7, 31, "CBS"],
    ["2026-11-27-north-dakota-state-at-san-jose-state", "north-dakota-state", "san-jose-state", 38, 31, "CBSSN"],
    ["2026-11-27-temple-at-memphis", "temple", "memphis", 35, 31, "ESPN"],
    ["2026-11-27-texas-at-texas-am", "texas", "texas-am", 16, 6, "ABC"],
    ["2026-11-27-toledo-at-ohio", "toledo", "ohio", 34, 31, "ESPNU"],
    ["2026-11-27-tulsa-at-utsa", "tulsa", "utsa", 22, 28, "ESPN"],
    ["2026-11-27-west-virginia-at-utah", "west-virginia", "utah", 28, 52, "Fox"],
  ]);
  // The Tuesday–Friday finals above are carried unchanged from their own pass.
  assert.equal(tuesdayToFriday.finals.length, 16);
  for (const result of finals) {
    assert.equal(getGame(result.id)?.status, "final");
    assert.equal(result.statusDetail, "Final");
  }
  // Every one of the 69 games is a scored final; nothing is left open.
  assert.equal(finals.length, 69);
  assert.equal(board.games.filter((g) => g.status !== "final").length, 0);
  assert.equal(finalsPass.pending.length, 0);
  // Saturday controls, read from ESPN and the NCAA scoreboard on November 29.
  const byId = new Map(finals.map((g) => [g.id, g]));
  for (const control of [
    ["2026-11-28-michigan-at-ohio-state", "michigan", "ohio-state", 0, 45, "Fox"],
    ["2026-11-28-notre-dame-at-syracuse", "notre-dame", "syracuse", 52, 17, "ABC"],
    ["2026-11-28-lsu-at-arkansas", "lsu", "arkansas", 25, 10, "SEC Network"],
    ["2026-11-28-georgia-tech-at-georgia", "georgia-tech", "georgia", 0, 63, "ABC"],
    ["2026-11-28-usc-at-ucla", "usc", "ucla", 45, 10, "CBS"],
    ["2026-11-28-oklahoma-at-missouri", "oklahoma", "missouri", 34, 31, "SEC Network"],
    ["2026-11-28-auburn-at-alabama", "auburn", "alabama", 30, 23, "ABC"],
  ] as const) {
    const game = byId.get(control[0]);
    assert.ok(game, control[0]);
    assert.deepEqual(scoreline(game), [...control]);
  }
  assert.equal(byId.get("2026-11-28-michigan-at-ohio-state")?.date, "2026-11-28T17:00Z");
  // Each final equals the evidence row for its game, score and network.
  for (const row of finalsPass.finals) {
    const game = byId.get(row.gameId);
    assert.ok(game, row.gameId);
    const side = (name: string) => row.teams.find((team: { side: string }) => team.side === name);
    assert.deepEqual([game.awayTeamId, game.homeTeamId, game.awayScore, game.homeScore, game.broadcast],
      [side("away").slug, side("home").slug, side("away").score, side("home").score, row.network], row.gameId);
  }
  assert.equal(reviewedWeekContractViolation(13, board.weeks.find((row) => row.week === 13), board.games), null);
  assert.equal(board.sourceDates.results, finalsPass.checkedAt);
  assert.equal(board.polls.find((poll) => poll.poll === "ap")?.release_date, "2026-11-22");
  const championshipAp = gameDaySnapshot(now, "14").polls.find((poll) => poll.poll === "ap");
  assert.equal(championshipAp?.release_date, "2026-11-29");
  assert.equal(championshipAp?.rankings.find((row) => row.team_slug === "indiana")?.rank, 10);
  // All 138 teams played once in Week 13; each record is ESPN's after that final.
  const evidenceRecords = Object.fromEntries(finalsPass.finals.flatMap((row: { teams: Array<{ slug: string; record: string }> }) =>
    row.teams.map((team) => [team.slug, team.record])));
  assert.equal(Object.keys(evidenceRecords).length, 138);
  const boardRecords = Object.fromEntries(board.teams.map((team) => [team.slug, team.record?.replace("–", "-")]));
  const followUp = verifiedRefresh?.team_records_review?.follow_up;
  const resultUpdate = verifiedRefresh?.team_records_review?.result_update;
  const latestRecords = { ...evidenceRecords, ...followUp?.records, ...resultUpdate?.records };
  for (const [slug, record] of Object.entries(latestRecords)) assert.equal(boardRecords[slug], record, slug);
  for (const [slug, record] of Object.entries({
    utah: "13-0", georgia: "12-1", "texas-tech": "11-2", "ohio-state": "8-4", michigan: "6-6", texas: "10-3",
    alabama: "9-3", auburn: "8-4", usc: "9-3", ucla: "10-3", iowa: "10-2", "ole-miss": "8-4",
    indiana: "11-2", "north-texas": "8-5", utsa: "11-2",
  })) assert.equal(boardRecords[slug], record, slug);
  assert.equal(board.sourceDates.records, verifiedRefresh?.team_records_review?.as_of);
  assert.deepEqual(board.partialRecordReview, {
    checkedAt: resultUpdate?.as_of ?? followUp?.as_of ?? latestEspnCheck,
    teams: Object.keys(resultUpdate?.records ?? followUp?.records ?? evidenceRecords),
  });
  assert.equal(board.sourceDates.previousResults, gameDaySnapshot(now, "12").sourceDates.results);
  const perDay: Record<string, number> = {};
  for (const g of board.games) perDay[easternDate(g.date)] = (perDay[easternDate(g.date)] ?? 0) + 1;
  assert.deepEqual(perDay, { "2026-11-24": 2, "2026-11-26": 1, "2026-11-27": 13, "2026-11-28": 53 });
  assert.equal(evidence.excluded_upcoming.length, 0);
  const marquee = boardWeeks.find((row) => row.week === 13)?.marquee_game_id;
  assert.equal(marquee, "2026-11-28-usc-at-ucla");
  assert.equal(byId.get(marquee ?? "")?.status, "final", "the marquee is a Week 13 final");
});

test("the scoreboard contract accepts omitted scheduled scores and rejects omitted final scores", () => {
  const archive = { results_verified_at: finalsPass.checkedAt };
  const partial = { ...archive, results_partial: true } as const;
  const final = { status: "final", homeScore: 0, awayScore: 7 };
  const incomplete = { status: "final", homeScore: 7 };
  const scheduled = { status: "scheduled" };
  assert.equal(reviewedWeekContractViolation(13, {}, [scheduled]), null);
  assert.equal(reviewedWeekContractViolation(13, partial, [final, scheduled]), null);
  assert.match(reviewedWeekContractViolation(13, archive, [incomplete]) ?? "", /unscored/);
  assert.match(reviewedWeekContractViolation(13, partial, [final, scheduled, incomplete]) ?? "", /invalid game/);
});

test("every Week 13 final keeps its reviewed kickoff and cites its NCAA contest", () => {
  // All 69 games are verified finals: no Week 13 fixture is left on the schedule.
  assert.equal(raw.scheduledGames.filter((row: { week: number }) => row.week === 13).length, 0);
  assert.deepEqual(evidence.kickoff_settlements, []);
  assert.deepEqual(evidence.kickoff_holds, []);
  const played = raw.playedGames.filter((row: { week: number }) => row.week === 13);
  assert.equal(played.length, 69);
  for (const row of played) {
    const reviewed = finalsPass.finals.find((final: { gameId: string }) => final.gameId === row.game_id);
    assert.ok(reviewed, row.game_id);
    assert.equal(row.kickoff_utc, reviewed.scheduledKickoff, row.game_id);
    assert.equal(row.meta.originally_scheduled_kickoff_utc, row.kickoff_utc, row.game_id);
    assert.equal(row.verified_at, finalsPass.checkedAt, row.game_id);
    assert.ok(row.meta.sources.some((url: string) => /ncaa\.com\/game\/\d+$/.test(url)), row.game_id + " cites its NCAA contest");
  }
});

test("both polls are the November 22 editions and the earlier editions are archived with their own dates", () => {
  const ap = pollTables.find((poll) => poll.poll === "ap"), coaches = pollTables.find((poll) => poll.poll === "coaches"), composite = pollTables.find((poll) => poll.poll === "composite");
  assert.equal(coaches?.release_date, "2026-11-22");
  assert.equal(evidence.ap_edition_status.published, true);
  assert.equal(evidence.ap_edition_status.release_date, "2026-11-22");
  assert.equal(ap?.release_date, "2026-11-22");
  assert.equal(composite?.release_date, "2026-11-22");
  const history = raw.poll_history.map((entry: { release_date: string; polls: Array<{ poll: string }> }) => [entry.release_date, entry.polls.map((poll) => poll.poll).join("+")]);
  assert.deepEqual(history.slice(-3), [["2026-11-08", "ap+coaches"], ["2026-11-15", "coaches"], ["2026-11-16", "ap"]]);
  assert.match(raw.pollsStatus, /AP and AFCA Coaches editions published November 22, 2026/);
  assert.equal(verifiedRefresh?.poll_notes?.as_of, "2026-11-22");
  // Pregame ranks on the Week 12 finals come from the poll that preceded them
  // (the November 16 AP edition), not the edition published after them.
  const ucla = evidence.finals.find((row: { game_id: string }) => row.game_id === "2026-11-21-ucla-at-michigan");
  assert.deepEqual(ucla.meta.pregame_ap_ranks, { michigan: null, ucla: 4 });
});

test("all 138 records reconcile; NCAA standings rows that lag are recorded, not trusted", () => {
  assert.equal(Object.keys(evidence.records).length, 138);
  assert.deepEqual(verifiedRefresh?.teamRecords, evidence.records);
  assert.equal(evidence.primaryRecords.length, 138);
  const lag = evidence.ncaa_standings_lag as Array<{ slug: string; ncaa_row: string[]; provider_overall: string; last_verified_overall: string; uncounted_finals: string[]; corroborated_by: string }>;
  assert.equal(evidence.primaryRecords.filter((row: { source_id: string }) => row.source_id === "ncaa-standings").length, 138 - lag.length);
  for (const row of lag) {
    assert.equal(`${row.ncaa_row[2]}-${row.ncaa_row[3]}`, row.last_verified_overall, `${row.slug} NCAA row is the last verified record`);
    assert.ok(row.uncounted_finals.length >= 1);
    const final = evidence.finals.find((g: { provider_id: string }) => g.provider_id === row.uncounted_finals[0]);
    assert.ok([final.home_slug, final.away_slug].includes(row.slug));
    const won = final.teams.find((t: { slug: string }) => t.slug === row.slug).points > final.teams.find((t: { slug: string }) => t.slug !== row.slug).points;
    const [w, l] = row.last_verified_overall.split("-").map(Number);
    assert.equal(row.provider_overall, won ? `${w + 1}-${l}` : `${w}-${l + 1}`, `${row.slug} last verified record plus the verified final`);
    assert.ok(row.corroborated_by.startsWith("standing-") || row.corroborated_by.startsWith("school-"));
  }
  assert.equal(raw.full_season_review.completed, 822);
  assert.equal(raw.playedGames.filter((row: { week: number }) => row.week < 13).length, 695);
  assert.equal(raw.excludedGames.length, 127);
});

test("the Week 12 finals story is generated from the verified finals and the pregame poll", () => {
  const story = verifiedRefresh?.storylines?.find((row) => row.id === "week12-verified-finals");
  assert.ok(story);
  assert.equal(story.week, 12);
  assert.equal(story.result_provider_ids?.length, 66);
  // Ranks are each final's own pregame (November 16) AP ranks.
  type Final = { game_id: string; teams: Array<{ slug: string; points: number }>; meta: { pregame_ap_ranks: Record<string, number | null> } };
  const ranked = new Map<string, number>();
  for (const row of evidence.finals as Final[]) for (const [slug, rank] of Object.entries(row.meta.pregame_ap_ranks)) if (rank != null) ranked.set(slug, rank);
  const losses = (evidence.finals as Final[]).filter((row) => {
    const [a, b] = row.teams; const loser = a.points > b.points ? b : a;
    return ranked.has(loser.slug);
  });
  // The denominator is the number of distinct AP-ranked teams that played.
  assert.equal(story.headline, `Week 12 finals: ${losses.length} of ${ranked.size} AP-ranked teams lost`);
  assert.ok(story.body.includes(`${ranked.size} AP teams played and ${losses.length} lost`));
  for (const row of losses) {
    const [a, b] = row.teams; const winner = a.points > b.points ? a : b, loser = winner === a ? b : a;
    assert.ok(story.body.includes(`${winner.points}–${loser.points} over No. ${ranked.get(loser.slug)} `), `${row.game_id} result line`);
  }
});


test("Week 14 archives ten championship finals separately from Week 13", () => {
  const board = gameDaySnapshot(Date.parse("2026-12-06T12:00:00Z"), "14");
  assert.equal(board.selectedWeek, 14);
  assert.equal(board.games.length, 10);
  const finals = board.games.filter(game => game.status === "final");
  assert.deepEqual(finals.map(game => [game.id, game.awayScore, game.homeScore, game.neutralSite]).sort(), [
    ["2026-12-04-jacksonville-state-at-liberty", 20, 17, false],
    ["2026-12-04-louisiana-tech-at-georgia-southern", 17, 41, false],
    ["2026-12-04-north-dakota-state-at-new-mexico", 27, 30, false],
    ["2026-12-04-san-diego-state-at-boise-state", 17, 28, false],
    ["2026-12-04-texas-tech-at-utah", 33, 34, true],
    ["2026-12-05-north-texas-at-utsa", 38, 39, false],
    ["2026-12-05-texas-at-georgia", 17, 34, true],
    ["2026-12-05-toledo-at-buffalo", 17, 16, true],
    ["2026-12-05-ucla-at-indiana", 21, 31, true],
    ["2026-12-05-wake-forest-at-miami-fl", 34, 31, true],
  ]);
  assert.equal(board.games.find(game => game.id === "2026-12-05-north-texas-at-utsa")?.statusDetail, "Final/OT");
  const metadata = boardWeeks.find(row => row.week === 14);
  assert.equal(reviewedWeekContractViolation(14, metadata, board.games), null);
  assert.equal(metadata?.results_partial, undefined);
  const records = new Map(board.teams.map(team => [team.slug, team.record]));
  assert.equal(records.get("utah"), "13–0");
  assert.equal(records.get("texas-tech"), "11–2");
  assert.equal(records.get("indiana"), "11–2");
  assert.equal(records.get("georgia"), "12–1");
  assert.equal(records.get("texas"), "10–3");
  assert.equal(records.get("ucla"), "10–3");
  assert.equal(records.get("north-texas"), "8–5");
  assert.equal(records.get("utsa"), "11–2");
  const resultsChecked = metadata?.results_verified_at;
  assert.ok(resultsChecked && Date.parse(resultsChecked) >= Date.parse("2026-12-06T05:06Z"));
  assert.ok(finals.every(game => getGame(game.id)?.provenance.verifiedAt === resultsChecked));
  const mountain = board.games.find(game => game.id === "2026-12-04-north-dakota-state-at-new-mexico");
  const bigTen = board.games.find(game => game.id === "2026-12-05-ucla-at-indiana");
  assert.deepEqual([mountain?.date, mountain?.broadcast, mountain?.venue, mountain?.neutralSite], ["2026-12-05T02:00Z", "FOX", "University Stadium", false]);
  assert.deepEqual([bigTen?.date, bigTen?.broadcast, bigTen?.venue, bigTen?.neutralSite], ["2026-12-06T01:00Z", "FOX", "Lucas Oil Stadium", true]);
  assert.deepEqual([bigTen?.awayTeamId, bigTen?.homeTeamId], ["ucla", "indiana"]);
  assert.equal(getGame("2026-12-05-indiana-at-ucla")?.homeTeamId, "indiana");
  assert.equal(getGame("2026-12-05-indiana-at-ucla")?.id, "2026-12-05-ucla-at-indiana");
  assert.equal(gameDaySnapshot(Date.parse("2026-12-02T00:00:00Z"), "13").games.length, 69);
});

test("a corrected designation moves the game to its corrected URL and retires the earlier one", () => {
  const correctedId = "2026-12-05-ucla-at-indiana";
  assert.equal(reviewedPublicGameId(correctedId, "401869534"), correctedId);
  assert.equal(reviewedPublicGameId(correctedId), correctedId);
  assert.equal(getGame(correctedId)?.id, correctedId);
  assert.equal(correctedGameId("2026-12-05-indiana-at-ucla"), correctedId);
  assert.equal(correctedGameId("constructor"), undefined);
  for (const [retired, corrected] of Object.entries(retiredGameIds)) {
    assert.equal(games.some(game => game.id === retired), false, `${retired} is still a published game ID`);
    assert.ok(games.some(game => game.id === corrected), `${corrected} is not a published game ID`);
  }
  assert.equal(reviewedPublicGameId("2026-12-05-texas-at-georgia", "401869533"), "2026-12-05-texas-at-georgia");
});

test("Week 14 publishes the November 29 Coaches ballot without changing archived polls or AP badges", () => {
  const at = Date.parse("2026-12-02T00:00:00Z");
  const current = gameDaySnapshot(at, "14").polls;
  const archived = gameDaySnapshot(at, "13").polls;
  const coaches = current.find((poll) => poll.poll === "coaches");
  assert.ok(coaches);
  assert.equal(coaches.release_date, "2026-11-29");
  assert.equal(coaches.rankings.length, 25);
  assert.equal(coaches.others.length, 14);
  assert.deepEqual(coaches.rankings.slice(4, 10).map((row) => row.team_slug),
    ["texas", "tennessee", "wake-forest", "texas-tech", "indiana", "byu"]);
  assert.deepEqual(coaches.rankings.slice(12, 14).map((row) => row.team_slug), ["alabama", "ucla"]);
  assert.equal(current.find((poll) => poll.poll === "ap")?.rankings[4]?.team_slug, "texas");
  assert.deepEqual(archived, pollTables.filter((poll) => poll.poll !== "composite"));
});
