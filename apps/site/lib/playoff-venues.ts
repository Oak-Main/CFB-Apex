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
		checked: "2026-12-19",
		gates: "For BYU football games, all gates open 120 minutes before the published start time.",
		gatesUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
		bags: "LaVell Edwards Stadium has a no-bag policy. Clutches up to 5 × 8 × 1 inches and medically necessary items after inspection are allowed.",
		bagsUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
	},
	tennessee: {
		event:
			"https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
		checked: "2026-12-19",
		gates: "Neyland Stadium gates open three hours before kickoff. For this noon ET game, Tennessee also lists a 9 a.m. ET gate opening.",
		gatesUrl: "https://utsports.com/sports/2019/7/29/football-gameday",
		bags: "Neyland Stadium limits fans to one clear bag up to 12 × 6 × 12 inches or a one-gallon resealable clear bag. Small clutches up to 4.5 × 6.5 inches are also permitted.",
		bagsUrl: "https://utsports.com/sports/2019/7/29/football-gameday#clearbag",
	},
	texas: {
		event: "https://texaslonghorns.com/game-center/24055",
		checked: "2026-12-19",
		gates:
			"Texas opens general gates two hours before kickoff. Eligible Big Ticket football students use ShopBack Gate three hours before kickoff. Follow the gate printed on your mobile ticket.",
		gatesUrl: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
		bags: "Texas permits clear plastic bags up to 12 × 6 × 12 inches and clutches smaller than 4.5 × 6.5 inches.",
		bagsUrl: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide#accordion-button-6",
		parking:
			"Campus entry restrictions begin at 6 a.m. CT on Dec 19. Check the affected lots and garages before leaving a car overnight.",
		parkingUrl:
			"https://parking.utexas.edu/news/reminder-home-football-game-parking-disruptions-dec-18-19-towing-be-enforced",
	},
	"miami-fl": {
		event: "https://miamihurricanes.com/cfp-2026",
		checked: "2026-12-19",
		gates:
			"For the Dec. 19 first-round game, Miami lists stadium gates opening at 5:30 p.m. ET and parking lots opening at 2:30 p.m. ET.",
		gatesUrl: "https://info.miamihurricanes.com/cfp-round-1-parking-and-transportation",
		bags: "Hard Rock Stadium permits clear plastic bags up to 12 × 6 × 12 inches and small bags or fanny packs up to 4.5 × 6.5 inches. Diaper bags are permitted and subject to search.",
		bagsUrl: "https://www.hardrockstadium.com/stadium-policy/",
		parking:
			"Confirm a separate playoff parking pass. Miami lists HRS Express as a free shuttle option for ticket holders without a stadium parking pass.",
		parkingUrl: "https://info.miamihurricanes.com/cfp-round-1-parking-and-transportation",
	},
} as const;
export function firstRoundEntry(slug: string) {
	if (slug !== "byu" && slug !== "tennessee" && slug !== "texas" && slug !== "miami-fl") return null;
	return entries[slug];
}
