import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { HubApp } from "@/components/HubApp";
import { AEO_GUIDES_BY_ROOT, buildFaqStructuredData } from "@/lib/aeo-content";
import { boardWeeks, coaches, fantasyNotes, getGame, getConferenceHub, portalEvents, stadiums, teams, tvWeeks } from "@/lib/cfb-dataset";
import { getRosterPlayerBySlug, playerSlugForName, reviewedPlayerProfile } from "@/lib/player-records";
import { stadiumPageTitle, staticRootTitle, teamPageTitle } from "@/lib/seo-titles";
import { STATIC_ROOTS } from "@/lib/static-roots";
import { parseWeekParam, selectBoardWeek } from "@/lib/week-cutover";
import { brand, environment } from "@/lib/config";
import { decemberGuide, heismanFeature } from "@/lib/december-guides";
import { scheduleSources, watchDescription, watchTitle, watchUpdatedOn } from "@/lib/watch-postseason";

// The scoreboard and ticker follow the request's server clock; never cache.
export const dynamic = "force-dynamic";

// Stadium names shared by multiple programs (e.g. "Memorial Stadium" x3) get
// team-qualified titles so they never collide in SERPs.
const sharedStadiumNames = new Set(
  stadiums
    .map((stadium) => stadium.name)
    .filter((name, index, all) => all.indexOf(name) !== index),
);


const staticRoots: ReadonlySet<string> = new Set(STATIC_ROOTS);

function isKnownPath(parts: string[]) {
  const [root, id] = parts;
  if (staticRoots.has(root)) {
    if (!id) return true;
    if (root === "teams" || root === "transfer-portal") return teams.some((team) => team.slug === id);
    if (root === "coaches") return coaches.some((coach) => coach.slug === id);
    if (root === "stadiums") return stadiums.some((stadium) => stadium.slug === id);
    if (root === "conferences") return getConferenceHub(id) != null;
    return false;
  }
  if (root === "games") return getGame(id) != null || (parts.length === 2 && decemberGuide(id) != null);
  if (root === "players") {
    return (
      portalEvents.some((event) => event.playerSlug === id) ||
      fantasyNotes.some((note) => playerSlugForName(note.player) === id) ||
      Boolean(getRosterPlayerBySlug(id))
    );
  }
  return false;
}

interface RoutePageProps {
  params: Promise<{ slug: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: RoutePageProps, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params;
  // Self-canonical on every catch-all page (2026-09-22): GSC was carrying
  // http://, https:// and leading-space variants of the same pages as
  // separate rows because nothing declared the canonical form. metadataBase
  // in the root layout resolves these relative paths to absolute URLs.
  const canonicalGame = slug[0] === "games" && slug[1] ? getGame(slug[1]) : null;
  const selfCanonical = { alternates: { canonical: canonicalGame ? `/games/${canonicalGame.id}` : `/${slug.join("/")}` } };
  const buildMeta = async (): Promise<Metadata> => {
  const [root, detail] = slug;
  const feature = root === "heisman" ? heismanFeature : root === "games" ? decemberGuide(detail) : null;
  if (feature) {
    const { title, description, image, alt } = feature;
    const url = new URL(selfCanonical.alternates.canonical, environment.siteUrl).href;
    const images = [{ url: new URL("/images/" + image + "-share.jpg", url).href, width: 1200, height: 630, alt: "Illustration: " + alt }];
    const social = { title: title + " | " + brand.name, description, images };
    return {
      title, description,
      openGraph: { type: "website", siteName: brand.name, url, ...social },
      twitter: { card: "summary_large_image", ...social },
    };
  }
  if (root === "stadiums") {
    const stadium = detail ? stadiums.find((candidate) => candidate.slug === detail) : undefined;
    const team = stadium ? teams.find((candidate) => candidate.id === stadium.teamId) : undefined;
    return {
      title: stadium
        ? stadiumPageTitle(stadium.name, team?.shortName, {
            disambiguate: sharedStadiumNames.has(stadium.name),
          })
        : "College Football Stadium Gameday Guides",
      description: stadium
        ? `Parking, transit, bag policy, tailgating, visitor seating, and accessibility guidance for ${stadium.name}, home of ${team?.name ?? "its FBS program"}.`
        : "Verified gameday guides for all 138 FBS stadiums, including parking, transit, bag policy, tailgating, visitor seating, and accessibility.",
    };
  }
  if (root === "teams") {
    const team = detail ? teams.find((candidate) => candidate.slug === detail) : undefined;
    if (!team) return {};
    return {
      title: teamPageTitle(team.shortName),
      description: `${team.name} 2026 football schedule, roster, and transfer portal movement in one place.`,
    };
  }
  if (root === "players" && detail) {
    const profile = reviewedPlayerProfile(detail);
    if (profile) {
      const inherited = await parent;
      const socialTitle = `${profile.title} | ${brand.name}`;
      return {
        title: profile.title,
        description: profile.description,
        openGraph: {
          type: "website",
          siteName: brand.name,
          title: socialTitle,
          description: profile.description,
          url: selfCanonical.alternates.canonical,
          images: inherited.openGraph?.images ?? [],
        },
        twitter: {
          card: "summary_large_image",
          title: socialTitle,
          description: profile.description,
          images: inherited.twitter?.images ?? [],
        },
      };
    }
    const portal = portalEvents.find((event) => event.playerSlug === detail);
    const fantasy = fantasyNotes.find((note) => playerSlugForName(note.player) === detail);
    const roster = getRosterPlayerBySlug(detail);
    const playerName = portal?.player ?? fantasy?.player ?? roster?.name ?? detail.replaceAll("-", " ");
    const position = portal?.position ?? fantasy?.position ?? roster?.position ?? "College football player";
    const teamId = portal?.toTeamId ?? fantasy?.team ?? roster?.teamId ?? portal?.fromTeamId;
    const team = teams.find((candidate) => candidate.id === teamId);
    return {
      title: `${playerName} — ${position} Player Record`,
      description: `${playerName} player record${team ? ` for ${team.name}` : ""}, including verified portal movement or fantasy analysis when published.`,
    };
  }
  if (root === "search") {
    return {
      title: "Search Teams, Coaches, and Players",
      description: "Search CFB Apex across all 138 FBS programs, head coaches, and rostered players.",
    };
  }
  if (root === "watch") {
    return {
      title: watchTitle,
      description: watchDescription,
    };
  }
  if (root === "transfer-portal") {
    const team = detail ? teams.find((candidate) => candidate.slug === detail) : null;
    return {
      title: team ? `${team.shortName} Transfer Portal Ledger` : "CFB Transfer Portal: 2026 Window Dates",
      description: team
        ? `Verified incoming and outgoing transfer movement for ${team.name}.`
        : "The college football transfer portal is the roster-movement process behind a player changing programs. Track verified 2026 CFB transfers; the current dataset records a January 2–16, 2026 winter window.",
    };
  }
  if (root === "injuries") {
    return {
      title: "College Football Injury Report",
      description:
        "Dated official game-availability snapshots for tracked players on selected teams, plus sourced historical injury context. Coverage is limited.",
    };
  }
  if (root === "highlight") {
    return {
      title: "Athlete Highlight of the Week — College Football's Top Performance",
      description:
        "One winner, four runners-up, and the criteria that picked them — compiled from verified box scores, weighted for opponent quality and game-deciding execution.",
    };
  }
  if (root === "panel") {
    return {
      title: "The Panel — Three Analysts, Zero Agreement",
      description:
        "Three fixed football philosophies — traditionalist, analyst, talent evaluator — debate the week's biggest questions with sourced facts. The personas argue; the numbers are real.",
    };
  }
  if (root === "upset-watch") {
    return {
      title: "Upset Watch — Historical Week 8 Board",
      description:
        "Historical October 20 editorial board. Current Week 13 picks and market lines are unavailable.",
    };
  }
  if (root === "playoff-audit") {
    return {
      title: "Road to the Playoff — 12-Team Resume Audit",
      description:
        "The weekly 12-team College Football Playoff resume audit: composite ranks, remaining strength of schedule, best wins, closest calls, and what ends each contender's case.",
    };
  }
  if (root === "dfs") {
    return {
      title: "College Fantasy Notes Board",
      description:
        "Published college fantasy roles, usage notes, availability, and analyst ranks with source context.",
    };
  }
  if (root === "coaching-carousel" || root === "coaches") {
    const coach = detail ? coaches.find((candidate) => candidate.slug === detail) : null;
    return {
      title: coach ? `${coach.name} Contract Ledger` : "College Football Coaching Ledger",
      description:
        "Compare verified college football coaching contracts, source notes, and explainable buyout estimates.",
    };
  }
  if (root === "rankings") {
    return {
      title: "College Football Rankings — AP Top 25, Coaches Poll & Composite",
      description:
        "Dated AP Top 25 and Coaches Poll editions, plus the CFB Apex composite and CFP boards. Each board retains its release date and cited source.",
    };
  }
  const fallbackTitle = staticRootTitle(root);
  if (fallbackTitle) {
    return { title: fallbackTitle };
  }
  return {};
  };
  return { ...(await buildMeta()), ...selfCanonical };
}

export default async function RoutePage({ params, searchParams }: RoutePageProps) {
  const { slug } = await params;
  if (!isKnownPath(slug)) notFound();
  const guide = slug[0] === "games" ? decemberGuide(slug[1]) : null;
  const aeoGuide = slug.length === 1 ? AEO_GUIDES_BY_ROOT[slug[0]] : undefined;
  // Reviewed board archives share the same explicit week selection.
  const week = ["scores", "watch", "gameday"].includes(slug[0]) ? (await searchParams)?.week : undefined;
  // Broadcast archives include early-season weeks absent from the reviewed
  // GameDay board. Keep their explicit selection local to the watch board.
  const watchWeek = slug[0] === "watch" ? parseWeekParam(week, tvWeeks().map((week) => ({ week }))) : null;
  return (
    <>
      {aeoGuide && aeoGuide.faqs.length > 0 && (
        <script type="application/ld+json">
          {JSON.stringify(buildFaqStructuredData(aeoGuide, environment.siteUrl)).replace(/</g, "\\u003c")}
        </script>
      )}
      {guide && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SportsEvent",
            name: guide.series + ": " + guide.teams.join(" vs "),
            sport: "American football",
            startDate: guide.dateTime,
            endDate: guide.endDate,
            eventStatus: "https://schema.org/EventScheduled",
            performer: guide.teams.map(name => ({ "@type": "SportsTeam", name })),
            organizer: guide.organizers.map(({name,url}) => ({ "@type":"Organization", name, url })),
            description: guide.description,
            url: new URL("/games/" + guide.id, environment.siteUrl).href,
            image: new URL("/images/" + guide.image + "-2098.webp", environment.siteUrl).href,
            competitor: guide.teams.map(name => ({ "@type": "SportsTeam", name })),
            location: {
              "@type": "Place", name: guide.venue,
              address: { "@type": "PostalAddress", addressLocality: guide.city, addressRegion: guide.region, addressCountry: "US" },
            },
          }).replace(/</g, "\\u003c")}
        </script>
      )}
      {slug[0] === "watch" && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": new URL("/watch", environment.siteUrl).href,
            url: new URL("/watch", environment.siteUrl).href,
            name: watchTitle,
            description: watchDescription,
            dateModified: watchUpdatedOn,
            citation: [scheduleSources.ncaa, scheduleSources.bowl, scheduleSources.bracket, scheduleSources.abc],
          }).replace(/</g, "\\u003c")}
        </script>
      )}
      <HubApp path={`/${slug.join("/")}`} boardWeek={selectBoardWeek(boardWeeks, Date.now(), week)} watchWeek={watchWeek} />
    </>
  );
}
