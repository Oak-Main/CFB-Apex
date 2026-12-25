/**
 * Which transfer portal page an address shows, and which calendar date it is
 * judged on. The before/during/after state follows the request's server time
 * in America/New_York; `?on=YYYY-MM-DD` previews one date explicitly. The
 * browser clock never chooses, so hydration matches the server.
 */
import {
  currentPortalCycle,
  getTeamBySlug,
  portalCycleFor,
  portalCycles,
  portalRecordsFor,
} from "./cfb-dataset.ts";
import { easternDate } from "./game-calendar.ts";
import { isCalendarDate } from "./portal-window.mjs";
import type { PortalCycle, Team } from "./types";

export interface PortalViewSelection {
  /** Calendar date (America/New_York) the page is judged on. */
  today: string;
  /** The `?on=` date, or null when the server clock chose. */
  previewDate: string | null;
}

/** A strict YYYY-MM-DD date, or null for anything else. */
export function parseOnParam(value: string | string[] | null | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" && isCalendarDate(raw) ? raw : null;
}

export function selectPortalView(nowMs: number, param?: string | string[] | null): PortalViewSelection {
  const previewDate = parseOnParam(param);
  return { today: previewDate ?? easternDate(new Date(nowMs).toISOString()), previewDate };
}

export type PortalRoute =
  | { kind: "board"; cycle: PortalCycle }
  | { kind: "team"; cycle: PortalCycle; team: Team }
  /** /transfer-portal/<current cycle id> is the same page as /transfer-portal. */
  | { kind: "current-alias"; cycle: PortalCycle };

/** The page an address under /transfer-portal shows; null when nothing has that id. */
export function resolvePortalRoute(detail?: string): PortalRoute | null {
  const current = currentPortalCycle;
  if (!current) return null;
  if (!detail) return { kind: "board", cycle: current };
  const cycle = portalCycleFor(detail);
  if (cycle) {
    return cycle.id === current.id ? { kind: "current-alias", cycle } : { kind: "board", cycle };
  }
  const team = getTeamBySlug(detail);
  return team ? { kind: "team", cycle: current, team } : null;
}

/** The newest earlier cycle that has published rows. */
export function previousPortalCycle(cycle: PortalCycle): PortalCycle | null {
  const earlier = portalCycles.filter((entry) => entry.season < cycle.season);
  return [...earlier].reverse().find((entry) => entry.recordCount > 0) ?? null;
}

/** The cycles and rows the board for one address renders. */
export function portalBoardData(cycle: PortalCycle) {
  const previousCycle = previousPortalCycle(cycle);
  return {
    cycle,
    currentCycle: currentPortalCycle ?? cycle,
    records: portalRecordsFor(cycle.id),
    previousCycle,
    previousRecords: previousCycle ? portalRecordsFor(previousCycle.id) : [],
  };
}

/** The newest date a source was opened for a program's records, across cycles, and the cycle it belongs to. */
export function portalLastVerified(slug: string): { cycle: PortalCycle; date: string } | null {
  let latest: { cycle: PortalCycle; date: string } | null = null;
  for (const cycle of portalCycles) {
    for (const record of portalRecordsFor(cycle.id)) {
      if (record.fromTeamId !== slug && record.toTeamId !== slug) continue;
      const date = record.verifiedAt ?? cycle.asOf;
      if (!latest || date > latest.date) latest = { cycle, date };
    }
  }
  return latest;
}

export function portalLastVerifiedChange(slug: string): string | null {
  return portalLastVerified(slug)?.date ?? null;
}
