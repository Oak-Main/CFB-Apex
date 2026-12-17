import { playBracket, probability, replay } from "./playoff-model.ts";
import { firstRound, playoff } from "./watch-postseason.ts";
import { games, teams } from "./cfb-dataset.ts";
import type { SimulationResult } from "./types";

export type ForcedOutcomes = Record<string, string>;

export function normalizeForcedOutcomes(input: ForcedOutcomes): ForcedOutcomes {
	return Object.fromEntries(
		Object.entries(input).filter(([gameId, winnerId]) => {
			const game = firstRound.find((candidate) => candidate.id === gameId);
			return game && game.slugs.includes(winnerId) && !game.result;
		}),
	);
}

function hashToUnit(input: string) {
	let hash = 2166136261;
	for (let index = 0; index < input.length; index += 1) {
		hash ^= input.charCodeAt(index);
		hash = Math.imul(hash, 16777619);
	}
	return (hash >>> 0) / 4294967296;
}

function wilsonHalfWidth(successes: number, total: number) {
	if (total === 0) return 1;
	const z = 1.96;
	const proportion = successes / total;
	const denominator = 1 + (z * z) / total;
	return (
		(z * Math.sqrt((proportion * (1 - proportion)) / total + (z * z) / (4 * total * total))) / denominator
	);
}

// The field stays locked after Selection Day. Played games override hypotheticals.
export const selected2026 = [
	"georgia",
	"utah",
	"notre-dame",
	"wake-forest",
	"texas",
	"tennessee",
	"miami-fl",
	"byu",
	"indiana",
	"texas-tech",
	"iowa",
	"boise-state",
];

export function simulateLockedField(
	seed: string,
	field: string[],
	ratings: Map<string, number>,
	outcomes: Map<number, string>,
	requestedIterations = 20_000,
): SimulationResult {
	if (
		new Set(field).size !== field.length ||
		field.some((id) => !Number.isFinite(ratings.get(id))) ||
		[...outcomes.keys()].some((i) => !Number.isInteger(i) || i < 0 || i >= field.length - 1)
	)
		throw new Error("Invalid locked field");
	const iterations = Math.max(
		1000,
		Math.min(100000, Number.isFinite(requestedIterations) ? Math.trunc(requestedIterations) : 20000),
	);
	const wins = new Map<string, number>();
	const byes = field.length / 3;
	for (let i = 0; i < iterations; i++) {
		const champion = playBracket(field, (home, away, campus, index) => {
			const fixed = outcomes.get(index);
			if (fixed !== undefined) return fixed;
			const chance = probability(ratings.get(home)!, ratings.get(away)!, !campus);
			return hashToUnit(seed + "|" + i + "|" + index + "|" + home + "|" + away) < chance ? home : away;
		});
		wins.set(champion, (wins.get(champion) ?? 0) + 1);
	}
	const maxHalfWidth = Math.max(...field.map((id) => wilsonHalfWidth(wins.get(id) ?? 0, iterations)));
	const results = [...ratings.keys()]
		.map((teamId) => {
			const position = field.indexOf(teamId) + 1;
			return {
				teamId,
				playoff: Number(position > 0),
				bye: Number(position > 0 && position <= byes),
				title: (wins.get(teamId) ?? 0) / iterations,
				averageSeed: position,
			};
		})
		.sort((a, b) => (a.averageSeed || 999) - (b.averageSeed || 999));
	return {
		seed,
		iterations,
		results,
		maxHalfWidth,
		converged: maxHalfWidth <= 0.005,
		modelVersion: "locked-bracket-elo-v1-private",
	};
}
export function runPlayoffSimulation(
	seed: string,
	forcedOutcomes: ForcedOutcomes = {},
	requestedIterations = 20000,
) {
	const ids = teams.map((t) => t.id);
	const { ratings } = replay(
		ids,
		games.filter((g) => g.status === "final"),
		Date.parse("2026-12-18T00:00Z"),
	);
	const forced = normalizeForcedOutcomes(forcedOutcomes);
	const decisions = new Map<number, string>();
	const order = [
		"cfp-texas",
		"cfp-byu",
		"cfp-tennessee",
		"cfp-miami-fl",
		"rose-bowl",
		"peach-bowl",
		"cotton-bowl",
		"fiesta-bowl",
		"orange-bowl",
		"sugar-bowl",
		"cfp-championship",
	];
	order.forEach((id, index) => {
		const game = playoff.find((row) => row.id === id);
		if (!game) throw new Error("Missing reviewed game");
		const result = game.result?.slug ?? forced[id];
		if (result) decisions.set(index, result);
	});
	return simulateLockedField(seed, selected2026, ratings, decisions, requestedIterations);
}
