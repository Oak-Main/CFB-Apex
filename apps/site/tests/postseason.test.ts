import assert from "node:assert/strict";
import test from "node:test";
import { games, teams } from "../lib/cfb-dataset.ts";
import { nextWindow, postseason, firstRound, playoff, resolveSchedule, sanJuan } from "../lib/watch-postseason.ts";
import { tickerGamesFor } from "../lib/homepage-data.ts";
import { type Candidate, replay, playBracket, selectField } from "../lib/playoff-model.ts";
import { firstRoundVenues } from "../lib/playoff-venues.ts";
import { selected2026, simulateLockedField } from "../lib/simulation.ts";

// Use the verified Friday edition as the fixed baseline for simulated
// Saturday transitions. Published Saturday starts and finals evolve.
const fridayIds = new Set(["boca-raton-bowl", "gasparilla-bowl", "cfp-byu"]);
const fridayResults = Object.fromEntries(postseason.flatMap((game) =>
	fridayIds.has(game.id) && game.result ? [[game.id, game.result]] : [],
));

test("coverage is complete, chronological and linked to real members", () => {
	assert.equal(postseason.length, 44);
	assert.equal(new Set(postseason.map((g) => g.id)).size, 44);
	assert.equal(playoff.length, 11);
	assert.equal(firstRound.length, 4);
	assert.equal(postseason.filter((g) => g.network.includes("TBS")).length, 5);
	const ids = new Set(teams.map((t) => t.slug));
	for (const [i, g] of postseason.entries()) {
		assert.ok(Date.parse(g.start) > (i ? Date.parse(postseason[i - 1].start) : 0));
		assert.ok(g.slugs.every((t) => ids.has(t)));
		assert.ok(g.network && g.players && g.venue);
	}
	const scheduled = resolveSchedule(fridayResults);
	assert.equal(nextWindow(Date.parse("2026-12-19T08:00Z"), scheduled)?.id, "cfp-tennessee");
	assert.equal(nextWindow(Date.parse("2026-12-19T17:01Z"), scheduled)?.id, "cfp-tennessee");
	assert.equal(nextWindow(Date.parse("2026-12-19T20:31Z"), scheduled)?.id, "cfp-tennessee");
	for (const [id, score] of [["boca-raton-bowl", "UConn 42, Florida Atlantic 17"], ["gasparilla-bowl", "Alabama 37, Cincinnati 27"], ["cfp-byu", "BYU 31, Indiana 21"], ["cfp-tennessee", "Iowa 25, Tennessee 24"], ["cfp-texas", "Texas 44, Boise State 18"], ["cfp-miami-fl", "Miami 35, Texas Tech 33 (2OT)"]]) {
		assert.equal(postseason.find((game) => game.id === id)?.result?.score, score);
	}
	assert.deepEqual(postseason.find((game) => game.id === "peach-bowl")?.slugs, ["georgia", "byu"]);
	assert.equal(postseason.find((game) => game.id === "peach-bowl")?.players, "Georgia vs BYU");
	assert.deepEqual(postseason.find((game) => game.id === "cotton-bowl")?.slugs, ["notre-dame", "iowa"]);
	assert.equal(postseason.find((game) => game.id === "cotton-bowl")?.players, "Notre Dame vs Iowa");
	assert.deepEqual(postseason.find((game) => game.id === "rose-bowl")?.slugs, ["wake-forest", "texas"]);
	assert.equal(postseason.find((game) => game.id === "rose-bowl")?.players, "Wake Forest vs Texas");
	assert.deepEqual(postseason.find((game) => game.id === "fiesta-bowl")?.slugs, ["utah", "miami-fl"]);
	assert.equal(postseason.find((game) => game.id === "fiesta-bowl")?.players, "Utah vs Miami");
	// Replay the pre-Monday edition without later finals.
	const preMonday = resolveSchedule(Object.fromEntries(postseason.flatMap(g => g.result && Date.parse(g.start) < Date.parse("2026-12-21T00:00Z") ? [[g.id, g.result]] : [])));
	assert.equal(nextWindow(Date.parse("2026-12-20T05:10Z"), preMonday)?.id, "myrtle-beach-bowl");
	assert.equal(nextWindow(Date.parse("2026-12-23T05:30Z"))?.id, "new-orleans-bowl");
	assert.equal(postseason.find(g => g.id === "myrtle-beach-bowl")?.result?.score, "App State 45, Middle Tennessee 10");
	assert.equal(postseason.find(g => g.id === "famous-idaho-potato-bowl")?.result?.score, "Texas State 65, Western Michigan 17");
	assert.equal(postseason.find(g => g.id === "puerto-rico-bowl")?.result?.score, "Miami (Ohio) 28, Delaware 9");
	assert.equal(postseason.find(g => g.id === "cure-bowl")?.result?.score, "Georgia Southern 21, Toledo 13");
	assert.equal(postseason.find(g => g.id === "independence-bowl")?.result?.score, "Washington 41, Arizona State 23");
	assert.deepEqual(postseason.filter(g => g.start.startsWith("2026-12-22")).map(g => [g.id, g.start, g.network]), [
		["puerto-rico-bowl", "2026-12-22T13:30:00-05:00", "ESPN"],
		["cure-bowl", "2026-12-22T17:00:00-05:00", "ESPN"],
		["independence-bowl", "2026-12-22T20:30:00-05:00", "ESPN"],
	]);
	assert.equal(nextWindow(Date.parse("2027-01-26T02:00Z")), undefined);
	const result = {
		winner: "Texas",
		slug: "texas",
		score: "Texas 17, Boise State 10",
		source: "https://example.org/fixture",
	};
	assert.equal(
		resolveSchedule({ "cfp-texas": result }).find((g) => g.id === "rose-bowl")?.players,
		"Wake Forest vs Texas",
	);
	assert.throws(() => resolveSchedule({ "cfp-byu": result }));
	assert.throws(() => resolveSchedule({ "rose-bowl": result }));
});

test("the first-round feature advances only after a fixture-specific reviewed kickoff or final", () => {
	const results = fridayResults;
	const sources = firstRound.map((game) => game.gameCenter);
	assert.deepEqual(sources, [51, 52, 53, 54].map((id) => "https://collegefootballplayoff.com/game-center/" + id));
	const iowaReviewed = { checkedAt: "2026-12-19T17:05:00Z", source: sources[1]! };
	const texasReviewed = { checkedAt: "2026-12-19T20:35:00Z", source: sources[2]! };
	const miamiReviewed = { checkedAt: "2026-12-20T00:35:00Z", source: sources[3]! };
	const schedule = resolveSchedule(results, {
		"cfp-tennessee": iowaReviewed,
		"cfp-texas": texasReviewed,
		"cfp-miami-fl": miamiReviewed,
	});
	assert.equal(nextWindow(Date.parse("2026-12-19T17:04Z"), schedule)?.id, "cfp-tennessee");
	assert.equal(nextWindow(Date.parse("2026-12-19T17:05Z"), schedule)?.id, "cfp-texas");
	assert.equal(nextWindow(Date.parse("2026-12-19T20:34Z"), schedule)?.id, "cfp-texas");
	assert.equal(nextWindow(Date.parse("2026-12-19T20:35Z"), schedule)?.id, "cfp-miami-fl");
	assert.equal(nextWindow(Date.parse("2026-12-20T00:34Z"), schedule)?.id, "cfp-miami-fl");
	assert.equal(nextWindow(Date.parse("2026-12-20T00:35Z"), schedule)?.id, "myrtle-beach-bowl");
	const scheduled = resolveSchedule(results);
	assert.equal(nextWindow(Date.parse("2026-12-20T07:59Z"), scheduled)?.id, "cfp-tennessee");
	assert.equal(nextWindow(Date.parse("2026-12-20T08:00Z"), scheduled)?.id, "myrtle-beach-bowl");
	const reviewedFinal = resolveSchedule({
		...results,
		"cfp-tennessee": { winner: "Iowa", slug: "iowa", score: "Iowa 24, Tennessee 17", source: sources[1]! },
	});
	assert.equal(nextWindow(Date.parse("2026-12-19T20:00Z"), reviewedFinal)?.id, "cfp-texas");
	assert.throws(() => resolveSchedule(results, { "cfp-tennessee": texasReviewed }));
	const officialHost = { checkedAt: "2026-12-19T17:13:00.844Z", source: "https://utsports.com/game-center/30512" };
	assert.equal(nextWindow(Date.parse(officialHost.checkedAt), resolveSchedule(results, { "cfp-tennessee": officialHost }))?.id, "cfp-texas");
	assert.throws(() => resolveSchedule(results, { "cfp-texas": officialHost }));
	assert.deepEqual(postseason.find((game) => game.id === "cfp-tennessee")?.kickoffReview, officialHost);
	const texasHost = { checkedAt: "2026-12-19T20:41:33.768Z", source: "https://texaslonghorns.com/game-center/24055" };
	assert.equal(nextWindow(Date.parse(texasHost.checkedAt), resolveSchedule(results, { "cfp-tennessee": officialHost, "cfp-texas": texasHost }))?.id, "cfp-miami-fl");
	assert.throws(() => resolveSchedule(results, { "cfp-miami-fl": texasHost }));
	assert.deepEqual(postseason.find((game) => game.id === "cfp-texas")?.kickoffReview, texasHost);
	const miamiTeam = { checkedAt: "2026-12-20T00:42:29.458Z", source: "https://texastech.com/game-center/22124?path=football" };
	const reviewedStarts = resolveSchedule(results, { "cfp-tennessee": officialHost, "cfp-texas": texasHost, "cfp-miami-fl": miamiTeam });
	assert.equal(nextWindow(Date.parse(miamiTeam.checkedAt) - 1, reviewedStarts)?.id, "cfp-miami-fl");
	assert.equal(nextWindow(Date.parse(miamiTeam.checkedAt), reviewedStarts)?.id, "myrtle-beach-bowl");
	assert.throws(() => resolveSchedule(results, { "cfp-texas": miamiTeam }));
	assert.deepEqual(postseason.find((game) => game.id === "cfp-miami-fl")?.kickoffReview, miamiTeam);
});

test("host directory and guide labels include the visible date and both kickoff times", () => {
	assert.deepEqual(firstRoundVenues.map((game) => game.kickoff), [
		"Fri, Dec 18 · 8:00 PM ET / 5:00 PM PT",
		"Sat, Dec 19 · 12:00 PM ET / 9:00 AM PT",
		"Sat, Dec 19 · 3:30 PM ET / 12:30 PM PT",
		"Sat, Dec 19 · 7:30 PM ET / 4:30 PM PT",
	]);
});

test("qualification requires four champions and the highest eligible G6 program, with at-large order preserved", () => {
	const ballot: Candidate[] = Array.from({ length: 30 }, (_, i) => ({
		id: "t" + i,
		rank: i + 1,
		conference: ["ACC", "Big Ten", "Big 12", "SEC"][i] ?? "Independent",
		eligible: true,
		qualifyingGames: 10,
		champion: i < 4,
	}));
	ballot[27].conference = "MAC";
	ballot[28].conference = "Sun Belt";
	ballot[4].eligible = false;
	for (const year of [2026, 2027] as const) {
		const field = selectField(year, ballot);
		assert.equal(field.length, year === 2026 ? 12 : 24);
		assert.equal(field.at(-1), "t27");
		assert.ok(!field.includes("t4"));
	}
	assert.throws(() => selectField(2026, ballot.slice(1)));
	ballot[0].qualifyingGames = 9;
	assert.throws(() => selectField(2027, ballot));
	ballot[0].waiver = true;
	assert.equal(selectField(2027, ballot).length, 24);
});

test("all 65,536 campus outcomes produce eight distinct quarterfinalists in the published positions", () => {
	const field = Array.from({ length: 24 }, (_, i) => String(i + 1));
	const hosts = [1, 8, 5, 4, 6, 3, 7, 2];
	for (let mask = 0; mask < 65536; mask++) {
		const q = new Set<string>();
		playBracket(field, (a, b, campus, i) => {
			if (i < 8 && (+a !== 17 - hosts[i] || +b !== 16 + hosts[i])) throw Error("round one");
			if (i >= 8 && i < 16 && (+a !== hosts[i - 8] || ![17 - Number(a), 16 + Number(a)].includes(+b)))
				throw Error("round two");
			if (campus !== i < 16) throw Error("venue");
			if (i >= 16 && i < 20) {
				q.add(a);
				q.add(b);
			}
			return mask & (1 << i) ? b : a;
		});
		assert.equal(q.size, 8);
	}
	const forecast = simulateLockedField(
		"fixture",
		field,
		new Map(field.map((id) => [id, 1500])),
		new Map([[0, "17"]]),
		1000,
	);
	assert.equal(forecast.results.filter((r) => r.bye).length, 8);
	assert.equal(forecast.results.find((r) => r.teamId === "16")?.title, 0);
});

test("the confirmed field follows the official first round and next opponent", () => {
	const gamesPlayed: string[][] = [];
	playBracket(selected2026, (a, b) => {
		gamesPlayed.push([a, b]);
		return a;
	});
	assert.equal(gamesPlayed.length, 11);
	for (const [i, [host, visitor]] of gamesPlayed.slice(0, 4).entries()) {
		const event = firstRound.find((g) => g.slugs[1] === host)!;
		assert.equal(event.slugs[0], visitor);
		assert.equal(playoff.find((g) => g.id === event.next)?.slugs[0], gamesPlayed[i + 4][0]);
	}
});
test("a time cutoff excludes future outcomes and no unranked schedule proxy is used", () => {
	const ids = teams.map((t) => t.id);
	const cutoff = Date.parse("2026-11-01");
	const r = replay(ids, games, cutoff);
	assert.ok(r.samples.length > 100 && r.samples.every((row) => row.day < "2026-11-01"));
	assert.deepEqual(
		replay(
			ids,
			games.filter((g) => Date.parse(g.date) < cutoff),
			cutoff,
		),
		r,
	);
});


test("current ticker uses all reviewed December bowl and CFP finals, newest first", () => {
	const expected = [
		["independence-bowl", 23, 41, "/watch#independence-bowl"],
		["cure-bowl", 13, 21, "/watch#cure-bowl"],
		["puerto-rico-bowl", 9, 28, "/watch#puerto-rico-bowl"],
		["famous-idaho-potato-bowl", 17, 65, "/watch#famous-idaho-potato-bowl"],
		["myrtle-beach-bowl", 45, 10, "/watch#myrtle-beach-bowl"],
		["cfp-miami-fl", 33, 35, "/watch#cfp-miami-fl"],
		["cfp-texas", 18, 44, "/watch#cfp-texas"],
		["cfp-tennessee", 25, 24, "/watch#cfp-tennessee"],
		["cfp-byu", 21, 31, "/watch#cfp-byu"],
		["gasparilla-bowl", 27, 37, "/watch#gasparilla-bowl"],
		["boca-raton-bowl", 42, 17, "/watch#boca-raton-bowl"],
		["san-juan-bowl", 7, 38, "/watch#san-juan-bowl"],
		["frisco-football-classic", 35, 44, "/watch#frisco-football-classic"],
		["salute-to-veterans-bowl", 23, 29, "/watch#salute-to-veterans-bowl"],
		["2026-12-12-celebration-bowl", 51, 34, "/games/2026-12-12-celebration-bowl"],
	];
	const reviewed = tickerGamesFor(undefined).filter(game => game.href);
	assert.deepEqual(reviewed.map(game => [game.id, game.awayScore, game.homeScore, game.href]), expected);
	assert.ok(reviewed.every(game => game.status === "final"));
	assert.deepEqual(reviewed.map(game => game.date), reviewed.map(game => game.date).sort().reverse());
	assert.equal(reviewed[5].statusDetail, "final · 2OT");
	assert.deepEqual(reviewed.at(-1)?.teamLabels, ["Prairie View A&M", "South Carolina State"]);
	assert.equal(sanJuan.result, "Fresno State 38, South Alabama 7");
	assert.match(sanJuan.source, /401932016/);
	assert.match(sanJuan.secondarySource, /ncaa\.com\/scoreboard\/football\/fbs\/2026\/16/);
	assert.ok(!tickerGamesFor(14).some(game => game.href));
	assert.ok(!games.some(game => game.id === "san-juan-bowl"));
});
