"use client";

import { finalsAfterCutoff } from "@/lib/source-display";

import { featuredGame, weekGames, type HomepageData } from "@/lib/homepage";
import { HOME_AEO_GUIDE } from "@/lib/aeo-content";
import { AeoReferenceGuide } from "@/components/AeoReferenceGuide";
import { pollsForWeek, teamWithWeekRank } from "@/lib/week14-ap";
import { easternDate } from "@/lib/game-calendar";
import { broadcastEventForGame, refreshStorylines, reviewedPublicGameId, verifiedRefresh, type BoardWeekRow } from "@/lib/cfb-dataset";
import type { BoardWeekSelection } from "@/lib/week-cutover";
import { WeekSwitch, clockWeek, useBoardWeekCutover } from "./week-switch";
import { WeekHeaderStrip } from "./primitives";
import { MarqueeGame } from "./marquee-game";
import { NextKickoff } from "../postseason";
import { usePostseason } from "../postseason-schedule";
import { PortalWindowCard } from "../portal-window-card";
import { PostseasonDesk } from "./postseason-desk";
import { regularSeasonOver, showsPostseason } from "@/lib/season-state";
import { WeekScoreboard } from "./week-scoreboard";
import { SaturdayBoard } from "./saturday-board";
import { LaneHeading } from "./primitives";
import { FinalsStrip } from "./finals-strip";
import { PollsVsMachines } from "./polls-vs-machines";
import { CurrentMetricsLane } from "./current-metrics";
import {
  FantasyLane,
  GamedayLane,
  PortalLane,
  PreseasonLane,
  RankingsLane,
} from "./intelligence-lanes";

const stamp = (value: string | undefined) =>
  value && Number.isFinite(Date.parse(value))
    ? `${new Date(value).toISOString().slice(0, 10)} ${new Date(value).toISOString().slice(11, 16)} UTC`
    : null;

/** Each chip names its own cutoff; one week's release never restamps another's. */
function weekChips(board: BoardWeekRow | undefined, isLatest: boolean, apDate: string | null | undefined): string[] {
  if (!verifiedRefresh) return [];
  const source = board ?? { retrieved_at: verifiedRefresh.retrieved_at, results_verified_at: verifiedRefresh.results_verified_at, schedule_verified_at: verifiedRefresh.schedule_verified_at };
  const chips = [
    stamp(source.retrieved_at) && `${isLatest ? "REVIEWED" : "SNAPSHOT"} ${stamp(source.retrieved_at)}`,
    stamp(source.results_verified_at) && `${board?.results_partial ? "PARTIAL RESULTS" : "FINALS VERIFIED"} ${stamp(source.results_verified_at)}`,
    stamp(source.schedule_verified_at) && `SCHEDULE CHECKED ${stamp(source.schedule_verified_at)}`,
    board && stamp(board.records_verified_at) && `RECORDS CHECKED ${stamp(board.records_verified_at)}`,
    `AP POLL RELEASED ${apDate ?? "—"}`,
  ];
  return chips.filter((chip): chip is string => typeof chip === "string");
}

export function BroadcastHomepage({
  data,
  cleanMode,
  onModeRequest,
  selection,
}: {
  data: HomepageData;
  cleanMode: boolean;
  onModeRequest: () => void;
  /** Server-clock board week; absent only outside a request (tests, previews). */
  selection?: BoardWeekSelection;
}) {
  const weeks = data.boardWeeks ?? [];
  const latest = weeks.at(-1);
  const board = weeks.find((entry) => entry.week === selection?.week) ?? latest;
  const boardStart = board?.start ?? data.referenceDate;
  const boardTeams = data.teams.map((team) => teamWithWeekRank(team, board?.week));
  const boardPolls = pollsForWeek(data.pollTables, board?.week);
  const previousBoard = board ? weeks[weeks.indexOf(board) - 1] : undefined;
  const seasonOver = regularSeasonOver(selection);
  const current = seasonOver ? null : selection ? clockWeek(weeks, selection) : (latest?.week ?? null);
  useBoardWeekCutover(weeks, selection, true);
  const { updatedOn } = usePostseason();
  const postseason = showsPostseason(selection);
  const slate = weekGames(data.games, boardStart);
  // A story belongs to one board week; untagged stories ride the snapshot's own week.
  const storylines = refreshStorylines.filter(
    (story) => (story.week ?? verifiedRefresh?.week) === (board?.week ?? verifiedRefresh?.week),
  );
  // Shared weekly-header grammar, derived from the verified snapshot so it can
  // never advertise a stale week. Hidden entirely when no snapshot ships.
  const isLatest = board == null || board === latest;
  const weekStatus = seasonOver
    ? "ARCHIVE"
    : board == null || current == null || board.week === current
      ? `AS OF ${(board?.retrieved_at ?? verifiedRefresh?.retrieved_at ?? "").slice(0, 10)}`
      : board.week < current
        ? "ARCHIVE"
        : "PREVIEW";
  const weekEyebrow = verifiedRefresh
    ? board
      ? `WEEK ${board.week} · ${board.label.toUpperCase()} · ${weekStatus}`
      : `WEEK ${verifiedRefresh.week} · AS OF ${verifiedRefresh.reference_date}`
    : null;
  // Finals on the board that post-date the stats cutoff are not in the leader totals.
  const finalsAfterMetrics = finalsAfterCutoff(data.games, data.metrics?.through_games);
  const featured =
    slate.find((game) => game.id === board?.marquee_game_id) ??
    featuredGame(slate, boardTeams);
  const away = boardTeams.find((team) => team.slug === featured?.awayTeamId);
  const home = boardTeams.find((team) => team.slug === featured?.homeTeamId);
  const stadium =
    data.stadiums.find((venue) => venue.teamId === home?.slug) ??
    data.stadiums[0];
  const stadiumTeam = data.teams.find((team) => team.slug === stadium?.teamId);

  return (
    <div className="apex-home apex-container">
      <div className="apex-home-intro">
        <div>
          <h1 className="font-display text-balance">
            Every team. <span>Every angle.</span>
          </h1>
          <p>Your front-row seat to all {data.teams.length} FBS programs.</p>
        </div>
        <div className="apex-season-label">
          <span aria-hidden="true" />
          {data.referenceDate.slice(0, 4)}
          <span className="apex-season-word"> SEASON</span>
        </div>
      </div>
      {!selection?.explicit && <NextKickoff now={selection?.serverNow ?? 0} />}
      {postseason ? (
        <>
          <PostseasonDesk now={selection?.serverNow ?? 0} teams={data.teams} />
          <PortalWindowCard now={selection?.serverNow ?? 0} />
          <RankingsLane pollTables={boardPolls} teams={data.teams} />
          <GamedayLane stadium={stadium} team={stadiumTeam} />
          <details className="apex-lane">
            <summary className="apex-eyebrow">Regular-season archive</summary>
            <WeekSwitch weeks={weeks} selected={null} current={null} />
          </details>
          <AeoReferenceGuide guide={HOME_AEO_GUIDE} />
          {/* The release check reads the snapshot's week and dates from this line. */}
          {weeks.length > 0 && verifiedRefresh ? (
            <p className="apex-data-note">
              {`Regular-season snapshot: WEEK ${weeks[weeks.length - 1].week} · Reference date ${verifiedRefresh.reference_date} · Retrieved ${verifiedRefresh.retrieved_at}`}
            </p>
          ) : null}
          <p className="apex-data-note">
            Independent college football intelligence · Bowl and playoff results updated {updatedOn} · AP poll released{" "}
            {boardPolls.find((poll) => poll.poll === "ap")?.release_date} ·{" "}
            <a href="/data-sources" className="underline underline-offset-4">
              Sources & data status
            </a>
          </p>
        </>
      ) : (
        <>
      <WeekHeaderStrip eyebrow={weekEyebrow} chips={weekChips(board, isLatest, boardPolls.find((poll) => poll.poll === "ap")?.release_date)} />
      <WeekSwitch weeks={weeks} selected={board?.week ?? null} current={current} />
      {board?.note ? <p className="apex-data-note apex-week-note">{board.note}</p> : null}
      {featured && away && home ? (
        <MarqueeGame
          game={featured}
          away={away}
          home={home}
          venue={featured.venue}
          gameday={broadcastEventForGame(featured)}
        />
      ) : (
        <section className="apex-marquee">
          <p className="apex-empty">
            This week&apos;s marquee matchup is not published.
          </p>
        </section>
      )}
      <SaturdayBoard
        games={slate}
        teams={boardTeams}
        pollTables={boardPolls}
      />
      {storylines.length > 0 ? (
        <section className="apex-lane" aria-labelledby="storyline-title">
          <LaneHeading
            id="storyline-title"
            eyebrow="THE WEEK'S STORY"
            title="Worth a callout"
            href="/scores"
            linkLabel="Full slate"
          />
          {storylines.map((story) => {
            const row = verifiedRefresh?.scheduledGames.find((g) => g.provider_id === story.game_provider_id);
            const gameId = row ? reviewedPublicGameId(`${row.date}-${row.away}-at-${row.home}`, row.provider_id) : null;
            const isRecap = (story.result_provider_ids?.length ?? 0) > 0;
            return (
              <div className="apex-storyline" key={story.id}>
                <h3>{story.headline}</h3>
                <p>{story.body}</p>
                <p className="apex-data-note">
                  {gameId ? (
                    <a href={`/games/${gameId}`}>On the board this week</a>
                  ) : isRecap ? (
                    <a href="/scores">Finals on the scoreboard</a>
                  ) : null}
                  {story.as_of ? ` · As of ${story.as_of}` : null}
                  {story.sources.map((source, index) => (
                    <span key={source}>
                      {" · "}
                      <a href={source} target="_blank" rel="noopener noreferrer">
                        {story.sources.length > 1 ? `Source ${index + 1}` : "Source"}
                      </a>
                    </span>
                  ))}
                </p>
              </div>
            );
          })}
        </section>
      ) : null}
      <WeekScoreboard
        games={slate}
        teams={boardTeams}
        referenceDate={boardStart}
      />
      <FinalsStrip referenceDate={boardStart} fallbackDate={previousBoard?.start} />
      <div className="apex-intelligence-grid">
        <RankingsLane pollTables={boardPolls} teams={data.teams} />
        <PortalLane
          portalCounts={data.portalCounts}
          teams={data.teams}
          portalAsOf={data.portalAsOf}
          portalCycleLabel={data.portalCycleLabel}
        />
      </div>
      <PollsVsMachines
        pollTables={boardPolls}
        preseasonRatings={data.preseasonRatings}
        teams={data.teams}
      />
      {data.metrics ? <CurrentMetricsLane metrics={data.metrics} finalsSince={finalsAfterMetrics} /> : null}
      <FantasyLane
        fantasyNotes={data.fantasyNotes}
        teams={data.teams}
        fantasyAsOf={data.fantasyAsOf}
        cleanMode={cleanMode}
        onModeRequest={onModeRequest}
      />
      <PreseasonLane
        preseasonRatings={data.preseasonRatings}
        teams={data.teams}
      />
      <GamedayLane stadium={stadium} team={stadiumTeam} />
      <AeoReferenceGuide guide={HOME_AEO_GUIDE} />
      <p className="apex-data-note">
        Independent college football intelligence · Latest release: board week of{" "}
        {data.datasetAsOf} · Reviewed {data.verifiedAt ?? "Not published"} · Module source dates shown separately ·{" "}
        <a href="/data-sources" className="underline underline-offset-4">
          Sources & data status
        </a>
      </p>
        </>
      )}
    </div>
  );
}
