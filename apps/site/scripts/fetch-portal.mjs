#!/usr/bin/env node
/**
 * Portal intake: read one season of GET /player/portal from
 * CollegeFootballData into the local candidates file and print what changed.
 *
 *   npm run portal:fetch                      the current cycle
 *   npm run portal:fetch -- --fixture <file> --out <file>   offline, no key, no call
 *
 * It never writes to data/cfb-2026/portal. scripts/promote-portal.mjs does,
 * once a person has recorded the sources. The key is read from CFBD_API_KEY
 * and is never printed or stored. Terms: https://collegefootballdata.com/terms
 */
import { join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { PORTAL_FEED, assertCandidatesFile, callsOn, describeDiff, emptyCandidates, mergeFeed, parseFeed } from "../lib/portal-intake.mjs";
import { candidatesPath, currentCycle, easternToday, portalDir, readJson, readJsonOr, readTeams, workDir, writeJson } from "./portal-files.mjs";

const MISSING_KEY = "CFBD_API_KEY is not set, so nothing was fetched. Set it in this terminal's environment and run again. Never put the key in a file in this repository.";

async function callFeed(cycle, key, today) {
  const logPath = join(workDir, "feed-calls.json");
  const log = readJsonOr(logPath, { calls: [] });
  if (callsOn(log, today) >= PORTAL_FEED.callsPerDay) {
    throw new Error(`already called the feed ${PORTAL_FEED.callsPerDay} times on ${today} (Eastern). Run again tomorrow`);
  }
  // Logged before the request: a call that fails still counts against the allowance.
  writeJson(logPath, { calls: [...log.calls, { date: today, at: new Date().toISOString() }].slice(-100) });
  const response = await fetch(`${PORTAL_FEED.url}?year=${cycle.season}`, {
    headers: { accept: "application/json", authorization: `Bearer ${key}` },
    // A redirect would carry the key to another address.
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 401 || response.status === 403) throw new Error(`the feed refused the key in CFBD_API_KEY (HTTP ${response.status})`);
  if (response.status === 429) throw new Error("the feed's call allowance is used up (HTTP 429)");
  if (!response.ok) throw new Error(`the feed answered HTTP ${response.status}`);
  return response.json();
}

async function main() {
  const { values } = parseArgs({ options: { season: { type: "string" }, fixture: { type: "string" }, out: { type: "string" } } });
  if (Boolean(values.fixture) !== Boolean(values.out)) throw new Error("--fixture and --out go together, so a fixture never reaches the real candidates file");
  const key = process.env.CFBD_API_KEY?.trim();
  if (!values.fixture && !key) throw new Error(MISSING_KEY);

  const cycle = currentCycle(values.season);
  const today = easternToday();
  const path = values.out ? resolve(values.out) : candidatesPath(cycle.id);
  if (path.startsWith(portalDir + sep)) throw new Error("the intake never writes to the published portal folder");
  // Read and check the existing file first, so a broken one does not cost a call.
  const doc = assertCandidatesFile(readJsonOr(path, emptyCandidates(cycle)), cycle);
  const payload = values.fixture ? readJson(values.fixture) : await callFeed(cycle, key, today);
  const parsed = parseFeed(payload, { cycle, teams: readTeams() });
  const { doc: next, diff } = mergeFeed(doc, parsed, today);
  writeJson(path, next);

  console.log(describeDiff(diff).join("\n"));
  if (parsed.outside.size) {
    const names = [...parsed.outside].map(([name, count]) => `${name} (${count})`).sort().join(", ");
    console.log(`Outside the FBS dataset, skipped: ${names}`);
  }
  if (parsed.repeated.length) console.log(`Listed twice for one program, first kept, check by hand: ${parsed.repeated.join(", ")}`);
  console.log(`${next.candidates.length} candidates in ${path}. Nothing was published.`);
}

main().catch((error) => {
  console.error(`Portal intake stopped: ${error.message}`);
  process.exitCode = 1;
});
