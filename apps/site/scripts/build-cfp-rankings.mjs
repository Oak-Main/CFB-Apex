// CFP Selection Committee rankings builder.
//
// Save the HTML of a dated committee release, or capture the rankings hub
// with its edition selected in a headless browser:
//
//   msedge --headless=new --virtual-time-budget=15000 --dump-dom \
//     https://collegefootballplayoff.com/rankings > <scratch>/rankings.html
//
// Usage: node scripts/build-cfp-rankings.mjs <dom-capture.html> <retrieved-at-iso>
//
// Reads the dated article's numbered table or the hub's selected tab, maps every team
// to the site's team slug, and writes:
//   data/cfb-2026/cfp/selection-committee-rankings.json  (editions + receipts)
//   lib/cfp-rankings.generated.ts                        (what the site reads)
// Neither file is edited by hand. These rankings are not part of the GameDay
// snapshot (verified-refresh.json) and do not change its data revision.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { parse, serializeOuter } from "parse5";
import { htmlTables, htmlText } from "./gameday-source-validation.mjs";

const SOURCE_URL = "https://collegefootballplayoff.com/rankings";
const SEASON = 2026;
const DATA_URL = new URL("../data/cfb-2026/cfp/selection-committee-rankings.json", import.meta.url);
const GENERATED_URL = new URL("../lib/cfp-rankings.generated.ts", import.meta.url);

// The committee's display names that differ from the site's slugs.
const ALIASES = new Map([
  ["Miami", "miami-fl"],
  ["Miami (FL)", "miami-fl"],
  ["Miami (OH)", "miami-oh"],
  ["Southern California", "usc"],
  ["Southern Cal", "usc"],
  ["Mississippi", "ole-miss"],
  ["Pitt", "pittsburgh"],
  ["Texas A&M", "texas-am"],
]);
const slugify = name => name.toLowerCase().replace(/&/g, "").replace(/[().']/g, "").trim().replace(/\s+/g, "-");
// The ampersand is decoded last, so an escaped entity is never decoded twice.
const decodeEntities = text => text.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const MONTHS = { "Nov.": "11", "Dec.": "12" };

function* elements(node, ...tags) {
  if (tags.includes(node.tagName)) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child, ...tags);
}

function parseRank(text) {
  // The committee uses a trailing asterisk to mark playoff berths.
  const match = /^(\d{1,2})(\*?)$/.exec(text);
  assert.ok(match, "invalid committee rank");
  return { rank: Number(match[1]), ...(match[2] && { playoff_berth: true }) };
}

function parseRelease(document, source, month, day) {
  const release_date = `${SEASON}-${month}-${day.padStart(2, "0")}`;
  assert.equal(new Date(`${release_date}T12:00:00Z`).toISOString().slice(0, 10), release_date, "invalid release date");
  let heading;
  let cutoff;
  let rankings;
  for (const node of elements(document, "em", "table")) {
    if (node.tagName === "em") {
      const text = htmlText(serializeOuter(node)).toUpperCase();
      if (text.startsWith("GAMES PLAYED THROUGH ")) heading = text;
      continue;
    }
    const [table] = htmlTables(serializeOuter(node));
    if (table?.[0]?.join("|") !== "CURRENT RANK|CHANGE|PREV. RANK|TEAM|OVERALL RECORD") continue;
    assert.ok(!rankings, "expected one numbered committee rankings table");
    rankings = table.slice(1);
    cutoff = heading;
  }
  assert.ok(rankings, "expected one numbered committee rankings table");
  const date = cutoff?.match(/^GAMES PLAYED THROUGH ([A-Z]+), (OCTOBER|NOVEMBER|DECEMBER) (\d{1,2})$/);
  assert.ok(date, "games-played-through heading missing from the release");
  const cutoffMonth = { OCTOBER: "10", NOVEMBER: "11", DECEMBER: "12" }[date[2]];
  const games_through = `${SEASON}-${cutoffMonth}-${date[3].padStart(2, "0")}`;
  const printedDay = new Date(`${games_through}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
  }).toUpperCase();
  assert.equal(cutoff, `GAMES PLAYED THROUGH ${printedDay}`, "invalid games-through date");
  assert.ok(games_through <= release_date, "games-through date follows the release");

  const rows = rankings.map(cells => {
    assert.equal(cells.length, 5, "incomplete committee table row");
    const [rankText, change, previous, team, record] = cells;
    const ranked = parseRank(rankText);
    assert.match(change, /^(--|NEW|[▲▼]\d+)$/);
    const moves = { "--": "no change", NEW: "new", "▲": "up", "▼": "down" };
    // A dash with NR means the team had no prior rank.
    const trend = change === "--" && previous === "NR"
      ? "new"
      : moves[change] ?? `${moves[change[0]]} ${change.slice(1)}`;
    assert.equal(impliedPreviousRank({ rank: ranked.rank, source_trend: trend }), previous === "NR" ? null : Number(previous), `previous rank for ${team}`);
    return { ...ranked, team, record, trend };
  });
  return { label: `${month === "11" ? "Nov." : "Dec."} ${day}`, release_date, games_through, source, rows };
}

export function parseCapture(html) {
  const document = parse(html);
  const canonical = [...elements(document, "link")].find(node => node.attrs.some(a => a.name === "rel" && a.value === "canonical"));
  const source = canonical?.attrs.find(a => a.name === "href")?.value.replace(/\/$/, "");
  const dated = source?.match(/^https:\/\/collegefootballplayoff\.com\/news\/(\d{4})\/(11|12)\/([1-9]|[12]\d|3[01])\/rankings$/);
  if (dated) {
    assert.equal(Number(dated[1]), SEASON, "wrong committee season");
    return parseRelease(document, source, dated[2], dated[3]);
  }

  const label = html.match(/<button[^>]*aria-pressed="true"[^>]*>([^<]+)<\/button>/)?.[1]?.trim();
  assert.ok(label && /^(Nov|Dec)\. \d{1,2}$/.test(label), `selected edition tab not found (${label})`);
  const [month, day] = label.split(" ");
  const release_date = `${SEASON}-${MONTHS[month]}-${day.padStart(2, "0")}`;
  const start = html.indexOf("Full Rankings");
  assert.ok(start > 0, "Full Rankings section not found");
  const end = html.indexOf("Related News", start);
  const section = html.slice(start, end > 0 ? end : undefined);
  const rows = [...section.matchAll(/text-center">(\d+\*?)<\/span>[\s\S]*?alt="([^"]+)"[\s\S]*?font-bold">(\d+-\d+)<\/span>[\s\S]*?aria-label="Trend: ([^"]+)"/g)]
    .map(match => ({ ...parseRank(match[1]), team: decodeEntities(match[2]), record: match[3], trend: match[4] }));
  return { label, release_date, rows };
}

export function buildEdition(parsed, knownSlugs) {
  assert.equal(parsed.rows.length, 25, "the committee ranks 25 teams");
  parsed.rows.forEach((row, index) => { assert.equal(row.rank, index + 1, `rank order at row ${index + 1}`); });
  const rankings = parsed.rows.map(row => {
    const team_slug = ALIASES.get(row.team) ?? slugify(row.team);
    assert.ok(knownSlugs.has(team_slug), `no site team for "${row.team}" (${team_slug})`);
    assert.match(row.record, /^\d{1,2}-\d{1,2}$/, `invalid record for ${row.team}`);
    const trend = row.trend.match(/^(no change|up (\d+)|down (\d+)|new)/i);
    assert.ok(trend, `unreadable trend "${row.trend}" for ${row.team}`);
    return { rank: row.rank, team: row.team, team_slug, record: row.record, source_trend: row.trend, ...(row.playoff_berth && { playoff_berth: true }) };
  });
  assert.equal(new Set(rankings.map(row => row.team_slug)).size, 25, "25 distinct teams");
  return {
    release_date: parsed.release_date,
    source_label: parsed.label,
    ...(parsed.games_through && { games_through: parsed.games_through }),
    rankings,
  };
}

// The previous rank the source's own trend marker implies. The source marks a
// team that was unranked the week before as "no change", so the marker alone
// cannot tell a new entry from a held rank: previousRank() settles it from the
// prior edition whenever that edition is on file.
export function impliedPreviousRank(row) {
  if (/^no change/i.test(row.source_trend)) return row.rank;
  const up = row.source_trend.match(/^up (\d+)/i);
  if (up) return row.rank + Number(up[1]);
  const down = row.source_trend.match(/^down (\d+)/i);
  if (down) return row.rank - Number(down[1]);
  return null;
}

// Previous rank of a row: from the prior edition when it is on file (null when
// the team was not ranked in it), else from the source's trend marker.
export function previousRank(row, previousEdition) {
  if (!previousEdition) return impliedPreviousRank(row);
  return previousEdition.rankings.find(entry => entry.team_slug === row.team_slug)?.rank ?? null;
}

// The source's trend markers must agree with the prior edition row for row. A
// team absent from the prior edition carries the source's "no change" marker.
export function checkTrends(current, previous) {
  for (const row of current.rankings) {
    const before = previousRank(row, previous);
    if (before == null) assert.match(row.source_trend, /^(no change|new)/i, `${current.release_date} marker for new entry ${row.team}`);
    else assert.equal(impliedPreviousRank(row), before, `${current.release_date} trend for ${row.team} against the ${previous.release_date} edition`);
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll("\\", "/").split("/").pop())) {
  const [capturePath, retrievedAt] = process.argv.slice(2);
  assert.ok(capturePath && retrievedAt && !Number.isNaN(Date.parse(retrievedAt)), "Usage: build-cfp-rankings.mjs <dom-capture.html> <retrieved-at-iso>");
  assert.ok(!capturePath.replaceAll("\\", "/").includes("/CFB-Apex/"), "Keep the capture outside the repository");
  const raw = readFileSync(capturePath);
  const parsed = parseCapture(raw.toString("utf8"));
  const snapshot = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const edition = buildEdition(parsed, new Set(Object.keys(snapshot.teamRecords)));
  edition.receipt = {
    url: parsed.source ?? SOURCE_URL,
    method: parsed.source ? "HTML capture of the official release's numbered table" : "headless browser DOM capture (msedge --headless=new --dump-dom)",
    retrieved_at: new Date(retrievedAt).toISOString(),
    sha256: createHash("sha256").update(raw).digest("hex"),
    bytes: raw.length,
  };
  const doc = existsSync(DATA_URL)
    ? JSON.parse(readFileSync(DATA_URL, "utf8"))
    : { schema_version: 1, name: "CFP Selection Committee Rankings", season: SEASON, source: SOURCE_URL, editions: [] };
  doc.editions = [...doc.editions.filter(row => row.release_date !== edition.release_date), edition]
    .sort((a, b) => b.release_date.localeCompare(a.release_date));
  doc.editions.forEach((current, index) => {
    if (doc.editions[index + 1]) checkTrends(current, doc.editions[index + 1]);
  });
  mkdirSync(new URL(".", DATA_URL), { recursive: true });
  writeFileSync(DATA_URL, `${JSON.stringify(doc, null, 1)}\n`);
  const latest = doc.editions[0];
  const site = {
    name: doc.name,
    source: latest.receipt.url,
    release_date: latest.release_date,
    games_through: latest.games_through ?? null,
    retrieved_at: latest.receipt.retrieved_at,
    rankings: latest.rankings.map(row => ({ rank: row.rank, team: row.team, team_slug: row.team_slug, record: row.record, previous_rank: previousRank(row, doc.editions[1]), ...(row.playoff_berth && { playoff_berth: true }) })),
  };
  writeFileSync(GENERATED_URL, `// Generated by scripts/build-cfp-rankings.mjs from data/cfb-2026/cfp/selection-committee-rankings.json. Do not edit by hand.\nexport default ${JSON.stringify(site)};\n`);
  console.log(`CFP rankings ${latest.release_date}: ${latest.rankings.length} teams, No. 1 ${latest.rankings[0].team}; editions on file: ${doc.editions.map(row => row.release_date).join(", ")}`);
}
