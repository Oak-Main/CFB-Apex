"use client";

import type { BroadcastTeam } from "@/lib/homepage";
import { currentPlayoffRound } from "@/lib/season-state";
import { type EventRow, eventDay, eventTime, kickoffConfirmed, scheduleLink } from "@/lib/watch-postseason";
import { usePostseason } from "../postseason-schedule";
import { LaneHeading, TeamMark } from "./primitives";

const roundTitles: Record<string, string> = {
	R: "Playoff first round",
	Q: "Playoff quarterfinals",
	S: "Playoff semifinals",
	F: "National championship",
};
const UPCOMING = 6;
const LATEST = 6;

function DeskCard({ game, now, teams }: { game: EventRow; now: number; teams: ReadonlyMap<string, BroadcastTeam> }) {
	const status = game.result
		? "Final"
		: kickoffConfirmed(game, now) || Date.parse(game.start) <= now
			? "Kickoff passed · Result pending"
			: null;
	return (
		<li className="ps-card">
			<a href={scheduleLink(game.id)}>
				<span className="ps-label">{game.name}</span>
				<span className="ps-card__teams">
					{game.slugs.map((slug) => {
						const team = teams.get(slug);
						return team ? <TeamMark key={slug} team={team} size="sm" /> : null;
					})}
					<strong>{game.result?.score ?? game.players}</strong>
				</span>
				<span>
					{status ? <b>{status}</b> : null}
					{status ? " · " : null}
					<time dateTime={game.start}>{eventDay(game.start)}{game.result ? "" : ` · ${eventTime(game.start)}`}</time>
				</span>
				<span>{game.network} · {game.venue}</span>
			</a>
		</li>
	);
}

/** Bowl and playoff cards for the front pages, drawn from the /watch schedule and its reviewed finals. */
export function PostseasonDesk({ now, teams }: { now: number; teams: readonly BroadcastTeam[] }) {
	const { schedule, updatedOn } = usePostseason();
	const bySlug = new Map(teams.map((team) => [team.slug, team]));
	const round = currentPlayoffRound(schedule);
	const inRound = new Set(round.map((game) => game.id));
	const upcoming = schedule.filter((game) => !game.result && !inRound.has(game.id)).slice(0, UPCOMING);
	const latest = schedule.filter((game) => game.result && !inRound.has(game.id)).toReversed().slice(0, LATEST);
	const lanes = [
		{ id: "desk-playoff", eyebrow: "THE ROAD TO LAS VEGAS", title: roundTitles[round[0]?.round ?? "F"], href: "/playoff-bracket", link: "Full bracket", games: round },
		{ id: "desk-upcoming", eyebrow: "NEXT KICKOFFS", title: "Coming up", href: "/watch", link: "Full TV schedule", games: upcoming },
		{ id: "desk-latest", eyebrow: `RESULTS UPDATED ${updatedOn}`, title: "Latest finals", href: "/scores", link: "All results", games: latest },
	];
	return lanes.filter((lane) => lane.games.length > 0).map((lane) => (
		<section className="apex-lane" aria-labelledby={lane.id} key={lane.id}>
			<LaneHeading id={lane.id} eyebrow={lane.eyebrow} title={lane.title} href={lane.href} linkLabel={lane.link} />
			<ul className="ps-cards">
				{lane.games.map((game) => <DeskCard key={game.id} game={game} now={now} teams={bySlug} />)}
			</ul>
		</section>
	));
}
