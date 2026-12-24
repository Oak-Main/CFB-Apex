import assert from "node:assert/strict";
import test from "node:test";
import { conferenceStandings, recordsReviewedAt, teams } from "../lib/cfb-dataset.ts";
import { portalWindowStatus } from "../lib/portal-window.ts";
import { noPublishedFinals } from "../lib/postseason-finals.ts";
import { currentPlayoffRound, finalPoints, postseasonFinals, recordWithPostseason, showsPostseason } from "../lib/season-state.ts";
import { scheduleWith } from "../lib/watch-postseason.ts";
import { december6Ap } from "../lib/week14-ap.ts";

const schedule = scheduleWith(noPublishedFinals.finals);
const finals = postseasonFinals(schedule);
const at = (iso: string, explicit = false) => ({ week: 15, explicit, serverNow: Date.parse(iso) });

test("pages follow the postseason after December 13 unless a week is asked for", () => {
	assert.equal(showsPostseason(at("2026-12-13T13:59:59Z")), false);
	for (const now of ["2026-12-13T14:00:00Z", "2026-12-24T18:00:00Z", "2027-01-01T20:00:00Z", "2027-01-26T18:00:00Z"]) {
		assert.equal(showsPostseason(at(now)), true, now);
		assert.equal(showsPostseason(at(now, true)), false, now);
	}
	assert.equal(showsPostseason(undefined), false);
});

test("team ranks are the December 6 AP poll", () => {
	const ranked = teams.filter((team) => team.rank).map((team) => [team.slug, team.rank]);
	assert.equal(ranked.length, 25);
	for (const row of december6Ap.rankings) assert.equal(teams.find((team) => team.slug === row.team_slug)?.rank, row.rank, row.team_slug);
});

test("every postseason final is read, and records add the games played since the last review", () => {
	assert.equal(finals.length, new Set(finals.map((game) => game.id)).size);
	for (const row of schedule) if (row.result && row.slugs.length === 2) assert.ok(finals.some((game) => game.id === row.id), row.id);
	assert.deepEqual(finalPoints("BYU 31, Indiana 21 (OT)"), { winner: 31, loser: 21, note: "OT" });
	assert.equal(finalPoints("Pending"), null);
	const record = (slug: string) => recordWithPostseason(teams.find((team) => team.slug === slug)?.record ?? "", slug, finals, recordsReviewedAt);
	// Checked against FOX Sports on December 24, 2026.
	for (const [slug, expected] of Object.entries({
		"boise-state": "11–3", "texas-state": "8–5", "miami-fl": "12–2", texas: "11–3", tennessee: "10–3", alabama: "10–3",
		iowa: "11–2", indiana: "11–3", washington: "9–4", "texas-tech": "11–3", byu: "11–2", toledo: "11–3", florida: "8–4",
	})) assert.equal(record(slug), expected, slug);
});

test("the playoff round moves on only when every game in it is final", () => {
	assert.deepEqual([...new Set(currentPlayoffRound(schedule).map((row) => row.round))], ["Q"]);
	const played = (rounds: string) => schedule.map((row) => rounds.includes(row.round) ? { ...row, result: { slug: row.slugs[0], score: "A 2, B 1", source: "" } } : row);
	assert.equal(currentPlayoffRound(played("RQ") as typeof schedule)[0].round, "S");
	assert.equal(currentPlayoffRound(played("RQSF") as typeof schedule)[0].round, "F");
});

test("conference standings balance and include the last regular-season week", () => {
	for (const conference of conferenceStandings) {
		const total = (key: "w" | "l") => conference.rows.reduce((sum, row) => sum + Number(row[key]), 0);
		assert.equal(total("w"), total("l"), conference.slug);
	}
	const row = (slug: string) => conferenceStandings.flatMap((conference) => conference.rows).find((entry) => entry.team_slug === slug);
	assert.deepEqual([row("miami-fl")?.w, row("miami-fl")?.l], ["9", "0"]);
	assert.deepEqual([row("clemson")?.w, row("clemson")?.l], ["5", "3"]);
	assert.deepEqual([row("boise-state")?.w, row("boise-state")?.l], ["6", "1"]);
});

test("the transfer window countdown uses Eastern calendar days", () => {
	for (const [now, expected] of [
		["2026-12-24T18:00:00Z", "Opens in 11 days"],
		["2027-01-04T04:59:00Z", "Opens tomorrow"],
		["2027-01-04T05:00:00Z", "Open now · closes January 13"],
		["2027-01-13T18:00:00Z", "Last day · closes today"],
		["2027-01-14T05:00:00Z", "Closed January 13, 2027"],
	]) assert.equal(portalWindowStatus(Date.parse(now)), expected, now);
});
