import { easternDate, sourceDateLabel } from "./game-calendar.ts";
import type { Provenance } from "./types.ts";

const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function civilDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** Accept only the two known source formats; never guess a cutoff. */
export function metricsCutoffDate(value?: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  const iso = civilDate(text);
  if (iso) return iso;
  const match = /^Through games (\w+), (\w+) (\d{1,2}), (\d{4})$/i.exec(text);
  if (!match) return null;
  const weekday = weekdays.indexOf(match[1].toLowerCase());
  const month = months.indexOf(match[2].toLowerCase());
  if (weekday < 0 || month < 0) return null;
  const date = civilDate(`${match[4]}-${String(month + 1).padStart(2, "0")}-${match[3].padStart(2, "0")}`);
  return date && new Date(date + "T12:00:00Z").getUTCDay() === weekday ? date : null;
}

export function finalsAfterCutoff(games: readonly { status: string; date: string }[], sourceCutoff?: string | null): number | null {
  const cutoff = metricsCutoffDate(sourceCutoff);
  if (!cutoff) return null;
  let count = 0;
  for (const game of games) {
    if (game.status !== "final") continue;
    if (recordedDateLabel(game.date) === "Not published") return null;
    let date: string | null;
    try { date = civilDate(easternDate(game.date)); } catch { return null; }
    if (!date) return null;
    if (date > cutoff) count += 1;
  }
  return count;
}

export function hasControlCharacters(value: string): boolean {
  return [...value].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
}

export function sourceHref(value?: string | null): string | null {
  if (!value || hasControlCharacters(value)) return null;
  try {
    const url = new URL(value.trim());
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function recordedDateLabel(value?: string | null): string {
  if (!value) return "Not published";
  if (civilDate(value)) return sourceDateLabel(value);
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match || !civilDate(match[1])) return "Not published";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "Not published";
}

export const verificationLabels: Record<Provenance["verificationStatus"], string> = {
  official: "Official source", corroborated: "Cross-checked sources", single_source: "Single source",
  unverified: "Unverified", disputed: "Disputed", corrected: "Corrected record", synthetic: "Demonstration record", expired: "Expired record",
};
export const sourceUseLabels: Record<Provenance["licenseClass"], string> = {
  R0_FIXTURE: "Demonstration data", R1_PUBLIC_DOMAIN: "Public-domain material", R2_LINK_ONLY: "Source link only",
  R3_CITED_FACTS: "Facts with source attribution", R4_LICENSED_DISPLAY: "Licensed display", R5_LICENSED_DERIVATIVE: "Licensed derived material",
  R6_PARTNER: "Partner-supplied material", R7_RESTRICTED: "Restricted material",
};
