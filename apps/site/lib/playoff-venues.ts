import { eventDay, eventTime, firstRound } from "./watch-postseason.ts";

export const firstRoundVenues = firstRound.map((game) => ({
	slug: game.guide,
	matchup: game.players,
	venue: game.venue,
	dateTime: game.start,
	kickoff: `${eventDay(game.start)} · ${eventTime(game.start)}`,
	id: game.id,
	network: game.network,
	next: game.next,
}));

const entries = {
	byu: {
		event: "https://byucougars.com/cfp",
		gates: "For BYU football games, gates open two hours before the published start time.",
		gatesUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
		bags: "LaVell Edwards Stadium has a no-bag policy. Clutches up to 5 × 8 × 1 inches and medically necessary items after inspection are allowed.",
		bagsUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
	},
	tennessee: {
		event:
			"https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
		gates: "Tennessee lists 9 a.m. ET for this game’s gate opening. Kickoff is noon ET (9 a.m. PT).",
		gatesUrl:
			"https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
		bags: "Neyland Stadium limits fans to one clear bag up to 12 × 6 × 12 inches or a one-gallon resealable clear bag. Small clutches up to 4.5 × 6.5 inches are also permitted.",
		bagsUrl: "https://utsports.com/sports/2019/7/29/football-gameday",
	},
	texas: {
		event: "https://texaslonghorns.com/game-center/24055",
		gates:
			"Kickoff is 2:30 p.m. CT. Texas normally opens general gates two hours before kickoff (12:30 p.m. CT). Eligible Big Ticket football students use ShopBack Gate three hours before kickoff (11:30 a.m. CT). Follow the gate printed on your mobile ticket.",
		gatesUrl: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
		bags: "Texas permits clear plastic bags up to 12 × 6 × 12 inches and clutches smaller than 4.5 × 6.5 inches.",
		bagsUrl: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
		parking:
			"Campus entry restrictions begin at 6 a.m. CT on Dec 19. Check the affected lots and garages before leaving a car overnight.",
		parkingUrl:
			"https://parking.utexas.edu/news/reminder-home-football-game-parking-disruptions-dec-18-19-towing-be-enforced",
	},
	"miami-fl": {
		event: "https://miamihurricanes.com/cfp-2026",
		gates:
			"Kickoff is 7:30 p.m. ET. Check your mobile ticket for stadium entry. Parking lot access and stadium admission have separate rules.",
		gatesUrl: "https://miamihurricanes.com/college-football-playoff-information",
		bags: "Hard Rock Stadium applies its clear bag policy to all events. Check the venue’s current exceptions before packing.",
		bagsUrl: "https://www.hardrockstadium.com/",
		parking:
			"Confirm a separate playoff parking pass. For the Green lot use Gates 2A or 3. The Yellow lot has separate entrances. Miami lists HRS Express as an option without a stadium parking pass.",
		parkingUrl: "https://miamihurricanes.com/football-parking",
	},
} as const;
export function firstRoundEntry(slug: string) {
	if (slug !== "byu" && slug !== "tennessee" && slug !== "texas" && slug !== "miami-fl") return null;
	return entries[slug];
}
