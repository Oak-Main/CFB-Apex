import {
  games, getCoachBySlug, getGame, getStadiumBySlug, getTeamBySlug,
  fantasyNotes, pollTables, portalCountsFor, portalEvents,
} from "./cfb-dataset.ts";
import { cfpPollTable } from "./cfp-rankings.ts";
import { brand } from "./config.ts";
import { decemberGuide, type DecemberGuide } from "./december-guides.ts";
import { easternDate } from "./game-calendar.ts";
import { officialAvailability } from "./injury-report.ts";
import { getRosterPlayerBySlug, playerSlugForName, reviewedPlayerProfile } from "./player-records.ts";
import { stadiumPageTitle, staticRootTitle, teamPageTitle } from "./seo-titles.ts";
import { stadiumEntry } from "./stadium-entry.ts";
import type { Coach, Game, Stadium, Team } from "./types.ts";

const TITLE_LIMIT = 60;
const DESCRIPTION_MIN = 120;
const DESCRIPTION_LIMIT = 155;

interface SearchMetadata {
  title: string;
  description: string;
  name?: string;
}

function shorten(text: string, limit: number) {
  if (text.length <= limit) return text;
  const prefix = text.slice(0, limit - 1);
  const space = prefix.lastIndexOf(" ");
  return `${space > 0 ? prefix.slice(0, space) : prefix}…`;
}

function title(preferred: string, ...shorter: string[]) {
  return [`${preferred} | ${brand.name}`, preferred, ...shorter].find((value) => value.length <= TITLE_LIMIT)
    ?? shorten(shorter.at(-1) ?? preferred, TITLE_LIMIT);
}

function description(lead: string, ...details: [string, ...string[]]) {
  const choices = details.map((detail) => `${lead} ${detail}`);
  return choices.find((value) => value.length >= DESCRIPTION_MIN && value.length <= DESCRIPTION_LIMIT)
    ?? shorten(choices[0], DESCRIPTION_LIMIT);
}

function fitted(lead: string, ...details: string[]) {
  return [...details.map((detail) => `${lead} ${detail}`), lead]
    .find((value) => value.length >= DESCRIPTION_MIN && value.length <= DESCRIPTION_LIMIT);
}

function stadiumMetadata(stadium: Stadium) {
  const city = stadium.city.split(",", 1)[0];
  const { bagLine } = stadiumEntry(stadium);
  const answers = bagLine ? "Bag Policy & Parking" : "Capacity & Parking";
  const subject = `${stadium.name}, ${city}`;
  const guideLead = `${stadium.name} in ${stadium.city}.`;
  const guideDescription = bagLine
    ? description(guideLead,
      "Find bag policy guidance, capacity, parking and transit information, visitor seating, and accessibility details.",
      "Find bag policy guidance, capacity, parking, transit options, and accessibility details.",
      "See bag policy guidance, capacity, and parking information.")
    : description(guideLead,
      "Find stadium capacity, parking and transit information, visitor seating, and accessibility details.",
      "Find stadium capacity, parking and transit options, and accessibility details.",
      "See stadium capacity and parking information.");
  return {
    name: stadium.name,
    title: title(`${subject}: ${answers}`, `${subject}: Parking`, `${stadium.name}: ${answers}`,
      answers === "Bag Policy & Parking" ? stadiumPageTitle(stadium.name, stadium.teamId ? getTeamBySlug(stadium.teamId)?.shortName : undefined) : `${subject} Gameday Guide`),
    // A bag-policy search wants the rule itself, so it leads the snippet when the guide has it.
    description: (bagLine && fitted(bagLine,
      `Parking, transit, visitor seating and accessibility for ${city} are in the guide.`,
      "Parking, transit and accessibility are in the guide.",
      "Parking and transit are in the guide."))
      ?? guideDescription,
  };
}

function coachMetadata(coach: Coach) {
  const team = getTeamBySlug(coach.teamId);
  const program = team ? `${team.shortName} football` : "college football";
  const hasSalary = coach.annualSalary > 0;
  const hasTerms = hasSalary || Boolean(coach.contractEnd) || (coach.totalValue ?? 0) > 0 || coach.guaranteedRemaining > 0;
  const role = coach.former ? `is the former ${program} coach` : `coaches ${program}`;
  const contractTopic = hasTerms ? "Contract Details" : "Contract Status";
  return {
    name: coach.name,
    title: hasSalary
      ? title(`${coach.name} Salary & Contract`, `${coach.name} Contract`)
      : title(`${coach.name}: ${team ? `${team.shortName} ` : ""}Coach, ${contractTopic}`, `${coach.name}: ${contractTopic}`),
    description: hasTerms
      ? description(`${coach.name} ${role}.`,
        "Find published contract terms, the team record, cited sources, and how the coaching ledger estimates buyouts.",
        "See published contract terms, the team record, source links, and how buyouts are estimated.")
      : description(`${coach.name} ${role}.`,
        "See the team record and the coaching ledger's contract status, with source links and notes where available.",
        "Review the team record, published contract status, and the source notes available in the coaching ledger.",
        "See the coaching ledger for contract status, the team record, and any available sources."),
  };
}

function playerMetadata(slug: string) {
  const profile = reviewedPlayerProfile(slug);
  const portal = portalEvents.find((event) => event.playerSlug === slug);
  const fantasy = fantasyNotes.find((note) => playerSlugForName(note.player) === slug);
  const roster = getRosterPlayerBySlug(slug);
  const name = profile?.displayName ?? portal?.player ?? fantasy?.player ?? roster?.name;
  if (!name) return;

  const team = getTeamBySlug(profile?.teamId ?? portal?.toTeamId ?? fantasy?.team ?? roster?.teamId ?? portal?.fromTeamId ?? "");
  const position = [profile?.position, portal?.position, fantasy?.position, roster?.position]
    .find((value) => value && value !== "—");
  const role = [team?.shortName, position].filter(Boolean).join(" ");
  return {
    name,
    title: title(`${name}${role ? `: ${role} Profile` : " Player Profile"}`, `${name} Player Profile`),
    description: portal
      ? description(`${name}${role ? ` (${role})` : ""}.`,
        "See the recorded transfer history, previous and destination programs, and source links for published roster moves.",
        "See the recorded transfer history, the programs involved, and source links for published roster moves.")
      : description(`${name}${role ? ` (${role})` : ""}.`,
        "See the player record and team page, with published roster details and links to supporting sources where available.",
        "See the player record, program link, and published roster details where available."),
  };
}

function portalMetadata(team?: Team) {
  if (!team) return {
    title: title("College Football Transfer Portal Tracker"),
    description: portalEvents.length
      ? "Track college football transfers by player or program. See recorded commitments, the schools involved, and team ledgers for incoming and outgoing moves."
      : "Browse the college football transfer portal by program. Team ledgers show incoming and outgoing moves as sourced roster records become available.",
  };

  const { incoming, outgoing } = portalCountsFor(team.slug);
  return {
    name: team.shortName,
    title: title(`${team.shortName} Transfer Portal Tracker`, `${team.shortName} Transfer Portal`),
    description: incoming || outgoing
      ? description(`${team.shortName} transfer portal.`,
        "See incoming and outgoing players, the programs they moved between, and the net change in this published roster ledger.",
        "See incoming and outgoing players, their previous and destination programs, and the ledger's net roster movement.")
      : description(`${team.shortName} transfer portal.`,
        "Check the team ledger for incoming and outgoing moves. The current dataset has no recorded moves for this program.",
        "See the team ledger for incoming and outgoing moves. The dataset has no recorded moves for this program."),
  };
}

function gameMetadata(game: Game | undefined, guide: DecemberGuide | undefined) {
  if (!game && !guide) return;
  const away = game && getTeamBySlug(game.awayTeamId);
  const home = game && getTeamBySlug(game.homeTeamId);
  const matchup = guide?.short ?? `${away?.shortName} ${game?.neutralSite ? "vs" : "at"} ${home?.shortName}`;
  const shortMatchup = guide?.short ?? `${away?.abbreviation} ${game?.neutralSite ? "vs" : "at"} ${home?.abbreviation}`;
  const day = easternDate(guide?.dateTime ?? game?.date ?? "");
  const date = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(day));
  const timeLabel = game?.kickoffLabel.split(" · ").at(-1);
  const kickoff = guide?.kickoff.split(" / ")[0] ?? (timeLabel?.endsWith(" ET") ? timeLabel : undefined);
  const channel = guide?.network ?? game?.broadcast;
  const broadcast = channel && !/^(?:tba|tbd|—|not published)$/i.test(channel) ? channel : undefined;
  const schedule = [kickoff, broadcast].filter(Boolean).join(" on ");
  const hasScore = game?.status === "final" && game.awayScore != null && game.homeScore != null;
  const final = guide?.final ?? (hasScore ? `${away?.shortName} ${game.awayScore}, ${home?.shortName} ${game.homeScore}` : undefined);
  const score = guide?.final.match(/ (\d+), .+ (\d+)$/)?.slice(1).join("–")
    ?? (hasScore ? `${game.awayScore}–${game.homeScore}` : undefined);
  const tag = score ? `${score} Final` : schedule;
  const key = [tag, date].filter(Boolean).join(" · ");
  const namedEvent = guide && !/\b(?:at|vs)\b/.test(guide.short);
  const lead = final ? `${namedEvent ? `${guide.short} final` : "Final"} on ${date}: ${final}.` : `${matchup} on ${date}.`;
  const kickoffLabel = guide ? "Scheduled kickoff" : game?.status === "final" ? "Listed kickoff" : "Kickoff";
  const timing = schedule ? `${kickoff ? kickoffLabel : "TV"}: ${schedule}. ` : "";
  // Score searches name the year and want the winner: keep both in the title when the short form is needed.
  const year = (guide?.dateTime ?? "").slice(0, 4);
  const sides = guide?.final.match(/^(.+) (\d+), (.+) (\d+)$/);
  const winner = sides && (Number(sides[2]) >= Number(sides[4]) ? `${sides[1]} ${sides[2]}–${sides[4]}` : `${sides[3]} ${sides[4]}–${sides[2]}`);
  const gameTitle = guide
    ? title(namedEvent ? `${year} ${guide.short}: ${guide.final}` : `${guide.short}: ${guide.final}`,
      ...(namedEvent && winner ? [`${year} ${guide.short} Final: ${winner}`] : []),
      namedEvent ? `${guide.short}: ${score} Final` : `${guide.final} Final`)
    : title(`${matchup}: ${key}`, `${shortMatchup}: ${key}`, `${matchup} · ${date}`, `${shortMatchup} · ${date}`);
  return {
    name: matchup,
    title: gameTitle,
    description: description(lead,
      `${timing}See the venue, game status, and links to the published matchup details and coverage.`,
      `${timing}See venue information, game details, and related coverage.`,
      `${timing}See the game page for venue details and related coverage.`,
      `${timing}See venue details and related coverage.`),
  };
}

function scoresMetadata() {
  return {
    title: title(staticRootTitle("scores") ?? "College Football Scores"),
    description: games.some((game) => game.status === "final")
      ? "Find college football scores and finals by week. Browse the postseason and regular-season scoreboard, with kickoff times and TV channels when published."
      : "Find college football games by week. Browse the scoreboard for scheduled matchups, kickoff times, and TV channels as those details are published.",
  };
}

function rankingsMetadata() {
  const includesOfficialBoards = pollTables.some((table) => table.poll === "ap") && cfpPollTable.rankings.length > 0;
  return {
    title: title(includesOfficialBoards ? "College Football Rankings: AP Top 25 & CFP" : "College Football Rankings"),
    description: includesOfficialBoards
      ? "Compare AP Top 25, Coaches Poll, and College Football Playoff rankings. Each board includes the release date and links to its published source."
      : "Compare the published college football ranking boards. Each available edition includes its release date and source so you can see what it covers.",
  };
}

function injuriesMetadata() {
  return {
    title: title(staticRootTitle("injuries") ?? "College Football Injury Report"),
    description: officialAvailability
      ? "Check dated college football injury and game availability reports for covered teams. See the official snapshots and sourced historical context."
      : "Browse the college football injury report for sourced historical updates. Check the dates and coverage notes for each published availability entry.",
  };
}

function teamMetadata(team: Team) {
  return {
    name: team.shortName,
    title: title(teamPageTitle(team.shortName), `${team.shortName} Football Schedule`),
    description: description(`${team.shortName} football.`,
      "Find the team schedule and results, roster and coaching staff, transfer portal ledger, and stadium and gameday information.",
      "Find the schedule and results, roster, coaching staff, transfer portal ledger, and stadium guide."),
  };
}

export function searchMetadataFor(root: string, detail?: string): SearchMetadata | undefined {
  if (!detail) {
    if (root === "transfer-portal") return portalMetadata();
    if (root === "scores") return scoresMetadata();
    if (root === "rankings") return rankingsMetadata();
    if (root === "injuries") return injuriesMetadata();
    return;
  }

  if (root === "stadiums") {
    const stadium = getStadiumBySlug(detail);
    if (stadium) return stadiumMetadata(stadium);
  }
  if (root === "coaches") {
    const coach = getCoachBySlug(detail);
    if (coach) return coachMetadata(coach);
  }
  if (root === "players") return playerMetadata(detail);
  if (root === "games") return gameMetadata(getGame(detail), decemberGuide(detail));
  if (root === "teams" || root === "transfer-portal") {
    const team = getTeamBySlug(detail);
    if (team) return root === "teams" ? teamMetadata(team) : portalMetadata(team);
  }
}
