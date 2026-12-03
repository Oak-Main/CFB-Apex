import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

// Re-fetches every Week 14 evidence source with the release gate's request
// headers and records a fresh receipt for each. Nothing is written unless every
// source answers 200, so a partial capture never reaches the snapshot. Run the
// source gate afterwards: it re-checks each published fact against live pages.
const refresh = (path) =>
	new URL(`../data/cfb-2026/refresh/${path}`, import.meta.url);
const evidencePath = refresh("evidence/2026-12-01-week14-championships.json");
const snapshotPath = refresh("verified-refresh.json");
const evidence = JSON.parse(readFileSync(evidencePath, "utf8"));
const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
const release = snapshot.refresh_log.at(-1);
if (release?.script !== "week14-championships-2026-12-01")
	throw new Error("The latest release is not the Week 14 championship release");
const board = snapshot.board_weeks.find((week) => week.week === 14);
const previous = evidence.checkedAt;
if (board?.schedule_verified_at !== previous)
	throw new Error("Week 14 board and evidence capture times differ");

const headers = {
	accept: "text/html,application/json;q=0.9,*/*;q=0.8",
	"user-agent": "Mozilla/5.0 CFB-Apex-verification/1.0",
};
const receipts = await Promise.all(
	evidence.sources.map(async ({ url }) => {
		try {
			const response = await fetch(url, {
				headers,
				signal: AbortSignal.timeout(30_000),
			});
			const body = Buffer.from(await response.arrayBuffer());
			return {
				url,
				checkedAt: new Date().toISOString(),
				status: response.status,
				bytes: body.length,
				sha256: createHash("sha256").update(body).digest("hex"),
			};
		} catch (error) {
			return { url, status: 0, error: error.message };
		}
	}),
);
const failed = receipts.filter((row) => row.status !== 200 || row.bytes === 0);
if (failed.length) {
	for (const row of failed)
		console.error(
			`${row.status} ${row.url}${row.error ? ` (${row.error})` : ""}`,
		);
	console.error(
		`No files written: ${failed.length} of ${receipts.length} sources did not answer 200.`,
	);
	process.exit(1);
}

const checkedAt = receipts
	.map((row) => row.checkedAt)
	.sort()
	.at(-1);
evidence.sources = receipts;
evidence.checkedAt = checkedAt;
board.schedule_verified_at = checkedAt;
if (snapshot.schedule_verified_at === previous)
	snapshot.schedule_verified_at = checkedAt;
for (const row of snapshot.scheduledGames)
	if (row.week === 14) row.verified_at = checkedAt;
release.applied_at = checkedAt;
release.evidence_checked_at = checkedAt;
writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`);
writeFileSync(snapshotPath, `${JSON.stringify(snapshot)}\n`);
console.log(JSON.stringify({ captured: receipts.length, previous, checkedAt }));
