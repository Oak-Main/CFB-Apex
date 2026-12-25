import Image from "next/image";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import {
  conferenceLabel,
  playerSlug,
  published,
  teamStyle,
  type BroadcastTeam,
  type HomepageData,
  type StadiumPreview,
} from "@/lib/homepage";
import { BroadcastButton, LaneHeading, TeamMark } from "./primitives";

export function RankingsLane({
  pollTables,
  teams,
}: Pick<HomepageData, "pollTables" | "teams">) {
  const poll = pollTables.find((table) => table.poll === "ap");
  const releaseLabel = poll?.release_date?.match(/[A-Z][a-z]+ \d{1,2}/)?.[0] ?? "Latest";
  const bySlug = new Map(teams.map((team) => [team.slug, team]));
  const rows = [...(poll?.rankings ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5);
  return (
    <section className="apex-lane" aria-labelledby="rankings-title">
      <LaneHeading
        id="rankings-title"
        eyebrow="THE NATIONAL PICTURE"
        title="Rankings"
        href="/rankings"
        linkLabel="Full Top 25"
      />
      <div className="apex-rank-board">
        <div className="apex-rank-board-top">
          <strong>AP TOP 25</strong>
          <span>{poll?.release_date ?? "Not published"} · Points</span>
        </div>
        {rows.length === 0 && (
          <p className="apex-empty">Rankings not published.</p>
        )}
        {rows.map((row) => {
          const team = bySlug.get(row.team_slug ?? "");
          return (
            <a
              className="apex-rank-row"
              href={team ? `/teams/${team.slug}` : "/rankings"}
              key={row.rank}
            >
              <span className="apex-rank-number">{row.rank}</span>
              {team && <TeamMark team={team} size="sm" />}
              <span className="apex-rank-name">
                <strong>{team?.shortName ?? row.team}</strong>
                <small>
                  {team ? conferenceLabel(team.conference) : "Not published"}
                </small>
              </span>
              <span className="apex-rank-record">{published(row.record)}</span>
              <strong className="apex-rank-points">
                {row.points == null
                  ? "Not published"
                  : row.points.toLocaleString("en-US")}
              </strong>
            </a>
          );
        })}
      </div>
      <p className="apex-data-note">
        Released {poll?.release_date ?? "Not published"}. Records shown at poll
        release.
      </p>
    </section>
  );
}

export function PortalLane({
  portalCounts,
  teams,
  portalAsOf,
  portalCycleLabel,
}: Pick<HomepageData, "portalCounts" | "teams" | "portalAsOf" | "portalCycleLabel">) {
  const bySlug = new Map(teams.map((team) => [team.slug, team]));
  const rows = portalCounts
    .filter((row) => bySlug.has(row.teamSlug))
    .slice(0, 4);
  return (
    <section className="apex-lane" aria-labelledby="portal-title">
      <LaneHeading
        id="portal-title"
        eyebrow="NEW THREADS. NEW POSSIBILITIES."
        title="Portal movers"
        href="/transfer-portal"
        linkLabel="Track the portal"
      />
      <div className="apex-portal-grid">
        {rows.length === 0 && (
          <p className="apex-empty">Transfer counts not published.</p>
        )}
        {rows.map((row) => {
          const team = bySlug.get(row.teamSlug);
          if (!team) return null;
          return (
            <a
              className="apex-portal-card"
              href={`/transfer-portal/${team.slug}`}
              style={teamStyle(team.color)}
              key={team.slug}
            >
              <div className="apex-portal-top">
                <TeamMark team={team} />
                <div>
                  <h3>{team.shortName}</h3>
                  <span>{conferenceLabel(team.conference)}</span>
                </div>
              </div>
              <div className="apex-portal-counts">
                <div>
                  <strong data-published={row.incoming != null}>
                    {published(row.incoming)}
                  </strong>
                  <span>
                    <ArrowDownLeft size={14} aria-hidden="true" />
                    Incoming
                  </span>
                </div>
                <div>
                  <strong data-published={row.outgoing != null}>
                    {published(row.outgoing)}
                  </strong>
                  <span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                    Outgoing
                  </span>
                </div>
              </div>
            </a>
          );
        })}
      </div>
      <p className="apex-data-note">
        Recorded moves{portalCycleLabel ? ` in the ${portalCycleLabel}` : ""}, not complete team totals · As of{" "}
        {portalAsOf ?? "Not published"}.
      </p>
    </section>
  );
}

export function FantasyLane({
  fantasyNotes,
  teams,
  fantasyAsOf,
  cleanMode,
  onModeRequest,
}: Pick<HomepageData, "fantasyNotes" | "teams" | "fantasyAsOf"> & {
  cleanMode: boolean;
  onModeRequest: () => void;
}) {
  const bySlug = new Map(teams.map((team) => [team.slug, team]));
  const notes = [...fantasyNotes]
    .filter((note) => bySlug.has(note.team))
    .slice(0, 6);
  return (
    <section className="apex-lane" aria-labelledby="fantasy-title">
      <LaneHeading
        id="fantasy-title"
        eyebrow={fantasyAsOf ? `WEEK 1 NOTES · AS OF ${fantasyAsOf}` : "YOUR LINEUP. YOUR EDGE."}
        title="Fantasy starts"
        href="/dfs"
        linkLabel="Fantasy hub"
      />
      {fantasyAsOf ? (
        <p className="apex-data-note">
          These are opening-week notes published {fantasyAsOf} — they are kept for reference, not
          refreshed weekly, until a new research package ships.
        </p>
      ) : null}
      <div className="apex-fantasy-grid">
        {notes.length === 0 && (
          <p className="apex-empty">Player notes not published.</p>
        )}
        {notes.map((note) => {
          const team = bySlug.get(note.team);
          if (!team) return null;
          return (
            <a
              className="apex-player-card"
              href={cleanMode ? "/dfs" : `/players/${playerSlug(note.player)}`}
              key={note.id}
            >
              <TeamMark team={team} size="md" />
              <span className="apex-player-info">
                <strong>{note.player}</strong>
                <span>
                  <b>{published(note.position)}</b> · {team.shortName}
                </span>
                <small>
                  {cleanMode
                    ? "Analyst rank hidden in Clean Mode"
                    : (note.projection?.value ?? "Not published")}
                </small>
                {!cleanMode && note.projection?.outlet && (
                  <small>{note.projection.outlet}</small>
                )}
              </span>
            </a>
          );
        })}
      </div>
      <div className="apex-fantasy-notice">
        <span>
          Published Week 1 notes · As of {fantasyAsOf ?? "Not published"}. Not a
          current-week recommendation.
        </span>
        {cleanMode && (
          <button type="button" onClick={onModeRequest}>
            <ShieldCheck size={14} aria-hidden="true" />
            Review fantasy disclosure
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

export function PreseasonLane({
  preseasonRatings,
  teams,
}: Pick<HomepageData, "preseasonRatings" | "teams">) {
  const rows = teams
    .map((team) => ({ team, rating: preseasonRatings[team.slug] }))
    .filter((row) => row.rating?.sp != null)
    .sort(
      (a, b) =>
        (a.rating.sp?.rank ?? Infinity) - (b.rating.sp?.rank ?? Infinity),
    )
    .slice(0, 5);
  return (
    <section className="apex-lane" aria-labelledby="preseason-title">
      <LaneHeading
        id="preseason-title"
        eyebrow="BEYOND THE POLL"
        title="SP+ & FPI"
        href="/rankings"
        linkLabel="All ratings"
      />
      <div className="apex-rating-strip">
        {rows.length === 0 && (
          <p className="apex-empty">SP+ ratings not published.</p>
        )}
        {rows.map(({ team, rating }) => (
          <a
            className="apex-rating-item"
            href={`/teams/${team.slug}`}
            key={team.slug}
          >
            <span>{published(rating.sp?.rank)}</span>
            <TeamMark team={team} size="sm" />
            <div>
              <span>{team.shortName}</span>
              <strong>
                {rating.sp?.overall == null
                  ? "Not published"
                  : `${rating.sp.overall > 0 ? "+" : ""}${rating.sp.overall.toFixed(1)}`}
              </strong>
              <small>SP+ rating</small>
            </div>
          </a>
        ))}
      </div>
      <p className="apex-data-note">
        Retained SP+ and FPI snapshot · {rows[0]?.rating.as_of ?? "Not published"}
        {" "}· Newer ratings have not been verified here.
      </p>
    </section>
  );
}

export function GamedayLane({
  stadium,
  team,
}: {
  stadium?: StadiumPreview;
  team?: BroadcastTeam;
}) {
  return (
    <section className="apex-lane" aria-labelledby="gameday-title">
      <LaneHeading
        id="gameday-title"
        eyebrow="THE GAME IS ONLY HALF THE TRIP"
        title="Gameday"
        href="/stadiums"
        linkLabel="All stadium guides"
      />
      {stadium ? (
        <div
          className="apex-gameday-card"
          style={teamStyle(team?.color ?? "var(--primary)")}
        >
          <div className="apex-gameday-image">
            {stadium.image && (
              <Image
                sizes="(max-width: 600px) 100vw, 50vw"
                src={stadium.image}
                alt={
                  stadium.imageIsIllustration
                    ? "Illustrative college football stadium atmosphere, not a photograph of this venue"
                    : stadium.name
                }
                width={1024}
                height={1024}
                loading="lazy"
                unoptimized
                decoding="async"
              />
            )}
            {stadium.imageIsIllustration && (
              <span>Stadium atmosphere · Illustration</span>
            )}
          </div>
          <div className="apex-gameday-copy">
            <div className="apex-gameday-location">
              <MapPin size={16} aria-hidden="true" />
              {published(stadium.city)}
            </div>
            <h3 className="text-balance">{stadium.name}</h3>
            <p>
              <strong>
                {stadium.capacity != null && stadium.capacity > 0
                  ? stadium.capacity.toLocaleString("en-US")
                  : "Not published"}
              </strong>{" "}
              capacity {team ? `· Home of ${team.name}` : ""}
            </p>
            <p>Parking. Tailgating. The way to your seat.</p>
            <BroadcastButton href={`/stadiums/${stadium.slug}`}>
              Explore the stadium guide
            </BroadcastButton>
          </div>
        </div>
      ) : (
        <p className="apex-empty">Stadium guide not published.</p>
      )}
    </section>
  );
}
