import november29Ap from "../data/cfb-2026/polls/2026-11-29-ap.json" with { type: "json" };
import november29Coaches from "../data/cfb-2026/polls/2026-11-29-coaches.json" with { type: "json" };
import december6Ap from "../data/cfb-2026/polls/2026-12-06-ap.json" with { type: "json" };
import december6Coaches from "../data/cfb-2026/polls/2026-12-06-coaches.json" with { type: "json" };
import bundle from "./cfb-2026.generated.ts";
import type { PollTable } from "./cfb-dataset.ts";

export { december6Ap, december6Coaches, november29Ap, november29Coaches };
const week14Editions = new Map([november29Ap, november29Coaches].map((edition) => [edition.poll, edition]));
const week15Editions = new Map([december6Ap, december6Coaches].map((edition) => [edition.poll, edition]));
const week15Ranks = new Map(december6Ap.rankings.map((row) => [row.team_slug, row.rank]));
const week14Ranks = new Map(november29Ap.rankings.map((row) => [row.team_slug, row.rank]));

const earlierAp = (bundle.polls as PollTable[]).find((poll) => poll.poll === "ap");
const earlierRanks = new Map(earlierAp?.rankings.map((row) => [row.team_slug, row.rank]));

/** Teams carry the latest AP ranks. Week 14 uses the pre-championship ballot, and earlier boards retain their own edition. */
export function teamWithWeekRank<T extends { slug: string; rank?: number }>(team: T, week?: number | null): T {
  const ranks = week == null || week > 14 ? week15Ranks : week === 14 ? week14Ranks : earlierRanks;
  return { ...team, rank: ranks.get(team.slug) };
}

export function pollsForWeek(tables: readonly PollTable[], week?: number | null): readonly PollTable[] {
  if (week === 15) return tables.map((poll) => week15Editions.get(poll.poll) ?? (poll.poll === "composite" ? december6Composite(poll) : poll));
  return week === 14 ? tables.map((poll) => week14Editions.get(poll.poll) ?? poll) : tables;
}

/** The dataset's composite method applied to the December 6 polls: the average rank, with 26 for a team one poll leaves out. */
function december6Composite(poll: PollTable): PollTable {
  const coaches = new Map(december6Coaches.rankings.map((row) => [row.team_slug, row.rank]));
  const teams = new Map([...december6Coaches.rankings, ...december6Ap.rankings].map((row) => [row.team_slug, row]));
  const rankings = [...teams.values()]
    .map((row) => ({ row, ap: week15Ranks.get(row.team_slug) ?? 26, average: ((week15Ranks.get(row.team_slug) ?? 26) + (coaches.get(row.team_slug) ?? 26)) / 2 }))
    .sort((a, b) => a.average - b.average || a.ap - b.ap)
    .map(({ row }, index) => ({
      rank: index + 1, team_slug: row.team_slug, team: row.team, record: row.record,
      points: null, first_place_votes: null, previous_rank: null, tied: false,
    }));
  return { ...poll, release_date: december6Ap.release_date, rankings };
}
