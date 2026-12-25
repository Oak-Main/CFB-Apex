import {
  games, getCoachBySlug, getGame, getStadiumBySlug, getTeamBySlug,
  currentPortalCycle, fantasyNotes, latestPortalRecordFor, pollTables, portalCountsFor, portalRecordsFor,
} from "./cfb-dataset.ts";
import { cfpPollTable } from "./cfp-rankings.ts";
import { brand } from "./config.ts";
import { decemberGuide, type DecemberGuide } from "./december-guides.ts";
import { easternDate } from "./game-calendar.ts";
import { officialAvailability } from "./injury-report.ts";
import { getRosterPlayerBySlug, playerSlugForName, reviewedPlayerProfile } from "./player-records.ts";
import { portalLastVerifiedChange, previousPortalCycle, resolvePortalRoute } from "./portal-view.ts";
import { portalEnteredTotal, portalStatusCounts, portalWindowState } from "./portal-status.mjs";
import { stadiumPageTitle, staticRootTitle, teamPageTitle } from "./seo-titles.ts";
import { stadiumEntry } from "./stadium-entry.ts";
import type { Coach, Game, PortalCycle, Stadium, Team } from "./types.ts";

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

/** The same fitter for a list of complete candidates, richest first. */
function descriptionOf(lead: string, details: readonly string[]) {
  return description(lead, details[0], ...details.slice(1));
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
  const portal = latestPortalRecordFor(slug);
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
      ? portal.toTeamId
        ? description(`${name}${role ? ` (${role})` : ""}.`,
          "See the recorded transfer history, previous and destination programs, and source links for published roster moves.",
          "See the recorded transfer history, the programs involved, and source links for published roster moves.")
        : description(`${name}${role ? ` (${role})` : ""}.`,
          "See the recorded portal step and its date, the program involved, and the source links that confirm the record.",
          "See the recorded portal step, its date, and the source links for this record.")
      : description(`${name}${role ? ` (${role})` : ""}.`,
        "See the player record and team page, with published roster details and links to supporting sources where available.",
        "See the player record, program link, and published roster details where available."),
  };
}

/** "Jan 4, 2027" for search descriptions, which are length-bound. */
const shortDates = new Map<string, string>();
function shortDate(value: string) {
  // Formatting is expensive and the same handful of dates recur on every request.
  let text = shortDates.get(value);
  if (!text) {
    text = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${value}T00:00:00Z`),
    );
    shortDates.set(value, text);
  }
  return text;
}

type PortalWindowState = ReturnType<typeof portalWindowState>;

/**
 * Two search-description sentences about the window. `open` states where the
 * window stands on the page's date; `closes` only names the deadline, which is
 * true before and during the window and fits a shorter line.
 */
function windowSentences(state: PortalWindowState, opens: string, closes: string) {
  return {
    open:
      state === "before"
        ? `The NCAA window opens ${opens}.`
        : state === "during"
          ? `The NCAA window is open through ${closes}.`
          : `The NCAA window closed ${closes}.`,
    closes: state === "after" ? `The NCAA window closed ${closes}.` : `The NCAA window closes ${closes}.`,
  };
}

/** The description of /transfer-portal. `entered` never includes a stated plan to enter. */
export function portalBoardDescription(input: {
  season: string;
  state: PortalWindowState;
  opens: string;
  closes: string;
  entered: number;
  /** Players who only said they plan to enter. */
  announced?: number;
  /** ISO date of the newest verification in the cycle. */
  updated: string;
}) {
  const { open, closes } = windowSentences(input.state, shortDate(input.opens), shortDate(input.closes));
  const checked = shortDate(input.updated);
  // Each candidate is a complete sentence; the first that fits 120-155 characters wins.
  return descriptionOf(
    `College football transfer portal tracker for ${input.season}.`,
    input.entered
      ? [
          `${open} ${input.entered} ${input.entered === 1 ? "player has" : "players have"} entered. Sourced entries by player and program. Updated ${checked}.`,
          `${closes} ${input.entered} ${input.entered === 1 ? "player has" : "players have"} entered. Sourced entries by player and program. Updated ${checked}.`,
          `${open} ${input.entered} ${input.entered === 1 ? "player has" : "players have"} entered. Updated ${checked}.`,
          `${closes} ${input.entered} ${input.entered === 1 ? "player has" : "players have"} entered. Updated ${checked}.`,
        ]
      : input.announced
      ? [
          `${open} ${input.announced} ${input.announced === 1 ? "player has" : "players have"} said they plan to enter. Updated ${checked}.`,
          `${closes} ${input.announced} ${input.announced === 1 ? "player has" : "players have"} said they plan to enter. Updated ${checked}.`,
        ]
      : [
          `${open} Nothing is listed until it is sourced. Checked ${checked}.`,
          `${closes} Nothing is listed until it is sourced. Checked ${checked}.`,
          `${open} Nothing is listed until it is sourced.`,
          `${closes} Nothing is listed until it is sourced.`,
        ],
  );
}

/** The description of /transfer-portal/<team> for the current cycle. */
export function portalTeamDescription(input: {
  team: string;
  season: string;
  state: PortalWindowState;
  opens: string;
  closes: string;
  incoming: number;
  outgoing: number;
  /** Players from this program who only said they plan to enter. */
  announced?: number;
  earlier: { season: string; incoming: number; outgoing: number } | null;
  /** ISO date of the newest verification for this program, when it has records. */
  lastChange: string | null;
  updated: string;
}) {
  const opens = shortDate(input.opens);
  const closes = shortDate(input.closes);
  const { open, closes: deadline } = windowSentences(input.state, opens, closes);
  const lead = `${input.team} transfer portal.`;
  const counts = `${input.incoming} incoming and ${input.outgoing} outgoing in the ${input.season} cycle.`;
  const verified = shortDate(input.lastChange ?? input.updated);
  if (input.incoming || input.outgoing) {
    return descriptionOf(lead, [
      `${counts} ${open} Last verified change ${verified}.`,
      `${counts} ${deadline} Last verified change ${verified}.`,
      `${counts} ${open} Updated ${shortDate(input.updated)}.`,
      `${counts} ${deadline} Updated ${shortDate(input.updated)}.`,
      `${counts} ${open}`,
      `${counts} ${deadline}`,
    ]);
  }
  const clause =
    input.state === "before"
      ? `the NCAA window opens ${opens}`
      : input.state === "during"
        ? `the NCAA window is open through ${closes}`
        : `the NCAA window closed ${closes}`;
  // Before and during the window the deadline alone is true, and shorter.
  const shorterClause = input.state === "after" ? clause : `the NCAA window closes ${closes}`;
  const none = input.announced
    ? `${input.announced} stated ${input.announced === 1 ? "plan" : "plans"} to enter for ${input.season}; `
    : `No sourced ${input.season} records yet; `;
  if (input.earlier && (input.earlier.incoming || input.earlier.outgoing)) {
    const { season, incoming, outgoing } = input.earlier;
    const earlier = `The ${season} cycle lists ${incoming} incoming and ${outgoing} outgoing moves.`;
    const earlierShort = `The ${season} cycle lists ${incoming} in and ${outgoing} out.`;
    return descriptionOf(lead, [
      `${none}${clause}. ${earlier}`,
      `${none}${shorterClause}. ${earlier}`,
      `${earlier} ${none}${clause}.`,
      `${earlier} ${none}${shorterClause}.`,
      `${earlierShort} ${none}${shorterClause}.`,
      `${none}${shorterClause}. ${earlierShort}`,
    ]);
  }
  return descriptionOf(lead, [
    `${none}${clause}. This program has no recorded moves in an earlier cycle either.`,
    `${none}${shorterClause}. This program has no recorded moves in an earlier cycle either.`,
    `${none}${clause}. No recorded moves in an earlier cycle either.`,
    `${none}${shorterClause}. No recorded moves in an earlier cycle either.`,
  ]);
}

/**
 * /transfer-portal, /transfer-portal/<cycle> and /transfer-portal/<team>. The
 * tracker title is main's wording with the year taken from the current cycle;
 * the description names the cycle, the window state on `today`, and a date
 * that comes from the data.
 */
function portalMetadata(target: { cycle: PortalCycle; team?: Team }, today: string) {
  const { cycle, team } = target;
  const state = portalWindowState(cycle, today);
  const current = currentPortalCycle?.id === cycle.id;
  const entered = portalEnteredTotal(portalRecordsFor(cycle.id));
  const window = { season: String(cycle.season), state, opens: cycle.opens, closes: cycle.closes, updated: cycle.lastVerifiedChange };

  if (!current) {
    const compiled = shortDate(cycle.asOf);
    return {
      name: cycle.label,
      title: title(`${cycle.season} College Football Transfer Portal Records`, `${cycle.season} Transfer Portal Records`),
      description: description(`${cycle.season} college football transfer portal records.`,
        `All ${cycle.recordCount} dated moves by player, origin and destination, compiled ${compiled}. Browse the ledger by program.`,
        `All ${cycle.recordCount} dated moves by player, origin and destination, compiled ${compiled}.`,
        `The dated move ledger, compiled ${compiled}.`),
    };
  }

  if (!team) {
    return {
      title: title(`${window.season} CFB Transfer Portal Dates and Tracker`),
      description: portalBoardDescription({ ...window, entered, announced: portalStatusCounts(portalRecordsFor(cycle.id)).announced }),
    };
  }

  const { incoming, outgoing, announced } = portalCountsFor(team.slug, cycle.id);
  const earlier = previousPortalCycle(cycle);
  const earlierCounts = earlier ? portalCountsFor(team.slug, earlier.id) : null;
  return {
    name: team.shortName,
    title: title(`${team.shortName} Transfer Portal Tracker`, `${team.shortName} Transfer Portal`),
    description: portalTeamDescription({
      team: team.shortName,
      ...window,
      incoming,
      outgoing,
      announced,
      earlier: earlier && earlierCounts ? { season: String(earlier.season), incoming: earlierCounts.incoming, outgoing: earlierCounts.outgoing } : null,
      lastChange: portalLastVerifiedChange(team.slug),
    }),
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

export interface SearchMetadataOptions {
  /** Calendar date the transfer portal pages are judged on. Defaults to the server clock. */
  today?: string;
}

export function searchMetadataFor(root: string, detail?: string, options: SearchMetadataOptions = {}): SearchMetadata | undefined {
  if (root === "transfer-portal") {
    const route = resolvePortalRoute(detail);
    if (!route) return;
    return portalMetadata(
      { cycle: route.cycle, team: route.kind === "team" ? route.team : undefined },
      options.today ?? easternDate(new Date().toISOString()),
    );
  }
  if (!detail) {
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
  if (root === "teams") {
    const team = getTeamBySlug(detail);
    if (team) return teamMetadata(team);
  }
}
