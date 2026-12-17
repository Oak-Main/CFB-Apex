// Internal evaluation only. The public predictor and simulation API stay closed.
export type Season = 2026 | 2027;
const automatic = ["ACC", "Big Ten", "Big 12", "SEC"] as const;
const group = new Set(["American", "CUSA", "MAC", "Mountain West", "Pac-12", "Sun Belt"]);
export type Candidate = {
	id: string;
	conference: string;
	eligible: boolean;
	rank: number;
	champion?: boolean;
	qualifyingGames?: number;
	waiver?: boolean;
};
// Require a reviewed, ordered ballot. Never infer a bid from schedule difficulty.
// Source: https://collegefootballplayoff.com/sports/2026/11/9/24-team-format
export function selectField(season: Season, ballot: Candidate[]) {
	const size = season === 2026 ? 12 : 24;
	const ranked = [...ballot].sort((a, b) => a.rank - b.rank);
	if (
		new Set(ranked.map((t) => t.id)).size !== ranked.length ||
		ranked.some((t, i) => !t.id || !Number.isInteger(t.rank) || t.rank < 1 || ranked[i - 1]?.rank === t.rank)
	)
		throw new Error("Ambiguous committee order");
	const eligible = ranked.filter((t) => t.eligible);
	if (
		season === 2027 &&
		eligible.some(
			(t) =>
				t.conference !== "Independent" &&
				!t.waiver &&
				(!Number.isInteger(t.qualifyingGames) || (t.qualifyingGames ?? 0) < 10),
		)
	) {
		throw new Error("Review scheduling standard or waiver");
	}
	const field = new Set<string>();
	for (const conference of automatic) {
		const champions = eligible.filter((t) => t.conference === conference && t.champion);
		if (champions.length !== 1) throw new Error("Unresolved champion: " + conference);
		field.add(champions[0].id);
	}
	const qualifier = eligible.find((t) => group.has(t.conference));
	if (!qualifier) throw new Error("Missing six-conference qualifier");
	field.add(qualifier.id);
	for (const t of eligible) if (field.size < size) field.add(t.id);
	if (field.size !== size) throw new Error("Incomplete field");
	return eligible.filter((t) => field.has(t.id)).map((t) => t.id);
}

export type Played = {
	date: string;
	homeTeamId: string;
	awayTeamId: string;
	homeScore?: number | null;
	awayScore?: number | null;
	neutralSite?: boolean;
};
export function probability(home: number, away: number, neutral = false) {
	return 1 / (1 + 10 ** ((away - home - (neutral ? 0 : 45)) / 400));
}
// Forecast each game before updating Elo. Ignore future, unscored and non-member games.
export function replay(ids: string[], games: Played[], cutoff: number) {
	const ratings = new Map(ids.map((id) => [id, 1500]));
	const samples: { day: string; p: number; actual: number }[] = [];
	for (const g of [...games].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
		const h = ratings.get(g.homeTeamId),
			a = ratings.get(g.awayTeamId);
		if (
			h == null ||
			a == null ||
			!(Date.parse(g.date) < cutoff) ||
			g.homeScore == null ||
			g.awayScore == null ||
			g.homeScore === g.awayScore
		)
			continue;
		const p = probability(h, a, g.neutralSite);
		const actual = Number(g.homeScore > g.awayScore);
		samples.push({ day: g.date.slice(0, 10), p, actual });
		const delta = 24 * (actual - p);
		ratings.set(g.homeTeamId, h + delta);
		ratings.set(g.awayTeamId, a - delta);
	}
	return { ratings, samples };
}

// Fixed bracket, with the top half feeding Orange and lower half feeding Sugar in 2026.
// Both formats have the same eight second-stage positions after the byes.
export function playBracket(
	field: string[],
	pick: (home: string, away: string, campus: boolean, game: number) => string,
) {
	if (field.length !== 12 && field.length !== 24) throw new Error("Expected 12 or 24 seeds");
	const byes = field.length / 3;
	let number = 0;
	function game(home: string, away: string, campus: boolean) {
		const winner = pick(home, away, campus, number++);
		if (winner !== home && winner !== away) throw new Error("Ineligible winner");
		return winner;
	}
	const order = byes === 4 ? [4, 1, 3, 2] : [1, 8, 5, 4, 6, 3, 7, 2];
	const winners = order.map((seed) => game(field[2 * byes - seed], field[2 * byes + seed - 1], true));
	let alive = order.map((seed, i) => game(field[seed - 1], winners[i], byes === 8));
	while (alive.length > 1) {
		const advanced = [];
		for (let i = 0; i < alive.length; i += 2) advanced.push(game(alive[i], alive[i + 1], false));
		alive = advanced;
	}
	return alive[0];
}
