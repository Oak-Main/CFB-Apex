/**
 * Reviewed postseason finals published from the repository after a release.
 *
 * `data/postseason-finals.json` on `main` carries finals confirmed after the
 * deployed build. The Worker rereads that file, so a merged pull request is the
 * editorial review and no release is needed. Team names, bracket paths and the
 * finals compiled into the build stay in `watch-postseason.ts`; the file can
 * only add a score to a known event, and never replaces a compiled final.
 */
import { scheduleWith, type EventRow, type ReviewedFinal } from "./watch-postseason.ts";

export const FINALS_SCHEMA = "cfb-apex-postseason-finals/v1";
/** No football game finishes sooner after its scheduled kickoff. */
const MIN_GAME_MS = 2 * 60 * 60_000;
const MAX_SCORE = 200;

export interface PublishedFinals {
	/** Pacific calendar day the file was last reviewed; null when it adds nothing. */
	updatedOn: string | null;
	finals: Record<string, ReviewedFinal>;
}
export const noPublishedFinals: PublishedFinals = { updatedOn: null, finals: {} };

const pacificDay = new Intl.DateTimeFormat("en-CA", {
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	timeZone: "America/Los_Angeles",
});
const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

function httpsUrl(value: unknown): URL | null {
	if (typeof value !== "string") return null;
	try {
		const url = new URL(value);
		return url.protocol === "https:" && !url.username && !url.password ? url : null;
	} catch {
		return null;
	}
}

/** Converts one file row, or returns the reason it cannot be published. */
function readFinal(game: EventRow, row: unknown, now: number): ReviewedFinal | string {
	if (!isRecord(row)) return "is not an object";
	if (now < Date.parse(game.start) + MIN_GAME_MS) return "cannot be final yet";
	const names = game.players.split(/ vs | at /);
	if (game.slugs.length !== 2 || names.length !== 2) return "has undecided teams";
	const { score, overtime, sources } = row;
	if (!isRecord(score) || Object.keys(score).length !== 2 || !game.slugs.every((slug) => Object.hasOwn(score, slug)))
		return `needs one score each for ${game.slugs.join(" and ")}`;
	const points = game.slugs.map((slug) => score[slug]);
	if (!points.every((value): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_SCORE))
		return "has an invalid score";
	if (points[0] === points[1]) return "is tied";
	if (overtime !== undefined && !(typeof overtime === "string" && /^\d?OT$/.test(overtime)))
		return "has an invalid overtime label";
	const links = Array.isArray(sources) ? sources.map(httpsUrl) : [];
	if (links.some((link) => link === null) || new Set(links.map((link) => link?.hostname.replace(/^www\./, ""))).size < 2)
		return "needs https sources on two different sites";
	const win = points[0] > points[1] ? 0 : 1;
	const lose = 1 - win;
	return {
		winner: names[win],
		slug: game.slugs[win],
		score: `${names[win]} ${points[win]}, ${names[lose]} ${points[lose]}${overtime ? ` (${overtime})` : ""}`,
		source: links[0]!.href,
	};
}

/**
 * Validates the published file against the compiled schedule. A bad row is
 * skipped and reported in `problems`, so it cannot hide the finals beside it.
 */
export function readPublishedFinals(
	input: unknown,
	now: number,
	compiled?: Record<string, ReviewedFinal>,
): PublishedFinals & { problems: string[] } {
	if (!isRecord(input) || input.schema !== FINALS_SCHEMA || !isRecord(input.finals))
		return { ...noPublishedFinals, problems: ["The file does not match " + FINALS_SCHEMA] };
	const rows = input.finals;
	const events = scheduleWith({}, compiled);
	const problems = Object.keys(rows)
		.filter((id) => !events.some((game) => game.id === id))
		.map((id) => `${id} is not a scheduled event`);
	const finals: Record<string, ReviewedFinal> = {};
	// Chronological, so quarterfinals in the file can name a semifinal's teams.
	for (const { id } of events) {
		if (!Object.hasOwn(rows, id)) continue;
		const game = scheduleWith(finals, compiled).find((candidate) => candidate.id === id)!;
		const result = readFinal(game, rows[id], now);
		if (typeof result === "string") problems.push(`${id} ${result}`);
		// A compiled final wins. A released row may stay in the file if it agrees.
		else if (!game.result) finals[id] = result;
		else if (game.result.score !== result.score) problems.push(`${id} disagrees with the released final`);
	}
	const { updatedOn } = input;
	const validDay = typeof updatedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(updatedOn)
		&& Number.isFinite(Date.parse(updatedOn)) && updatedOn <= pacificDay.format(now);
	if (!validDay) problems.push("updatedOn is not a past or current YYYY-MM-DD date");
	return { finals, updatedOn: validDay && Object.keys(finals).length > 0 ? updatedOn : null, problems };
}
