import { recentBowls, sanJuan, type EventRow } from "./watch-postseason.ts";
import type { BoardWeekSelection } from "./week-cutover.ts";

/** Sunday 6 AM Pacific after the last regular-season game, the same cutover each board week uses. */
export const POSTSEASON_CUTOVER = "2026-12-13T14:00:00Z";

export const regularSeasonOver = (selection: Pick<BoardWeekSelection, "serverNow"> | undefined): boolean =>
	selection != null && selection.serverNow >= Date.parse(POSTSEASON_CUTOVER);

/** Pages follow the postseason once the regular season ends, unless `?week=` asks for an archive. */
export const showsPostseason = (selection: BoardWeekSelection | undefined): boolean =>
	regularSeasonOver(selection) && !selection?.explicit;

export interface PostseasonGame {
	id: string;
	name: string;
	start: string;
	/** The home side of a campus game is second. */
	slugs: readonly string[];
	winnerSlug: string;
	/** Points in `slugs` order. */
	points: readonly [number, number];
	note: string | null;
}

/** Reviewed finals name the winner first: "BYU 31, Indiana 21 (OT)". */
export function finalPoints(score: string): { winner: number; loser: number; note: string | null } | null {
	const match = /^.+? (\d+), .+? (\d+)(?: \(([^()]+)\))?$/.exec(score);
	if (!match || Number(match[1]) <= Number(match[2])) return null;
	return { winner: Number(match[1]), loser: Number(match[2]), note: match[3] ?? null };
}

/** Every reviewed final between two FBS teams, newest first. */
export function postseasonFinals(schedule: readonly EventRow[]): PostseasonGame[] {
	const rows = [
		...recentBowls.map((row) => ({ ...row, start: row.utc as string })),
		sanJuan,
		...schedule.flatMap((row) => row.result
			? [{ id: row.id, name: row.name, start: row.start, slugs: row.slugs, winnerSlug: row.result.slug, result: row.result.score }]
			: []),
	];
	return rows.flatMap((row): PostseasonGame[] => {
		const score = finalPoints(row.result);
		if (!score || row.slugs.length !== 2) return [];
		const firstWon = row.slugs[0] === row.winnerSlug;
		return [{
			id: row.id, name: row.name, start: row.start, slugs: row.slugs, winnerSlug: row.winnerSlug,
			points: firstWon ? [score.winner, score.loser] : [score.loser, score.winner], note: score.note,
		}];
	}).sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
}

/** Adds reviewed bowl and playoff finals played after `reviewedAt` to a "10–3" record. */
export function recordWithPostseason(record: string, slug: string, finals: readonly PostseasonGame[], reviewedAt: string | null): string {
	const base = /^(\d+)–(\d+)$/.exec(record);
	if (!base || !reviewedAt) return record;
	let [wins, losses] = [Number(base[1]), Number(base[2])];
	for (const game of finals) {
		if (!game.slugs.includes(slug) || Date.parse(game.start) <= Date.parse(reviewedAt)) continue;
		if (game.winnerSlug === slug) wins += 1;
		else losses += 1;
	}
	return `${wins}–${losses}`;
}

/** The earliest playoff round with a game left, or the final once every game is over. */
export function currentPlayoffRound(schedule: readonly EventRow[]): EventRow[] {
	for (const round of ["R", "Q", "S", "F"]) {
		const rows = schedule.filter((row) => row.round === round);
		if (round === "F" || rows.some((row) => !row.result)) return rows;
	}
	return [];
}
