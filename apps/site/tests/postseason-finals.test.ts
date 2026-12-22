import assert from "node:assert/strict";
import test from "node:test";
import { tickerGamesFor } from "../lib/homepage-data.ts";
import { FINALS_SCHEMA, readPublishedFinals } from "../lib/postseason-finals.ts";
import { createFinalsLoader, FINALS_URL } from "../lib/published-finals.ts";
import { latestReview, nextWindow, postseason, scheduleWith, watchUpdatedOn } from "../lib/watch-postseason.ts";

// A fixed baseline, so finals compiled into later releases do not move these tests.
const compiled = Object.fromEntries(postseason.flatMap((game) =>
	game.result && Date.parse(game.start) < Date.parse("2026-12-22T00:00Z") ? [[game.id, game.result]] : [],
));
const now = Date.parse("2027-01-16T12:00Z");
const sources = ["https://www.espn.com/a", "https://apnews.com/b"];
const file = (finals: unknown, updatedOn: unknown = "2026-12-23") => ({ schema: FINALS_SCHEMA, updatedOn, finals });
const read = (finals: unknown, at = now) => readPublishedFinals(file(finals), at, compiled);
const miami = { score: { delaware: 20, "miami-oh": 31 }, sources };

test("a published final takes its names from the schedule and feeds the board and ticker", () => {
	const { finals, updatedOn, problems } = read({ "puerto-rico-bowl": miami });
	assert.deepEqual(problems, []);
	assert.equal(updatedOn, "2026-12-23");
	assert.deepEqual(finals["puerto-rico-bowl"], {
		winner: "Miami (Ohio)", slug: "miami-oh", score: "Miami (Ohio) 31, Delaware 20", source: sources[0],
	});
	const schedule = scheduleWith(finals, compiled);
	const card = tickerGamesFor(undefined, schedule)[0];
	assert.deepEqual([card.id, card.awayScore, card.homeScore, card.teamLabels], ["puerto-rico-bowl", 20, 31, ["Delaware", "Miami (Ohio)"]]);
	assert.equal(nextWindow(Date.parse("2026-12-22T16:00Z"), schedule)?.id, "cure-bowl");
	assert.equal(latestReview("2099-01-01"), "2099-01-01");
	assert.equal(latestReview("2026-12-01"), watchUpdatedOn);
	assert.equal(latestReview(null), watchUpdatedOn);
});

test("published playoff finals fill the next round, including overtime", () => {
	const { finals, problems } = read({
		"sugar-bowl": { score: { iowa: 21, utah: 28 }, sources },
		"cotton-bowl": { score: { "notre-dame": 17, iowa: 20 }, overtime: "OT", sources },
		"fiesta-bowl": { score: { utah: 30, "miami-fl": 24 }, sources },
	});
	assert.deepEqual(problems, []);
	assert.equal(finals["cotton-bowl"].score, "Iowa 20, Notre Dame 17 (OT)");
	assert.equal(finals["sugar-bowl"].score, "Utah 28, Iowa 21");
	assert.equal(scheduleWith(finals, compiled).find((game) => game.id === "cfp-championship")?.players, "Orange Bowl winner vs Utah");
});

test("an invalid row is reported and skipped without hiding valid rows", () => {
	const bad: [string, unknown][] = [
		["cure-bowl", null],
		["cure-bowl", { score: { toledo: 10 }, sources }],
		["cure-bowl", { score: { toledo: 10, duke: 7 }, sources }],
		["cure-bowl", { score: { toledo: 10, "georgia-southern": 10 }, sources }],
		["cure-bowl", { score: { toledo: "10", "georgia-southern": 7 }, sources }],
		["cure-bowl", { score: { toledo: -1, "georgia-southern": 7 }, sources }],
		["cure-bowl", { score: { toledo: 10, "georgia-southern": 7 }, sources: ["https://espn.com/a", "https://www.espn.com/b"] }],
		["cure-bowl", { score: { toledo: 10, "georgia-southern": 7 }, sources: [...sources, "javascript:alert(1)"] }],
		["cure-bowl", { score: { toledo: 10, "georgia-southern": 7 }, sources, overtime: "<b>" }],
		["unknown-bowl", miami],
		["constructor", miami],
		["orange-bowl", { score: { georgia: 10, texas: 7 }, sources }],
		["boca-raton-bowl", { score: { uconn: 41, "florida-atlantic": 17 }, sources }],
	];
	for (const [id, row] of bad) {
		const result = read({ [id]: row, "puerto-rico-bowl": miami });
		assert.equal(result.problems.length, 1, id + JSON.stringify(row));
		assert.deepEqual(Object.keys(result.finals), ["puerto-rico-bowl"]);
	}
	// A released row that agrees may stay in the file, and is not added twice.
	const released = read({ "boca-raton-bowl": { score: { uconn: 42, "florida-atlantic": 17 }, sources } });
	assert.deepEqual([released.problems, released.finals, released.updatedOn], [[], {}, null]);
});

test("no score is published before a game can be over, and dates are not in the future", () => {
	const kickoff = Date.parse("2026-12-22T18:30Z");
	const early = readPublishedFinals(file({ "puerto-rico-bowl": miami }, "2026-12-22"), kickoff + 60 * 60_000, compiled);
	assert.deepEqual(early.finals, {});
	assert.match(early.problems[0], /cannot be final yet/);
	const tomorrow = readPublishedFinals(file({ "puerto-rico-bowl": miami }), kickoff + 4 * 60 * 60_000, compiled);
	assert.equal(tomorrow.updatedOn, null);
	assert.equal(tomorrow.problems.length, 1);
	for (const input of [null, [], {}, { ...file({}), schema: "other" }, file([])])
		assert.ok(readPublishedFinals(input, now, compiled).problems.length > 0);
});

test("the loader caches, keeps the last good copy on failure, and honours a withdrawal", async () => {
	const pending = postseason.findLast((game) => game.round === "bowl")!;
	const row = { score: { [pending.slugs[0]]: 3, [pending.slugs[1]]: 0 }, sources };
	const good = JSON.stringify(file({ [pending.id]: row }));
	let clock = now;
	let calls = 0;
	let reply: () => Response | Promise<Response> = () => new Response("down", { status: 503 });
	const load = createFinalsLoader(async (url) => {
		calls += 1;
		assert.equal(url, FINALS_URL);
		return reply();
	}, () => clock);
	const ids = async () => Object.keys((await load()).finals);
	const expected = pending.result ? [] : [pending.id];

	assert.deepEqual(await ids(), []);
	await load();
	assert.equal(calls, 1, "a failure is not retried on every request");
	clock += 31_000;
	reply = () => new Response(good);
	assert.deepEqual(await ids(), expected);
	await load();
	assert.equal(calls, 2);
	for (const fault of [
		() => new Response("gone", { status: 404 }),
		() => new Response("{not json"),
		() => new Response(" ".repeat(70_000) + good),
		() => new Response(JSON.stringify(file({ "unknown-bowl": row }))),
		() => Promise.reject(new DOMException("slow", "TimeoutError")),
	]) {
		clock += 121_000;
		reply = fault;
		assert.deepEqual(await ids(), expected);
	}
	clock += 121_000;
	reply = () => new Response(JSON.stringify(file({})));
	assert.deepEqual(await ids(), []);
});
