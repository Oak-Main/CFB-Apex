export type VerificationStatus =
  | "official"
  | "corroborated"
  | "single_source"
  | "unverified"
  | "disputed"
  | "corrected"
  | "synthetic"
  | "expired";

export type FreshnessState = "current" | "stale" | "expired" | "unavailable";

export interface Provenance {
  provider: string;
  providerRecordId: string;
  sourceUrl?: string;
  sourceDocumentId?: string;
  sourceAsOf: string;
  fetchedAt: string;
  verifiedAt: string;
  verificationStatus: VerificationStatus;
  licenseClass:
    | "R0_FIXTURE"
    | "R1_PUBLIC_DOMAIN"
    | "R2_LINK_ONLY"
    | "R3_CITED_FACTS"
    | "R4_LICENSED_DISPLAY"
    | "R5_LICENSED_DERIVATIVE"
    | "R6_PARTNER"
    | "R7_RESTRICTED";
  confidence: number;
  dataEnvironment: "fixture" | "sandbox" | "production";
  recordOrigin: "fixture" | "provider" | "official_document" | "editorial" | "model";
  freshness: FreshnessState;
  modelVersion?: string;
}

export interface Team {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  abbreviation: string;
  monogram: string;
  conference: string;
  subdivision: "P4" | "G5" | "FCS";
  logo?: string;
  rank?: number;
  record: string;
  color: string;
  strength: number;
  returningProduction: number;
  portalImpact: number;
  playoffProbability: number;
  provenance: Provenance;
}

export type GameStatus = "scheduled" | "final" | "delayed" | "postponed" | "canceled";

export interface Game {
  id: string;
  week: number;
  date: string;
  kickoffLabel: string;
  status: GameStatus;
  statusDetail: string;
  awayTeamId: string;
  homeTeamId: string;
  awayScore?: number;
  homeScore?: number;
  venueSlug: string;
  venue: string;
  city: string;
  broadcast: string | null;
  weather: { temperature: number; summary: string; windMph: number } | null;
  neutralSite: boolean;
  modelHomeWinProbability: number;
  modelUncertainty: number;
  line?: { home: number; movement: number[]; asOf: string };
  provenance: Provenance;
}

/** An exception to a cycle's standard window, with the page that states it. */
export interface PortalWindowException {
  who: string;
  /** When that window runs. */
  when: string;
  /** The https page that states the exception. */
  source: string;
}

/** A page that states a cycle's exceptions, shown as the guide's sources line. */
export interface PortalWindowExceptionSource {
  title: string;
  url: string;
}

/** One transfer portal cycle and the notification window that opens it. */
export interface PortalCycle {
  id: string;
  season: number;
  label: string;
  /** First and last day of the Division I notification window for FBS football. */
  opens: string;
  closes: string;
  windowBasis: string | null;
  windowSourceUrl: string | null;
  windowSourceTitle: string | null;
  /** Date the window dates were last opened and checked. */
  windowChecked: string | null;
  /** Published exceptions to the standard window. */
  windowExceptions: readonly PortalWindowException[];
  windowExceptionSources: readonly PortalWindowExceptionSource[];
  /** Date the cycle file's facts were last verified. */
  asOf: string;
  /** Latest of asOf and every published row's verifiedAt. */
  lastVerifiedChange: string;
  statusNote: string | null;
  recordCount: number;
}

/**
 * Four portal statuses, kept apart because they are four different facts.
 * `announced` is a stated plan to enter and is never shown or counted as entered.
 */
export type PortalRecordStatus = "announced" | "entered" | "committed" | "enrolled";
/** official: a school, conference or NCAA page. independent: a news outlet. feed: a data provider. */
export type PortalSourceKind = "official" | "independent" | "feed";

/** A published transfer portal row in any status. */
export interface PortalRecord {
  id: string;
  cycleId: string;
  playerSlug: string;
  player: string;
  position: string;
  fromTeamId: string;
  toTeamId: string | null;
  status: PortalRecordStatus;
  /** Date of the step named by `status`. */
  eventDate: string;
  snaps: number | null;
  confidence: "high" | "medium" | "low";
  notes: string | null;
  sources: string[];
  sourceKinds: PortalSourceKind[];
  sourcePublishers: string[];
  /** Date the cited sources were opened. */
  verifiedAt: string | null;
  exception: { reason: string; source: string } | null;
}

export interface PortalEvent {
  id: string;
  cycleId?: string;
  playerSlug: string;
  player: string;
  position: string;
  fromTeamId: string;
  toTeamId: string | null;
  status: "committed" | "enrolled" | "available" | "withdrawn";
  eventDate: string;
  snaps: number | null;
  usage: number | null;
  impact: number | null;
  confidence: "high" | "medium" | "low";
  notes?: string | null;
  sources?: string[];
  provenance: Provenance;
}

export interface ScenarioGame {
  id: string;
  awayTeamId: string;
  homeTeamId: string;
  week: number;
}

export interface SeasonRules {
  id: string;
  season: number;
  label: string;
  playoffTeams: number;
  byes: number;
  membershipVersion: string;
  seedingVersion: string;
  sourceStatus: "fixture" | "verified";
  asOf: string;
}

export interface SimulationTeamResult {
  teamId: string;
  playoff: number;
  bye: number;
  title: number;
  averageSeed: number;
}

export interface SimulationResult {
  seed: string;
  iterations: number;
  converged: boolean;
  maxHalfWidth: number;
  results: SimulationTeamResult[];
  modelVersion: string;
}

export interface Coach {
  id: string;
  slug: string;
  name: string;
  teamId: string;
  title: string;
  contractStart: string;
  contractEnd: string;
  annualSalary: number;
  guaranteedRemaining: number;
  offsetEstimate: number;
  mitigationApplies: boolean;
  hotSeatIndex: number;
  hotSeatCoverage: number;
  record: string;
  timeline: { date: string; label: string; kind: "verified" | "context" }[];
  buyoutSummary?: string | null;
  totalValue?: number | null;
  contractAsOf?: string | null;
  contractNote?: string | null;
  contractSources?: string[];
  /** No longer leads the listed program. */
  former?: boolean;
  successor?: { name: string; slug: string; interim: boolean } | null;
  /** The record is the team's; this coach was hired during or after the season. */
  recordIsTeamOnly?: boolean;
  provenance: Provenance;
}

export interface DfsPlayer {
  id: string;
  slug: string;
  name: string;
  teamId: string;
  position: "QB" | "RB" | "WR" | "TE";
  slate: "Main" | "Late";
  salary: number;
  floor: number;
  median: number;
  ceiling: number;
  projectedVolume: string;
  matchup: string;
  availability: "active" | "questionable" | "inactive";
  modelVersion: string;
  provenance: Provenance;
}

export interface StadiumEntryLink {
  url: string;
  readOn: string;
}

export interface StadiumEntryValue {
  value: string;
  sourceUrl: string;
  readOn: string;
}

/** Officially published entry facts. Missing members mean the venue, host
    school, or event organizer did not publish that fact on the reviewed page. */
export interface StadiumEntryDetails {
  address?: StadiumEntryValue;
  bagPolicy?: StadiumEntryLink;
  clearBagSize?: StadiumEntryValue;
  smallClutchSize?: StadiumEntryValue;
  prohibitedItems?: StadiumEntryLink;
  gatesOpen?: StadiumEntryValue;
  capacity?: StadiumEntryValue;
  parking?: StadiumEntryLink;
}

export interface Stadium {
  slug: string;
  name: string;
  teamId?: string;
  city: string;
  address: string;
  capacity: number | null;
  parking: string;
  transit: string;
  clearBag: string;
  tailgating: string;
  visitorSection: string;
  accessibility: string;
  notes?: string | null;
  sources?: string[];
  entry?: StadiumEntryDetails;
  lastVerified: string;
  provenance: Provenance;
}

export interface ProviderHealth {
  id: string;
  label: string;
  mode: "fixture" | "production";
  status: "operational" | "not_configured" | "degraded";
  lastSuccess: string | null;
  cadence: string;
  note: string;
}
