"use client";

import { useState } from "react";
import {
	type EventRow,
	celebrationBowl,
	eventDay,
	eventTime,
	firstRound,
	kickoffConfirmed,
	nextWindow,
	recentBowls,
	sanJuan,
	scheduleLink,
	scheduleSources as sources,
} from "@/lib/watch-postseason";
import { currentPlayoffRound } from "@/lib/season-state";
import { usePostseason } from "./postseason-schedule";

export function NextKickoff({ now }: { now: number }) {
	const game = nextWindow(now, usePostseason().schedule);
	const pending = game && Date.parse(game.start) <= now;
	const href = pending && game.gameCenter
		? game.gameCenter
		: game ? scheduleLink(game.id) : "/watch#postseason";
	return (
		<aside className="ps-lead" aria-label="Postseason television">
			<div>
				<span className="ps-label">
					{game ? (pending ? "Kickoff status pending · " : "Next kickoff · ") + eventDay(game.start) : "2026–27 postseason"}
				</span>
				<strong>{game?.players ?? "Bowl and playoff results"}</strong>
				{game && (
					<span>
						{game.name} · <time dateTime={game.start}>{eventTime(game.start)}</time> · {game.network}
					</span>
				)}
			</div>
			<a href={href}>
				{pending ? "Check game status →" : "TV schedule →"}
			</a>
		</aside>
	);
}

function Match({ game, now }: { game: EventRow; now: number }) {
	const { schedule } = usePostseason();
	const next = schedule.find((g) => g.id === game.next);
	return (
		<li className="ps-row" id={game.id}>
			<div>
				<span className="ps-label">
					{game.name}
					{game.round === "Q" ? " · Quarterfinal" : game.round === "S" ? " · Semifinal" : ""}
				</span>
				<strong>
					{game.result ? <a href={game.result.source}>Final · {game.result.score}</a> : game.players}
				</strong>
				{game.guide ? (
					<a href={"/stadiums/" + game.guide + "#cfp-host-entry"}>{game.venue} · Visitor guide</a>
				) : (
					<span>{game.venue}</span>
				)}
				{next && <a href={"#" + next.id}>{game.result?.winner ?? "Winner"} advances to the {next.name} →</a>}
				{game.gameCenter && <a href={game.gameCenter}>CFP game center ↗</a>}
			</div>
			<div className="ps-kick">
				<b>{game.network}</b>
				<time dateTime={game.start}>{eventTime(game.start)}</time>
				{!game.result && kickoffConfirmed(game, now) && (
					<a href={game.kickoffReview.source}>Kickoff confirmed · Check result</a>
				)}
				{!game.result && !kickoffConfirmed(game, now) && Date.parse(game.start) <= now && (
					<a href={game.gameCenter ?? sources.ncaa}>{game.gameCenter ? "Scheduled kickoff time passed · Check status" : "Kickoff passed · Check result"}</a>
				)}
			</div>
		</li>
	);
}

function Results() {
	return (
		<div id="december-15-bowls" className="ps-results">
			<h3>December bowl results</h3>
			<p>
				<b>Dec 12 · Celebration Bowl</b> · Final · {celebrationBowl.final}
			</p>
			{recentBowls.map((row) => (
				<p key={row.id} id={row.id}>
					<b>Dec 15 · {row.name}</b> · Final · {row.result}
				</p>
			))}
			<p id={sanJuan.id}>
				<b>Dec 16 · {sanJuan.name}</b> · <a href={sanJuan.source}>Final · {sanJuan.result}</a> ·{" "}
				<time dateTime={sanJuan.start}>{eventTime(sanJuan.start)}</time> · {sanJuan.network} ·{" "}
				<a href={sanJuan.secondarySource}>NCAA scoreboard</a>
			</p>
			<a href={sources.ncaa}>NCAA results and game updates ↗</a>
		</div>
	);
}

export function PostseasonBoard({ now, scores = false }: { now: number; scores?: boolean }) {
	const { schedule, updatedOn } = usePostseason();
	const [query, setQuery] = useState("");
	const [round, setRound] = useState("All games");
	const words = query.toLowerCase().trim().split(/\s+/);
	const feed = schedule.filter((game) => {
		if (round === "Playoff" && game.round === "bowl") return false;
		if (round === "Bowls" && game.round !== "bowl") return false;
		const haystack = [
			game.name,
			game.players,
			game.venue,
			game.network,
			eventDay(game.start),
			game.result?.score,
			game.round !== "bowl" ? "cfp playoff" : "",
			game.round === "Q" ? "quarterfinal" : game.round === "S" ? "semifinal" : "",
		]
			.join(" ")
			.toLowerCase();
		return words.every((word) => haystack.includes(word));
	});
	const days = [...new Set(feed.map((game) => eventDay(game.start)))];
	return (
		<article className="ps-board" id="postseason">
			<header>
				<span className="ps-label">2026–27 · Last updated: {updatedOn}</span>
				<h2 className="font-display">
					{scores ? "Bowl scores and playoff schedule" : "Bowl games and College Football Playoff"}
				</h2>
				<p className="aeo-bluf">
					Follow all 33 bowl games
					and 11 playoff games from December 18 through January 25. Kickoffs show Eastern and Pacific time.
					Final scores appear after verification.
				</p>
				<nav aria-label="Postseason shortcuts">
					<a href={scores ? "/watch#postseason" : "/scores#postseason"}>
						{scores ? "TV and radio" : "Results"}
					</a>
					<a href="/playoff-bracket">Playoff bracket</a>
					<a href="/stadiums">Host guides</a>
					<a href="/injuries#cfp-availability">Player availability</a>
					<a href={scores ? "#regular-scores" : "#tv-board"}>Regular season ↓</a>
				</nav>
			</header>
			{scores && <Results />}
			<div className="ps-tools">
				<label>
					Search schedule
					<input
						type="search"
						placeholder="Team, bowl, stadium or channel"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
				<fieldset>
					<legend className="sr-only">Game type</legend>
					{["All games", "Bowls", "Playoff"].map((option) => (
						<button
							key={option}
							type="button"
							aria-pressed={round === option}
							onClick={() => setRound(option)}
						>
							{option}
						</button>
					))}
				</fieldset>
				<span role="status">
					{feed.length} {feed.length === 1 ? "game" : "games"}
				</span>
			</div>
			{feed.length === 0 && (
				<p>
					No games match.{" "}
					<button
						type="button"
						onClick={() => {
							setRound("All games");
							setQuery("");
						}}
					>
						Clear filters
					</button>
				</p>
			)}
			{days.map((day) => (
				<div className="ps-group" key={day}>
					<h3>{day}</h3>
					<ul>
						{feed
							.filter((row) => eventDay(row.start) === day)
							.map((row) => (
								<Match key={row.id} game={row} now={now} />
							))}
					</ul>
				</div>
			))}
			{!scores && <Results />}
			<aside className="ps-sources" aria-label="Key facts">
				<ul>
					<li>
						The <a href={sources.ncaa}>NCAA bowl schedule</a> lists the matchups and finals. Check{" "}
						<a href={sources.bowl}>Bowl Season</a> for changes.
					</li>
					<li>
						The <a href={sources.bracket}>official CFP bracket</a> sets the four quarterfinal paths. A winner
						label means the opponent is undecided.
					</li>
					<li>
						<a href={sources.abc}>ABC’s playoff TV listings</a> include TBS in the five TNT simulcasts.
					</li>
					<li>
						The <a href={sources.texasb}>Texas Bowl</a> calls the Houston venue Reliant Stadium. The NCAA
						listing uses NRG Stadium.
					</li>
				</ul>
			</aside>
		</article>
	);
}

export function TeamPostseason({ slug }: { slug: string }) {
	const { schedule } = usePostseason();
	const game = schedule.find((g) => g.slugs.includes(slug) && !g.result);
	if (!game) return null;
	return (
		<>
		<aside className="ps-lead">
			<div>
				<span className="ps-label">
					{game.name} · {eventDay(game.start)}
				</span>
				<strong>{game.players}</strong>
				<span>
					{eventTime(game.start)} · {game.network} · {game.venue}
				</span>
			</div>
			<a href={scheduleLink(game.id)}>Game listing →</a>
		</aside>
		{slug === "duke" && game.id === "holiday-bowl" && (
			<aside className="ps-results" id="duke-holiday-bowl-fan-event" aria-label="Duke Holiday Bowl fan event">
				<span className="ps-label">Separate fan event · Dec 27, 2026</span>
				<h2>Duke Football Radio Show in San Diego</h2>
				<p><time dateTime="2026-12-27T17:00:00-08:00">Sunday, Dec. 27, 5–6 p.m. PT</time> · Bub’s at the Ballpark, 715 J Street, San Diego.</p>
				<p>Free entry to the radio show; no RSVP. Seating is first come, first served. Admission to the Holiday Bowl game is separate.</p>
				<a href="https://goduke.com/news/2026/12/20/duke-football-radio-show-to-be-live-in-san-diego">Duke Athletics event announcement (Dec. 20)</a>
			</aside>
		)}
		</>
	);
}

const availabilityRounds: Record<string, string> = {
	R: "First-round", Q: "Quarterfinal", S: "Semifinal", F: "Championship game",
};

/** Report deadlines for the playoff round in progress. */
export function Availability() {
	const { schedule } = usePostseason();
	const round = currentPlayoffRound(schedule).filter((game) => !game.result);
	return (
		<aside className="ps-results" id="cfp-availability">
			<span className="ps-label">College Football Playoff · 2026–27</span>
			<h2>{round[0] ? `${availabilityRounds[round[0].round]} availability reports` : "Playoff availability reports"}</h2>
			<p>
				Teams begin reporting three days before kickoff and update daily. The CFP requires the final update 90
				minutes before each game. A missing player or team here means status unknown. The Week 8 research
				below is historical.
			</p>
			<ul>
				{round.map((g) => {
					const deadline = new Date(Date.parse(g.start) - 90 * 60000).toISOString();
					return (
						<li key={g.id}>
							<a href={scheduleLink(g.id)}>{g.name}: {g.players}</a> · Final report due {eventDay(deadline)},{" "}
							<time dateTime={deadline}>{eventTime(deadline)}</time>
						</li>
					);
				})}
			</ul>
			<a href={sources.reports}>View official CFP player designations and archived reports ↗</a>
		</aside>
	);
}

export function FutureFormat() {
	return (
		<section id="cfp-2027-format" className="apex-citable__section">
			<h2>How the 24-team playoff works in 2027–28</h2>
			<p>
				The 2027 season expands the field to 24 teams with five automatic bids and 19 at-large spots. Seeds 9
				through 16 host the first round against seeds 17 through 24. The top eight seeds have a bye and each
				hosts a second-round game. That makes 16 campus games and 23 playoff games overall.
			</p>
			<p>
				Campus dates and Selection Day are pending. The Sugar Bowl opens the quarterfinals on December 31,
				2027. Fiesta, Peach and Rose follow January 1, 2028. Orange and Cotton host the semifinals January 13
				and 14. New Orleans hosts the championship January 24 at Caesars Superdome.
			</p>
			<p className="apex-citable__links">
				<a href={sources.format}>CFP qualification and seeding</a> ·{" "}
				<a href={sources.change}>Expansion decision</a> · <a href={sources.future}>Future CFP schedule</a>
			</p>
		</section>
	);
}

export function RoseBowlTicketNotice() {
	return (
		<>
			For this playoff game, see the{" "}
			<a className="ps-ticket-link" href="https://rosebowlgame.com/sports/2026/11/20/tickets-vip-packages">official Rose Bowl ticket options</a>,
			{" "}including fan-to-fan resale and hospitality packages. Availability and terms depend on the provider. Checked{" "}
			<time dateTime="2026-12-29">Dec 29, 2026</time>.
		</>
	);
}

export function KnockoutTimes() {
	const { schedule } = usePostseason();
	return (
		<>
			{firstRound.map((game) => game.result && (
				<p key={game.id}>
					<a href={game.result.source}>Final · {game.result.score}</a>
					{game.next && (
						<>{" · "}<a href={scheduleLink(game.next)}>{game.result.winner} advances</a></>
					)}
				</p>
			))}
			<ul className="ps-paths">
				{schedule
					.filter((g) => g.round !== "bowl" && g.round !== "R")
					.map((g) => (
						<li key={g.id}>
							<a href={scheduleLink(g.id)}>
								<b>{g.name}</b> · {g.players}
							</a>{" "}
							· {eventDay(g.start)} · {eventTime(g.start)} · {g.network}
							{g.id === "rose-bowl" && !g.result && <><br /><RoseBowlTicketNotice /></>}
						</li>
					))}
			</ul>
		</>
	);
}
