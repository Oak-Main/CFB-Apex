import type { PortalCycle, Team } from "./types";

/** The h1 of /transfer-portal (current cycle) and of a cycle archive. */
export function portalBoardHeading(cycle: PortalCycle, current: PortalCycle | null): string {
  return current?.id === cycle.id
    ? `CFB Transfer Portal: ${cycle.season} Window Dates`
    : `CFB Transfer Portal: ${cycle.season} Cycle Records`;
}

/** The h1 of /transfer-portal/<team>. */
export function portalTeamHeading(team: Team): string {
  return `${team.shortName} portal ledger`;
}
