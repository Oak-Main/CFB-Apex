/**
 * Transfer portal cycle model shared by the dataset build, the intake and
 * promote scripts, and the tests. Pure functions over the vendored files in
 * data/cfb-2026/portal: no network and no clock (callers pass `today`).
 * Statuses and window state live in lib/portal-status.mjs, which the browser
 * bundle can also import; this module reads files and is Node only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PORTAL_ENTRY_STATUSES, PORTAL_STATUSES, isCalendarDate } from "./portal-status.mjs";

export { PORTAL_ENTRY_STATUSES, PORTAL_STATUSES, isCalendarDate } from "./portal-status.mjs";

/** Official: a school, conference or NCAA page. Independent: a news outlet. Feed: a data provider. */
export const PORTAL_SOURCE_KINDS = Object.freeze(["official", "independent", "feed"]);
export const PORTAL_CONFIDENCE = Object.freeze(["high", "medium", "low"]);
/** Cycles whose rows must pass the source rule before they may be published. */
export const PORTAL_SOURCE_RULE = "two-independent-or-one-official";

/** @param {string} name */
export function playerSlugFor(name) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z ]/g, "")
    .trim()
    .replaceAll(" ", "-");
}

/**
 * The publication rule for one row. One data feed counts as one source, so a
 * row needs either two independent publishers or one official source.
 * @param {{ sources?: unknown, source_kinds?: unknown, source_publishers?: unknown }} row
 * @returns {{ ok: boolean, reason: string | null, official: string[], independent: string[], feeds: number }} */
export function sourceVerdict(row) {
  const sources = Array.isArray(row.sources) ? row.sources : [];
  const kinds = Array.isArray(row.source_kinds) ? row.source_kinds : [];
  const publishers = Array.isArray(row.source_publishers) ? row.source_publishers : [];
  const refused = (reason) => ({ ok: false, reason, official: [], independent: [], feeds: 0 });
  if (sources.length === 0) return refused("no source recorded");
  if (kinds.length !== sources.length || publishers.length !== sources.length) {
    return refused("source_kinds and source_publishers must each list one entry per source");
  }
  const official = new Set();
  const independent = new Set();
  let feeds = 0;
  let independentLinks = 0;
  for (const [index, url] of sources.entries()) {
    const kind = kinds[index];
    const publisher = typeof publishers[index] === "string" ? publishers[index].trim().toLowerCase() : "";
    if (typeof url !== "string" || !/^https:\/\//.test(url) || !PORTAL_SOURCE_KINDS.includes(kind) || !publisher) {
      return refused("every source needs an https URL, a kind (official, independent or feed) and a publisher");
    }
    if (kind === "official") official.add(publisher);
    else if (kind === "independent") {
      independent.add(publisher);
      independentLinks += 1;
    } else feeds += 1;
  }
  if (official.size >= 1) {
    return { ok: true, reason: null, official: [...official], independent: [...independent], feeds };
  }
  if (independent.size >= 2) {
    return { ok: true, reason: null, official: [], independent: [...independent], feeds };
  }
  if (independent.size === 1) {
    const only = [...independent][0];
    return refused(
      independentLinks >= 2
        ? `one independent source (${only}): two links from one publisher count as one source`
        : feeds >= 1
          ? `one independent source (${only}): a data feed does not add a second source`
          : `one independent source (${only}): a second independent publisher or an official source is required`,
    );
  }
  return refused("data feed only: a feed counts as one source");
}

/**
 * Check one published row against its cycle. Throws with the reason, so the
 * dataset build fails closed on a row that should not have been published.
 * @param {Record<string, unknown>} row
 * @param {{ id: string, enforceSources: boolean, window: { opens: string } }} cycle
 * @param {{ slugs: Set<string> }} context */
export function validatePublishedRow(row, cycle, context) {
  const at = `${cycle.id} row ${row.player ?? "?"} (${row.from_team_slug ?? "?"})`;
  const fail = (detail) => {
    throw new Error(`Invalid portal row, ${at}: ${detail}`);
  };
  if (!row || typeof row !== "object") fail("row must be an object");
  if (typeof row.player !== "string" || !row.player.trim()) fail("player is required");
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (typeof row.from_team_slug !== "string" || !slug.test(row.from_team_slug)) fail("from_team_slug must be a slug");
  if (row.to_team_slug != null && row.to_team_slug !== "" && !slug.test(row.to_team_slug)) fail("to_team_slug must be a slug or null");
  if (!PORTAL_STATUSES.includes(row.status)) fail(`status must be one of ${PORTAL_STATUSES.join(", ")}`);
  if (!isCalendarDate(row.event_date)) fail("event_date must be a YYYY-MM-DD date");
  if (!PORTAL_CONFIDENCE.includes(row.confidence)) fail("confidence must be high, medium or low");
  if (row.snaps_prior_season != null && !Number.isInteger(row.snaps_prior_season)) fail("snaps_prior_season must be an integer or null");

  const hasDestination = Boolean(row.to_team_slug);
  if (row.status === "announced" || row.status === "entered") {
    if (hasDestination) fail(`status ${row.status} cannot carry a destination; use committed or enrolled`);
  } else if (!hasDestination) {
    fail(`status ${row.status} needs a destination`);
  }
  if (hasDestination) {
    const mapped = context.mapSlug ? context.mapSlug(row.to_team_slug) : row.to_team_slug;
    if (!context.slugs.has(mapped)) fail(`destination ${row.to_team_slug} is not a dataset team`);
  }
  if (PORTAL_ENTRY_STATUSES.includes(row.status) && row.event_date < cycle.window.opens) {
    const exception = row.exception;
    const excused =
      exception &&
      typeof exception === "object" &&
      typeof exception.reason === "string" &&
      exception.reason.trim() &&
      typeof exception.source === "string" &&
      /^https:\/\//.test(exception.source);
    if (!excused) fail(`entry dated ${row.event_date} is before the window opens on ${cycle.window.opens}; it needs exception: { reason, source }`);
  }
  if (cycle.enforceSources) {
    const verdict = sourceVerdict(row);
    if (!verdict.ok) fail(`cannot be published: ${verdict.reason}`);
    if (!isCalendarDate(row.verified_at)) fail("verified_at (the date the sources were opened) is required");
    if (row.verified_at < row.event_date) fail(`verified_at ${row.verified_at} is before event_date ${row.event_date}`);
  } else if (!Array.isArray(row.sources) || row.sources.length === 0) {
    fail("at least one source URL is required");
  }
  return row;
}

/**
 * Read cycles.json and every cycle file, validate both, and normalize rows.
 * @param {{ portalDir: string, slugs: Set<string>, mapSlug?: (slug: string) => string }} options
 */
export function loadPortalDataset({ portalDir, slugs, mapSlug }) {
  const readJson = (file) => JSON.parse(readFileSync(join(portalDir, file), "utf8"));
  const cyclesDoc = readJson("cycles.json");
  if (!Array.isArray(cyclesDoc.cycles) || cyclesDoc.cycles.length === 0) throw new Error("portal/cycles.json must list at least one cycle");
  const current = cyclesDoc.cycles.at(-1);
  if (cyclesDoc.current !== current.id) {
    throw new Error(`portal/cycles.json: current is "${cyclesDoc.current}" but the last (newest) cycle is "${current.id}"`);
  }
  const context = { slugs, mapSlug };
  const cycles = [];
  const events = [];
  const seenIds = new Set();
  const seenSeasons = new Set();
  const seenFiles = new Set();
  for (const cycle of cyclesDoc.cycles) {
    if (typeof cycle.id !== "string" || !/^\d{4}$/.test(cycle.id)) throw new Error(`portal/cycles.json: cycle id "${cycle.id}" must be a four-digit year`);
    if (seenSeasons.has(cycle.season) || cycle.season !== Number(cycle.id)) throw new Error(`portal/cycles.json: cycle ${cycle.id} has a duplicate or mismatched season`);
    if (seenFiles.has(cycle.file)) throw new Error(`portal/cycles.json: ${cycle.file} is listed twice`);
    if (!isCalendarDate(cycle.window?.opens) || !isCalendarDate(cycle.window?.closes) || cycle.window.closes < cycle.window.opens) {
      throw new Error(`portal/cycles.json: cycle ${cycle.id} needs window.opens and window.closes as ordered dates`);
    }
    if (cycle.source_rule === PORTAL_SOURCE_RULE) {
      cycle.enforceSources = true;
    } else if (typeof cycle.source_rule === "string" && cycle.source_rule.startsWith("compiled-") && isCalendarDate(cycle.source_rule.slice(9))) {
      cycle.enforceSources = false;
    } else {
      throw new Error(`portal/cycles.json: cycle ${cycle.id} source_rule must be "${PORTAL_SOURCE_RULE}" or "compiled-YYYY-MM-DD"`);
    }
    seenSeasons.add(cycle.season);
    seenFiles.add(cycle.file);
    const doc = readJson(cycle.file);
    if (!Array.isArray(doc.transfers)) throw new Error(`portal/${cycle.file}: transfers must be an array`);
    if (!isCalendarDate(doc.meta?.as_of)) throw new Error(`portal/${cycle.file}: meta.as_of must be a YYYY-MM-DD date`);
    if (doc.meta.record_count !== doc.transfers.length) {
      throw new Error(`portal/${cycle.file}: meta.record_count (${doc.meta.record_count}) does not match ${doc.transfers.length} rows`);
    }
    let lastVerifiedChange = doc.meta.as_of;
    let recordCount = 0;
    doc.transfers.forEach((source, index) => {
      recordCount += 1;
      const row = validatePublishedRow(source, cycle, context);
      if (isCalendarDate(row.verified_at) && row.verified_at > lastVerifiedChange) lastVerifiedChange = row.verified_at;
      const mappedFrom = mapSlug ? mapSlug(row.from_team_slug) : row.from_team_slug;
      const mappedTo = row.to_team_slug ? (mapSlug ? mapSlug(row.to_team_slug) : row.to_team_slug) : null;
      const id = typeof row.id === "string" && row.id ? row.id : `portal-${cycle.id}-${index + 1}`;
      if (seenIds.has(id)) throw new Error(`portal/${cycle.file}: duplicate row id ${id}`);
      seenIds.add(id);
      events.push({
        id,
        cycle: cycle.id,
        player: row.player,
        position: row.position ?? null,
        class: row.class_raw || null,
        from: mappedFrom,
        to: mappedTo,
        status: row.status,
        date: row.event_date,
        snaps: row.snaps_prior_season ?? null,
        notes: row.notes ?? null,
        confidence: row.confidence,
        sources: (row.sources ?? []).slice(0, 2),
        sourceKinds: Array.isArray(row.source_kinds) ? row.source_kinds.slice(0, 2) : [],
        sourcePublishers: Array.isArray(row.source_publishers) ? row.source_publishers.slice(0, 2) : [],
        verifiedAt: row.verified_at ?? null,
        exception: row.exception ?? null,
      });
    });
    if (cycle.window.checked && !isCalendarDate(cycle.window.checked)) throw new Error(`portal/cycles.json: cycle ${cycle.id} window.checked must be a date`);
    cycles.push({
      id: cycle.id,
      season: cycle.season,
      label: cycle.label,
      opens: cycle.window.opens,
      closes: cycle.window.closes,
      windowBasis: cycle.window.basis ?? null,
      windowSourceUrl: cycle.window.source_url ?? null,
      windowSourceTitle: cycle.window.source_title ?? null,
      windowChecked: cycle.window.checked ?? null,
      windowExceptions: readWindowExceptions(cycle),
      windowExceptionSources: readWindowExceptionSources(cycle),
      asOf: doc.meta.as_of,
      statusNote: doc.meta.completeness ?? null,
      recordCount,
      lastVerifiedChange,
    });
  }
  return { cycles, current, events };
}

const isHttpsUrl = (value) => typeof value === "string" && /^https:\/\//.test(value);

/**
 * The published exceptions to a cycle's standard window: who they apply to,
 * when that window runs, and the page that states it. The NCAA's own table
 * only says that exceptions may apply, so an exception row is never shown
 * without the source that states it.
 * @param {{ id: string, window: { exceptions?: unknown } }} cycle
 */
function readWindowExceptions(cycle) {
  const rows = cycle.window.exceptions ?? [];
  if (!Array.isArray(rows)) throw new Error(`portal/cycles.json: cycle ${cycle.id} window.exceptions must be an array`);
  return rows.map((row) => {
    const who = row && typeof row.who === "string" ? row.who.trim() : "";
    const when = row && typeof row.when === "string" ? row.when.trim() : "";
    if (!who || !when || !isHttpsUrl(row.source)) {
      throw new Error(
        `portal/cycles.json: cycle ${cycle.id} window.exceptions: every row needs who, when and the https page that states it ("${who || "?"}")`,
      );
    }
    return { who, when, source: row.source };
  });
}

/** The pages that state a cycle's exceptions, shown as the guide's sources line. */
function readWindowExceptionSources(cycle) {
  const rows = cycle.window.exception_sources ?? [];
  if (!Array.isArray(rows)) throw new Error(`portal/cycles.json: cycle ${cycle.id} window.exception_sources must be an array`);
  return rows.map((row) => {
    if (!row || typeof row.title !== "string" || !row.title.trim() || !isHttpsUrl(row.url)) {
      throw new Error(`portal/cycles.json: cycle ${cycle.id} window.exception_sources: every row needs a title and an https url`);
    }
    return { title: row.title.trim(), url: row.url };
  });
}

// The counting rules live with the calendar facts, where the site bundle can use them.
export { portalEnteredTotal, portalRowsFor, portalStatusCounts, portalTotalsFor } from "./portal-status.mjs";
