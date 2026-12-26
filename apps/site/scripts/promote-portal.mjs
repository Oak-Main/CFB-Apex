#!/usr/bin/env node
/**
 * Promote reviewed candidates into the published file of the current cycle.
 *
 *   npm run portal:promote -- --dry-run     say what would happen, write nothing
 *   npm run portal:promote
 *
 * A candidate moves only with two independent publishers, or one official
 * school, conference or NCAA source. A data feed counts as one source and never
 * publishes a row. A candidate that fails stays behind with the reason.
 */
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadPortalDataset } from "../lib/portal-cycles.mjs";
import { assertCandidatesFile, promoteCandidates } from "../lib/portal-intake.mjs";
import { candidatesPath, currentCycle, easternToday, portalDir, readJson, readJsonOr, readTeams, writeJson } from "./portal-files.mjs";

/** Run the dataset build's own check on the draft before it replaces anything. */
function checkDraft(cycle, draft, slugs) {
  const scratch = mkdtempSync(join(tmpdir(), "cfb-portal-promote-"));
  try {
    writeJson(join(scratch, "cycles.json"), { current: cycle.id, cycles: [cycle] });
    writeJson(join(scratch, cycle.file), draft);
    loadPortalDataset({ portalDir: scratch, slugs });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function main() {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false }, season: { type: "string" }, candidates: { type: "string" }, published: { type: "string" } } });
  const cycle = currentCycle(values.season);
  const from = values.candidates ? resolve(values.candidates) : candidatesPath(cycle.id);
  const to = values.published ? resolve(values.published) : join(portalDir, cycle.file);
  const doc = readJsonOr(from, null);
  if (!doc) throw new Error(`no candidates file at ${from}. Run npm run portal:fetch first`);
  assertCandidatesFile(doc, cycle);
  const slugs = new Set(readTeams().map((team) => team.slug));
  const { result, candidates, published } = promoteCandidates(doc, readJson(to), { cycle, slugs, today: easternToday() });
  checkDraft(cycle, published, slugs);

  const line = (row) => `  ${row.player} (${row.from_team_slug}): ${row.status} ${row.event_date}, ${row.source_publishers.join(" + ")}`;
  for (const [label, rows] of [["Published", result.published], ["Updated", result.updated], ["Taken down", result.removed]]) {
    console.log([`${label}: ${rows.length}`, ...rows.map(line)].join("\n"));
  }
  console.log([`Kept as candidates: ${result.kept.length}`, ...result.kept.map(({ key, reason }) => `  ${key}: ${reason}`)].join("\n"));
  if (values["dry-run"]) {
    console.log("Dry run: nothing was written.");
    return;
  }
  if (result.published.length + result.updated.length + result.removed.length) {
    copyFileSync(from, `${from}.bak`);
    writeJson(to, published);
  }
  // Published first: if this second write fails, a rerun finds the same rows and changes nothing.
  writeJson(from, candidates);
  console.log(`${published.transfers.length} records in ${to}. Run npm run dataset:build, then the checks, before opening a pull request.`);
}

try {
  main();
} catch (error) {
  console.error(`Portal promotion stopped: ${error.message}`);
  process.exitCode = 1;
}
