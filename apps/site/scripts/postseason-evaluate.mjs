// Private evaluation. Never bundle these diagnostics into the browser.
import { games, teams } from "../lib/cfb-dataset.ts";
import { replay } from "../lib/playoff-model.ts";
import { runPlayoffSimulation } from "../lib/simulation.ts";
const { samples } = replay(
	teams.map((t) => t.slug),
	games.filter((g) => g.status === "final"),
	Date.parse("2026-12-18T00:00Z"),
);
function metrics(rows) {
	const mean = (f) => rows.reduce((sum, r) => sum + f(r), 0) / rows.length;
	return {
		count: rows.length,
		brier: mean((r) => (r.actual - r.p) ** 2),
		constantHalf: 0.25,
		meanHome: mean((r) => r.p),
		observed: mean((r) => r.actual),
	};
}
const result = runPlayoffSimulation("CFB-Apex-2026-12-16", {}, 100000);
console.log(
	JSON.stringify(
		{
			model: result.modelVersion,
			scope: "Rolling predictions from prior FBS results only. Locked membership is not a prediction.",
			regularSeason: metrics(samples),
			novAndDec: metrics(samples.filter((r) => r.day >= "2026-11-01")),
			bins: Array.from({ length: 5 }, (_, i) => samples.filter((r) => Math.floor(r.p * 5) === i)).map(
				(rows) => (rows.length ? metrics(rows) : null),
			),
			fieldSize: result.results.reduce((n, r) => n + r.playoff, 0),
			outsideTitleMass: result.results.filter((r) => !r.playoff).reduce((n, r) => n + r.title, 0),
			maximumHalfWidth: result.maxHalfWidth,
		},
		null,
		2,
	),
);
