/**
 * Transfer portal calendar facts shared by the browser bundle, the dataset
 * build and the scripts. Pure: no Node imports, no clock (callers pass `today`).
 *
 * Four statuses are kept apart because they are four different facts:
 *   announced  the player said they plan to enter (never shown or counted as entered)
 *   entered    the player is in the portal, no destination
 *   committed  the player announced a destination
 *   enrolled   the destination school lists the player
 */

/** @typedef {"announced" | "entered" | "committed" | "enrolled"} PortalRecordStatus */
/** @typedef {"before" | "during" | "after"} PortalWindowState */

export const PORTAL_STATUSES = Object.freeze(["announced", "entered", "committed", "enrolled"]);
/** Statuses that mean the player has entered the portal. `announced` is a stated plan. */
export const PORTAL_ENTRY_STATUSES = Object.freeze(["entered", "committed", "enrolled"]);
export const PORTAL_STATUS_LABELS = Object.freeze({
  announced: "Plans to enter",
  entered: "Entered portal",
  committed: "Committed",
  enrolled: "Enrolled",
});

/** @param {unknown} value */
export function isCalendarDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}

/**
 * Window state for one cycle on a calendar date (both bounds inclusive).
 * @param {{ opens: string, closes: string }} window
 * @param {string} today
 * @returns {PortalWindowState} */
export function portalWindowState(window, today) {
  if (!isCalendarDate(today)) throw new Error(`portalWindowState: today is not a calendar date: ${today}`);
  if (today < window.opens) return "before";
  if (today <= window.closes) return "during";
  return "after";
}

/**
 * Per-program movement in one set of rows. A stated plan to enter is returned
 * on its own and is never added to outgoing or incoming.
 * Rows may use the script field names (from, to) or the site's (fromTeamId, toTeamId).
 * @template T
 * @param {readonly T[]} rows
 * @param {string} slug
 * @returns {{ incoming: number, outgoing: number, net: number, announced: number }} */
export function portalTotalsFor(rows, slug) {
  const totals = { incoming: 0, outgoing: 0, net: 0, announced: 0 };
  for (const row of rows) {
    const from = /** @type {any} */ (row).from ?? /** @type {any} */ (row).fromTeamId;
    const to = /** @type {any} */ (row).to ?? /** @type {any} */ (row).toTeamId;
    if (row.status === "announced") {
      if (from === slug) totals.announced += 1;
      continue;
    }
    if (to === slug) totals.incoming += 1;
    if (from === slug) totals.outgoing += 1;
  }
  totals.net = totals.incoming - totals.outgoing;
  return totals;
}

/**
 * The rows a program ledger shows: players who arrived, players who left, and
 * players from the program who only said they plan to enter.
 * @template T
 * @param {readonly T[]} rows
 * @param {string} slug
 * @returns {{ incoming: T[], outgoing: T[], announced: T[] }} */
export function portalRowsFor(rows, slug) {
  const incoming = [];
  const outgoing = [];
  const announced = [];
  for (const row of rows) {
    const from = /** @type {any} */ (row).from ?? /** @type {any} */ (row).fromTeamId;
    const to = /** @type {any} */ (row).to ?? /** @type {any} */ (row).toTeamId;
    if (row.status === "announced") {
      if (from === slug) announced.push(row);
    } else {
      if (to === slug) incoming.push(row);
      if (from === slug) outgoing.push(row);
    }
  }
  return { incoming, outgoing, announced };
}

/**
 * Status counts for a set of rows. `announced` is kept apart from the three
 * statuses that mean the player has entered the portal.
 * @param {readonly { status: string }[]} rows
 * @returns {{ announced: number, entered: number, committed: number, enrolled: number }} */
export function portalStatusCounts(rows) {
  const counts = { announced: 0, entered: 0, committed: 0, enrolled: 0 };
  for (const row of rows) {
    if (row.status in counts) counts[row.status] += 1;
  }
  return counts;
}

/**
 * How many players have entered the portal: entered, committed or enrolled.
 * A stated plan to enter is never part of this number.
 * @param {readonly { status: string }[]} rows */
export function portalEnteredTotal(rows) {
  const counts = portalStatusCounts(rows);
  return counts.entered + counts.committed + counts.enrolled;
}
