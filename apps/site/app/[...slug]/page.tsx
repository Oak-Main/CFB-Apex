import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { HubApp } from "@/components/HubApp";
import { AEO_GUIDES_BY_ROOT, buildFaqStructuredData } from "@/lib/aeo-content";
import { boardWeeks, fantasyNotes, getCoachBySlug, getGame, getConferenceHub, portalEvents, stadiums, teams, tvWeeks } from "@/lib/cfb-dataset";
import { getRosterPlayerBySlug, playerSlugForName, reviewedPlayerProfile } from "@/lib/player-records";
import { searchMetadataFor } from "@/lib/search-metadata";
import { staticRootTitle } from "@/lib/seo-titles";
import { STATIC_ROOTS } from "@/lib/static-roots";
import { buildBreadcrumb, buildSportsEvent, jsonLd } from "@/lib/structured-data";
import { parseWeekParam, selectBoardWeek } from "@/lib/week-cutover";
import { loadPublishedFinals } from "@/lib/published-finals";
import { brand, environment } from "@/lib/config";
import { decemberGuide, heismanFeature } from "@/lib/december-guides";
import { scheduleSources, watchDescription, watchTitle, latestReview } from "@/lib/watch-postseason";

// The scoreboard and ticker follow the request's server clock; never cache.
export const dynamic = "force-dynamic";

const staticRoots: ReadonlySet<string> = new Set(STATIC_ROOTS);

function isKnownPath(parts: string[]) {
  if (parts.length > 2) return false;
  const [root, id] = parts;
  if (staticRoots.has(root)) {
    if (!id) return true;
    if (root === "teams" || root === "transfer-portal") return teams.some((team) => team.slug === id);
    if (root === "coaches") return getCoachBySlug(id) != null;
    if (root === "stadiums") return stadiums.some((stadium) => stadium.slug === id);
    if (root === "conferences") return getConferenceHub(id) != null;
    return false;
  }
  if (root === "games") return getGame(id) != null || (parts.length === 2 && decemberGuide(id) != null);
  if (root === "players") {
    return (
      portalEvents.some((event) => event.playerSlug === id) ||
      fantasyNotes.some((note) => playerSlugForName(note.player) === id) ||
      Boolean(reviewedPlayerProfile(id) ?? getRosterPlayerBySlug(id))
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
  const [root, detail] = slug;
  const search = searchMetadataFor(root, detail);
  const buildMeta = async (): Promise<Metadata> => {
    const feature = root === "heisman" ? heismanFeature : root === "games" ? decemberGuide(detail) : null;
    if (feature) {
      const { image, alt } = feature;
      const url = new URL(selfCanonical.alternates.canonical, environment.siteUrl).href;
      const images = [{ url: new URL("/images/" + image + "-share.jpg", url).href, width: 1200, height: 630, alt: "Illustration: " + alt }];
      const description = search?.description ?? feature.description;
      const social = { title: search?.title ?? `${feature.title} | ${brand.name}`, description, images };
      return {
        title: search ? { absolute: search.title } : feature.title,
        description,
        openGraph: { type: "website", siteName: brand.name, url, ...social },
        twitter: { card: "summary_large_image", ...social },
      };
    }
    if (search) {
      const { title, description } = search;
      const metadata = { title: { absolute: title }, description };
      if (root !== "players" || !detail || !reviewedPlayerProfile(detail)) return metadata;
      const inherited = await parent;
      return {
        ...metadata,
        openGraph: {
          type: "website",
          siteName: brand.name,
          title,
          description,
          url: selfCanonical.alternates.canonical,
          images: inherited.openGraph?.images ?? [],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: inherited.twitter?.images ?? [],
        },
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
          "Historical October 20 editorial board. Bowl and playoff picks are unavailable.",
      };
    }
    if (root === "playoff-audit") {
      return {
        title: "Road to the Playoff — 12-Team Resume Audit",
        description:
          "An October 20 archive of 12-team College Football Playoff resumes: composite ranks, strength of schedule, best wins, and closest calls.",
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
      return {
        title: root === "coaching-carousel" ? "College Football Coaching Changes 2026" : "College Football Coaching Ledger",
        description:
          root === "coaching-carousel"
            ? "See every 2026 FBS head coaching change with the new coach, the coach replaced and at least two sources for each move."
            : "Compare verified college football coaching contracts, source notes, and explainable buyout estimates.",
      };
    }
    if (root === "stadiums") {
      return {
        title: "College Football Stadium Gameday Guides",
        description: "Verified gameday guides for all 138 FBS stadiums, including parking, transit, bag policy, tailgating, visitor seating, and accessibility.",
      };
    }
    const fallbackTitle = staticRootTitle(root);
    return fallbackTitle ? { title: fallbackTitle } : {};
  };
  return { ...(await buildMeta()), ...selfCanonical };
}

export default async function RoutePage({ params, searchParams }: RoutePageProps) {
  const { slug } = await params;
  if (!isKnownPath(slug)) notFound();
  const [root, detail] = slug;
  const guide = root === "games" ? decemberGuide(detail) : undefined;
  const aeoGuide = slug.length === 1 ? AEO_GUIDES_BY_ROOT[root] : undefined;
  const game = root === "games" && detail ? getGame(detail) : null;
  const path = `/${slug.join("/")}`;
  const breadcrumb = detail && buildBreadcrumb(root, game ? `/games/${game.id}` : path, searchMetadataFor(root, detail)?.name, guide);
  // Reviewed board archives share the same explicit week selection.
  const week = ["scores", "watch", "gameday"].includes(slug[0]) ? (await searchParams)?.week : undefined;
  // Broadcast archives include early-season weeks absent from the reviewed
  // GameDay board. Keep their explicit selection local to the watch board.
  const watchWeek = slug[0] === "watch" ? parseWeekParam(week, tvWeeks().map((week) => ({ week }))) : null;
  const publishedFinals = await loadPublishedFinals();
  return (
    <>
      {aeoGuide && aeoGuide.faqs.length > 0 && (
        <script type="application/ld+json">
          {jsonLd(buildFaqStructuredData(aeoGuide, environment.siteUrl))}
        </script>
      )}
      {breadcrumb && <script type="application/ld+json">{jsonLd(breadcrumb)}</script>}
      {guide && <script type="application/ld+json">{jsonLd(buildSportsEvent(guide))}</script>}
      {slug[0] === "watch" && (
        <script type="application/ld+json">
          {jsonLd({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": new URL("/watch", environment.siteUrl).href,
            url: new URL("/watch", environment.siteUrl).href,
            name: watchTitle,
            description: watchDescription,
            dateModified: latestReview(publishedFinals.updatedOn),
            citation: [scheduleSources.ncaa, scheduleSources.bowl, scheduleSources.bracket, scheduleSources.abc],
          })}
        </script>
      )}
      <HubApp path={path} boardWeek={selectBoardWeek(boardWeeks, Date.now(), week)} watchWeek={watchWeek} publishedFinals={publishedFinals} />
    </>
  );
}
