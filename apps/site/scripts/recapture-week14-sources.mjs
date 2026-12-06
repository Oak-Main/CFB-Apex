import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";

// Re-fetches every Week 14 evidence source with the release gate's request
// headers and records a fresh receipt for each. Nothing is written unless every
// source answers 200, so a partial capture never reaches the snapshot. Run the
// source gate afterwards: it re-checks each published fact against live pages.
const refresh = (path) =>
	new URL(`../data/cfb-2026/refresh/${path}`, import.meta.url);
const snapshotPath = refresh("verified-refresh.json");
const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
const release = snapshot.refresh_log.at(-1);
const finals = release?.script === "week14-finals-2026-12-05";
if (!finals && release?.script !== "week14-championships-2026-12-01")
	throw new Error("The latest release is not a supported Week 14 review");
const evidencePath = refresh(finals
	? "evidence/2026-12-05-week14-finals.json"
	: "evidence/2026-12-01-week14-championships.json");
const evidence = JSON.parse(readFileSync(evidencePath, "utf8"));
const board = snapshot.board_weeks.find((week) => week.week === 14);
// The evidence is replaced before the snapshot, so a run interrupted between
// the two renames leaves the evidence ahead of the board. Accept that state and
// repair both files; evidence older than the board is a real mismatch.
const previous = finals ? board?.results_verified_at : board?.schedule_verified_at;
if (!previous || !(Date.parse(evidence.checkedAt) >= Date.parse(previous)))
	throw new Error("Week 14 evidence is older than the board capture");

const headers = {
	accept: "text/html,application/json;q=0.9,*/*;q=0.8",
	"user-agent": "Mozilla/5.0 CFB-Apex-verification/1.0",
};
const finalsVerification = finals ? await import("./check-week14-finals.mjs") : null;
async function fetchScheduleSource(url) {
	const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
	return { status: response.status, body: Buffer.from(await response.arrayBuffer()) };
}
const captures = await Promise.all(
	evidence.sources.map(async ({ url }) => {
		try {
			const { status, body } = finalsVerification
				? await finalsVerification.fetchWeek14FinalsSource(url)
				: await fetchScheduleSource(url);
			return {
				url,
				checkedAt: new Date().toISOString(),
				status,
				bytes: body.length,
				sha256: createHash("sha256").update(body).digest("hex"),
				body: body.toString("utf8"),
			};
		} catch (error) {
			return { url, status: 0, error: error.message };
		}
	}),
);
const receipts = captures.map(({body: _body, ...receipt}) => receipt);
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
if (finals) {
	board.results_verified_at = checkedAt;
	snapshot.results_verified_at = checkedAt;
	for (const row of snapshot.playedGames)
		if (row.week === 14) row.verified_at = checkedAt;
	snapshot.team_records_review.follow_up.as_of = checkedAt;
	const documents = new Map(captures.map(row => [row.url, row.body]));
	finalsVerification.verifyWeek14Finals(snapshot, evidence, documents, Date.now());
} else {
	board.schedule_verified_at = checkedAt;
	if (snapshot.schedule_verified_at === previous)
		snapshot.schedule_verified_at = checkedAt;
	for (const row of snapshot.scheduledGames)
		if (row.week === 14) row.verified_at = checkedAt;
}
// Each capture is its own audit entry; earlier verification times are kept.
snapshot.refresh_log.push({
	applied_at: checkedAt,
	evidence_checked_at: checkedAt,
	script: release.script,
	evidence: release.evidence,
	scope: finals ? "Reverified the reviewed Week 14 finals for the two-hour source gate." : "Recaptured every Week 14 source for the two-hour source gate.",
});
// Stage both files before replacing either, so a failed write changes nothing.
// The two renames are not atomic together; see the guard above for recovery.
const staged = [
	[evidencePath, `${JSON.stringify(evidence, null, 2)}\n`],
	[snapshotPath, `${JSON.stringify(snapshot)}\n`],
].map(([path, body]) => {
	const temporary = new URL(`${path.href}.tmp`);
	writeFileSync(temporary, body);
	return [temporary, path];
});
for (const [temporary, path] of staged) renameSync(temporary, path);
console.log(JSON.stringify({ captured: receipts.length, previous, checkedAt }));
