import {
  boardWeeks,
  broadcastAsOf,
  fantasyNotes,
  fantasyNotesAsOf,
  games,
  pollTables,
  portalAsOf,
  portalCountsFor,
  portalLedgerCycle,
  preseasonRatings,
  stadiums,
  teams,
  verifiedRefresh,
} from "./cfb-dataset.ts";
import { weekGames, type HomepageData, type TickerGame } from "./homepage.ts";
import { celebrationBowl, postseason, recentBowls, sanJuan, type EventRow } from "./watch-postseason.ts";

const legacyAsOf =
  [broadcastAsOf, portalAsOf, fantasyNotesAsOf, "2026-09-05"]
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1) ?? "2026-09-05";
// Select the scoreboard's week from its own snapshot, independently of portal/fantasy.
const referenceDate = verifiedRefresh?.reference_date ?? legacyAsOf;
const datasetAsOf = verifiedRefresh?.reference_date ?? legacyAsOf;

/** The board week's Monday; the snapshot's current week when none is chosen. */
export function boardWeekStart(week: number | null | undefined): string {
  return boardWeeks.find((entry) => entry.week === week)?.start ?? referenceDate;
}

export const homepageData: HomepageData = {
  teams,
  games,
  pollTables,
  portalCounts: teams
    .map((team) => {
      // The lane is dated by portalAsOf, so it shows that cycle's records and never a sum of cycles.
      const counts = portalLedgerCycle ? portalCountsFor(team.slug, portalLedgerCycle.id) : null;
      return {
        teamSlug: team.slug,
        // No recorded events is not evidence that a team's total is zero.
        incoming: counts && counts.incoming > 0 ? counts.incoming : null,
        outgoing: counts && counts.outgoing > 0 ? counts.outgoing : null,
      };
    })
    .sort((a, b) => (b.incoming ?? -1) - (a.incoming ?? -1)),
  fantasyNotes,
  preseasonRatings,
  stadiums: stadiums.map((stadium) => ({
    ...stadium,
    image: "/images/saturday-lights.png",
    imageIsIllustration: true,
  })),
  referenceDate,
  boardWeeks,
  datasetAsOf,
  portalAsOf,
  portalCycleLabel: portalLedgerCycle?.label ?? null,
  fantasyAsOf: fantasyNotesAsOf,
  metrics: verifiedRefresh?.metrics ?? null,
  verifiedAt: verifiedRefresh?.retrieved_at ?? null,
};

type ReviewedTickerRow = {
  id: string;
  start: string;
  slugs: readonly string[];
  winnerSlug: string;
  result: string;
  broadcast: string;
  venue: string;
  href: string;
  neutralSite: boolean;
};

// The editorial score is winner-first. Convert that single trusted value
// into away/home scores without adding a second score ledger or FBS fixtures.
function tickerFinal(row: ReviewedTickerRow): TickerGame | undefined {
  const match = /^(.+?) (\d+), (.+?) (\d+)(?: \(([^()]+)\))?$/.exec(row.result);
  if (!match || row.slugs.length !== 2 || new Set(row.slugs).size !== 2 ||
      !row.slugs.includes(row.winnerSlug) || Number(match[2]) <= Number(match[4])) return;
  const winnerIsAway = row.slugs[0] === row.winnerSlug;
  return {
    id: row.id,
    // Postseason cards use the December 6 AP poll, the last before the bowls.
    week: 15,
    date: new Date(row.start).toISOString(),
    status: "final",
    statusDetail: match[5] ? "final · " + match[5] : "final",
    kickoffLabel: "",
    awayTeamId: row.slugs[0],
    homeTeamId: row.slugs[1],
    awayScore: Number(winnerIsAway ? match[2] : match[4]),
    homeScore: Number(winnerIsAway ? match[4] : match[2]),
    teamLabels: winnerIsAway ? [match[1], match[3]] : [match[3], match[1]],
    neutralSite: row.neutralSite,
    broadcast: row.broadcast,
    venue: row.venue,
    href: row.href,
  };
}

const reviewedTickerRows = (schedule: EventRow[]): ReviewedTickerRow[] => [
  {
    id: celebrationBowl.id, start: celebrationBowl.dateTime,
    slugs: ["prairie-view-am", "south-carolina-state"],
    winnerSlug: "prairie-view-am", result: celebrationBowl.final,
    broadcast: celebrationBowl.network, venue: celebrationBowl.venue,
    href: "/games/" + celebrationBowl.id, neutralSite: true,
  },
  ...recentBowls.map(row => ({
    ...row, start: row.utc, broadcast: "ESPN", venue: "",
    href: "/watch#" + row.id, neutralSite: true,
  })),
  { ...sanJuan, broadcast: sanJuan.network, venue: "Hiram Bithorn Stadium",
    href: "/watch#" + sanJuan.id, neutralSite: true },
  ...schedule.flatMap(row => row.result ? [{
    id: row.id, start: row.start, slugs: row.slugs,
    winnerSlug: row.result.slug, result: row.result.score,
    broadcast: row.network, venue: row.venue, href: "/watch#" + row.id,
    neutralSite: row.round !== "R",
  }] : []),
];

const postseasonTickerFinals = (schedule: EventRow[]) => reviewedTickerRows(schedule).flatMap(row => {
  const game = tickerFinal(row);
  return game ? [game] : [];
}).sort((a, b) => b.date.localeCompare(a.date));

/** Lead the current board with every reviewed postseason final; retain archived week tickers. */
export function tickerGamesFor(week: number | null | undefined, schedule: EventRow[] = postseason): TickerGame[] {
  const selected = week ?? verifiedRefresh?.week ?? Number.POSITIVE_INFINITY;
  const slate = weekGames(games, boardWeekStart(week));
  const reviewed = selected >= (verifiedRefresh?.week ?? Number.POSITIVE_INFINITY)
    ? postseasonTickerFinals(schedule) : [];
  return [
    ...reviewed,
    ...games
      .filter((game) => game.status === "final" && game.week <= selected)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, Math.max(0, 8 - reviewed.length)),
    ...slate.filter((game) => game.status !== "final").slice(0, 8),
  ];
}

export const tickerGames = tickerGamesFor(verifiedRefresh?.week);
