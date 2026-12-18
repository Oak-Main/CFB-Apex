// Dated editorial game guides. Only Army–Navy is a fixture in the reviewed FBS dataset.
// Keep the two FCS games independent of scoreboard counts, polls and models.
export const armyNavyId = "2026-12-12-navy-at-army";
export const decemberGuides = [
  {
    id: "2026-12-12-celebration-bowl",
    image: "celebration-bowl-2026", matchup: "vs",
    alt: "Prairie View A&M and South Carolina State players between two marching bands in Atlanta.",
    endDate: "2026-12-12T15:58:00-05:00", endLocal:"3:58 p.m. ET",
    organizers: [{name:"ESPN Events",url:"https://espnpressroom.com/press-release/espn-events-sets-2026-27-college-football-bowl-slate/"}],
    short: "Celebration Bowl", series: "Celebration Bowl · HBCU national championship",
    teams: ["Prairie View A&M", "South Carolina State"],
    title: "2026 Celebration Bowl: Prairie View A&M 51, South Carolina State 34",
    description: "Prairie View A&M beat South Carolina State 51–34 in the 2026 Celebration Bowl at Mercedes-Benz Stadium in Atlanta.",
    dateTime: "2026-12-12T12:00:00-05:00", kickoff: "Noon ET / 9 a.m. PT", network: "ABC",
    venue: "Mercedes-Benz Stadium", streetAddress: "1 AMB Dr NW", city: "Atlanta", region: "GA", postalCode: "30313",
    addressSource: "https://discoveratlanta.com/partner/mercedes-benz-stadium/",
    final: "Prairie View A&M 51, South Carolina State 34",
    heading: "Prairie View A&M wins the Celebration Bowl",
    story: [
      "Prairie View A&M pulled away after South Carolina State opened with a 55-yard touchdown pass from Keely Watson to DJ Maultsby. The Panthers led 31–20 at halftime.",
      "The 2026 result reversed the previous year’s matchup, which South Carolina State won 40–38 in four overtimes.",
    ],
    coverage: "ABC carried the game. ESPN Radio also broadcast the matchup.",
    sources: [
      ["Prairie View box score","https://pvpanthers.com/boxscore.aspx?id=10707&path=football"],
      ["MEAC game recap","https://meacsports.com/news/2026/12/12/hjfjosjgojwow.aspx"],
    ],
  },
  {
    id: "2026-12-12-youngstown-state-at-south-dakota-state",
    image: "ysu-sdsu-2026", matchup: "at",
    alt: "Youngstown State and South Dakota State players track a pass over the field in Brookings.",
    endDate: "2026-12-12T14:22:00-06:00", endLocal:"2:22 p.m. CT",
    organizers: [{name:"NCAA",url:"https://www.ncaa.com/game/6645258"}],
    short: "Youngstown State at SDSU", series: "FCS playoffs · Quarterfinal",
    teams: ["Youngstown State", "South Dakota State"],
    title: "South Dakota State 33, Youngstown State 23 | FCS quarterfinal",
    description: "South Dakota State defeated Youngstown State 33–23 in the FCS quarterfinal at Dana J. Dykhouse Stadium in Brookings.",
    dateTime: "2026-12-12T11:00:00-06:00", kickoff: "Noon ET / 9 a.m. PT", network: "ESPN",
    venue: "Dana J. Dykhouse Stadium", streetAddress: "1396 Stadium Road", city: "Brookings", region: "SD", postalCode: "57007",
    addressSource: "https://growthalliance.org/business/dana-j-dykhouse-stadium/",
    final: "South Dakota State 33, Youngstown State 23",
    heading: "South Dakota State advances to the semifinals",
    story: [
      "The Jackrabbits rushed for 322 yards and held off Youngstown State in Brookings to advance to the FCS semifinals.",
      "Their next opponent is South Dakota. The Coyotes beat previously unbeaten Tarleton State 38–31 in overtime in a separate quarterfinal.",
    ],
    coverage: "ESPN carried the game. Youngstown State’s radio call aired on 570 WKBN.",
    sources: [
      ["South Dakota State box score","https://gojacks.com/sports/football/stats/2026/youngstown-st-/boxscore/15463"],
      ["South Dakota State game recap","https://gojacks.com/news/2026/12/12/football-jacks-advance-to-semis-with-grind-it-out-win"],
      ["South Dakota–Tarleton State game recap","https://tarletonsports.com/news/2026/12/13/tarleton-state-footballs-historic-season-ends-in-fcs-quarterfinals.aspx"],
      ["NCAA game stats","https://www.ncaa.com/game/6645258"],
    ],
  },
  {
    id: armyNavyId,
    image: "army-navy-2026", matchup: "vs",
    alt: "Navy in blue and white faces Army in ivy green against the stands of MetLife Stadium.",
    endDate: "2026-12-12T18:20:00-05:00", endLocal:"6:20 p.m. ET",
    organizers: [{name:"Army West Point Athletics",url:"https://goarmywestpoint.com/"},{name:"Navy Athletics",url:"https://navysports.com/"}],
    short: "Army–Navy", series: "127th Army–Navy Game",
    teams: ["Navy", "Army"],
    title: "Army beats Navy 27–24 in the 2026 Army–Navy Game",
    description: "Army beat Navy 27–24 in the 127th Army–Navy Game at MetLife Stadium. See the final score and official box scores.",
    dateTime: "2026-12-12T15:00:00-05:00", kickoff: "3 p.m. ET / noon PT", network: "CBS",
    venue: "MetLife Stadium", streetAddress: "One MetLife Stadium Drive", city: "East Rutherford", region: "NJ", postalCode: "07073",
    addressSource: "https://www.metlifestadium.com/connect/contact-us",
    final: "Army 27, Navy 24",
    heading: "Army comes back in the fourth quarter",
    story: [
      "Army trailed 24–17 entering the fourth quarter. Cale Hellums tied it with a 16-yard touchdown pass to Noah Dolbin, and Dawson Jones put Army ahead with a 38-yard field goal.",
      "Army finished the game 7–5 and Navy dropped to 5–7.",
    ],
    coverage: "CBS carried the game. ESPN’s College GameDay pregame window was 7–9 a.m. PT.",
    sources: [
      ["Army box score","https://goarmywestpoint.com/sports/football/stats/2026/navy/boxscore/20144"],
      ["Navy box score","https://navysports.com/sports/football/stats/2026/army/boxscore/27704"],
    ],
  },
] as const;

export type DecemberGuide = typeof decemberGuides[number];
export function decemberGuide(id?: string) {
  return decemberGuides.find(guide => guide.id === id);
}

export const heismanFeature = {
  title: "Jeremiah Smith wins the 2026 Heisman Trophy",
  description: "Ohio State’s Jeremiah Smith won with 2,341 points and 618 first-place votes. See how all four finalists finished in the official Heisman Trophy Trust vote.",
  image: "heisman-2026",
  alt: "Devon Dampier and Gio Lopez to the left of the bronze Heisman Trophy, Darian Mensah and Jeremiah Smith to the right, against the New York skyline.",
};
