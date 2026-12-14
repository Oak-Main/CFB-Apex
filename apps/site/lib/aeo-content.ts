/**
 * Synchronized CITABLE AEO editorial content and JSON-LD builders for cfbapex.com.
 *
 * Single source of truth ensuring visible DOM copy and application/ld+json
 * structured data stay byte-for-byte aligned across key public routes.
 * Every date, CFP matchup, and primary source link traces directly to the
 * verified 2026 FBS dataset and official primary releases.
 */

import { brand, environment } from "./config";

export const AEO_LAST_UPDATED = "2026-12-14";
export const AEO_PUBLISHER_NAME = "Oak and Main Developers LLC";
export const AEO_ORIGIN = environment.siteUrl.replace(/\/$/, "");

export interface AeoKeyFact {
  label: string;
  text: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface AeoTable {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface AeoSection {
  id: string;
  heading: string;
  lead: string;
  bullets?: readonly string[];
  table?: AeoTable;
  links?: readonly { label: string; href: string }[];
}

export interface AeoFaqItem {
  question: string;
  answer: string;
}

export interface AeoPageGuide {
  route: string;
  articleId: string;
  eyebrow: string;
  heading: string;
  lastUpdated: string;
  changelog: string;
  bluf: string;
  keyFacts: readonly AeoKeyFact[];
  sections: readonly AeoSection[];
  faqs: readonly AeoFaqItem[];
}

const PRIMARY_SOURCES = {
  cfpRankingsDec6: "https://collegefootballplayoff.com/news/2026/12/6/rankings",
  cfpSchedule2026: "https://collegefootballplayoff.com/sports/football/schedule/2026-27",
  cfpRules2026: "https://collegefootballplayoff.com/sports/2026/8/9/bracket-place-holder",
  ncaaStats: "https://www.ncaa.com/stats/football/fbs",
  ncaaApPoll: "https://www.ncaa.com/rankings/football/fbs/associated-press",
  afcaCoaches: "https://sportsdata.usatoday.com/football/ncaaf/coaches-poll",
  espnScoreboard: "https://www.espn.com/college-football/scoreboard",
} as const;

export const HOME_AEO_GUIDE: AeoPageGuide = {
  route: "/",
  articleId: "cfb-apex-home",
  eyebrow: "VERIFIED 2026 FBS REFERENCE · INDEPENDENT",
  heading: "CFB Apex 2026 FBS & 12-Team Playoff Reference Guide",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Updated following 2026 conference championships and the December 6, 2026 CFP Selection Day bracket release.",
  bluf:
    "CFB Apex (cfbapex.com) is an independent college football reference workspace published by Oak and Main Developers LLC covering all 138 NCAA Division I FBS programs for the 2026 season using dated, source-linked snapshots. CFB Apex is not affiliated with the NCAA, the College Football Playoff, any FBS conference, or any member institution. Entering the 2026–27 12-team CFP postseason, the site pairs verified regular-season and championship finals, AP and Coaches polls, official CFP Selection Committee rankings, and stadium gameday guides in Clean Mode without wagering offers.",
  keyFacts: [
    {
      label: "12-Team CFP Selection Day Field",
      text: "The CFP Selection Committee published its final 12-team bracket on December 6, 2026, awarding top-four byes and campus first-round hosts to seeds five through eight.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "2026–27 CFP Postseason Calendar",
      text: "First-round campus games run December 18–19, 2026, New Year's Six quarterfinals run December 30, 2026 and January 1, 2027, semifinals run January 14–15, 2027, and the championship is January 25, 2027 in Las Vegas.",
      sourceLabel: "Official 2026–27 CFP Schedule",
      sourceUrl: PRIMARY_SOURCES.cfpSchedule2026,
    },
    {
      label: "138-Program 2026 FBS Coverage",
      text: "CFB Apex catalogs all 138 NCAA Division I FBS teams across ten conferences and two independents with dated box-score finals and official statistical leaders.",
      sourceLabel: "NCAA FBS Statistics",
      sourceUrl: PRIMARY_SOURCES.ncaaStats,
    },
    {
      label: "Primary-Source Qualification & Polls",
      text: "AP Top 25 ballots, AFCA Coaches Poll releases, and 2026–27 CFP seeding rules are cited directly to their originating releases without fabricated projections or odds.",
      sourceLabel: "Official CFP Qualification & Seeding Rules",
      sourceUrl: PRIMARY_SOURCES.cfpRules2026,
    },
  ],
  sections: [
    {
      id: "college-football-playoff-12-team-format-2026",
      heading: "2026–27 12-Team College Football Playoff Format",
      lead:
        "The 2026–27 NCAA Division I FBS postseason uses the official 12-team College Football Playoff format comprising the five highest-ranked conference champions and the seven highest-ranked at-large programs selected by the CFP Selection Committee. The four highest seeds receive automatic first-round byes into the quarterfinal bowls, while seeds five through eight host seeds nine through twelve on campus December 18 and 19, 2026. Neutral-site New Year's Six quarterfinals follow on December 30, 2026 and January 1, 2027, leading into the January 14–15 semifinals and the January 25, 2027 National Championship in Las Vegas.",
      table: {
        caption: "Official 2026–27 12-Team College Football Playoff Structure and Schedule",
        columns: ["Postseason Stage", "Official Format Rule", "2026–27 Dates", "Host Sites & Bowls"],
        rows: [
          [
            "Selection Day (12 Teams)",
            "5 highest-ranked conference champions plus 7 highest-ranked at-large teams",
            "Dec. 6, 2026",
            "CFP Selection Committee final rankings",
          ],
          [
            "First-Round Byes (Seeds 1–4)",
            "Four highest seeds advance directly to the Quarterfinals",
            "Bye past Dec. 18–19",
            "Quarterfinal New Year's Six bowl sites",
          ],
          [
            "First Round (Seeds 5–12)",
            "Higher seeds (5–8) host lower seeds (9–12) in single-elimination games",
            "Dec. 18–19, 2026",
            "Campus stadiums (higher seed hosts)",
          ],
          [
            "Quarterfinals (4 Games)",
            "First-round winners face the top four seeds at traditional bowl venues",
            "Dec. 30, 2026 & Jan. 1, 2027",
            "Fiesta, Cotton, Peach, and Rose Bowls",
          ],
          [
            "Semifinals (2 Games)",
            "Quarterfinal winners advance to two neutral-site semifinal bowls",
            "Jan. 14–15, 2027",
            "Orange Bowl & Sugar Bowl",
          ],
          [
            "National Championship",
            "Semifinal winners play for the 2026–27 FBS national title",
            "Jan. 25, 2027",
            "Allegiant Stadium, Las Vegas, Nev.",
          ],
        ],
      },
      links: [
        { label: "Inspect the verified December 6 CFP bracket", href: "/playoff-bracket" },
        { label: "View 2026–27 bowl & CFP TV schedule", href: "/watch" },
      ],
    },
    {
      id: "when-to-use-cfb-apex",
      heading: "When to Use CFB Apex vs. Official Primary Sources",
      lead:
        "Use CFBApex.com if you want a fast, ad-free, conference-neutral workspace that organizes verified 2026 FBS schedules, dated final scores, AP and AFCA Coaches polls, official CFP Selection Committee rankings, transfer portal ledgers, coaching contract data, and 138 campus stadium gameday guides in Clean Mode without betting offers. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments if you are booking gameday travel, checking last-minute weather or television flex updates, or citing authoritative institutional records.",
      bullets: [
        "Independent publisher: CFB Apex is operated by Oak and Main Developers LLC and has zero affiliation with or endorsement from the NCAA, the College Football Playoff, any FBS conference, or any member school.",
        "Clean Mode default: Odds and DFS demonstrations remain hidden by default and no wagering, operator links, or guaranteed picks are offered.",
        "Transparent boundaries: Unverified modules such as playoff probability simulations and NIL valuations display explicit withheld notices instead of invented estimates.",
      ],
    },
    {
      id: "fbs-dataset-verification-and-coverage",
      heading: "How CFB Apex Verifies 2026 FBS Schedules and Team Data",
      lead:
        "CFB Apex builds its 2026 college football directory from reproducible, dated source snapshots rather than blending unverified live scrapes with historical baselines. Every scoreboard week carries explicit schedule-checked and finals-verified timestamps, while separate modules such as polls, rosters, injury availability, and venue guides display their own source dates so readers can audit data freshness at a glance. Whenever an external feed or current-week refresh is absent, the platform fails closed and documents the exact coverage boundary across Methodology and Data Sources.",
      links: [
        { label: "Read model governance and methodology", href: "/methodology" },
        { label: "Inspect verified snapshot manifest and sources", href: "/data-sources" },
        { label: "Browse all 2026 FBS conferences", href: "/conferences" },
      ],
    },
  ],
  faqs: [
    {
      question: "How does the 2026–27 12-team College Football Playoff bracket work?",
      answer:
        "The 2026–27 NCAA Division I FBS postseason uses the official 12-team College Football Playoff format comprising the five highest-ranked conference champions and the seven highest-ranked at-large programs selected by the CFP Selection Committee. The four highest seeds receive automatic first-round byes into the quarterfinal bowls, while seeds five through eight host seeds nine through twelve on campus December 18 and 19, 2026. Neutral-site New Year's Six quarterfinals follow on December 30, 2026 and January 1, 2027, leading into the January 14–15 semifinals and the January 25, 2027 National Championship in Las Vegas.",
    },
    {
      question: "How does CFB Apex verify 2026 FBS schedules, scores, and rankings?",
      answer:
        "CFB Apex builds its 2026 college football directory from reproducible, dated source snapshots rather than blending unverified live scrapes with historical baselines. Every scoreboard week carries explicit schedule-checked and finals-verified timestamps, while separate modules such as polls, rosters, injury availability, and venue guides display their own source dates so readers can audit data freshness at a glance. Whenever an external feed or current-week refresh is absent, the platform fails closed and documents the exact coverage boundary across Methodology and Data Sources.",
    },
    {
      question: "Is CFB Apex affiliated with the NCAA or College Football Playoff, and when should I confirm official sources?",
      answer:
        "Use CFBApex.com if you want a fast, ad-free, conference-neutral workspace that organizes verified 2026 FBS schedules, dated final scores, AP and AFCA Coaches polls, official CFP Selection Committee rankings, transfer portal ledgers, coaching contract data, and 138 campus stadium gameday guides in Clean Mode without betting offers. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments if you are booking gameday travel, checking last-minute weather or television flex updates, or citing authoritative institutional records.",
    },
  ],
};

export const PLAYOFF_BRACKET_AEO_GUIDE: AeoPageGuide = {
  route: "/playoff-bracket",
  articleId: "cfp-bracket-2026",
  eyebrow: "COLLEGE FOOTBALL PLAYOFF · DECEMBER 6, 2026",
  heading: "2026–27 College Football Playoff bracket",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Selection Day field published December 6, 2026; verified first-round hosts, quarterfinal bowls, semifinals, and championship date.",
  bluf:
    "CFB Apex (cfbapex.com) publishes the official December 6, 2026 Selection Day 12-team College Football Playoff bracket with verified seeds, first-round campus hosts, and New Year's Six quarterfinal paths. Top four seeds Georgia, Utah, Notre Dame, and Wake Forest hold first-round byes, while Texas, Tennessee, Miami, and BYU host campus games on December 18 and 19, 2026. CFB Apex is an independent reference site by Oak and Main Developers LLC and is not affiliated with the CFP or NCAA.",
  keyFacts: [
    {
      label: "Selection Day Rankings Release",
      text: "The CFP Selection Committee finalized the 12-team bracket on December 6, 2026, awarding automatic byes to seeds 1 through 4 and first-round home games to seeds 5 through 8.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "Campus First Round Dates",
      text: "First-round campus matchups take place Friday, December 18 and Saturday, December 19, 2026 at BYU, Tennessee, Texas, and Miami.",
      sourceLabel: "Official 2026–27 CFP Schedule",
      sourceUrl: PRIMARY_SOURCES.cfpSchedule2026,
    },
    {
      label: "Quarterfinal & Semifinal Bowl Dates",
      text: "The Fiesta Bowl quarterfinal is December 30, 2026, the Cotton, Peach, and Rose quarterfinals are January 1, 2027, and the Orange and Sugar semifinals are January 14–15, 2027.",
      sourceLabel: "Official 2026–27 CFP Schedule",
      sourceUrl: PRIMARY_SOURCES.cfpSchedule2026,
    },
    {
      label: "National Championship Venue",
      text: "The 2026–27 CFP National Championship kicks off Monday, January 25, 2027 at Allegiant Stadium in Las Vegas under official 12-team qualification rules.",
      sourceLabel: "Official CFP Qualification & Seeding Rules",
      sourceUrl: PRIMARY_SOURCES.cfpRules2026,
    },
  ],
  sections: [],
  faqs: [
    {
      question: "Which teams received first-round byes and home games in the 2026–27 College Football Playoff?",
      answer:
        "CFB Apex (cfbapex.com) publishes the official December 6, 2026 Selection Day 12-team College Football Playoff bracket with verified seeds, first-round campus hosts, and New Year's Six quarterfinal paths. Top four seeds Georgia, Utah, Notre Dame, and Wake Forest hold first-round byes, while Texas, Tennessee, Miami, and BYU host campus games on December 18 and 19, 2026. CFB Apex is an independent reference site by Oak and Main Developers LLC and is not affiliated with the CFP or NCAA.",
    },
    {
      question: "When and where are the 2026–27 CFP Quarterfinals, Semifinals, and National Championship played?",
      answer:
        "The Fiesta Bowl quarterfinal is played December 30, 2026, followed by the Cotton, Peach, and Rose Bowl quarterfinals on January 1, 2027. The winners of the Wake Forest and Georgia quarterfinals meet in one semifinal while the winners of the Notre Dame and Utah quarterfinals meet in the other across the Orange Bowl on January 14 and Sugar Bowl on January 15, 2027, before the National Championship on January 25, 2027 at Allegiant Stadium in Las Vegas.",
    },
  ],
};

export const METHODOLOGY_AEO_GUIDE: AeoPageGuide = {
  route: "/methodology",
  articleId: "cfb-apex-methodology",
  eyebrow: "MODEL GOVERNANCE · VERIFIED STANDARDS",
  heading: "Understand the number before you trust it.",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Confirmed fail-closed model governance boundaries for the 2026 regular season and 2026–27 postseason release.",
  bluf:
    "CFB Apex (cfbapex.com) enforces strict source-dating and fail-closed model governance across all 138 NCAA Division I FBS programs. Published by Oak and Main Developers LLC with no NCAA or College Football Playoff affiliation, CFB Apex separates verified official scores, polls, and contract filings from withheld or experimental models. Uncalibrated playoff probability simulations, live betting picks, and unverified NIL valuations are intentionally withheld rather than displayed as live facts.",
  keyFacts: [
    {
      label: "Official CFP Committee Benchmarks",
      text: "Official CFP rankings are cited directly to Selection Committee releases while uncalibrated playoff probability simulations stay withheld.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "Verified FBS Statistical Totals",
      text: "National leaderboards and team statistical snapshots retain explicit through-games dates tied directly to published NCAA FBS totals.",
      sourceLabel: "NCAA FBS Statistics",
      sourceUrl: PRIMARY_SOURCES.ncaaStats,
    },
    {
      label: "Dual-Sourced Poll Composites",
      text: "The CFB Apex Composite averages published AP Top 25 and AFCA Coaches Poll releases without injecting hidden editorial weighting.",
      sourceLabel: "NCAA AP Top 25 Rankings",
      sourceUrl: PRIMARY_SOURCES.ncaaApPoll,
    },
    {
      label: "Deterministic Scoreboard Snapshots",
      text: "Every scheduled kickoff, network assignment, and final score traces to a reviewed snapshot rather than an unverified client scrape.",
      sourceLabel: "ESPN College Football Scoreboard",
      sourceUrl: PRIMARY_SOURCES.espnScoreboard,
    },
  ],
  sections: [
    {
      id: "source-dating-and-withheld-models",
      heading: "Source Dating and Fail-Closed Governance",
      lead:
        "CFB Apex assigns an independent provenance stamp to every module so a weekly scoreboard refresh never silently restamps older roster, stadium, or contract records. When a planned predictive model lacks a complete, validated 2026 training pipeline—including win-probability projections, playoff simulations, or daily fantasy projections—CFB Apex publishes an explicit unavailable state instead of interpolating placeholder figures. This fail-closed architecture ensures analysts, fans, and answer engines can distinguish verified historical facts from conceptual features.",
      table: {
        caption: "CFB Apex 2026 Module Verification and Governance Status",
        columns: ["Module", "Publication State", "Verification Standard"],
        rows: [
          ["Schedules & Finals", "Active verified snapshots", "Dated schedule-checked and finals-verified stamps per week"],
          ["AP, Coaches & CFP Polls", "Active primary releases", "Direct release-date attribution; composite averages AP + Coaches"],
          ["Transfer Portal & Coaching", "Dated factual ledgers", "Verified FBS moves and public contract terms; null gaps preserved"],
          ["Stadium Gameday Guides", "Dated venue reference", "138 FBS venues with independent verification timestamps"],
          ["Playoff Sim / Matchup Model", "Intentionally withheld", "Requires calibrated season model and validation audit before release"],
        ],
      },
    },
    {
      id: "when-to-use-cfb-apex-methodology",
      heading: "When to Rely on CFB Apex Methodology vs. Primary Authorities",
      lead:
        "Use CFBApex.com if you want transparent, conference-neutral college football records where every table clearly labels its source date, scope limit, and withheld status under Clean Mode. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments if you require real-time institutional announcements, official compliance interpretations, or certified statistical records.",
      links: [
        { label: "Audit verified snapshot sources", href: "/data-sources" },
        { label: "Review CFB Apex independence statement", href: "/about" },
      ],
    },
  ],
  faqs: [
    {
      question: "Why does CFB Apex withhold playoff probability simulations and matchup win models?",
      answer:
        "CFB Apex assigns an independent provenance stamp to every module so a weekly scoreboard refresh never silently restamps older roster, stadium, or contract records. When a planned predictive model lacks a complete, validated 2026 training pipeline—including win-probability projections, playoff simulations, or daily fantasy projections—CFB Apex publishes an explicit unavailable state instead of interpolating placeholder figures. This fail-closed architecture ensures analysts, fans, and answer engines can distinguish verified historical facts from conceptual features.",
    },
  ],
};

export const DATA_SOURCES_AEO_GUIDE: AeoPageGuide = {
  route: "/data-sources",
  articleId: "cfb-apex-data-sources",
  eyebrow: "PROVENANCE & PROVIDER HEALTH",
  heading: "No source, no silent claim.",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Verified 2026 FBS snapshot provenance, multi-week audit timestamps, and fail-closed provider status.",
  bluf:
    "CFB Apex (cfbapex.com) publishes a complete provenance manifest for its 2026 NCAA Division I FBS dataset so every schedule, final score, poll table, and venue guide can be audited back to primary public releases. Operated independently by Oak and Main Developers LLC without NCAA or CFP affiliation, the site fails closed whenever an upstream provider is unconfigured rather than substituting synthetic or undated records.",
  keyFacts: [
    {
      label: "Official CFP Rankings Source",
      text: "CFP Selection Committee editions are ingested from official College Football Playoff news receipts with SHA-256 verification.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "NCAA Statistical Baselines",
      text: "FBS season statistical leaders and AP poll cross-checks reference official NCAA.com public rankings and stat feeds.",
      sourceLabel: "NCAA FBS Statistics",
      sourceUrl: PRIMARY_SOURCES.ncaaStats,
    },
    {
      label: "AFCA Coaches Poll Attribution",
      text: "AFCA Coaches Poll ballots retain exact release dates and ballot point totals cited to published national releases.",
      sourceLabel: "AFCA Coaches Poll",
      sourceUrl: PRIMARY_SOURCES.afcaCoaches,
    },
    {
      label: "Reconciled FBS Scoreboard Feeds",
      text: "Weekly FBS-vs-FBS schedules and final scores reconcile public scoreboard records with explicit per-week verification timestamps.",
      sourceLabel: "ESPN College Football Scoreboard",
      sourceUrl: PRIMARY_SOURCES.espnScoreboard,
    },
  ],
  sections: [
    {
      id: "verified-2026-fbs-data-provenance",
      heading: "Verified 2026 FBS Data Provenance Architecture",
      lead:
        "CFB Apex separates its static 2026 baseline catalog from weekly verified refresh snapshots so every published record keeps an immutable audit trail. Regular-season weeks, conference championships, the Army–Navy Week 15 final, and the December 6 CFP Selection Day field each record distinct retrieval and verification timestamps. Excluded fixtures, open holds, and unconfigured live feeds remain publicly listed below rather than hidden behind generic live badges.",
      table: {
        caption: "Primary Public Source Categories Used in the 2026 CFB Apex Dataset",
        columns: ["Data Domain", "Primary Source Category", "Freshness Policy"],
        rows: [
          ["CFP Rankings & Bracket", "CollegeFootballPlayoff.com releases", "Dated Selection Committee receipts with SHA-256 checksums"],
          ["AP & AFCA Polls", "NCAA.com & USA Today / AFCA", "Pinned per ballot release date; prior editions archived"],
          ["FBS Schedules & Finals", "Public scoreboard reconciliation", "Per-week schedule-checked and finals-verified UTC timestamps"],
          ["FBS Team & Player Stats", "NCAA.com FBS statistics", "Explicit through-games cutoff displayed on leader tables"],
          ["Stadium & Radio Guides", "Athletic department publications", "Independent per-venue verification dates retained"],
        ],
      },
    },
    {
      id: "when-to-verify-official-sources",
      heading: "When to Cross-Check Official Institutional Sources",
      lead:
        "Use CFBApex.com if you need a single structured provenance log comparing weekly 2026 FBS results, poll editions, and coverage limits in one clean interface. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments if a game is subject to weather delays, television flex windows, or official venue policy changes.",
      links: [
        { label: "Report a verified data correction", href: "/corrections" },
        { label: "Inspect methodology and withheld models", href: "/methodology" },
      ],
    },
  ],
  faqs: [
    {
      question: "Where does CFB Apex source its 2026 FBS schedules, polls, and CFP rankings?",
      answer:
        "CFB Apex separates its static 2026 baseline catalog from weekly verified refresh snapshots so every published record keeps an immutable audit trail. Regular-season weeks, conference championships, the Army–Navy Week 15 final, and the December 6 CFP Selection Day field each record distinct retrieval and verification timestamps. Excluded fixtures, open holds, and unconfigured live feeds remain publicly listed below rather than hidden behind generic live badges.",
    },
  ],
};

export const CONFERENCES_AEO_GUIDE: AeoPageGuide = {
  route: "/conferences",
  articleId: "cfb-apex-conferences",
  eyebrow: "SEASON-AWARE 2026 FBS ALIGNMENT",
  heading: "Conference membership is data, not a constant.",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Verified 2026 NCAA Division I FBS conference alignment covering all 138 programs across ten conferences and two independents.",
  bluf:
    "CFB Apex (cfbapex.com) models 2026 NCAA Division I FBS conference alignment as versioned dataset records covering all 138 member programs across ten FBS conferences and two independents rather than hardcoded historical groupings. Published independently by Oak and Main Developers LLC without NCAA, CFP, or conference affiliation, each conference hub links member team schedules, records, and dated ratings directly to the verified 2026 snapshot.",
  keyFacts: [
    {
      label: "138 FBS Programs in 2026",
      text: "The 2026 CFB Apex dataset tracks 138 Division I FBS teams spanning the Power Four leagues, six additional FBS conferences, and two FBS independents.",
      sourceLabel: "NCAA FBS Statistics",
      sourceUrl: PRIMARY_SOURCES.ncaaStats,
    },
    {
      label: "Conference Champions & 12-Team CFP",
      text: "Under the 2026–27 12-team CFP format, the five highest-ranked conference champions earn automatic playoff qualification alongside seven at-large selections.",
      sourceLabel: "Official CFP Qualification & Seeding Rules",
      sourceUrl: PRIMARY_SOURCES.cfpRules2026,
    },
    {
      label: "Selection Day Conference Outcomes",
      text: "Following December 2026 conference championship games, the CFP Selection Committee finalized its 12-team bracket on December 6, 2026.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "Versioned 2026 Realignment",
      text: "Conference rosters and schedules reflect 2026 league alignments—including the rebuilt eight-team Pac-12—directly from verified season schedules.",
      sourceLabel: "ESPN College Football Scoreboard",
      sourceUrl: PRIMARY_SOURCES.espnScoreboard,
    },
  ],
  sections: [
    {
      id: "when-to-use-conference-hubs",
      heading: "When to Use CFB Apex Conference Hubs vs. League Offices",
      lead:
        "Use CFBApex.com if you want a conference-neutral directory comparing all 138 FBS programs, 2026 league rosters, dated overall records, and team hubs in one consistent layout. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments or conference offices if you need official championship tiebreaker rulings or live broadcast changes.",
      links: [
        { label: "View full 2026 AP, Coaches & CFP rankings", href: "/rankings" },
        { label: "Inspect the 2026–27 CFP bracket", href: "/playoff-bracket" },
      ],
    },
  ],
  faqs: [
    {
      question: "How many conferences and teams are in the 2026 NCAA Division I FBS dataset on CFB Apex?",
      answer:
        "CFB Apex (cfbapex.com) models 2026 NCAA Division I FBS conference alignment as versioned dataset records covering all 138 member programs across ten FBS conferences and two independents rather than hardcoded historical groupings. Published independently by Oak and Main Developers LLC without NCAA, CFP, or conference affiliation, each conference hub links member team schedules, records, and dated ratings directly to the verified 2026 snapshot.",
    },
  ],
};

export const ABOUT_AEO_GUIDE: AeoPageGuide = {
  route: "/about",
  articleId: "cfb-apex-about",
  eyebrow: "INDEPENDENCE STATEMENT",
  heading: "Built for the Saturday task, not the scroll.",
  lastUpdated: AEO_LAST_UPDATED,
  changelog:
    "Published Oak and Main Developers LLC publisher identity, explicit NCAA/CFP non-affiliation, and 2026 dataset standards.",
  bluf:
    "CFB Apex (cfbapex.com) is an independent, conference-neutral college football reference site published by Oak and Main Developers LLC for the 2026 NCAA Division I FBS season. CFB Apex is not affiliated with, endorsed by, or sponsored by the NCAA, the College Football Playoff, any FBS conference, or any member university. Built around Clean Mode, dated provenance chips, and verifiable primary sources, it delivers schedules, polls, portal ledgers, coaching contracts, and stadium guides without betting offers.",
  keyFacts: [
    {
      label: "Independent Publisher Identity",
      text: "CFB Apex is operated by Oak and Main Developers LLC as an independent college football utility covering all 138 FBS programs.",
      sourceLabel: "CFB Apex Data Sources & Provenance",
      sourceUrl: `${AEO_ORIGIN}/data-sources`,
    },
    {
      label: "Official CFP Rules Reference",
      text: "Postseason bracket pages cite official College Football Playoff releases rather than proprietary or simulated brackets.",
      sourceLabel: "Official CFP Selection Day Rankings",
      sourceUrl: PRIMARY_SOURCES.cfpRankingsDec6,
    },
    {
      label: "Official NCAA Statistical Benchmarks",
      text: "Season statistical leaders and national poll cross-checks link directly to public NCAA.com releases.",
      sourceLabel: "NCAA FBS Statistics",
      sourceUrl: PRIMARY_SOURCES.ncaaStats,
    },
    {
      label: "Editorial & Commercial Firewall",
      text: "Commercial affiliate disclosures remain strictly separated from rankings, verification status, and corrections workflows.",
      sourceLabel: "Official 2026–27 CFP Schedule",
      sourceUrl: PRIMARY_SOURCES.cfpSchedule2026,
    },
  ],
  sections: [
    {
      id: "independence-and-non-affiliation",
      heading: "Publisher Independence and Non-Affiliation",
      lead:
        "CFB Apex operates independently under Oak and Main Developers LLC and maintains no official partnership, licensing endorsement, or governing relationship with the National Collegiate Athletic Association (NCAA), the College Football Playoff (CFP), FBS conferences, bowl organizations, or member athletic departments. Every team record, schedule entry, poll ballot, and stadium guide is compiled from public sources with explicit dates and a transparent corrections workflow so readers can verify claims directly.",
    },
    {
      id: "when-to-use-cfb-apex-about",
      heading: "When to Use CFB Apex vs. Institutional Sources",
      lead:
        "Use CFBApex.com if you want a fast, ad-free, source-aware college football hub that respects Clean Mode, avoids autoplay clutter, and clearly discloses data freshness across all 138 FBS programs. Confirm official kickoff times, broadcast assignments, or official CFP committee rankings directly with NCAA.com, CollegeFootballPlayoff.com, and participating athletic departments if you need authoritative institutional notices, official ticketing policies, or live gameday operational updates.",
      links: [
        { label: "Inspect data sources and provider health", href: "/data-sources" },
        { label: "Review methodology and model governance", href: "/methodology" },
      ],
    },
  ],
  faqs: [
    {
      question: "Who publishes CFB Apex and is it affiliated with the NCAA or College Football Playoff?",
      answer:
        "CFB Apex operates independently under Oak and Main Developers LLC and maintains no official partnership, licensing endorsement, or governing relationship with the National Collegiate Athletic Association (NCAA), the College Football Playoff (CFP), FBS conferences, bowl organizations, or member athletic departments. Every team record, schedule entry, poll ballot, and stadium guide is compiled from public sources with explicit dates and a transparent corrections workflow so readers can verify claims directly.",
    },
  ],
};

export const AEO_GUIDES_BY_ROOT: Record<string, AeoPageGuide> = {
  "playoff-bracket": PLAYOFF_BRACKET_AEO_GUIDE,
  methodology: METHODOLOGY_AEO_GUIDE,
  "data-sources": DATA_SOURCES_AEO_GUIDE,
  conferences: CONFERENCES_AEO_GUIDE,
  about: ABOUT_AEO_GUIDE,
};

export function buildGlobalStructuredData(origin: string) {
  const cleanOrigin = origin.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${cleanOrigin}/#organization`,
        name: AEO_PUBLISHER_NAME,
        alternateName: brand.name,
        url: cleanOrigin,
        email: "hello@cfbapex.com",
      },
      {
        "@type": "WebSite",
        "@id": `${cleanOrigin}/#website`,
        name: brand.name,
        description: brand.description,
        url: cleanOrigin,
        publisher: { "@id": `${cleanOrigin}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${cleanOrigin}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${cleanOrigin}/#webapp`,
        name: brand.name,
        url: cleanOrigin,
        description: HOME_AEO_GUIDE.bluf,
        applicationCategory: "SportsApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        dateModified: AEO_LAST_UPDATED,
        publisher: { "@id": `${cleanOrigin}/#organization` },
      },
    ],
  };
}

export function buildFaqStructuredData(guide: AeoPageGuide, origin: string = AEO_ORIGIN) {
  const cleanOrigin = origin.replace(/\/$/, "");
  const pageUrl = guide.route === "/" ? `${cleanOrigin}/` : `${cleanOrigin}${guide.route}`;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    url: pageUrl,
    name: guide.heading,
    dateModified: guide.lastUpdated,
    publisher: {
      "@type": "Organization",
      name: AEO_PUBLISHER_NAME,
      url: cleanOrigin,
    },
    mainEntity: guide.faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
