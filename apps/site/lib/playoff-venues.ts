/**
 * Verified College Football Playoff first-round host guides.
 *
 * This is deliberately NOT part of the generated GameDay dataset bundle
 * (`lib/cfb-2026.generated.ts`). Postseason entry guidance changes on a
 * different cadence from the season dataset, and keeping it here means a
 * playoff update never changes the shared data revision that the release
 * freshness gate watches.
 *
 * Every entry was read from the page it links to. `scope` records what the
 * host actually published: "playoff" for guidance written for this game,
 * "venue" for the standing venue policy. Nothing is inferred — where a host
 * publishes no price, schedule or gate, the text says so.
 */
import type { PlayoffGuide } from "./types";

export const playoffGuides: Readonly<Record<string, PlayoffGuide>> = {
  byu: {
    round: "College Football Playoff First Round",
    visitor: "Indiana",
    visitorSeed: 9,
    hostSeed: 8,
    date: "2026-12-18",
    kickoff: "8:00 PM ET",
    kickoffEt24: "20:00",
    eventUrl: "https://byucougars.com/cfp",
    eventLabel: "BYU College Football Playoff page",
    entries: [
      {
        topic: "bag",
        title: "Bag policy",
        scope: "venue",
        text: "LaVell Edwards Stadium has a no-bag policy. One small clutch bag no larger than 5 x 8 x 1 inches is allowed, and medically necessary items including diaper bags are permitted after inspection. BYU has not published a playoff-specific bag policy for this game.",
        source: "https://byucougars.com/lavell-edwards-stadium-policies",
      },
      {
        topic: "entry",
        title: "Gates",
        scope: "venue",
        text: "For BYU football games all gates open 120 minutes before the published start time. No food or drink, including bottled water, may be brought into the stadium.",
        source: "https://byucougars.com/lavell-edwards-stadium-policies",
      },
      {
        topic: "parking",
        title: "Parking & transit",
        scope: "venue",
        text: "Reserved and public parking are available around the stadium and campus, and the Utah Valley Express runs on gamedays with shuttles from lots near BYU. BYU does not publish a public-parking price for this game.",
        source: "https://les.byucougars.com/",
      },
      {
        topic: "accessibility",
        title: "Accessible entry",
        scope: "venue",
        text: "Wheelchair seating is on the upper and lower concourses of the West Stands and the lower concourse of the East Stands. Wheelchair checks are at Gates 3 and 10 or under the North and South Stands, and assisted listening devices are at the Stadium Management Office just inside Gate 3. BYU's gameday pages give the ADA parking lot two different lot numbers, so confirm the lot with BYU before you travel.",
        source: "https://byucougars.com/lavell-edwards-stadium-policies",
      },
    ],
    lastVerified: "2026-12-09",
    sources: [
      "https://byucougars.com/cfp",
      "https://byucougars.com/news/2026/12/06/no-8-byu-to-host-no-9-indiana-in-first-round-of-college-football-playoff",
      "https://byucougars.com/lavell-edwards-stadium-policies",
      "https://les.byucougars.com/",
    ],
  },
  tennessee: {
    round: "College Football Playoff First Round",
    visitor: "Iowa",
    visitorSeed: 11,
    hostSeed: 6,
    date: "2026-12-19",
    kickoff: "12:00 PM ET",
    kickoffEt24: "12:00",
    eventUrl: "https://utsports.com/sports/2019/7/29/football-gameday",
    eventLabel: "Tennessee football gameday page",
    entries: [
      {
        topic: "entry",
        title: "Gates",
        scope: "playoff",
        text: "Gates to Neyland Stadium open at 9 a.m. for this game, three hours before kickoff.",
        source: "https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
      },
      {
        topic: "bag",
        title: "Bag policy",
        scope: "venue",
        text: "UT operates a clear bag policy: one clear plastic bag no larger than 12 x 6 x 12 inches, or a one-gallon clear resealable bag, per person, plus a small clutch purse no larger than 4.5 x 6.5 inches. No other bags are allowed inside and nothing can be stored at the gates.",
        source: "https://utsports.com/sports/2019/7/29/football-gameday",
      },
      {
        topic: "parking",
        title: "Parking & transit",
        scope: "venue",
        text: "Game day parking in the lots around Neyland Stadium is reserved for pass holders. Fans without a parking pass are advised to avoid the campus corridor, stay in the downtown area or use the KAT shuttle options.",
        source: "https://utsports.com/sports/2019/7/29/football-gameday",
      },
      {
        topic: "accessibility",
        title: "Accessible entry",
        scope: "venue",
        text: "About 150 accessible spaces on the UT Institute of Agriculture campus at 2450 E.J. Chapman Drive are first-come, first-served and need a valid accessible parking placard or plate rather than a football parking pass. A free accessible shuttle runs to the Student Union loading dock from three hours before kickoff until one hour after the game, and accessible elevator entrances are at Gates 4, 21 and 26.",
        source: "https://utsports.com/sports/2019/7/29/football-gameday",
      },
    ],
    lastVerified: "2026-12-09",
    sources: [
      "https://utsports.com/news/2026/12/6/football-playoff-neyland-6-vols-to-host-11-iowa-in-orange-out-cfp-first-round-dec-19",
      "https://utsports.com/feature/2026-cfp-central",
      "https://utsports.com/sports/2019/7/29/football-gameday",
    ],
  },
  texas: {
    round: "College Football Playoff First Round",
    visitor: "Boise State",
    visitorSeed: 12,
    hostSeed: 5,
    date: "2026-12-19",
    kickoff: "3:30 PM ET",
    kickoffEt24: "15:30",
    eventUrl: "https://texaslonghorns.com/game-center/24055",
    eventLabel: "Texas game center and Gameday HQ",
    entries: [
      {
        topic: "bag",
        title: "Bag policy",
        scope: "venue",
        text: "Texas allows one clear bag no larger than 12 x 6 x 12 inches or a one-gallon clear resealable bag, plus a clutch, purse or wallet smaller than 4.5 x 6.5 inches. Non-clear bags over 4.5 x 6.5 inches and clear bags over 12 x 6 x 12 inches are prohibited. Texas has not published a playoff-specific bag policy for this game.",
        source: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
      },
      {
        topic: "entry",
        title: "Gates",
        scope: "venue",
        text: "Gates open two hours before kickoff, and fans must enter at the gate listed on their mobile ticket.",
        source: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
      },
      {
        topic: "parking",
        title: "Parking & drop-off",
        scope: "venue",
        text: "Parking lots open at 7 a.m. on gamedays and there is no overnight parking. Campus lots require a Texas Football gameday parking permit, and single-game parking is sold in select downtown lots and garages through the Texas Facilities Commission. A drop-off zone is at MLK Blvd. and San Jacinto Blvd. Texas Athletics does not publish a single-game parking price.",
        source: "https://texaslonghorns.com/sports/2026/1/27/parking-information",
      },
      {
        topic: "accessibility",
        title: "Accessible entry",
        scope: "venue",
        text: "ADA guests and their accompanying seating group may enter at Gates 7, 14, 16 and 27, which are also the ramp-access gates. ADA shuttles run between Lot 118 and the stadium, and Fan Services golf cart shuttles carry mobility-, hearing- or visually-impaired fans closer to the gates.",
        source: "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
      },
    ],
    lastVerified: "2026-12-09",
    sources: [
      "https://texaslonghorns.com/news/2026/12/6/no-5-football-to-host-no-12-boise-state-in-college-football-playoff-first-round",
      "https://texaslonghorns.com/game-center/24055",
      "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
      "https://texaslonghorns.com/sports/2026/1/27/parking-information",
    ],
  },
  "miami-fl": {
    round: "College Football Playoff First Round",
    visitor: "Texas Tech",
    visitorSeed: 10,
    hostSeed: 7,
    date: "2026-12-19",
    kickoff: "7:30 PM ET",
    kickoffEt24: "19:30",
    eventUrl: "https://miamihurricanes.com/cfp-2026",
    eventLabel: "Miami CFP Central",
    entries: [
      {
        topic: "bag",
        title: "Bag policy",
        scope: "venue",
        text: "Hard Rock Stadium allows clear plastic, vinyl or PVC bags that do not exceed 12 x 6 x 12 inches, plus a small bag or fanny pack that does not exceed 4.5 x 6.5 inches. Larger or non-clear bags are prohibited. Miami has not published a playoff-specific bag policy for this game.",
        source: "https://www.hardrockstadium.com/stadium-policy/",
      },
      {
        topic: "parking",
        title: "Game parking",
        scope: "playoff",
        text: "Season ticket holders can buy the same number of parking passes in their current lot for this game. Yellow Lot parking is open to fans without season parking passes, limited to one pass per account and subject to availability.",
        source: "https://miamihurricanes.com/college-football-playoff-information",
      },
      {
        topic: "parking",
        title: "Park & ride",
        scope: "venue",
        text: "The HRS Express park-and-ride is free to ride to and from the stadium. The only cost is a Lot 70 parking pass, limited to one per account.",
        source: "https://miamihurricanes.com/hrs-express-faqs",
      },
      {
        topic: "accessibility",
        title: "Accessible entry",
        scope: "venue",
        text: "An inner-lot accessible spot requires a pre-purchased inner lot ADA Reserved pass. ADA spaces in the Yellow lots (14, 15/16, 18 and 40) are first-come, first-served, and mobility assistance shuttles pick up in Lots 14, 16, 18 and 40 near the ADA spaces and drop off near the stadium gates.",
        source: "https://www.hardrockstadium.com/faq-items/ada-accessible-parking/",
      },
    ],
    lastVerified: "2026-12-09",
    sources: [
      "https://miamihurricanes.com/cfp-2026",
      "https://miamihurricanes.com/news/2026/12/06/miami-to-host-texas-tech-in-cfp-first-round",
      "https://miamihurricanes.com/college-football-playoff-information",
      "https://www.hardrockstadium.com/stadium-policy/",
    ],
  },
};

/** Playoff guide for a venue, keyed by the guide's team slug. */
export function playoffGuideFor(slug: string): PlayoffGuide | null {
  return playoffGuides[slug] ?? null;
}
