"use client";

import { Fragment, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Search,
} from "lucide-react";
import {
  PORTAL_STATUS_LABELS,
  portalEnteredTotal,
  portalRowsFor,
  portalStatusCounts,
  portalTotalsFor,
  portalWindowState,
} from "@/lib/portal-status.mjs";
import { portalWindowStatus } from "@/lib/portal-window";
import { portalLastVerified } from "@/lib/portal-view";
import { portalBoardHeading, portalTeamHeading } from "@/lib/portal-titles";
import { sourceHref } from "@/lib/source-display";
import type { PortalCycle, PortalRecord, Team } from "@/lib/types";
import { TeamMark } from "./broadcast/primitives";
import {
  DataBoardEmpty,
  DataBoardHero,
  DataBoardSummary,
  formatDataDate,
} from "./data-board-primitives";
import { MobileDataCard, MobileDataCardStack } from "./polish/mobile-data-card";
import { PortalWindowSection, TransferPortalGuide } from "./transfer-portal-guide";

/** Records rendered into the HTML before "Show more" takes over. */
export const PORTAL_PAGE_SIZE = 50;

const ALL = "all";

interface TransferPortalBoardProps {
  /** The cycle this address shows: the current one, or an archive at /transfer-portal/<id>. */
  cycle: PortalCycle;
  /** The cycle /transfer-portal shows. */
  currentCycle: PortalCycle;
  /** Rows of `cycle`, every status. */
  records: readonly PortalRecord[];
  /** The newest earlier cycle that has rows. */
  previousCycle: PortalCycle | null;
  previousRecords: readonly PortalRecord[];
  teams: readonly Team[];
  /** Calendar date decided by the server clock (America/New_York). */
  today: string;
  /** `?on=` preview date, validated on the server. Null unless previewing. */
  previewDate: string | null;
  teamSlug?: string;
}

interface Filters {
  program: string;
  conference: string;
  position: string;
  status: string;
  player: string;
}

const emptyFilters: Filters = { program: ALL, conference: ALL, position: ALL, status: ALL, player: "" };

function signed(value: number) {
  return `${value > 0 ? "+" : ""}${value}`;
}

function fallbackTeamLabel(slug: string) {
  return slug
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function longDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function hostnameFor(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

/** Newest step first; names break ties so the order never shuffles between renders. */
function newestFirst(records: readonly PortalRecord[]) {
  return [...records].sort(
    (a, b) => b.eventDate.localeCompare(a.eventDate) || a.player.localeCompare(b.player),
  );
}

/** The four programs with the most recorded movement. A stated plan to enter is not movement. */
function busiestMovers(records: readonly PortalRecord[], teams: readonly Team[]) {
  return teams
    .map((team) => ({ team, counts: portalTotalsFor(records, team.slug) }))
    .filter(({ counts }) => counts.incoming + counts.outgoing > 0)
    .sort(
      (a, b) =>
        b.counts.incoming + b.counts.outgoing - (a.counts.incoming + a.counts.outgoing) ||
        a.team.shortName.localeCompare(b.team.shortName),
    )
    .slice(0, 4);
}

function matchesFilters(record: PortalRecord, filters: Filters, teamBySlug: ReadonlyMap<string, Team>) {
  if (filters.program !== ALL && record.fromTeamId !== filters.program && record.toTeamId !== filters.program) {
    return false;
  }
  if (filters.conference !== ALL) {
    const origin = teamBySlug.get(record.fromTeamId)?.conference;
    const destination = record.toTeamId ? teamBySlug.get(record.toTeamId)?.conference : undefined;
    if (origin !== filters.conference && destination !== filters.conference) return false;
  }
  if (filters.position !== ALL && record.position !== filters.position) return false;
  if (filters.status !== ALL && record.status !== filters.status) return false;
  const needle = filters.player.trim().toLowerCase();
  if (needle && !record.player.toLowerCase().includes(needle)) return false;
  return true;
}

/**
 * What a stated plan does and does not mean on this date. Before the window
 * nobody without an exception can have entered. Once it opens a player may be
 * in the portal before a source confirms it, so the page claims only that.
 */
function announcedNote(count: number, state: ReturnType<typeof portalWindowState>, where: "as entered" | "above") {
  const one = count === 1;
  const lead = `${count} ${one ? "player has" : "players have"} said they plan to enter.`;
  return state === "before"
    ? `${lead} ${one ? "That player is" : "Those players are"} not in the portal and not counted ${where}.`
    : `${lead} No entry is confirmed here yet, so ${one ? "that player is" : "those players are"} not counted ${where}.`;
}

/** An `announced` player has not entered, so there is no destination to speak of yet. */
function destinationLabel(record: PortalRecord, teamBySlug: ReadonlyMap<string, Team>) {
  if (!record.toTeamId) return record.status === "announced" ? "None yet" : "No destination yet";
  return teamBySlug.get(record.toTeamId)?.shortName ?? fallbackTeamLabel(record.toTeamId);
}

function TransferNote({ note }: { note: string }) {
  return (
    <details className="db-expandable-note">
      <summary>
        <span>{note}</span>
        <span className="db-expandable-note__action">
          <span>Read note</span>
          <span>Hide note</span>
          <ChevronDown size={15} aria-hidden="true" />
        </span>
      </summary>
      <p>{note}</p>
    </details>
  );
}

function StatusBadge({ status }: { status: PortalRecord["status"] }) {
  return <span className={`db-status db-status--${status}`}>{PORTAL_STATUS_LABELS[status]}</span>;
}

function SourceCell({ record }: { record: PortalRecord }) {
  const cited = record.sources.length > 0 && record.sourceKinds.length === record.sources.length;
  if (!cited) {
    return <span className={`db-confidence db-confidence--${record.confidence}`}>{record.confidence}</span>;
  }
  return (
    <>
      {record.sources.map((url, index) => {
        const href = sourceHref(url);
        if (!href) return null;
        const publisher = record.sourcePublishers[index];
        return (
          <a className="db-source-link" href={href} key={url} rel="nofollow noreferrer noopener" target="_blank">
            {publisher || hostnameFor(url)}
          </a>
        );
      })}
    </>
  );
}

function MoverCards({
  movers,
}: {
  movers: ReturnType<typeof busiestMovers>;
}) {
  return (
    <div className="db-movers-grid">
      {movers.map(({ team, counts }) => (
        <a className="apex-portal-card db-mover-card" href={`/transfer-portal/${team.slug}`} key={team.slug}>
          <div className="apex-portal-top">
            <TeamMark team={team} />
            <div>
              <h3>{team.shortName}</h3>
              <span>{team.conference}</span>
            </div>
          </div>
          <div className="apex-portal-counts">
            <div>
              <strong>{counts.incoming}</strong>
              <span>
                <ArrowDownLeft size={14} aria-hidden="true" />
                Incoming
              </span>
            </div>
            <div>
              <strong>{counts.outgoing}</strong>
              <span>
                <ArrowUpRight size={14} aria-hidden="true" />
                Outgoing
              </span>
            </div>
          </div>
          <div className="db-mover-card__net">
            <span>Net movement</span>
            <strong>{signed(counts.incoming - counts.outgoing)}</strong>
          </div>
        </a>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------- program ledger */

function TeamLedger({
  idPrefix,
  title,
  level = 2,
  direction,
  records,
  teamBySlug,
  emptyText,
}: {
  idPrefix: string;
  title: string;
  /** Heading level, so a ledger nested in a section does not skip a level. */
  level?: 2 | 3;
  direction: "incoming" | "outgoing";
  records: readonly PortalRecord[];
  teamBySlug: ReadonlyMap<string, Team>;
  emptyText: string;
}) {
  return (
    <section className="db-ledger" aria-labelledby={`${idPrefix}-${direction}`}>
      <header className="db-ledger__header">
        <div>
          {direction === "incoming" ? (
            <ArrowDownLeft size={18} aria-hidden="true" />
          ) : (
            <ArrowUpRight size={18} aria-hidden="true" />
          )}
          {level === 3 ? (
            <h3 id={`${idPrefix}-${direction}`} className="font-display">
              {title}
            </h3>
          ) : (
            <h2 id={`${idPrefix}-${direction}`} className="font-display">
              {title}
            </h2>
          )}
        </div>
        <span>{records.length}</span>
      </header>
      <div className="db-ledger__rows">
        {records.length ? (
          newestFirst(records).map((record) => {
            const partnerSlug = direction === "incoming" ? record.fromTeamId : record.toTeamId;
            const partner = partnerSlug ? teamBySlug.get(partnerSlug) : undefined;
            return (
              <article className="db-ledger-row" data-direction={direction} key={record.id}>
                <span className="db-position-tag">{record.position}</span>
                <div>
                  <strong>
                    <a href={`/players/${record.playerSlug}`}>{record.player}</a>
                  </strong>
                  <span>
                    {partnerSlug ? (
                      <>
                        {direction === "incoming" ? "From" : "To"}{" "}
                        {partner ? (
                          <a href={`/teams/${partner.slug}`}>{partner.shortName}</a>
                        ) : (
                          fallbackTeamLabel(partnerSlug)
                        )}
                      </>
                    ) : (
                      destinationLabel(record, teamBySlug)
                    )}
                  </span>
                </div>
                <div className="db-ledger-row__meta">
                  <StatusBadge status={record.status} />
                  <time dateTime={record.eventDate}>{formatDataDate(record.eventDate)}</time>
                </div>
                {record.notes ? <TransferNote note={record.notes} /> : null}
              </article>
            );
          })
        ) : (
          <p className="db-ledger__empty">{emptyText}</p>
        )}
      </div>
    </section>
  );
}

function TeamPortalLedger({
  team,
  cycle,
  records,
  previousCycle,
  previousRecords,
  today,
  previewDate,
  teamBySlug,
}: {
  team: Team;
  cycle: PortalCycle;
  records: readonly PortalRecord[];
  previousCycle: PortalCycle | null;
  previousRecords: readonly PortalRecord[];
  today: string;
  previewDate: string | null;
  teamBySlug: ReadonlyMap<string, Team>;
}) {
  const state = portalWindowState(cycle, today);
  // One rule decides what a ledger counts: a stated plan to enter is listed apart.
  const { incoming, outgoing, announced } = portalRowsFor(records, team.slug);
  const previous = previousCycle && previousCycle.id !== cycle.id ? previousRecords : [];
  const { incoming: previousIncoming, outgoing: previousOutgoing } = portalRowsFor(previous, team.slug);
  const net = incoming.length - outgoing.length;
  // The newest date a source was opened for a record involving this program,
  // across cycles. The 2026 compilation carries its own date on every row.
  const lastVerified = portalLastVerified(team.slug);
  const previousNet = previousIncoming.length - previousOutgoing.length;
  const opens = longDate(cycle.opens);
  const closes = longDate(cycle.closes);
  const windowNote =
    state === "before"
      ? `The window opens ${opens}.`
      : state === "during"
        ? `The window is open and closes ${closes}.`
        : `The window closed ${closes}.`;
  const noneYet = state === "before" && records.length === 0;

  return (
    <div className="db-page db-page--portal">
      <DataBoardHero
        eyebrow={`Transfer portal · Program ledger · ${cycle.label}`}
        title={portalTeamHeading(team)}
        description={`${incoming.length} in and ${outgoing.length} out in the ${cycle.label}${
          announced.length ? `, plus ${announced.length} stated ${announced.length === 1 ? "plan" : "plans"} to enter` : ""
        }. ${lastVerified ? `Last verified change: ${formatDataDate(lastVerified.date)}.` : "No verified change recorded yet."}`}
        action={
          <div className="db-net-score" data-positive={net >= 0}>
            <span>Net movement · {cycle.label}</span>
            <strong className="font-display">{signed(net)}</strong>
          </div>
        }
      />
      <section className="apex-container db-team-ledger-summary" aria-label={`${team.shortName} transfer totals`}>
        <a href="/transfer-portal">
          <ArrowRight size={16} aria-hidden="true" />
          Full portal board
        </a>
        <div>
          <a className="underline" href={`/teams/${team.slug}`}>{team.shortName} team page</a>
          <span><b>{incoming.length}</b> {cycle.label} incoming</span>
          <span><b>{outgoing.length}</b> {cycle.label} outgoing</span>
          <span><b>{signed(net)}</b> net</span>
        </div>
        {previousCycle ? (
          <div>
            <a href={`#ledger-${previousCycle.id}-incoming`}>{previousCycle.label} totals</a>
            <span><b>{previousIncoming.length}</b> incoming</span>
            <span><b>{previousOutgoing.length}</b> outgoing</span>
            <span><b>{signed(previousNet)}</b> net</span>
          </div>
        ) : null}
        <p>
          <span>{cycle.label}. {windowNote}</span>{" "}
          <span>
            {lastVerified ? (
              <>
                Last verified change: <time dateTime={lastVerified.date}>{formatDataDate(lastVerified.date)}</time>
                {lastVerified.cycle.id !== cycle.id ? ` in the ${lastVerified.cycle.label}.` : "."}
              </>
            ) : (
              "No verified change recorded yet."
            )}
          </span>
          {announced.length ? (
            <span>
              {" "}{announcedNote(announced.length, state, "above")}
            </span>
          ) : null}
          {previewDate ? <span> Previewing as of {longDate(previewDate)}.</span> : null}
        </p>
      </section>
      <div className="apex-container db-ledger-grid">
        <TeamLedger
          idPrefix="ledger"
          title="Incoming"
          direction="incoming"
          records={incoming}
          teamBySlug={teamBySlug}
          emptyText={
            noneYet
              ? `No ${cycle.season} incoming records yet. The window opens ${opens}.`
              : `No ${cycle.season} incoming records are listed for ${team.shortName}.`
          }
        />
        <TeamLedger
          idPrefix="ledger"
          title="Outgoing"
          direction="outgoing"
          records={outgoing}
          teamBySlug={teamBySlug}
          emptyText={
            noneYet
              ? `No ${cycle.season} outgoing records yet. The window opens ${opens}.`
              : `No ${cycle.season} outgoing records are listed for ${team.shortName}.`
          }
        />
      </div>
      {announced.length ? (
        <section className="apex-container db-section" aria-labelledby="ledger-announced">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">{state === "before" ? "Not in the portal yet" : "No confirmed entry"}</span>
              <h2 id="ledger-announced" className="font-display">
                Plans to enter ({announced.length})
              </h2>
            </div>
            <p>Saying so is not entering, so these players are listed apart from the counts above.</p>
          </div>
          <ul className="db-announced-list">
            {announced.map((record) => (
              <li key={record.id}>
                <span className="db-position-tag">{record.position}</span>
                <strong><a href={`/players/${record.playerSlug}`}>{record.player}</a></strong>
                <span>Said {formatDataDate(record.eventDate)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {previousCycle ? (
        <section className="apex-container db-section db-section--archive" aria-labelledby="portal-previous-cycle-title">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">Earlier cycle</span>
              <h2 id="portal-previous-cycle-title" className="font-display">
                {previousCycle.label}
              </h2>
            </div>
            <p>
              {previousCycle.recordCount} dated moves compiled {formatDataDate(previousCycle.asOf)}.{" "}
              <a href={`/transfer-portal/${previousCycle.id}`}>Open the {previousCycle.label} records</a>.
            </p>
          </div>
          <div className="db-ledger-grid">
            <TeamLedger
              idPrefix={`ledger-${previousCycle.id}`}
              title={`${previousCycle.label} incoming`}
              level={3}
              direction="incoming"
              records={previousIncoming}
              teamBySlug={teamBySlug}
              emptyText={`No ${previousCycle.label} incoming moves are listed for ${team.shortName}.`}
            />
            <TeamLedger
              idPrefix={`ledger-${previousCycle.id}`}
              title={`${previousCycle.label} outgoing`}
              level={3}
              direction="outgoing"
              records={previousOutgoing}
              teamBySlug={teamBySlug}
              emptyText={`No ${previousCycle.label} outgoing moves are listed for ${team.shortName}.`}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------- cycle board */

function heroCopy(cycle: PortalCycle, state: ReturnType<typeof portalWindowState>, recordCount: number) {
  const opens = longDate(cycle.opens);
  const closes = longDate(cycle.closes);
  if (state === "before") {
    return {
      description: `The NCAA transfer notification window for FBS football opens ${opens} and closes ${closes}. Until it opens, this page lists only announcements that cited sources confirm. A player who says they plan to enter has not entered.`,
      empty: {
        title: `No ${cycle.season} portal records yet`,
        description:
          "The window has not opened. A record appears here only when two independent sources, or one official school, conference or NCAA source, confirm the player's step.",
      },
    };
  }
  if (state === "during") {
    return {
      description: `The NCAA transfer notification window for FBS football is open from ${opens} to ${closes}. Each record names the player's own step: plans to enter, entered the portal, committed, or enrolled.`,
      empty: {
        title: `No sourced ${cycle.season} records yet`,
        description:
          "The window is open. Records appear as cited sources confirm each player's step. A data feed alone never publishes a row.",
      },
    };
  }
  return {
    description: recordCount
      ? `The NCAA transfer notification window for FBS football closed on ${closes}. These are the sourced records of the ${cycle.label}.`
      : `The NCAA transfer notification window for FBS football closed on ${closes}. Commitments and enrollments that follow the window are recorded here as cited sources confirm them.`,
    empty: {
      title: `No sourced ${cycle.season} records`,
      description: `The window closed on ${closes}. No ${cycle.season} record has met the source rule yet.`,
    },
  };
}

function CycleBoard({
  cycle,
  currentCycle,
  records,
  previousCycle,
  previousRecords,
  teams,
  today,
  previewDate,
}: Omit<TransferPortalBoardProps, "teamSlug">) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [limit, setLimit] = useState(PORTAL_PAGE_SIZE);
  const archive = cycle.id !== currentCycle.id;
  const state = portalWindowState(cycle, today);
  const teamBySlug = useMemo(() => new Map(teams.map((team) => [team.slug, team])), [teams]);
  const programOptions = useMemo(
    () => [...teams].sort((a, b) => a.shortName.localeCompare(b.shortName)),
    [teams],
  );
  const sorted = useMemo(() => newestFirst(records), [records]);
  const conferences = useMemo(
    () => [ALL, ...[...new Set(teams.map((team) => team.conference))].sort()],
    [teams],
  );
  const positions = useMemo(
    () => [
      ALL,
      ...[...new Set(sorted.map((record) => record.position).filter((value) => value && value !== "—"))].sort(),
    ],
    [sorted],
  );
  const filtered = useMemo(
    () => sorted.filter((record) => matchesFilters(record, filters, teamBySlug)),
    [sorted, filters, teamBySlug],
  );
  const filtering =
    filters.program !== ALL ||
    filters.conference !== ALL ||
    filters.position !== ALL ||
    filters.status !== ALL ||
    filters.player.trim() !== "";
  const shown = filtered.slice(0, limit);
  const counts = portalStatusCounts(records);
  const entered = portalEnteredTotal(records);
  const programTeams = useMemo(() => {
    const slugs = new Set<string>();
    for (const record of records) {
      slugs.add(record.fromTeamId);
      if (record.toTeamId) slugs.add(record.toTeamId);
    }
    return programOptions.filter((team) => slugs.has(team.slug));
  }, [records, programOptions]);
  const movers = useMemo(() => busiestMovers(records, programOptions), [records, programOptions]);
  const previousMovers = useMemo(
    () => (archive ? [] : busiestMovers(previousRecords, programOptions)),
    [archive, previousRecords, programOptions],
  );
  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setLimit(PORTAL_PAGE_SIZE);
  };
  const copy = heroCopy(cycle, state, records.length);

  return (
    <div className="db-page db-page--portal">
      <DataBoardHero
        eyebrow={`CFB transfers · ${cycle.label}${archive ? " · Archive" : ""}`}
        title={portalBoardHeading(cycle, currentCycle)}
        description={
          archive
            ? `Every move in the dated ${cycle.season} FBS transfer compilation: ${records.length} records by player, position, origin, destination, status and source confidence.`
            : copy.description
        }
        action={
          archive ? (
            <a className="db-hero-link" href="/transfer-portal">
              Current cycle: {currentCycle.season} window dates
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          ) : (
            <a className="db-hero-link" href="/methodology#portal">
              Portal methodology
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          )
        }
      />
      <DataBoardSummary
        label={`${cycle.season} transfer portal summary`}
        caption={
          records.length
            ? cycle.statusNote
            : `No ${cycle.season} records as of ${formatDataDate(cycle.asOf)}. Nothing is listed until it is sourced.`
        }
        items={
          archive
            ? [
                { label: "Verified transfers", value: records.length, emphasis: true },
                { label: "Programs tracked", value: teams.length },
                { label: "Compilation date", value: formatDataDate(cycle.asOf) },
              ]
            : [
                {
                  label: "Window opens",
                  value: <time dateTime={cycle.opens}>{formatDataDate(cycle.opens)}</time>,
                },
                {
                  label: "Window closes",
                  value: <time dateTime={cycle.closes}>{formatDataDate(cycle.closes)}</time>,
                },
                {
                  label: "Entered the portal",
                  value: entered,
                  emphasis: true,
                },
                { label: "Committed", value: counts.committed },
                { label: "Enrolled", value: counts.enrolled },
                {
                  // With no rows nothing has changed; the date is the last check for rows.
                  label: records.length ? "Last verified change" : "Checked for records",
                  value: (
                    <time dateTime={cycle.lastVerifiedChange}>{formatDataDate(cycle.lastVerifiedChange)}</time>
                  ),
                },
              ]
        }
      />
      {archive ? null : (
        <>
          <WindowNotice cycle={cycle} today={today} previewDate={previewDate} announced={counts.announced} />
          {/* The dates and who gets different ones sit above the records, where a
              reader who came for the window finds them without scrolling. */}
          <PortalWindowSection cycle={cycle} />
        </>
      )}
      {archive && movers.length ? (
        <section className="apex-container db-section" aria-labelledby="busiest-movers-title">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">Roster velocity</span>
              <h2 id="busiest-movers-title" className="font-display">
                Busiest movers
              </h2>
            </div>
            <p>Programs with the most recorded movement in the {cycle.label}.</p>
          </div>
          <MoverCards movers={movers} />
        </section>
      ) : null}

      <section className="apex-container db-section db-section--table" id="portal-table" aria-labelledby="portal-table-title">
        <div className="db-table-toolbar">
          <div>
            <span className="db-eyebrow">{archive ? "Complete ledger" : "Sourced records"}</span>
            <h2 id="portal-table-title" className="font-display">
              {archive ? "Player movement" : "Portal records"}
            </h2>
          </div>
          <fieldset className="db-filters db-filters--portal">
            <legend className="sr-only">Filter portal records</legend>
            <label>
              <span>Program</span>
              <select onChange={(event) => update({ program: event.target.value })} value={filters.program}>
                <option value={ALL}>All programs</option>
                {programOptions.map((team) => (
                  <option key={team.slug} value={team.slug}>
                    {team.shortName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Conference</span>
              <select onChange={(event) => update({ conference: event.target.value })} value={filters.conference}>
                {conferences.map((item) => (
                  <option key={item} value={item}>
                    {item === ALL ? "All conferences" : item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Position</span>
              <select onChange={(event) => update({ position: event.target.value })} value={filters.position}>
                {positions.map((item) => (
                  <option key={item} value={item}>
                    {item === ALL ? "All positions" : item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Status</span>
              <select onChange={(event) => update({ status: event.target.value })} value={filters.status}>
                <option value={ALL}>All statuses</option>
                {(["announced", "entered", "committed", "enrolled"] as const).map((item) => (
                  <option key={item} value={item}>
                    {PORTAL_STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="db-filter-search">
              <span>Player</span>
              <span className="db-filter-search__field">
                <Search size={15} aria-hidden="true" />
                <input
                  onChange={(event) => update({ player: event.target.value })}
                  placeholder="Search a player"
                  type="search"
                  value={filters.player}
                />
              </span>
            </label>
            <button className="db-filter-reset" disabled={!filtering} onClick={() => update(emptyFilters)} type="button">
              Clear filters
            </button>
          </fieldset>
        </div>
        <p className="db-result-count" aria-live="polite">
          {filtering ? (
            <>
              Showing <strong>{shown.length}</strong> of <strong>{filtered.length}</strong> matching records
            </>
          ) : filtered.length > limit ? (
            <>
              Showing <strong>{shown.length}</strong> of <strong>{filtered.length}</strong> records
            </>
          ) : (
            <>
              <strong>{filtered.length}</strong> {filtered.length === 1 ? "record" : "records"}
            </>
          )}
        </p>
        {shown.length ? (
          <>
            <section
              className="db-table-wrap db-desktop-data-table"
              tabIndex={0}
              aria-label="Scrollable portal movement table"
            >
              <table className="db-table db-table--portal">
                <caption>
                  Each row names the player&apos;s step and the date of that step. Player names open player records; program names open program pages.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Player</th>
                    <th scope="col">Position</th>
                    <th scope="col">Origin</th>
                    <th scope="col">Destination</th>
                    <th scope="col">Status</th>
                    <th scope="col">Status date</th>
                    <th scope="col">{archive ? "Confidence" : "Source"}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((record) => {
                    const origin = teamBySlug.get(record.fromTeamId);
                    const destination = record.toTeamId ? teamBySlug.get(record.toTeamId) : undefined;
                    return (
                      <Fragment key={record.id}>
                        <tr className="db-data-row" data-has-note={Boolean(record.notes)} data-status={record.status}>
                          <td data-label="Player" className="db-primary-cell">
                            <a className="db-player-link" href={`/players/${record.playerSlug}`}>
                              {record.player}
                            </a>
                            {record.notes ? (
                              <div className="db-mobile-note">
                                <TransferNote note={record.notes} />
                              </div>
                            ) : null}
                          </td>
                          <td data-label="Position">
                            <span className="db-position-tag">{record.position}</span>
                          </td>
                          <td data-label="Origin">
                            {origin ? (
                              <a className="db-team-link" href={`/teams/${origin.slug}`}>
                                {origin.shortName}
                              </a>
                            ) : (
                              fallbackTeamLabel(record.fromTeamId)
                            )}
                          </td>
                          <td data-label="Destination">
                            {destination ? (
                              <a className="db-team-link" href={`/teams/${destination.slug}`}>
                                {destinationLabel(record, teamBySlug)}
                              </a>
                            ) : (
                              destinationLabel(record, teamBySlug)
                            )}
                          </td>
                          <td data-label="Status">
                            <StatusBadge status={record.status} />
                          </td>
                          <td data-label="Status date">
                            <time dateTime={record.eventDate}>{formatDataDate(record.eventDate)}</time>
                          </td>
                          <td data-label="Source" className="db-source-cell">
                            <SourceCell record={record} />
                          </td>
                        </tr>
                        {record.notes ? (
                          <tr className="db-note-row">
                            <td colSpan={7}>
                              <TransferNote note={record.notes} />
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </section>
            <MobileDataCardStack label="Transfer portal records">
              {shown.map((record) => (
                <MobileDataCard
                  key={`mobile-${record.id}`}
                  title={record.player}
                  subtitle={PORTAL_STATUS_LABELS[record.status]}
                  summary={[
                    { label: "Position", value: record.position },
                    {
                      label: "Origin",
                      value: teamBySlug.get(record.fromTeamId)?.shortName ?? fallbackTeamLabel(record.fromTeamId),
                    },
                    { label: "Destination", value: destinationLabel(record, teamBySlug) },
                  ]}
                  details={[
                    {
                      label: "Status date",
                      value: <time dateTime={record.eventDate}>{formatDataDate(record.eventDate)}</time>,
                    },
                    { label: "Status", value: PORTAL_STATUS_LABELS[record.status] },
                    { label: archive ? "Confidence" : "Source", value: <SourceCell record={record} /> },
                    { label: "Source note", value: record.notes ?? "No additional note published." },
                  ]}
                  action={
                    <a href={`/players/${record.playerSlug}`}>
                      Open player record
                      <ArrowRight aria-hidden="true" />
                    </a>
                  }
                />
              ))}
            </MobileDataCardStack>
          </>
        ) : (
          <DataBoardEmpty
            title={filtering ? "No records match these filters" : copy.empty.title}
            description={filtering ? "Clear the filters to see every record in this cycle." : copy.empty.description}
            action={
              filtering ? (
                <button className="db-empty__button" onClick={() => update(emptyFilters)} type="button">
                  Clear filters
                </button>
              ) : archive ? (
                <a href="/transfer-portal">Current cycle window dates</a>
              ) : previousCycle ? (
                <a href={`/transfer-portal/${previousCycle.id}`}>See the {previousCycle.label} records</a>
              ) : (
                <a href="/teams">Browse all teams</a>
              )
            }
          />
        )}
        {filtered.length > limit ? (
          <div className="db-show-more">
            <button className="db-show-more__button" onClick={() => setLimit(limit + PORTAL_PAGE_SIZE)} type="button">
              Show {Math.min(PORTAL_PAGE_SIZE, filtered.length - limit)} more records
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            <p className="db-quiet-caption">
              This page lists {PORTAL_PAGE_SIZE} records at a time. Every record for a program is also on that
              program&apos;s ledger, which works without scripts.
            </p>
          </div>
        ) : !filtering && records.length > PORTAL_PAGE_SIZE ? (
          <p className="db-quiet-caption">Every record in this cycle is now shown.</p>
        ) : null}
        {programTeams.length ? (
          <nav className="db-program-index" aria-label="Program ledgers">
            <h3 className="db-eyebrow">Program ledgers · {cycle.label}</h3>
            <p>Each ledger lists every record for that program in this cycle.</p>
            <ul>
              {programTeams.map((team) => (
                <li key={team.slug}>
                  <a href={`/transfer-portal/${team.slug}`}>{team.shortName}</a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </section>

      {!archive && previousCycle ? (
        <section className="apex-container db-section" aria-labelledby="portal-previous-title">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">Earlier cycle</span>
              <h2 id="portal-previous-title" className="font-display">
                {previousCycle.label} records
              </h2>
            </div>
            <p>
              {previousCycle.recordCount} dated moves compiled {formatDataDate(previousCycle.asOf)}.{" "}
              <a href={`/transfer-portal/${previousCycle.id}`}>Open the {previousCycle.label} records</a>.
            </p>
          </div>
          <MoverCards movers={previousMovers} />
        </section>
      ) : null}

      <TransferPortalGuide cycle={cycle} currentCycle={currentCycle} variant={archive ? "archive" : "current"} />
    </div>
  );
}

function WindowNotice({
  cycle,
  today,
  previewDate,
  announced,
}: {
  cycle: PortalCycle;
  today: string;
  previewDate: string | null;
  announced: number;
}) {
  const state = portalWindowState(cycle, today);
  const source = sourceHref(cycle.windowSourceUrl);
  // The countdown is main's wording, judged on the same Eastern date as the
  // state above so the two cannot disagree. Noon UTC of a calendar date is
  // still that date in America/New_York.
  const countdown = state === "before" ? portalWindowStatus(Date.parse(`${today}T12:00:00Z`)) : null;
  return (
    <section className="apex-container db-window-notice" aria-label={`${cycle.label} window status`} data-state={state}>
      <p className="db-window-notice__status">
        <strong>
          {state === "before"
            ? `Not open yet. Opens ${longDate(cycle.opens)}.`
            : state === "during"
              ? `Open now. Closes ${longDate(cycle.closes)}.`
              : `Closed. The window ended ${longDate(cycle.closes)}.`}
        </strong>
        <span>
          The NCAA lists the Division I notification window for FBS football as{" "}
          <time dateTime={cycle.opens}>{longDate(cycle.opens)}</time> to{" "}
          <time dateTime={cycle.closes}>{longDate(cycle.closes)}</time>. Limited exceptions may apply.
          {cycle.windowChecked ? <> Checked {formatDataDate(cycle.windowChecked)}.</> : null}
          {source ? (
            <>
              {" "}
              <a href={source} rel="nofollow noreferrer noopener" target="_blank">
                {cycle.windowSourceTitle ?? "NCAA transfer window dates"}
              </a>
            </>
          ) : null}
        </span>
      </p>
      <p>
        {countdown ? <strong>{countdown}</strong> : null}
        <span>Players must give notice in this window unless an exception applies.</span>
      </p>
      {announced ? (
        <p>
          {announcedNote(announced, state, "as entered")}
        </p>
      ) : null}
      {previewDate ? (
        <p className="db-window-notice__preview">
          Previewing as of {longDate(previewDate)}. The live page follows the server clock.
        </p>
      ) : null}
    </section>
  );
}

export function TransferPortalBoard({
  cycle,
  currentCycle,
  records,
  previousCycle,
  previousRecords,
  teams,
  today,
  previewDate,
  teamSlug,
}: TransferPortalBoardProps) {
  const teamBySlug = new Map(teams.map((team) => [team.slug, team]));
  const scopedTeam = teamSlug ? teamBySlug.get(teamSlug) : undefined;
  if (scopedTeam) {
    return (
      <TeamPortalLedger
        team={scopedTeam}
        cycle={cycle}
        records={records}
        previousCycle={previousCycle}
        previousRecords={previousRecords}
        today={today}
        previewDate={previewDate}
        teamBySlug={teamBySlug}
      />
    );
  }
  return (
    <CycleBoard
      cycle={cycle}
      currentCycle={currentCycle}
      records={records}
      previousCycle={previousCycle}
      previousRecords={previousRecords}
      teams={teams}
      today={today}
      previewDate={previewDate}
    />
  );
}
