import november29Ap from "../data/cfb-2026/polls/2026-11-29-ap.json" with { type: "json" };
import november29Coaches from "../data/cfb-2026/polls/2026-11-29-coaches.json" with { type: "json" };
import december6Coaches from "../data/cfb-2026/polls/2026-12-06-coaches.json" with { type: "json" };
import type { PollTable } from "./cfb-dataset.ts";

export { december6Coaches, november29Ap, november29Coaches };
const week14Editions = new Map([november29Ap, november29Coaches].map((edition) => [edition.poll, edition]));
const ranks = new Map(november29Ap.rankings.map((row) => [row.team_slug, row.rank]));

/** Week 14 uses the pre-championship ballot. Earlier boards retain their own edition. */
export function teamWithWeekRank<T extends { slug: string; rank?: number }>(team: T, week?: number | null): T {
  return week === 14 || week === 15 ? { ...team, rank: ranks.get(team.slug) } : team;
}

export function pollsForWeek(tables: readonly PollTable[], week?: number | null): readonly PollTable[] {
  if (week === 15) {
    const editions = new Map([november29Ap, december6Coaches].map((edition) => [edition.poll, edition]));
    return tables.map((poll) => editions.get(poll.poll) ?? poll);
  }
  return week === 14 ? tables.map((poll) => week14Editions.get(poll.poll) ?? poll) : tables;
}
