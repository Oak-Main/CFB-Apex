export const firstRoundVenues = [
  {
    slug: "byu", matchup: "Indiana at BYU", venue: "LaVell Edwards Stadium",
    dateTime: "2026-12-18T18:00:00-07:00", kickoff: "Fri., Dec. 18 · 5 p.m. PT",
  },
  {
    slug: "tennessee", matchup: "Iowa at Tennessee", venue: "Neyland Stadium",
    dateTime: "2026-12-19T12:00:00-05:00", kickoff: "Sat., Dec. 19 · 9 a.m. PT",
  },
  {
    slug: "texas", matchup: "Boise State at Texas", venue: "DKR–Texas Memorial Stadium",
    dateTime: "2026-12-19T14:30:00-06:00", kickoff: "Sat., Dec. 19 · 12:30 p.m. PT",
  },
  {
    slug: "miami-fl", matchup: "Texas Tech at Miami", venue: "Hard Rock Stadium",
    dateTime: "2026-12-19T19:30:00-05:00", kickoff: "Sat., Dec. 19 · 4:30 p.m. PT",
  },
] as const;

const entries = {
  byu: {
    event: "https://byucougars.com/cfp",
    gates: "For BYU football games, gates open two hours before the published start time.",
    gatesUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
    bags: "LaVell Edwards Stadium has a no-bag policy. Clutches up to 5 × 8 × 1 inches and medically necessary items after inspection are allowed.",
    bagsUrl: "https://byucougars.com/lavell-edwards-stadium-policies",
  },
  tennessee: {
    event: "https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
    gates: "Tennessee lists 9 a.m. ET for this game’s gate opening.",
    gatesUrl: "https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
    bags: "Neyland Stadium limits fans to one clear bag up to 12 × 6 × 12 inches or a one-gallon resealable clear bag. Small clutches up to 4.5 × 6.5 inches are also permitted.",
    bagsUrl: "https://utsports.com/sports/2019/7/29/football-gameday",
  },
};

export function firstRoundEntry(slug: string) {
  if (slug !== "byu" && slug !== "tennessee") return null;
  return entries[slug];
}
