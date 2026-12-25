import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { currentPortalCycle, portalRecords, portalRecordsFor, teams } from "../lib/cfb-dataset.ts";
import { portalRowsFor, portalStatusCounts } from "../lib/portal-status.mjs";
import { visibleText } from "./html-text.mjs";

// The transfer portal keeps its records by cycle. /transfer-portal and
// /transfer-portal/<team> show the current cycle; every earlier cycle is an
// archive at /transfer-portal/<id>. These tests run the built Worker, as
// tests/rendered-html.test.mjs does, so they see the HTML a crawler receives.

const config = readFileSync(new URL("../wrangler.deploy.jsonc", import.meta.url), "utf8");
const compatibilityDate = config.match(/"compatibility_date":\s*"([\d-]+)"/)[1];
const compatibilityFlags = JSON.parse(config.match(/"compatibility_flags":\s*(\[[^\]]*\])/)[1]);
const modulesRoot = fileURLToPath(new URL("../dist/server", import.meta.url));
const scripts = readdirSync(modulesRoot, { recursive: true }).filter((path) => /\.m?js$/.test(path) && path !== "index.js");
const runtime = new Miniflare(convertV4MiniflareOptions({
  modulesRoot,
  modules: ["index.js", ...scripts].map((path) => ({ type: "ESModule", path: join(modulesRoot, path) })),
  compatibilityDate,
  compatibilityFlags,
  outboundService: () => new Response("Outbound requests are disabled in rendered tests", { status: 503 }),
  serviceBindings: { ASSETS: () => new Response("Not found", { status: 404 }) },
}));
after(() => runtime.dispose());
const worker = {
  fetch(request) {
    const forwarded = new Request(request, { redirect: "manual" });
    forwarded.headers.set("x-forwarded-host", "cfbapex.com");
    forwarded.headers.set("x-forwarded-proto", "https");
    return runtime.dispatchFetch(request.url, forwarded);
  },
};

async function fetchRoute(path) {
  return worker.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }));
}

const canonical = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? null;
const description = (html) => html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
const robots = (html) => html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
const collectionPage = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((match) => JSON.parse(match[1]))
  .find((node) => node["@type"] === "CollectionPage");
const playerLinks = (html) => [...html.matchAll(/href="\/players\/([^"]+)"/g)].map((match) => match[1]);
// React splits a written sentence into adjacent text nodes, and visibleText
// joins nodes with a space, so "cycle ." there is "cycle." on the page.
const pageText = (html) => visibleText(html).replace(/\s+([.,;:!?)])/g, "$1");

const currentCycle = currentPortalCycle.id;
const earlierCycle = portalRecords.find((record) => record.cycleId !== currentCycle)?.cycleId;
assert.ok(earlierCycle, "the dataset keeps an earlier cycle");
const earlierRows = portalRecordsFor(earlierCycle);
// Records are promoted into the current cycle over time, so these tests read
// what is published instead of assuming how much there is. Assertions about one
// side of the window name their date with ?on=: the suite runs on any day.
const currentRows = portalRecordsFor(currentCycle);
const plans = portalStatusCounts(currentRows).announced;
const saidPlans = `${plans} ${plans === 1 ? "player has" : "players have"} said they plan to enter.`;
const datasetSlugs = new Set(teams.map((team) => team.slug));
const ledgers = new Map();
for (const row of earlierRows) {
  // A handful of rows begin outside the FBS dataset and live on their destination's ledger.
  if (datasetSlugs.has(row.fromTeamId)) ledgers.set(row.fromTeamId, true);
  if (row.toTeamId && datasetSlugs.has(row.toTeamId)) ledgers.set(row.toTeamId, true);
}

test("every portal address that exists today still answers 200 and keeps its canonical", async () => {
  const board = await fetchRoute("/transfer-portal");
  assert.equal(board.status, 200);
  assert.equal(canonical(await board.text()), "https://cfbapex.com/transfer-portal");
  const archive = await fetchRoute(`/transfer-portal/${earlierCycle}`);
  assert.equal(archive.status, 200);
  assert.equal(canonical(await archive.text()), `https://cfbapex.com/transfer-portal/${earlierCycle}`);
  for (const path of ["/transfer-portal/alabama", "/transfer-portal/auburn", "/transfer-portal/oklahoma-state"]) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    assert.equal(canonical(await response.text()), `https://cfbapex.com${path}`, path);
  }
  const player = await fetchRoute("/players/cole-adams");
  assert.equal(player.status, 200);
  assert.equal(canonical(await player.text()), "https://cfbapex.com/players/cole-adams");

  // The current cycle's own id is the tracker, so it redirects rather than repeating it.
  const alias = await fetchRoute(`/transfer-portal/${currentCycle}`);
  assert.equal(alias.status, 308);
  const location = new URL(alias.headers.get("location"), "https://cfbapex.com");
  assert.equal(location.href, "https://cfbapex.com/transfer-portal");

  const unknown = await fetchRoute("/transfer-portal/not-a-program");
  assert.equal(unknown.status, 404);
});

test("the tracker is under 300 KB and states the window from the NCAA table", async () => {
  for (const path of ["/transfer-portal", "/transfer-portal?on=2026-12-23"]) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(Buffer.byteLength(html) < 300 * 1024, `${path}: ${Buffer.byteLength(html)} bytes of HTML`);
    const text = pageText(html);
    assert.match(text, /CFB Transfer Portal: 2027 Window Dates/);
    if (path.includes("?on=")) assert.match(text, /Not open yet\. Opens January 4, 2027\./);
    // The dates are the NCAA's own table, cited on the page.
    assert.match(text, /The NCAA lists the Division I notification window for FBS football as January 4, 2027 to January 13, 2027\. Limited exceptions may apply\. Checked Dec 24, 2026\./);
    assert.match(html, /href="https:\/\/www\.ncaa\.org\/eligibility-center\/transfer-rules-and-eligibility\/"/);
    // The window and who gets different dates sit above the records, each with the page that states it.
    assert.ok(html.indexOf('id="portal-2027"') < html.indexOf('id="portal-table"'), "the window section comes before the records");
    assert.match(text, /2027 transfer window and exceptions Who When Most FBS players January 4 – 13, 2027/);
    // The 2026-27 bylaws, revised October 7, 2026: a December hire gives nobody a second window.
    assert.match(text, /Teams that play a postseason game after January 8 Five days, starting the day after their last game\./);
    assert.match(text, /Teams that hire a new head coach on or after January 4 Up to fifteen days, starting five days after/);
    for (const url of ["https://web3.ncaa.org/lsdbi/reports/getReport/90008", "https://web3.ncaa.org/lsdbi/bylaw?ruleId=106786&amp;refDate=20261225", "https://www.ncaa.org/news/tampering-violations-occurred-in-utep-football-program/"]) {
      assert.ok(html.includes(`href="${url}"`), `${url} is linked`);
    }
    assert.match(text, /two independent sources, or one official school, conference or NCAA source/);
    assert.match(text, /2026 cycle records/);
    assert.match(text, /694 dated moves/);
    // Only 2027 records are rows here: no 2026 row is passed off as one.
    assert.equal((html.match(/class="db-data-row"/g) ?? []).length, Math.min(50, currentRows.length));
    if (currentRows.length === 0) assert.match(text, /No (?:sourced )?2027 (?:portal )?records/);
    const linked = new Set(playerLinks(html));
    const names = new Set(currentRows.map((row) => row.playerSlug));
    for (const slug of linked) assert.ok(names.has(slug), `${slug} is a 2027 record`);
    const listed = currentRows.filter((row) => linked.has(row.playerSlug));
    assert.equal(listed.length, Math.min(50, currentRows.length));
    for (const row of listed) {
      for (const url of row.sources) assert.ok(html.includes(`href="${url}"`), `${row.player}: ${url} is linked`);
    }
    // Nothing calls this data live. The one "live" phrase is the guide's denial.
    assert.doesNotMatch(text, /\bis live\b|\blive (tracker|data)\b|updated today/i);
    assert.match(text, /The board is not a live feed and does not list every player in the portal\./);
  }
  const live = await (await fetchRoute("/transfer-portal")).text();
  assert.match(robots(live), /index/);
  assert.match(description(live), /tracker for 2027\. The NCAA window (?:opens|is open|closes|closed) /);
  const page = collectionPage(live);
  assert.equal(page?.["@type"], "CollectionPage");
  assert.equal(page?.url, "https://cfbapex.com/transfer-portal");
  assert.equal(page?.name, "CFB Transfer Portal: 2027 Window Dates");
  assert.match(page?.dateModified ?? "", /^\d{4}-\d{2}-\d{2}$/);
  const preview = await (await fetchRoute("/transfer-portal?on=2026-12-23")).text();
  assert.match(robots(preview), /noindex/, "a dated preview is not the live page");
  assert.match(description(preview), /The NCAA window opens Jan 4, 2027\./);
});

test("a stated plan is shown as a plan, and the page never claims more than a source confirms", async () => {
  if (!plans) return;
  const before = pageText(await (await fetchRoute("/transfer-portal?on=2027-01-03")).text());
  assert.ok(before.includes(`${saidPlans} ${plans === 1 ? "That player is" : "Those players are"} not in the portal and not counted as entered.`));
  // Once the window opens a player may have entered before a source confirms it.
  for (const day of ["2027-01-04", "2027-01-20"]) {
    const later = pageText(await (await fetchRoute(`/transfer-portal?on=${day}`)).text());
    assert.ok(later.includes(`${saidPlans} No entry is confirmed here yet, so ${plans === 1 ? "that player is" : "those players are"} not counted as entered.`), day);
    assert.doesNotMatch(later, /not in the portal and not counted/);
  }
  const plan = currentRows.find((row) => row.status === "announced");
  const ledger = pageText(await (await fetchRoute(`/transfer-portal/${plan.fromTeamId}?on=2027-01-03`)).text());
  assert.match(ledger, /Not in the portal yet Plans to enter \( ?\d+ ?\)/);
  assert.ok(ledger.includes(plan.player));
  const { outgoing } = portalRowsFor(currentRows, plan.fromTeamId);
  assert.ok(ledger.includes(`${outgoing.length} 2027 cycle outgoing`), "a plan is not an outgoing move");
});

test("a player with records in two cycles keeps the earlier one on the player page", async () => {
  const earlier = new Map(earlierRows.map((row) => [row.playerSlug, row]));
  const both = currentRows.find((row) => earlier.has(row.playerSlug));
  if (!both) return;
  const text = pageText(await (await fetchRoute(`/players/${both.playerSlug}`)).text());
  assert.match(text, new RegExp(`Earlier record · ${earlierCycle} cycle Enrolled, `));
});

test("the page states before, during and after the window from the server date", async () => {
  const before = await (await fetchRoute("/transfer-portal?on=2027-01-03")).text();
  assert.match(before, /data-state="before"/);
  assert.match(pageText(before), /Not open yet\. Opens January 4, 2027\./);
  // Main's countdown (the home page card's wording) sits in the notice only while the window is shut.
  assert.match(pageText(before), /Opens tomorrow Players must give notice in this window unless an exception applies\./);

  const opening = await (await fetchRoute("/transfer-portal?on=2027-01-04")).text();
  assert.match(opening, /data-state="during"/);
  assert.match(pageText(opening), /Open now\. Closes January 13, 2027\./);
  assert.match(pageText(opening), /Each record names the player's own step: plans to enter, entered the portal, committed, or enrolled\./);
  assert.match(pageText(opening), /Previewing as of January 4, 2027\. The live page follows the server clock\./);
  assert.doesNotMatch(pageText(opening), /Opens tomorrow|Opens in \d+ days/);

  const during = await (await fetchRoute("/transfer-portal?on=2027-01-13")).text();
  assert.match(during, /data-state="during"/);

  const after = await (await fetchRoute("/transfer-portal?on=2027-01-14")).text();
  assert.match(after, /data-state="after"/);
  assert.match(pageText(after), /Closed\. The window ended January 13, 2027\./);
  assert.doesNotMatch(pageText(after), /Opens tomorrow|Opens in \d+ days/);
  assert.match(description(after), /The NCAA window closed Jan 13, 2027\./);

  const team = await (await fetchRoute("/transfer-portal/auburn?on=2027-02-01")).text();
  assert.match(pageText(team), /2027 cycle\. The window closed January 13, 2027\./);
});

test("the earlier cycle renders its first 50 rows newest first and offers the rest", async () => {
  const response = await fetchRoute(`/transfer-portal/${earlierCycle}`);
  assert.equal(response.status, 200);
  const html = await response.text();
  const text = visibleText(html);
  assert.match(text, new RegExp(`CFB Transfer Portal: ${earlierCycle} Cycle Records`));
  assert.ok(Buffer.byteLength(html) < 300 * 1024, `${Buffer.byteLength(html)} bytes of HTML`);
  // 50 rows are server-rendered; the rest load on request, in pages of 50.
  assert.equal((html.match(/class="db-data-row"/g) ?? []).length, 50);
  assert.match(text, /Showing 50 of 694 records/);
  assert.match(text, /Show 50 more records/);
  const newestFirst = [...earlierRows].sort((a, b) => b.eventDate.localeCompare(a.eventDate) || a.player.localeCompare(b.player));
  assert.deepEqual(playerLinks(html).slice(0, 50), newestFirst.slice(0, 50).map((row) => row.playerSlug));
  // Every program in the cycle has a ledger link, so no row is only a button away.
  const ledgerLinks = new Set([...html.matchAll(/href="\/transfer-portal\/([^"?#]+)"/g)].map((match) => match[1]));
  for (const slug of ledgers.keys()) assert.ok(ledgerLinks.has(slug), `${slug} ledger is linked from the archive`);
  const page = collectionPage(html);
  // Compiled September 7; rows corrected against school rosters on December 25.
  assert.equal(page?.dateModified, "2026-12-25");
});

test("every row of the earlier cycle is reachable without scripts through its program ledger", async () => {
  const byProgram = new Map();
  for (const row of earlierRows) {
    if (!datasetSlugs.has(row.fromTeamId) && !(row.toTeamId && datasetSlugs.has(row.toTeamId))) continue;
    const programs = [row.fromTeamId, row.toTeamId].filter((slug) => slug && datasetSlugs.has(slug));
    for (const slug of programs) byProgram.set(slug, [...(byProgram.get(slug) ?? []), row]);
  }
  const reached = new Set();
  for (const [slug, rows] of byProgram) {
    const response = await fetchRoute(`/transfer-portal/${slug}`);
    assert.equal(response.status, 200, slug);
    const html = await response.text();
    assert.equal(canonical(html), `https://cfbapex.com/transfer-portal/${slug}`, slug);
    assert.match(html, new RegExp(`id="ledger-${earlierCycle}-incoming"`), `${slug}: the earlier cycle keeps its own heading`);
    const linked = new Set(playerLinks(html));
    for (const row of rows) {
      if (linked.has(row.playerSlug)) reached.add(row.id);
    }
  }
  assert.deepEqual([...reached].sort(), earlierRows.map((row) => row.id).sort());
  assert.equal(reached.size, 694);
});

test("a misspelled 2026 player address redirects to the corrected one", async () => {
  const retired = await fetchRoute("/players/santana-hooper");
  assert.equal(retired.status, 308);
  assert.equal(new URL(retired.headers.get("location"), "https://cfbapex.com").pathname, "/players/santana-hopper");
  const corrected = await fetchRoute("/players/max-drag");
  assert.equal(corrected.status, 200);
  assert.match(pageText(await corrected.text()), /Max Drag/);
});

test("a program ledger answers in, out and the last verified change on its first screen", async () => {
  const rows = portalRowsFor(currentRows, "auburn");
  const net = rows.incoming.length - rows.outgoing.length;
  const auburn = await (await fetchRoute("/transfer-portal/auburn?on=2027-01-03")).text();
  const text = pageText(auburn);
  assert.match(text, /Transfer portal · Program ledger · 2027 cycle Auburn portal ledger/);
  // The totals sit directly under the heading: how many came, how many left, and when that was last checked.
  const summary = text.slice(text.indexOf("Auburn team page"), text.indexOf("Auburn team page") + 400);
  assert.ok(summary.includes(`${rows.incoming.length} 2027 cycle incoming ${rows.outgoing.length} 2027 cycle outgoing ${net > 0 ? "+" : ""}${net} net`));
  assert.match(summary, /2026 cycle totals 33 incoming 17 outgoing \+16 net/);
  // The same answer opens the page, above the fold on a phone.
  assert.ok(pageText(auburn).includes(`${rows.incoming.length} in and ${rows.outgoing.length} out in the 2027 cycle`));
  assert.match(summary, /2027 cycle\. The window opens January 4, 2027\. Last verified change: [A-Z][a-z]{2} \d{1,2}, 202[67]/);
  assert.match(auburn, /href="#ledger-2026-incoming"/);
  const page = collectionPage(auburn);
  assert.equal(page?.name, "Auburn portal ledger");
  const verified = portalRecords.filter((row) => row.fromTeamId === "auburn" || row.toTeamId === "auburn").map((row) => row.verifiedAt ?? "2026-09-07").sort();
  assert.equal(page?.dateModified, verified.at(-1));

  const quiet = teams.find((team) => !portalRecords.some((row) => row.fromTeamId === team.slug || row.toTeamId === team.slug));
  if (!quiet) return;
  const empty = await (await fetchRoute(`/transfer-portal/${quiet.slug}?on=2027-01-03`)).text();
  assert.equal(canonical(empty), `https://cfbapex.com/transfer-portal/${quiet.slug}`);
  const emptyText = pageText(empty);
  assert.match(emptyText, /No verified change recorded yet\./);
  assert.match(emptyText, /No 2027 incoming records (?:yet\. The window opens January 4, 2027|are listed for .+?)\./);
  // The earlier cycle keeps its heading on every program page, so the totals above land somewhere.
  assert.match(emptyText, /Earlier cycle 2026 cycle/);
  assert.match(emptyText, /No 2026 cycle incoming moves are listed for /);
  assert.match(emptyText, /No 2026 cycle outgoing moves are listed for /);
});

test("the record filters are labelled, keyboard-operable and start cleared", async () => {
  const html = await (await fetchRoute(`/transfer-portal/${earlierCycle}`)).text();
  assert.match(html, /<legend class="sr-only">Filter portal records<\/legend>/);
  for (const label of ["Program", "Conference", "Position", "Status", "Player"]) {
    assert.match(html, new RegExp(`<span>${label}<\\/span>`), `${label} filter is labelled`);
  }
  // React marks the first option selected, so both spellings are accepted.
  const firstOption = (label) => new RegExp(`<select><option value="all"(?: selected="")?>${label}<\\/option>`);
  assert.match(html, firstOption("All programs"));
  assert.match(html, firstOption("All conferences"));
  assert.match(html, firstOption("All positions"));
  assert.match(html, firstOption("All statuses"));
  for (const status of ["announced", "entered", "committed", "enrolled"]) {
    assert.match(html, new RegExp(`<option value="${status}">`));
  }
  assert.match(html, /<input placeholder="Search a player" type="search" value=""\/>/);
  assert.match(html, /<button class="db-filter-reset" disabled="" type="button">Clear filters<\/button>/);
  // The scrollable table can take focus, so it can be scrolled by keyboard.
  assert.match(html, /<section class="db-table-wrap db-desktop-data-table" tabindex="0" aria-label="Scrollable portal movement table">/);
  assert.match(html, /<table class="db-table db-table--portal">/);
});

test("the board takes every count from the shared rule that keeps a stated plan apart", async () => {
  const board = readFileSync(new URL("../components/transfer-portal-board.tsx", import.meta.url), "utf8");
  // 50 is the number the rendered test above counts in the archive HTML.
  assert.match(board, /export const PORTAL_PAGE_SIZE = 50;/);
  assert.match(board, /const counts = portalStatusCounts\(records\);/);
  assert.match(board, /const entered = portalEnteredTotal\(records\);/);
  assert.match(board, /label: "Entered the portal",\s*value: entered,/);
  assert.match(board, /const \{ incoming, outgoing, announced \} = portalRowsFor\(records, team\.slug\);/);
  assert.match(board, /counts: portalTotalsFor\(records, team\.slug\)/);
  assert.doesNotMatch(board, /counts\.entered \+ counts\.committed|status !== "announced"\)/);
});
