/** File locations and helpers shared by fetch-portal.mjs and promote-portal.mjs. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../", import.meta.url));
export const dataDir = join(site, "data/cfb-2026");
export const portalDir = join(dataDir, "portal");
/**
 * Git ignores work/. This repository is public, and the feed's terms do not
 * allow its data to be republished as a dataset, so candidates stay local.
 */
export const workDir = join(site, "work/portal");
export const candidatesPath = (season) => join(workDir, `candidates-${season}.json`);

export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const readJsonOr = (path, fallback) => (existsSync(path) ? readJson(path) : fallback);

/** Write beside the target, then rename, so a crash never leaves half a file. */
export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const draft = `${path}.${process.pid}.tmp`;
  writeFileSync(draft, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(draft, path);
}

export function readTeams() {
  const doc = readJson(join(dataDir, "teams.json"));
  return Array.isArray(doc) ? doc : doc.teams;
}

/** The named cycle, or the current one. Only the current cycle takes new records. */
export function currentCycle(season) {
  const { cycles, current } = readJson(join(portalDir, "cycles.json"));
  const cycle = cycles.find((entry) => entry.id === current);
  if (season && season !== cycle.id) throw new Error(`cycle ${season} is not the current cycle (${cycle.id}); earlier cycles are closed`);
  return cycle;
}

/** Calendar date in Eastern time, the zone the portal pages use. */
export function easternToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
