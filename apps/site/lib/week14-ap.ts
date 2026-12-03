import november29Ap from "../data/cfb-2026/polls/2026-11-29-ap.json" with { type: "json" };
import november29Coaches from "../data/cfb-2026/polls/2026-11-29-coaches.json" with { type: "json" };
import type { PollTable } from "./cfb-dataset.ts";

export { november29Ap, november29Coaches };
const week14Editions = new Map([november29Ap, november29Coaches].map((edition) => [edition.poll, edition]));
const ranks = new Map(november29Ap.rankings.map((row) => [row.team_slug, row.rank]));

/** Week 14 uses the pre-championship ballot. Earlier boards retain their own edition. */
export function teamWithWeekRank<T extends { slug: string; rank?: number }>(team: T, week?: number | null): T {
  return week === 14 ? { ...team, rank: ranks.get(team.slug) } : team;
}

export function pollsForWeek(tables: readonly PollTable[], week?: number | null): readonly PollTable[] {
  return week === 14 ? tables.map((poll) => week14Editions.get(poll.poll) ?? poll) : tables;
}
