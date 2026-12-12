// Dated TV guides. Only Army–Navy is a fixture in the reviewed FBS dataset.
// Keep the two FCS games independent of scoreboard counts, polls and models.
export const armyNavyId = "2026-12-12-navy-at-army";
export const decemberGuides = [
  {
    id: "2026-12-12-celebration-bowl",
    image: "celebration-bowl-2026", matchup: "vs",
    alt: "Prairie View A&M and South Carolina State players between two marching bands in Atlanta.",
    short: "Celebration Bowl", series: "Celebration Bowl · HBCU national championship",
    teams: ["Prairie View A&M", "South Carolina State"],
    title: "2026 Celebration Bowl: Prairie View A&M vs. SC State on ABC",
    description: "Prairie View A&M meets South Carolina State in Atlanta on Dec. 12 at noon ET on ABC. Find the radio call and the story behind this Celebration Bowl rematch.",
    dateTime: "2026-12-12T12:00:00-05:00", kickoff: "Noon ET / 9 a.m. PT", network: "ABC",
    venue: "Mercedes-Benz Stadium", city: "Atlanta", region: "GA",
    heading: "A rematch after four overtimes",
    story: [
      "South Carolina State beat Prairie View A&M 40–38 in four overtimes in the 2025 Celebration Bowl. For the first time, the same two teams are back in Atlanta in consecutive years.",
      "The Bulldogs return as MEAC champions. The Panthers won their second straight SWAC title and are chasing their first Celebration Bowl win. The game opens bowl season.",
      "Watch how South Carolina State quarterback Keely Watson protects the ball. He threw 20 touchdown passes against just three interceptions. Prairie View running back Chase Bingmon brought 467 rushing yards and six touchdowns to Atlanta.",
    ],
    coverage: "Tiffany Greene, Jay Walker and Quint Kessenich have the ABC broadcast. On ESPN Radio, listen for Jason Ross Jr., Max Starks and Jordan Reid. Kickoff is 11 a.m. Central in Texas.",
    sources: [
      ["ESPN broadcast guide", "https://espnpressroom.com/press-release/espn-events-sets-2026-27-college-football-bowl-slate/"],
      ["South Carolina State preview", "https://www.scsuathletics.com/news/2026/12/6/football-2026-cricket-celebration-bowl-matchup-set.aspx"],
      ["Prairie View A&M stats", "https://pvpanthers.com/sports/football/stats/2026"],
      ["SC State stats", "https://www.scsuathletics.com/sports/football/stats/2026"],
    ],
  },
  {
    id: "2026-12-12-youngstown-state-at-south-dakota-state",
    image: "ysu-sdsu-2026", matchup: "at",
    alt: "Youngstown State and South Dakota State players track a pass over the field in Brookings.",
    short: "Youngstown State at SDSU", series: "FCS playoffs · Quarterfinal",
    teams: ["Youngstown State", "South Dakota State"],
    title: "Youngstown State at South Dakota State: FCS quarterfinal TV",
    description: "No. 6 Youngstown State visits No. 3 South Dakota State on Dec. 12 at 11 a.m. CT on ESPN. Get the radio station, NCAA stats and September result.",
    dateTime: "2026-12-12T11:00:00-06:00", kickoff: "Noon ET / 9 a.m. PT", network: "ESPN",
    venue: "Dana J. Dykhouse Stadium", city: "Brookings", region: "SD",
    heading: "Back in Brookings, with a semifinal at stake",
    story: [
      "South Dakota State won 27–20 when these Missouri Valley rivals met here on Sept. 19. This is their first meeting in the FCS playoffs. The No. 3 Jackrabbits entered the quarterfinal at 11–2 and the No. 6 Penguins at 9–3.",
      "Youngstown State quarterback Beau Brungard accounted for five touchdowns in a 38–35 win over Tennessee Tech. South Dakota State ran for 319 yards against Weber State in a 62–27 win, setting a school playoff scoring record.",
    ],
    coverage: "Kickoff is 11 a.m. Central in Brookings and noon in Youngstown. Clay Matvick and Rocky Boiman call the game on ESPN. The Penguins’ radio broadcast airs on 570 WKBN.",
    sources: [
      ["NCAA game stats", "https://www.ncaa.com/game/6645258"],
      ["South Dakota State coverage", "https://gojacks.com/news/2026/12/9/football-jackrabbits-square-off-against-ysu-in-quarterfinal"],
      ["Youngstown State game notes", "https://ysusports.com/news/2026/12/8/football-penguins-head-to-brookings-for-a-fcs-quarterfinal-contest-against-south-dakota-state"],
      ["ESPN TV schedule", "https://espnpressroom.com/press-release/ncaa-postseason-action-and-awards-shows-converge-in-a-packed-weekend-on-espn-networks/"],
    ],
  },
  {
    id: armyNavyId,
    image: "army-navy-2026", matchup: "vs",
    alt: "Navy in blue and white faces Army in ivy green against the stands of MetLife Stadium.",
    short: "Army–Navy", series: "127th Army–Navy Game",
    teams: ["Navy", "Army"],
    title: "Army–Navy Game 2026: Kickoff, CBS and College GameDay",
    description: "Army and Navy meet at MetLife Stadium on Dec. 12 at 3 p.m. ET on CBS. ESPN’s College GameDay runs from 10 a.m. to noon ET. See the rivalry record and game guide.",
    dateTime: "2026-12-12T15:00:00-05:00", kickoff: "3 p.m. ET / noon PT", network: "CBS",
    venue: "MetLife Stadium", city: "East Rutherford", region: "NJ",
    heading: "A one-point finish last year",
    story: [
      "Navy edged Army 17–16 in Baltimore last season after winning 31–13 in 2024. The Midshipmen brought a 64–55–7 series lead to the 127th meeting. The last time the rivals played at MetLife Stadium, in 2021, Navy won 17–13.",
      "Both quarterbacks ran for more than 1,000 yards before the rivalry game. Navy's Jackson Gutierrez scored 23 rushing touchdowns and Army's Cale Hellums scored 20.",
    ],
    coverage: "ESPN’s pregame show runs from 10 a.m. to noon ET. CBS carries the game three hours after the show ends.",
    sources: [
      ["Navy’s series history", "https://navysports.com/news/2026/12/7/football-the-greatest-rivalry-in-sports-returns-saturday-as-army-and-navy-meet-for-127th-time.aspx"],
      ["Army season stats", "https://goarmywestpoint.com/sports/football/stats/2026"],
      ["Army game center", "https://goarmywestpoint.com/game-center/20144"],
    ],
  },
] as const;

export type DecemberGuide = typeof decemberGuides[number];
export function decemberGuide(id?: string) {
  return decemberGuides.find(guide => guide.id === id);
}

export const heismanFeature = {
  title: "2026 Heisman Trophy Finalists",
  description: "Compare Devon Dampier, Gio Lopez, Darian Mensah and Jeremiah Smith. See the Heisman Trust’s released voting results and Saturday’s 4 p.m. PT ceremony on ABC.",
  image: "heisman-2026",
  alt: "Devon Dampier and Gio Lopez to the left of the bronze Heisman Trophy, Darian Mensah and Jeremiah Smith to the right, against the New York skyline.",
};
