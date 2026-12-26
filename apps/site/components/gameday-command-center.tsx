"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gameDaySnapshot, isReviewedGameDayRefresh, type GameDaySnapshot } from "@/lib/gameday-shared";
import { tvRowsForWeek } from "@/lib/cfb-dataset";
import { pacificFromEastern } from "@/lib/kickoff-zones";
import { easternDate, sourceDateLabel } from "@/lib/game-calendar";
import { dateLabel } from "@/lib/homepage";
import type { BoardWeekSelection } from "@/lib/week-cutover";
import { regularSeasonOver, showsPostseason } from "@/lib/season-state";
import { PostseasonDesk } from "@/components/broadcast/postseason-desk";
import { useSeasonRecord } from "@/components/postseason-schedule";
import { useBoardWeekCutover } from "@/components/broadcast/week-switch";

type SnapshotTeam = GameDaySnapshot["teams"][number];

function MarqueeTeam({ team, slug, rank, score }: {
  team?: SnapshotTeam;
  slug: string;
  rank?: number;
  score: number | null;
}) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  return <div className="gd-contender">
    <div className="gd-mark" aria-hidden="true">
      {team?.logo && team.logo !== failedLogo
        ? <img src={team.logo} alt="" width={40} height={40} onError={() => setFailedLogo(team.logo)} />
        : team?.abbreviation}
    </div>
    <div className="gd-name">{team?.shortName ?? slug}{rank != null && <sup>#{rank}</sup>}</div>
    <small>{team?.record ?? "Record not verified"}</small>
    {score != null && <strong className="gd-score"><span className="sr-only">Final score </span>{score}</strong>}
  </div>;
}

export function GameDayCommandCenter({ selection }: { selection?: BoardWeekSelection }) {
  const explicitWeek = selection?.explicit ? selection.week : null;
  const [snapshot, setSnapshot] = useState(() => gameDaySnapshot(selection?.serverNow ?? Date.now(), explicitWeek == null ? null : String(explicitWeek)));
  const [query, setQuery] = useState("");
  const [day, setDay] = useState("");
  const [conference, setConference] = useState("");
  const [refreshFailed, setRefreshFailed] = useState(false);
  const weekRail = useRef<HTMLElement>(null);
  useEffect(() => {
    const rail = weekRail.current;
    const href = snapshot.explicit ? `/gameday?week=${snapshot.selectedWeek}` : "/gameday";
    const selected = rail?.querySelector<HTMLElement>(`a[href="${href}"]`);
    if (!rail || !selected) return;
    const bounds = rail.getBoundingClientRect();
    const link = selected.getBoundingClientRect();
    if (link.right > bounds.right) rail.scrollLeft += link.right - bounds.right + 3;
    if (link.left < bounds.left) rail.scrollLeft -= bounds.left - link.left + 3;
  }, [snapshot.selectedWeek, snapshot.explicit]);
  const snapshotSelection = { week: snapshot.selectedWeek, explicit: snapshot.explicit, serverNow: snapshot.serverNow };
  useBoardWeekCutover(snapshot.weeks, snapshotSelection, true);

  useEffect(() => {
    let active = true;
    let pending = false;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.visibilityState !== "visible" || pending) return;
      pending = true;
      try {
        const response = await fetch(`/api/gameday${explicitWeek == null ? "" : `?week=${explicitWeek}`}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) });
        if (!response.ok) throw new Error("Snapshot unavailable");
        const doc: unknown = await response.json();
        if (!isReviewedGameDayRefresh(doc, explicitWeek)) throw new Error("Invalid snapshot");
        if (active) { setSnapshot(doc); setRefreshFailed(false); }
      } catch {
        if (active) setRefreshFailed(true);
      } finally { pending = false; }
    };
    void refresh();
    const interval = window.setInterval(refresh, 300000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; controller.abort(); window.clearInterval(interval); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [explicitWeek]);

  const withRecord = useSeasonRecord();
  const bySlug = new Map(snapshot.teams.map(team => [team.slug, team.record ? withRecord({ ...team, record: team.record }) : team]));
  const ap = snapshot.polls.find(poll => poll.poll === "ap");
  const ranks = new Map(ap?.rankings.map(row => [row.team_slug, row.rank]));
  const postseason = showsPostseason(snapshotSelection);
  const week = snapshot.weeks.find(row => row.week === snapshot.selectedWeek);
  const marquee = snapshot.games.find(game => game.id === week?.marquee_game_id);
  const championship = marquee && tvRowsForWeek(marquee.week).find(row =>
    row.date === easternDate(marquee.date) && row.away === marquee.awayTeamId && row.home === marquee.homeTeamId &&
    row.championship && row.site === marquee.venue
  );
  const easternTime = marquee?.kickoffLabel.match(/\b\d{1,2}:\d{2} [AP]M ET\b/i)?.[0];
  const pacificTime = easternTime && pacificFromEastern(easternTime);
  const pending = marquee?.status === "scheduled" && marquee.date.includes("T") &&
    Date.parse(marquee.date) <= snapshot.serverNow;
  const stateLabel = marquee?.status === "scheduled" ? (pending ? "Result pending" : "Upcoming") : marquee?.status;
  const hasFinalScore = marquee?.status === "final" && marquee.awayScore != null && marquee.homeScore != null;
  const latestWeek = Math.max(...snapshot.weeks.map(row => row.week));
  const dates = [...new Set(snapshot.games.map(game => easternDate(game.date)))].sort();
  const conferences = [...new Set(snapshot.teams.map(team => team.conference))].sort();
  const visibleGames = snapshot.games.filter(game => {
    const away = bySlug.get(game.awayTeamId);
    const home = bySlug.get(game.homeTeamId);
    return (!day || easternDate(game.date) === day) && (!conference || away?.conference === conference || home?.conference === conference) &&
      `${away?.name} ${home?.name} ${game.broadcast ?? ""} ${game.venue}`.toLowerCase().includes(query.trim().toLowerCase());
  });

  const teamLine = (slug: string) => {
    const team = bySlug.get(slug);
    return <span className="gd-team">{team?.logo && <img src={team.logo} alt="" width={30} height={30} loading="lazy" />}{ranks.has(slug) ? <b className="gd-rank">{ranks.get(slug)}</b> : null}<strong>{team?.shortName ?? slug}</strong><small>{team?.record ?? "Record not verified"}</small></span>;
  };

  return <div className="gd-command apex-container">
    <header className="gd-intro"><span className="apex-eyebrow">CFB APEX · {snapshot.season} · {postseason ? "BOWLS AND PLAYOFF" : <>WEEK {snapshot.selectedWeek} · {week?.label}</>}</span><h1>GameDay Command Center</h1></header>
    <nav ref={weekRail} className="gd-weeks" aria-label="Command Center weeks">
      <a href="/gameday" aria-current={!snapshot.explicit ? "page" : undefined}>{regularSeasonOver(snapshotSelection) ? "Bowls and playoff" : "Current week"}</a>
      {snapshot.weeks.map(row => <a key={row.week} href={`/gameday?week=${row.week}`}
        aria-label={`Week ${row.week}${regularSeasonOver(snapshotSelection) || row.week < latestWeek ? " archive" : ""}`}
        aria-current={snapshot.explicit && row.week === snapshot.selectedWeek ? "page" : undefined}>Week {row.week}</a>)}
    </nav>
    {refreshFailed ? <p className="gd-notice" role="status">Refresh unavailable. Showing the last verified snapshot with its original source dates.</p> : null}
    {postseason ? <PostseasonDesk now={snapshot.serverNow} teams={[...bySlug.values()].map(team => ({ ...team, record: team.record ?? "", logo: team.logo ?? undefined }))} /> : <>
    {marquee && <section className="gd-hero" style={{ "--gd-away": bySlug.get(marquee.awayTeamId)?.color, "--gd-home": bySlug.get(marquee.homeTeamId)?.color } as CSSProperties} aria-labelledby="gd-marquee-title">
      <div className="gd-hero-header">
        <div><span className="apex-eyebrow">Game of the Week</span>
          {championship && <p className="gd-championship">{championship.championship} Championship</p>}
        </div>
        <span className="gd-state">{stateLabel}</span>
      </div>
      <h2 id="gd-marquee-title" className="sr-only">{bySlug.get(marquee.awayTeamId)?.shortName ?? marquee.awayTeamId} {marquee.neutralSite ? "vs." : "at"} {bySlug.get(marquee.homeTeamId)?.shortName ?? marquee.homeTeamId}</h2>
      {ap && (ranks.has(marquee.awayTeamId) || ranks.has(marquee.homeTeamId)) && <p className="gd-poll-label">{ap.name}{ap.release_date && <> · <time dateTime={ap.release_date}>{sourceDateLabel(ap.release_date)}</time></>}</p>}
      <div className="gd-matchup">
        <MarqueeTeam team={bySlug.get(marquee.awayTeamId)} slug={marquee.awayTeamId} rank={ranks.get(marquee.awayTeamId)} score={hasFinalScore ? marquee.awayScore : null} />
        <span className="gd-matchup-at">{marquee.neutralSite ? "VS" : "AT"}</span>
        <MarqueeTeam team={bySlug.get(marquee.homeTeamId)} slug={marquee.homeTeamId} rank={ranks.get(marquee.homeTeamId)} score={hasFinalScore ? marquee.homeScore : null} />
      </div>
      <dl className="gd-facts">
        <div><dt>{dateLabel(easternDate(marquee.date), "long")}</dt><dd>{easternTime ? <>{pacificTime && <>{pacificTime} / </>}{easternTime}</> : "Kickoff TBA"}</dd></div>
        <div><dt>Watch</dt><dd>{marquee.broadcast ?? "TV not published"}</dd></div>
        <div className="gd-venue"><dt>{marquee.neutralSite ? "Neutral site" : "Venue"}</dt><dd>{marquee.venue}{championship?.city && <> · {championship.city}</>}</dd></div>
      </dl>
      <a className="gd-primary" href={`/games/${marquee.id}`}>View game details <span aria-hidden="true">→</span></a>
    </section>}
    <nav className="gd-jumps" aria-label="GameDay tools">
      <a href="#gd-timeline">Game-day timeline</a><a href="#gd-finder">Game finder</a>
    </nav>
    <section className="gd-panel" aria-labelledby="gd-timeline"><div className="gd-section-head"><div><span className="apex-eyebrow">WEEK {snapshot.selectedWeek} · REVIEWED SNAPSHOT</span><h2 id="gd-timeline" tabIndex={-1}>Game-day timeline</h2></div><strong>{snapshot.games.length} games</strong></div><div className="gd-timeline"><button type="button" aria-pressed={!day} onClick={() => setDay("")}>All days<br /><strong>{snapshot.games.length}</strong></button>{dates.map(date => <button key={date} type="button" aria-pressed={day === date} onClick={() => setDay(date)}>{dateLabel(date)}<br /><strong>{snapshot.games.filter(game => easternDate(game.date) === date).length} games</strong></button>)}</div></section>
    <details className="gd-dates"><summary>Sources and freshness{snapshot.sourceDates.schedule && <> · Schedule checked {sourceDateLabel(snapshot.sourceDates.schedule.slice(0, 10))}</>}</summary>
      <p>Schedule checked {snapshot.sourceDates.schedule ?? "unknown"} · Results checked {snapshot.sourceDates.results ?? "unknown"}. AP edition: {ap?.release_date ?? "not published"}. Full team records checked {snapshot.sourceDates.records ?? "unknown"}. {snapshot.partialRecordReview ? <>Records for {snapshot.partialRecordReview.teams.length} teams rechecked {snapshot.partialRecordReview.checkedAt}. </> : null}Archived schedules also show the latest reviewed records.</p>
    </details>
    <section className="gd-panel" aria-labelledby="gd-finder"><div className="gd-section-head"><div><span className="apex-eyebrow">GROUNDED IN THIS WEEK’S BOARD</span><h2 id="gd-finder" tabIndex={-1}>Game finder</h2></div><span>{visibleGames.length} matching games</span></div><div className="gd-filters"><label>Find a team, network or venue<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Houston, ESPN, Rice-Eccles…" /></label><label>Conference<select value={conference} onChange={event => setConference(event.target.value)}><option value="">All conferences</option>{conferences.map(value => <option key={value}>{value}</option>)}</select></label></div>
      <div className="gd-games">{visibleGames.map(game => <article className="gd-game" key={game.id}><div className="gd-game-meta"><time>{dateLabel(easternDate(game.date))}</time><strong>{game.status.toUpperCase()}</strong></div>{teamLine(game.awayTeamId)}<span className="gd-at">{game.neutralSite ? "VS · NEUTRAL" : "AT"}</span>{teamLine(game.homeTeamId)}<p>{game.status === "final" ? `FINAL · ${game.awayScore}–${game.homeScore}` : game.kickoffLabel}</p><p>{game.broadcast ?? "TV not published"} · {game.venue}</p>{game.statusDetail ? <p>{game.statusDetail}</p> : null}<a href={`/games/${game.id}`}>Game details and sources →</a></article>)}</div>{!visibleGames.length ? <p role="status">No matches in the reviewed Week {snapshot.selectedWeek} board. Try another team, day or conference.</p> : null}
    </section>
    <section className="gd-panel" aria-labelledby="gd-injuries"><div className="gd-section-head"><div><span className="apex-eyebrow">SOURCE DATE · {snapshot.injuries.asOf ?? "UNKNOWN"}</span><h2 id="gd-injuries">Player availability desk</h2></div><a href="/injuries">Full injury report →</a></div><p>{snapshot.injuries.coverageNote}</p><div className="gd-notes">{snapshot.injuries.watch.map(row => <article key={`${row.player}-${row.teamSlug}`}><h3>{row.player} <small>· {bySlug.get(row.teamSlug)?.shortName}</small></h3><strong>{row.reportedStatus ?? "Return unconfirmed"}</strong><p>Source date {row.sourceAsOf ?? "unknown"}. {row.note}</p>{row.sources[0] ? <a href={row.sources[0]} target="_blank" rel="noopener noreferrer">Source report</a> : null}</article>)}{snapshot.injuries.contextNotes.map(row => <article key={row.player}><h3>{row.player}</h3><strong>{row.title}</strong><p>Source date {row.source_as_of}. {row.note}</p><a href={row.sources[0]} target="_blank" rel="noopener noreferrer">Source report</a></article>)}</div></section>
    <section className="gd-panel" aria-labelledby="gd-finals"><div className="gd-section-head"><h2 id="gd-finals">Previous reviewed week · verified finals</h2><a href={`/scores?week=${snapshot.previousFinals[0]?.week ?? snapshot.selectedWeek}`}>Full results →</a></div><p>Previous results checked {snapshot.sourceDates.previousResults ?? "unknown"}; this date is separate from the selected board.</p><div className="gd-finals">{snapshot.previousFinals.map(game => <a key={game.id} href={`/games/${game.id}`}>{bySlug.get(game.awayTeamId)?.shortName} {game.awayScore} · {bySlug.get(game.homeTeamId)?.shortName} {game.homeScore} <small>FINAL</small></a>)}</div>{!snapshot.previousFinals.length ? <p>No earlier reviewed finals in this release.</p> : null}</section>
    </>}
    <section className="gd-panel" aria-labelledby="gd-polls"><div className="gd-section-head"><h2 id="gd-polls">Polls on the record</h2><a href="/rankings">All rankings →</a></div><p>Poll editions retain their publication dates independently of the selected schedule. SP+ and FPI are unavailable pending permitted, current source verification.{postseason ? <> The next AP poll comes after the championship game. Playoff teams file <a href="/injuries#cfp-availability">availability reports</a> before each game.</> : null}</p><div className="gd-polls">{snapshot.polls.map(poll => <div key={poll.poll}><h3>{poll.name} · {poll.release_date ? <time dateTime={poll.release_date}>{sourceDateLabel(poll.release_date)}</time> : "Unknown date"}</h3><ol>{poll.rankings.slice(0,10).map(row => <li key={`${row.rank}-${row.team_slug}`}><b>{row.rank}</b> {row.team_slug ? bySlug.get(row.team_slug)?.shortName ?? row.team : row.team}</li>)}</ol></div>)}</div></section>
  </div>;
}
