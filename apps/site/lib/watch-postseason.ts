import { decemberGuides } from "./december-guides.ts";

export const watchUpdatedOn = "2026-12-22";
export const watchTitle = "2026–27 College Football Bowl & CFP TV Schedule";
export const watchDescription = "See 2026–27 college football bowl and College Football Playoff dates, kickoff times, TV channels, and sources. Find official team radio and ticket links.";

// Venue guide slugs for completed early bowls not present in the schedule slots.
export const completedVenueGuides: Record<string, string> = {
  "Salute to Veterans Bowl": "cramton-bowl",
  "Frisco Football Classic": "ford-center",
};
export const december15Bowls = [
  { bowl: "Salute to Veterans Bowl", teams: "Kennesaw State vs. Tulsa", city: "Montgomery, Ala.", timeEt: "5:30 PM", timePt: "2:30 PM", utc: "2026-12-15T22:30:00Z", source: "https://tulsahurricane.com/news/2026/12/13/football-tulsa-kennesaw-state-set-to-meet-in-is4s-salute-to-veterans-bowl" },
  { bowl: "Frisco Football Classic", teams: "Buffalo vs. North Texas", city: "Frisco, Texas", timeEt: "9:00 PM", timePt: "6:00 PM", utc: "2026-12-16T02:00:00Z", source: "https://ubbulls.com/news/2026/12/6/football-bulls-to-play-north-texas-in-frisco-bowl" },
] as const;
export const championshipWeek = 14;


export const scheduleSources = {
  abc: "https://abc.com/news/1955a242-157c-4a73-8942-eaa7ac4f8244/category/1138628",
  bracket: "https://collegefootballplayoff.com/documents/download/2026/12/7/2027_CFP_Bracket_Horizontal.pdf",
  ncaa: "https://www.ncaa.com/news/football/article/2026-12-15/2026-27-college-football-bowl-game-schedule-scores-tv-channels-times",
  bowl: "https://bowlseason.com/sports/bowl/schedule/2026-27",
  change: "https://collegefootballplayoff.com/news/2026/11/9/24-team-expansion",
  format: "https://collegefootballplayoff.com/sports/2026/11/9/24-team-format",
  future: "https://collegefootballplayoff.com/sports/2018/8/31/cfp-games-schedule",
  texasb: "https://www.kinderstexasbowl.com/?newsID=20",
  reports: "https://collegefootballplayoff.com/sports/2026/12/8/reports",
} as const;

// Kickoffs are Eastern with explicit UTC offsets. IDs survive changes to dates,
// participants and sponsors. No winner enters the bracket before review.
type Round = "bowl" | "R" | "Q" | "S" | "F";
type Slot = [id: string, start: string, round: Round, name: string, teams: string, venue: string, network: string, slugs: string[]];
const slots: Slot[] = [
  ["boca-raton-bowl", "2026-12-18T11:00:00-05:00", "bowl", "Boca Raton Bowl", "UConn vs Florida Atlantic", "Flagler Credit Union Stadium", "ESPN", ["uconn", "florida-atlantic"]],
  ["gasparilla-bowl", "2026-12-18T14:30:00-05:00", "bowl", "Gasparilla Bowl", "Cincinnati vs Alabama", "Raymond James Stadium", "ESPN", ["cincinnati", "alabama"]],
  ["cfp-byu", "2026-12-18T20:00:00-05:00", "R", "CFP first round", "Indiana at BYU", "LaVell Edwards Stadium", "ESPN", ["indiana", "byu"]],
  ["cfp-tennessee", "2026-12-19T12:00:00-05:00", "R", "CFP first round", "Iowa at Tennessee", "Neyland Stadium", "ABC, ESPN", ["iowa", "tennessee"]],
  ["cfp-texas", "2026-12-19T15:30:00-05:00", "R", "CFP first round", "Boise State at Texas", "DKR–Texas Memorial Stadium", "TNT, TBS, truTV, HBO Max", ["boise-state", "texas"]],
  ["cfp-miami-fl", "2026-12-19T19:30:00-05:00", "R", "CFP first round", "Texas Tech at Miami", "Hard Rock Stadium", "TNT, TBS, truTV, HBO Max", ["texas-tech", "miami-fl"]],
  ["myrtle-beach-bowl", "2026-12-21T11:00:00-05:00", "bowl", "Myrtle Beach Bowl", "App State vs Middle Tennessee", "Brooks Stadium", "ESPN", ["appalachian-state", "middle-tennessee"]],
  ["famous-idaho-potato-bowl", "2026-12-21T14:30:00-05:00", "bowl", "Famous Idaho Potato Bowl", "Western Michigan vs Texas State", "Albertsons Stadium", "ESPN", ["western-michigan", "texas-state"]],
  ["puerto-rico-bowl", "2026-12-22T13:30:00-05:00", "bowl", "Puerto Rico Bowl", "Delaware vs Miami (Ohio)", "Juan Ramón Loubriel Stadium", "ESPN", ["delaware", "miami-oh"]],
  ["cure-bowl", "2026-12-22T17:00:00-05:00", "bowl", "Cure Bowl", "Toledo vs Georgia Southern", "Acrisure Bounce House", "ESPN", ["toledo", "georgia-southern"]],
  ["independence-bowl", "2026-12-22T20:30:00-05:00", "bowl", "Independence Bowl", "Arizona State vs Washington", "Independence Stadium", "ESPN", ["arizona-state", "washington"]],
  ["new-orleans-bowl", "2026-12-23T14:00:00-05:00", "bowl", "New Orleans Bowl", "Louisiana vs Jacksonville State", "Caesars Superdome", "ESPN", ["louisiana", "jacksonville-state"]],
  ["armed-forces-bowl", "2026-12-23T17:30:00-05:00", "bowl", "Armed Forces Bowl", "UTSA vs Air Force", "Amon G. Carter Stadium", "ESPN", ["utsa", "air-force"]],
  ["poinsettia-bowl", "2026-12-23T19:30:00-05:00", "bowl", "Poinsettia Bowl", "Stanford vs Oregon State", "Snapdragon Stadium", "The CW", ["stanford", "oregon-state"]],
  ["frisco-bowl", "2026-12-23T21:00:00-05:00", "bowl", "Frisco Bowl", "Liberty vs New Mexico", "Ford Center at The Star", "ESPN", ["liberty", "new-mexico"]],
  ["new-mexico-bowl", "2026-12-24T14:30:00-05:00", "bowl", "New Mexico Bowl", "Wyoming vs Tulane", "University Stadium", "ESPN", ["wyoming", "tulane"]],
  ["hawaii-bowl", "2026-12-24T19:00:00-05:00", "bowl", "Hawaiʻi Bowl", "San Diego State vs UNLV", "Clarence T.C. Ching Athletics Complex", "ESPN", ["san-diego-state", "unlv"]],
  ["pinstripe-bowl", "2026-12-26T12:00:00-05:00", "bowl", "Pinstripe Bowl", "Virginia vs Northwestern", "Yankee Stadium", "ABC", ["virginia", "northwestern"]],
  ["fenway-bowl", "2026-12-26T14:00:00-05:00", "bowl", "Fenway Bowl", "James Madison vs Pittsburgh", "Fenway Park", "ESPN", ["james-madison", "pittsburgh"]],
  ["dukes-mayo-bowl", "2026-12-26T15:30:00-05:00", "bowl", "Duke’s Mayo Bowl", "Illinois vs North Carolina", "Bank of America Stadium", "ABC", ["illinois", "north-carolina"]],
  ["68-ventures-bowl", "2026-12-26T17:30:00-05:00", "bowl", "68 Ventures Bowl", "Marshall vs Central Michigan", "Hancock Whitney Stadium", "ESPN", ["marshall", "central-michigan"]],
  ["cactus-bowl", "2026-12-26T19:30:00-05:00", "bowl", "Cactus Bowl", "Minnesota vs UCF", "Mountain America Stadium", "ABC", ["minnesota", "ucf"]],
  ["military-bowl", "2026-12-28T14:00:00-05:00", "bowl", "Military Bowl", "Army vs Virginia Tech", "Navy–Marine Corps Memorial Stadium", "ESPN", ["army", "virginia-tech"]],
  ["holiday-bowl", "2026-12-28T17:00:00-05:00", "bowl", "Holiday Bowl", "Duke vs Arizona", "Snapdragon Stadium", "The CW", ["duke", "arizona"]],
  ["birmingham-bowl", "2026-12-29T14:00:00-05:00", "bowl", "Birmingham Bowl", "East Carolina vs South Carolina", "Protective Stadium", "ESPN", ["east-carolina", "south-carolina"]],
  ["pop-tarts-bowl", "2026-12-29T17:30:00-05:00", "bowl", "Pop-Tarts Bowl", "Oklahoma State vs Clemson", "Camping World Stadium", "ESPN", ["oklahoma-state", "clemson"]],
  ["alamo-bowl", "2026-12-29T21:00:00-05:00", "bowl", "Alamo Bowl", "Houston vs Oregon", "Alamodome", "ESPN", ["houston", "oregon"]],
  ["gator-bowl", "2026-12-30T11:30:00-05:00", "bowl", "Gator Bowl", "Louisville vs Auburn", "EverBank Stadium", "ESPN", ["louisville", "auburn"]],
  ["music-city-bowl", "2026-12-30T15:00:00-05:00", "bowl", "Music City Bowl", "Penn State vs Kentucky", "Nissan Stadium", "ESPN", ["penn-state", "kentucky"]],
  ["fiesta-bowl", "2026-12-30T19:30:00-05:00", "Q", "Fiesta Bowl", "Utah", "State Farm Stadium", "TNT, TBS, truTV, HBO Max", ["utah"]],
  ["reliaquest-bowl", "2026-12-31T12:00:00-05:00", "bowl", "ReliaQuest Bowl", "Florida vs Nebraska", "Raymond James Stadium", "ESPN", ["florida", "nebraska"]],
  ["sun-bowl", "2026-12-31T14:00:00-05:00", "bowl", "Sun Bowl", "SMU vs UCLA", "Sun Bowl Stadium", "CBS", ["smu", "ucla"]],
  ["las-vegas-bowl", "2026-12-31T15:45:00-05:00", "bowl", "Las Vegas Bowl", "USC vs Ole Miss", "Allegiant Stadium", "ESPN", ["usc", "ole-miss"]],
  ["texas-bowl", "2026-12-31T19:30:00-05:00", "bowl", "Texas Bowl", "Baylor vs Missouri", "Reliant Stadium (NRG Stadium), Houston", "ESPN", ["baylor", "missouri"]],
  ["cotton-bowl", "2027-01-01T12:00:00-05:00", "Q", "Cotton Bowl", "Notre Dame", "AT&T Stadium", "TNT, TBS, truTV, HBO Max", ["notre-dame"]],
  ["peach-bowl", "2027-01-01T16:00:00-05:00", "Q", "Peach Bowl", "Georgia", "Mercedes-Benz Stadium", "ABC, ESPN", ["georgia"]],
  ["rose-bowl", "2027-01-01T20:00:00-05:00", "Q", "Rose Bowl", "Wake Forest", "Rose Bowl Stadium", "ESPN", ["wake-forest"]],
  ["citrus-bowl", "2027-01-02T12:00:00-05:00", "bowl", "Citrus Bowl", "Oklahoma vs Wisconsin", "Camping World Stadium", "ABC", ["oklahoma", "wisconsin"]],
  ["first-responder-bowl", "2027-01-02T15:30:00-05:00", "bowl", "First Responder Bowl", "Memphis vs Louisiana Tech", "Gerald J. Ford Stadium", "ABC", ["memphis", "louisiana-tech"]],
  ["arizona-bowl", "2027-01-02T16:30:00-05:00", "bowl", "Arizona Bowl", "Ohio vs North Dakota State", "Casino del Sol Stadium", "The CW", ["ohio", "north-dakota-state"]],
  ["liberty-bowl", "2027-01-02T19:30:00-05:00", "bowl", "Liberty Bowl", "Iowa State vs LSU", "Simmons Bank Liberty Stadium", "ABC", ["iowa-state", "lsu"]],
  ["orange-bowl", "2027-01-14T19:30:00-05:00", "S", "Orange Bowl", "", "Hard Rock Stadium", "TNT, TBS, truTV, HBO Max", []],
  ["sugar-bowl", "2027-01-15T19:30:00-05:00", "S", "Sugar Bowl", "", "Caesars Superdome", "ABC, ESPN", []],
  ["cfp-championship", "2027-01-25T19:30:00-05:00", "F", "CFP championship", "", "Allegiant Stadium", "ABC, ESPN", []],
];

// Stadium guide slug for each neutral-site or school-hosted postseason venue.
// Keys are event ids; values are slugs in the stadium guide dataset.
const venueGuides: Record<string, string> = {
  "poinsettia-bowl": "san-diego-state",
  "boca-raton-bowl": "florida-atlantic",
  "cure-bowl": "ucf",
  "independence-bowl": "independence-stadium",
  "frisco-bowl": "ford-center",
  "hawaii-bowl": "hawaii",
  "pinstripe-bowl": "yankee-stadium",
  "fenway-bowl": "fenway-park",
  "cactus-bowl": "arizona-state",
  "birmingham-bowl": "uab",
  "sun-bowl": "utep",
  "liberty-bowl": "memphis",
  "puerto-rico-bowl": "juan-ramon-loubriel",
  "famous-idaho-potato-bowl": "boise-state",
  "myrtle-beach-bowl": "coastal-carolina",
  "new-mexico-bowl": "new-mexico",
  "68-ventures-bowl": "south-alabama",
  "military-bowl": "navy",
  "first-responder-bowl": "smu",
  "arizona-bowl": "arizona",
  "alamo-bowl": "utsa",
  "pop-tarts-bowl": "camping-world-stadium",
  "citrus-bowl": "camping-world-stadium",
  "gasparilla-bowl": "south-florida",
  "reliaquest-bowl": "south-florida",
  "armed-forces-bowl": "tcu",
  "music-city-bowl": "nissan-stadium",
  "texas-bowl": "reliant-stadium",
  "gator-bowl": "everbank-stadium",
  "dukes-mayo-bowl": "bank-of-america-stadium",
  "holiday-bowl": "san-diego-state",
  "new-orleans-bowl": "caesars-superdome",
  "fiesta-bowl": "state-farm-stadium",
  "cotton-bowl": "att-stadium",
  "peach-bowl": "mercedes-benz-stadium",
  "rose-bowl": "ucla",
  "orange-bowl": "miami-fl",
  "sugar-bowl": "caesars-superdome",
  "las-vegas-bowl": "allegiant-stadium",
  "cfp-championship": "allegiant-stadium",
};

const paths: Record<string, string[]> = {
  "fiesta-bowl": ["cfp-miami-fl"], "cotton-bowl": ["cfp-tennessee"],
  "peach-bowl": ["cfp-byu"], "rose-bowl": ["cfp-texas"],
  "orange-bowl": ["rose-bowl","peach-bowl"], "sugar-bowl": ["cotton-bowl","fiesta-bowl"],
  "cfp-championship": ["orange-bowl","sugar-bowl"],
};
// Game Center IDs from the official CFP schedule. Keep the local row IDs for
// links and bracket paths, and use the organizer's fixture IDs for status checks.
const cfpGameCenters: Record<string, number> = {
  "cfp-byu": 51,
  "cfp-tennessee": 52,
  "cfp-texas": 53,
  "cfp-miami-fl": 54,
  "peach-bowl": 56,
};
// The organizer's center may lag a participating school's live game state.
// Each accepted alternate is an official game center for that exact fixture.
const teamKickoffSources: Record<string, string> = {
  "cfp-tennessee": "https://utsports.com/game-center/30512",
  "cfp-texas": "https://texaslonghorns.com/game-center/24055",
  "cfp-miami-fl": "https://texastech.com/game-center/22124?path=football",
};
export type ReviewedFinal = { winner: string; slug: string; score: string; source: string };
export type ReviewedKickoff = { checkedAt: string; source: string };
// Reviewed December 18 finals: official team/CFP recaps, cross-checked against CBS Sports bowl results.
// cfp-byu: CFP calendar "Indiana 21, to, BYU 31" and ESPN's postseason schedule, read Dec 19 (SA-10).
const finals: Record<string, ReviewedFinal> = {
  // December 22 finals: school recaps from both teams and AP; Independence Bowl from ESPN and NCAA.com finals.
  "puerto-rico-bowl": { winner: "Miami (Ohio)", slug: "miami-oh", score: "Miami (Ohio) 28, Delaware 9", source: "https://miamiredhawks.com/news/2026/12/22/football-redhawks-take-down-delaware-28-9-in-puerto-rico" },
  "cure-bowl": { winner: "Georgia Southern", slug: "georgia-southern", score: "Georgia Southern 21, Toledo 13", source: "https://gseagles.com/news/2026/12/22/football-eagles-cap-10-win-season-with-cure-bowl-win" },
  "independence-bowl": { winner: "Washington", slug: "washington", score: "Washington 41, Arizona State 23", source: "https://www.espn.com/college-football/game/_/gameId/401874411" },
  // December 21 finals independently confirmed by school/conference and opposing school recaps.
  "myrtle-beach-bowl": { winner: "App State", slug: "appalachian-state", score: "App State 45, Middle Tennessee 10", source: "https://appstatesports.com/news/2026/12/21/app-state-football-rolls-to-victory-at-myrtle-beach-bowl.aspx" },
  "famous-idaho-potato-bowl": { winner: "Texas State", slug: "texas-state", score: "Texas State 65, Western Michigan 17", source: "https://txst.com/news/2026/12/21/football-texas-state-bobcats-are-famous-idaho-potato-bowl-champions.aspx" },
  "boca-raton-bowl": { winner: "UConn", slug: "uconn", score: "UConn 42, Florida Atlantic 17", source: "https://uconnhuskies.com/news/2026/12/18/football-huskies-cage-owls-for-boca-raton-bowl-title" },
  "gasparilla-bowl": { winner: "Alabama", slug: "alabama", score: "Alabama 37, Cincinnati 27", source: "https://rolltide.com/news/2026/12/18/football-no-13-13-13-alabama-wins-union-home-mortgage-gasparilla-bowl-defeats-cincinnati-37-27" },
  "cfp-byu": { winner: "BYU", slug: "byu", score: "BYU 31, Indiana 21", source: "https://collegefootballplayoff.com/news/2026/12/18/iu-byu-recap" },
  // December 19: Tennessee's official final and ESPN fixture 401874296 agree.
  "cfp-tennessee": { winner: "Iowa", slug: "iowa", score: "Iowa 25, Tennessee 24", source: "https://utsports.com/game-center/30512" },
  // December 19 Pacific: Texas's official full-time score and ESPN fixture 401874297 agree.
  "cfp-texas": { winner: "Texas", slug: "texas", score: "Texas 44, Boise State 18", source: "https://texaslonghorns.com/game-center/24055" },
  // December 19 Pacific: Texas Tech's official final and ESPN fixture 401874298 agree (double overtime).
  "cfp-miami-fl": { winner: "Miami", slug: "miami-fl", score: "Miami 35, Texas Tech 33 (2OT)", source: "https://texastech.com/game-center/22124?path=football" },
};
// Record a first-round start only after checking the official game status.
// A scheduled time alone does not establish that a game has begun.
const kickoffReviews: Record<string, ReviewedKickoff> = {
  // Tennessee's official center reported LIVE and ESPN event 401874296
  // independently reported first-quarter play before the CFP center updated.
  "cfp-tennessee": { checkedAt: "2026-12-19T17:13:00.844Z", source: "https://utsports.com/game-center/30512" },
  // Texas's official center and ESPN fixture 401874297 reported the actual start.
  "cfp-texas": { checkedAt: "2026-12-19T20:41:33.768Z", source: "https://texaslonghorns.com/game-center/24055" },
  // December 19 Pacific: Texas Tech's exact game center reported LIVE; ESPN
  // fixture 401874298 agreed while CFP fixture 54 was still pregame.
  "cfp-miami-fl": { checkedAt: "2026-12-20T00:42:29.458Z", source: "https://texastech.com/game-center/22124?path=football" },
};
export function resolveSchedule(results: Record<string, ReviewedFinal>, starts: Record<string, ReviewedKickoff> = {}) {
  const complete = new Map<string, { players: string; name: string; slugs: string[] }>();
  const schedule = slots.map(([id,start,round,name,teams,venue,network,participants]) => {
    const slugs = [...participants];
    const labels = teams ? [teams] : [];
    for (const from of paths[id] ?? []) {
      const game = complete.get(from);
      if (!game) throw new Error("Missing playoff predecessor " + from);
      const result = results[from];
      if (result) {
        labels.push(result.winner);
        slugs.push(result.slug);
      } else {
        labels.push((from.startsWith("cfp-") ? game.players.replace(" at ", "/") : game.name) + " winner");
      }
    }
    const players = labels.join(" vs ");
    const result = results[id];
    if (result && (slugs.length !== 2 || !slugs.includes(result.slug) || !players.includes(result.winner)
      || !result.score || !result.source.startsWith("https://"))) throw new Error("Invalid result for " + id);
    const kickoffReview = starts[id];
    const gameCenter = cfpGameCenters[id] ? "https://collegefootballplayoff.com/game-center/" + cfpGameCenters[id] : undefined;
    if (kickoffReview && (round !== "R" || !gameCenter
      || (kickoffReview.source !== gameCenter && kickoffReview.source !== teamKickoffSources[id])
      || !Number.isFinite(Date.parse(kickoffReview.checkedAt)))) throw new Error("Invalid kickoff review for " + id);
    complete.set(id, { players, name, slugs });
    const next = slots.find(([dest]) => paths[dest]?.includes(id))?.[0];
    const guide = round === "R" ? participants[1] : venueGuides[id];
    return {id, start, round, name, players, venue, network, slugs, result, next, guide, gameCenter, kickoffReview};
  });
  for (const id of Object.keys(results)) if (!complete.has(id)) throw new Error("Unknown event " + id);
  for (const id of Object.keys(starts)) if (!complete.has(id)) throw new Error("Unknown event " + id);
  return schedule;
}
/** The compiled schedule plus later published finals. Compiled finals win. */
export const scheduleWith = (published: Record<string, ReviewedFinal>, compiled = finals) => resolveSchedule({ ...published, ...compiled }, kickoffReviews);
export const postseason = scheduleWith({});
export type EventRow = (typeof postseason)[number];
export const playoff = postseason.filter(row => row.round !== "bowl");
export const firstRound = playoff.filter(row => row.round === "R");
/** The later of the compiled review date and the published finals' date. */
export const latestReview = (publishedOn: string | null | undefined) =>
  publishedOn && publishedOn > watchUpdatedOn ? publishedOn : watchUpdatedOn;
export const celebrationBowl = decemberGuides[0];
export const recentBowls = [
  { id: "salute-to-veterans-bowl", name: "Salute to Veterans Bowl", result: "Tulsa 29, Kennesaw State 23", slugs: ["kennesaw-state", "tulsa"], winnerSlug: "tulsa", ...december15Bowls[0] },
  { id: "frisco-football-classic", name: "Frisco Football Classic", result: "North Texas 44, Buffalo 35", slugs: ["buffalo", "north-texas"], winnerSlug: "north-texas", ...december15Bowls[1] },
] as const;
// Both exact fixtures reported FINAL on December 21: ESPN 401932016 and
// NCAA week 16 scoreboard contest 6679717 (startDate December 16).
export const sanJuan = {
  id: "san-juan-bowl",
  name: "San Juan Bowl",
  teams: "Fresno State vs South Alabama",
  start: "2026-12-16T19:30:00-05:00",
  network: "CBS Sports Network",
  slugs: ["south-alabama", "fresno-state"],
  winnerSlug: "fresno-state",
  result: "Fresno State 38, South Alabama 7",
  source: "https://www.espn.com/college-football/game/_/gameId/401932016",
  secondarySource: "https://www.ncaa.com/scoreboard/football/fbs/2026/16/all-conf",
} as const;
const dateFormat = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",weekday:"short", timeZone:"America/New_York"});
const et = new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",timeZone:"America/New_York"});
const pt = new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit",timeZone:"America/Los_Angeles"});
const pacificDate = new Intl.DateTimeFormat("en-US",{year:"numeric",month:"numeric",day:"numeric",timeZone:"America/Los_Angeles"});
export const eventDay = (start:string) => dateFormat.format(new Date(start));
export const eventTime = (start:string) => et.format(new Date(start))+" ET / "+pt.format(new Date(start))+" PT";
export const kickoffConfirmed = (game: EventRow, now: number) => Boolean(game.kickoffReview && Date.parse(game.kickoffReview.checkedAt) <= now);
// On a first-round game day, retain the earliest unconfirmed kickoff even if
// its scheduled time has elapsed. Editorial confirmation or a reviewed final
// advances the lead. Other dates use the normal upcoming schedule.
export function nextWindow(now: number, schedule = postseason) {
  const day = pacificDate.format(now);
  return schedule.find((row) => !row.result && !kickoffConfirmed(row, now)
    && (Date.parse(row.start) > now || (row.round === "R" && pacificDate.format(new Date(row.start)) === day)));
}
export const scheduleLink = (id:string) => "/watch#"+id;
