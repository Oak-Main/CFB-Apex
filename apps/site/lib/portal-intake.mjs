/**
 * Transfer portal intake and promotion rules, shared by scripts/fetch-portal.mjs,
 * scripts/promote-portal.mjs and the tests. Pure functions: no network, no
 * files and no clock (callers pass `today`). Node only.
 *
 * A candidate has two halves that never mix:
 *   feed    what the data feed says. The fetch script rewrites it on each run.
 *   review  what a person confirmed, with the pages they opened. The fetch
 *           script never fills it in, and only a review can be published.
 */
import { PORTAL_ENTRY_STATUSES, PORTAL_STATUSES, isCalendarDate, playerSlugFor, sourceVerdict, validatePublishedRow } from "./portal-cycles.mjs";

export const PORTAL_FEED = Object.freeze({
  name: "CollegeFootballData",
  url: "https://api.collegefootballdata.com/player/portal",
  terms: "https://collegefootballdata.com/terms",
  /** The free tier allows 1,000 calls a month; two a day is at most 62. */
  callsPerDay: 2,
});
export const CANDIDATES_SCHEMA = "cfb-apex/portal-candidates@1";
/** Review status that takes a published record down: the player left the portal or the record was wrong. */
export const WITHDRAWN = "withdrawn";

const FEED_ELIGIBILITY_WITHDRAWN = "Withdrawn";
/** Feed school names that do not reduce to a dataset school name on their own. */
const FEED_SCHOOL_ALIASES = Object.freeze({
  "miami": "miami-fl",
  "miami ohio": "miami-oh",
  "app state": "appalachian-state",
  "cal": "california",
  "connecticut": "uconn",
  "florida international": "fiu",
  "louisiana lafayette": "louisiana",
  "louisiana monroe": "ulm",
  "ul monroe": "ulm",
  "massachusetts": "umass",
  "mississippi": "ole-miss",
  "north carolina state": "nc-state",
  "pitt": "pittsburgh",
  "sam houston state": "sam-houston",
  "southern california": "usc",
  "southern mississippi": "southern-miss",
  "usf": "south-florida",
});

function normalizeSchool(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/['‘’ʻʼ`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Map a feed school name to a dataset slug, or null for a school outside the FBS dataset. */
export function schoolResolver(teams) {
  const slugs = new Map(Object.entries(FEED_SCHOOL_ALIASES));
  for (const team of teams) slugs.set(normalizeSchool(team.school), team.slug);
  return (name) => (typeof name === "string" && name.trim() ? (slugs.get(normalizeSchool(name)) ?? null) : null);
}

export function emptyCandidates(cycle) {
  return { schema: CANDIDATES_SCHEMA, cycle: cycle.id, fetched_at: null, feed: { ...PORTAL_FEED }, candidates: [] };
}

export function assertCandidatesFile(doc, cycle) {
  if (doc?.schema !== CANDIDATES_SCHEMA || !Array.isArray(doc.candidates)) throw new Error(`the candidates file must use schema ${CANDIDATES_SCHEMA}`);
  if (doc.cycle !== cycle.id) throw new Error(`the candidates file is for cycle ${doc.cycle}, not ${cycle.id}`);
  const keys = new Set();
  for (const candidate of doc.candidates) {
    if (typeof candidate?.key !== "string" || !candidate.key) throw new Error("every candidate needs a key");
    if (keys.has(candidate.key)) throw new Error(`the candidates file lists ${candidate.key} twice`);
    keys.add(candidate.key);
  }
  return doc;
}

/**
 * Read one feed response. Throws on a shape the published API spec does not
 * describe, so a changed or partial response never reaches the candidates file.
 */
export function parseFeed(payload, { cycle, teams }) {
  if (!Array.isArray(payload)) throw new Error("the feed did not return a list of transfers");
  const resolve = schoolResolver(teams);
  const rows = new Map();
  const outside = new Map();
  const repeated = [];
  for (const [index, row] of payload.entries()) {
    const text = (field) => (typeof row?.[field] === "string" ? row[field].trim() : "");
    const player = `${text("firstName")} ${text("lastName")}`.trim();
    if (!player || !text("origin")) throw new Error(`feed row ${index + 1} has no player name or origin`);
    if (row.season !== cycle.season) throw new Error(`feed row ${index + 1} is for season ${row.season}, not ${cycle.season}`);
    const date = row.transferDate == null ? null : String(row.transferDate).slice(0, 10);
    if (date !== null && !isCalendarDate(date)) throw new Error(`feed row ${index + 1} has an unreadable transferDate`);
    const from = resolve(row.origin);
    if (!from) {
      outside.set(row.origin, (outside.get(row.origin) ?? 0) + 1);
      continue;
    }
    const key = `${from}:${playerSlugFor(player)}`;
    if (rows.has(key)) {
      repeated.push(key);
      continue;
    }
    // Ratings and stars are left out: the site publishes neither.
    rows.set(key, {
      player,
      position: text("position") || null,
      origin: text("origin"),
      destination: text("destination") || null,
      to_team_slug: resolve(row.destination),
      date,
      withdrawn: row.eligibility === FEED_ELIGIBILITY_WITHDRAWN,
    });
  }
  return { rows, outside, repeated };
}

const sameFeed = (a, b) => ["player", "position", "destination", "date", "withdrawn"].every((field) => a[field] === b[field]);

/**
 * Merge one feed response into the candidates file. Returns the next file and
 * the diff. A review survives a feed change; it is flagged for another look,
 * because its pages confirm the step the player had taken then.
 */
export function mergeFeed(doc, parsed, now) {
  const candidates = doc.candidates.map((candidate) => ({ ...candidate }));
  const byKey = new Map(candidates.map((candidate) => [candidate.key, candidate]));
  const active = candidates.filter((candidate) => candidate.feed && !candidate.feed.withdrawn);
  const missing = active.filter((candidate) => !parsed.rows.has(candidate.key));
  // A short response is far likelier than half the portal withdrawing at once.
  if (active.length >= 10 && missing.length > active.length / 2) {
    throw new Error(`the feed dropped ${missing.length} of ${active.length} known players; nothing was written. Check the response before running again`);
  }
  const diff = { added: [], changed: [], withdrawn: [] };
  for (const [key, feed] of parsed.rows) {
    const known = byKey.get(key);
    if (!known) {
      const candidate = { key, first_seen: now, feed, review: null };
      candidates.push(candidate);
      (feed.withdrawn ? diff.withdrawn : diff.added).push(candidate);
      continue;
    }
    if (!known.feed) {
      known.feed = feed;
      diff.changed.push({ candidate: known, before: null });
      continue;
    }
    if (sameFeed(known.feed, feed)) continue;
    const before = known.feed;
    known.feed = feed;
    if (known.review) known.feed_changed_after_review = true;
    if (feed.withdrawn && !before.withdrawn) diff.withdrawn.push(known);
    else diff.changed.push({ candidate: known, before });
  }
  for (const candidate of missing) {
    candidate.feed = { ...candidate.feed, withdrawn: true };
    if (candidate.review) candidate.feed_changed_after_review = true;
    diff.withdrawn.push(candidate);
  }
  candidates.sort((a, b) => a.key.localeCompare(b.key));
  return { doc: { ...doc, fetched_at: now, feed: { ...PORTAL_FEED }, candidates }, diff };
}

/** Diff lines for the terminal: new, changed, withdrawn. */
export function describeDiff(diff) {
  const step = (feed) => (feed.withdrawn ? "withdrawn" : feed.destination ? `to ${feed.destination}` : "no destination");
  const lines = [`New: ${diff.added.length}`];
  for (const { key, feed } of diff.added) lines.push(`  + ${feed.player} (${key.split(":")[0]}), ${feed.position ?? "position not listed"}, ${step(feed)}`);
  lines.push(`Changed: ${diff.changed.length}`);
  for (const { candidate, before } of diff.changed) {
    lines.push(`  ~ ${candidate.feed.player} (${candidate.key.split(":")[0]}): ${before ? step(before) : "added by hand"} -> ${step(candidate.feed)}${candidate.review || candidate.published ? "; reviewed or published earlier, check again" : ""}`);
  }
  lines.push(`Withdrawn: ${diff.withdrawn.length}`);
  for (const { key, feed, published } of diff.withdrawn) {
    lines.push(`  - ${feed.player} (${key.split(":")[0]})${published ? `; still published as ${published}, check the record` : ""}`);
  }
  return lines;
}

/** Calls already made on this calendar date, from the call log. */
export function callsOn(log, today) {
  return (Array.isArray(log?.calls) ? log.calls : []).filter((call) => call?.date === today).length;
}

/* --------------------------------------------------------------- promotion */

/**
 * The published row a review would become, or the reason it may not be
 * published. Feed links are dropped: they need a key, and a feed never counts
 * toward the source rule.
 */
function reviewedRow(candidate, { cycle, slugs, today }) {
  const review = candidate.review;
  if (!review && candidate.published) return { reason: `already published as ${candidate.published}; a new step needs a new review` };
  if (!review) return { reason: candidate.feed ? "data feed only: a feed counts as one source" : "no review recorded" };
  if (candidate.feed_changed_after_review) return { reason: "the feed changed after the review: open the sources again, then remove feed_changed_after_review" };
  const [from] = candidate.key.split(":");
  const player = review.player ?? candidate.feed?.player;
  if (typeof player !== "string" || candidate.key !== `${from}:${playerSlugFor(player)}`) return { reason: `the review's player does not match the key ${candidate.key}` };
  if (!slugs.has(from)) return { reason: `origin ${from} is not a dataset team` };
  if (review.status !== WITHDRAWN && !PORTAL_STATUSES.includes(review.status)) return { reason: `review.status must be one of ${[...PORTAL_STATUSES, WITHDRAWN].join(", ")}` };
  const lists = [review.sources, review.source_kinds, review.source_publishers].map((list) => (Array.isArray(list) ? list : []));
  const verdict = sourceVerdict({ sources: lists[0], source_kinds: lists[1], source_publishers: lists[2] });
  if (!verdict.ok) return { reason: verdict.reason };
  if (!isCalendarDate(review.verified_at)) return { reason: "review.verified_at (the date the sources were opened) is required" };
  if (review.verified_at > today) return { reason: `review.verified_at ${review.verified_at} is in the future` };
  if (!isCalendarDate(review.event_date)) return { reason: "review.event_date must be a YYYY-MM-DD date" };
  if (review.event_date > today) return { reason: `review.event_date ${review.event_date} is in the future` };
  const position = review.position ?? candidate.feed?.position;
  if (typeof position !== "string" || !position.trim()) return { reason: "a position is required" };
  const keep = lists[1].flatMap((kind, index) => (kind === "feed" ? [] : [index]));
  const pick = (list) => keep.map((index) => list[index]);
  const row = {
    id: `portal-${cycle.id}-${candidate.key.replace(":", "-")}`,
    player,
    position,
    class_raw: review.class_raw ?? null,
    from_team_slug: from,
    to_team_slug: review.to_team_slug ?? null,
    status: review.status,
    event_date: review.event_date,
    snaps_prior_season: null,
    notes: review.notes ?? null,
    sources: pick(lists[0]),
    source_kinds: pick(lists[1]),
    source_publishers: pick(lists[2]),
    verified_at: review.verified_at,
    exception: review.exception ?? null,
    confidence: review.confidence ?? "high",
  };
  if (review.status === WITHDRAWN) return { row };
  try {
    validatePublishedRow(row, { ...cycle, enforceSources: true }, { slugs });
  } catch (error) {
    return { reason: error.message.replace(/^Invalid portal row, [^:]*: /, "") };
  }
  return { row };
}

/**
 * Move every candidate that meets the source rule into the published file.
 * A player keeps one row and one id as they move from step to step. Candidates
 * that fail stay in the candidates file with the reason.
 */
export function promoteCandidates(candidatesDoc, publishedDoc, options) {
  const transfers = [...publishedDoc.transfers];
  const result = { published: [], updated: [], removed: [], kept: [] };
  const remaining = [];
  for (const candidate of candidatesDoc.candidates) {
    const { row, reason } = reviewedRow(candidate, options);
    const keep = (why) => {
      remaining.push({ ...candidate, reason: why });
      result.kept.push({ key: candidate.key, reason: why });
    };
    if (!row) {
      keep(reason);
      continue;
    }
    const at = transfers.findIndex((entry) => entry.id === row.id);
    const current = transfers[at];
    if (row.status === WITHDRAWN && !current) {
      keep("nothing is published for this player, so there is nothing to withdraw");
      continue;
    }
    if (current && (row.verified_at < current.verified_at || row.event_date < current.event_date)) {
      keep(`older than the published record (${current.status}, ${current.event_date}, verified ${current.verified_at})`);
      continue;
    }
    if (current && row.status === "announced" && PORTAL_ENTRY_STATUSES.includes(current.status)) {
      keep(`the published record already says ${current.status}; a stated plan cannot replace it`);
      continue;
    }
    if (row.status === WITHDRAWN) {
      transfers.splice(at, 1);
      result.removed.push(row);
    } else if (current) {
      transfers[at] = row;
      result.updated.push(row);
    } else {
      transfers.push(row);
      result.published.push(row);
    }
    // The feed half stays, so the next fetch still knows the player.
    if (candidate.feed) {
      const { reason: _reason, ...rest } = candidate;
      remaining.push({ ...rest, review: null, published: row.status, published_at: options.today });
    }
  }
  const moved = [...result.published, ...result.updated, ...result.removed];
  const asOf = moved.reduce((latest, row) => (row.verified_at > latest ? row.verified_at : latest), publishedDoc.meta.as_of);
  return {
    result,
    candidates: { ...candidatesDoc, candidates: remaining },
    published: { meta: { ...publishedDoc.meta, as_of: asOf, record_count: transfers.length }, transfers },
  };
}
