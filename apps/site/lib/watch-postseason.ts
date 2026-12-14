export const watchUpdatedOn = "2026-12-14";
export const watchTitle = "2026–27 College Football Bowl & CFP TV Schedule";
export const watchDescription = "See 2026–27 college football bowl and College Football Playoff dates, kickoff times, TV channels, and sources. Find official team radio and ticket links.";

export const december15Bowls = [
  { bowl: "Salute to Veterans Bowl", teams: "Kennesaw State vs. Tulsa", city: "Montgomery, Ala.", timeEt: "5:30 PM", timePt: "2:30 PM", utc: "2026-12-15T22:30:00Z", source: "https://tulsahurricane.com/news/2026/12/13/football-tulsa-kennesaw-state-set-to-meet-in-is4s-salute-to-veterans-bowl" },
  { bowl: "Frisco Football Classic", teams: "Buffalo vs. North Texas", city: "Frisco, Texas", timeEt: "9:00 PM", timePt: "6:00 PM", utc: "2026-12-16T02:00:00Z", source: "https://ubbulls.com/news/2026/12/6/football-bulls-to-play-north-texas-in-frisco-bowl" },
] as const;
export const championshipWeek = 14;

export const postseasonTables = [
	{
		caption: "College Football Playoff",
		columns: ["Round", "Game", "Date", "Time (ET)", "Network"],
		rows: [
			["First Round", "Indiana at BYU, LaVell Edwards Stadium", "Fri, Dec. 18", "8:00 PM", "ESPN"],
			["First Round", "Iowa at Tennessee, Neyland Stadium", "Sat, Dec. 19", "Noon", "ABC and ESPN"],
			["First Round", "Boise State at Texas, DKR–Texas Memorial Stadium", "Sat, Dec. 19", "3:30 PM", "TNT, truTV and HBO Max"],
			["First Round", "Texas Tech at Miami, Hard Rock Stadium", "Sat, Dec. 19", "7:30 PM", "TNT, truTV and HBO Max"],
			["Quarterfinal", "Fiesta Bowl, Glendale, Ariz.", "Wed, Dec. 30", "7:30 PM", "TNT, truTV and HBO Max"],
			["Quarterfinal", "Cotton, Peach or Rose", "Fri, Jan. 1", "Noon", "TNT, truTV and HBO Max"],
			["Quarterfinal", "Cotton, Peach or Rose", "Fri, Jan. 1", "4:00 PM", "ABC and ESPN"],
			["Quarterfinal", "Cotton, Peach or Rose", "Fri, Jan. 1", "8:00 PM", "ESPN"],
			["Semifinal", "Orange Bowl, Miami Gardens, Fla.", "Thu, Jan. 14", "7:30 PM", "TNT, truTV and HBO Max"],
			["Semifinal", "Sugar Bowl, New Orleans", "Fri, Jan. 15", "7:30 PM", "ABC and ESPN"],
			["National Championship", "Allegiant Stadium, Las Vegas", "Mon, Jan. 25", "7:30 PM", "ABC and ESPN"],
		],
	},
	{
		caption: "Bowls run by ESPN Events",
		columns: ["Bowl", "Date", "Time (ET)", "Network"],
		rows: [
			["Celebration Bowl · Final: Prairie View A&M 51, South Carolina State 34", "Sat, Dec. 12", "Noon", "ABC"],
			...december15Bowls.map(({ bowl, teams, city, timeEt }) => [`${bowl} · ${teams} · ${city}`, "Tue, Dec. 15", timeEt, "ESPN"]),
			["Boca Raton Bowl", "Fri, Dec. 18", "11:00 AM", "ESPN"],
			["Gasparilla Bowl, Tampa", "Fri, Dec. 18", "2:30 PM", "ESPN"],
			["Myrtle Beach Bowl, Conway, S.C.", "Mon, Dec. 21", "11:00 AM", "ESPN"],
			["Famous Idaho Potato Bowl, Boise", "Mon, Dec. 21", "2:30 PM", "ESPN"],
			["Cure Bowl, Orlando", "Tue, Dec. 22", "5:00 PM", "ESPN"],
			["Armed Forces Bowl, Fort Worth", "Wed, Dec. 23", "5:30 PM", "ESPN"],
			["Frisco Bowl, Frisco, Texas", "Wed, Dec. 23", "9:00 PM", "ESPN"],
			["New Mexico Bowl, Albuquerque", "Thu, Dec. 24", "2:30 PM", "ESPN"],
			["Hawai'i Bowl, Honolulu", "Thu, Dec. 24", "7:00 PM", "ESPN"],
			["Fenway Bowl, Boston", "Sat, Dec. 26", "2:00 PM", "ESPN"],
			["Birmingham Bowl", "Tue, Dec. 29", "2:00 PM", "ESPN"],
			["Las Vegas Bowl", "Thu, Dec. 31", "3:45 PM", "ESPN"],
			["Texas Bowl, Houston", "Thu, Dec. 31", "7:30 PM", "ESPN"],
			["First Responder Bowl, Dallas", "Sat, Jan. 2", "3:30 PM", "ABC"],
		],
	},
];
