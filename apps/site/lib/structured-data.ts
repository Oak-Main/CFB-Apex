import { brand, environment } from "./config.ts";
import type { DecemberGuide } from "./december-guides.ts";

const parents: Record<string, { name: string; path: string }> = {
  teams: { name: "All teams", path: "/teams" },
  stadiums: { name: "Stadium directory", path: "/stadiums" },
  coaches: { name: "Coaches", path: "/coaches" },
  players: { name: "Search", path: "/search" },
  games: { name: "Scores", path: "/scores" },
  "transfer-portal": { name: "Transfer portal", path: "/transfer-portal" },
};

export function buildBreadcrumb(root: string, path: string, name?: string, guide?: DecemberGuide) {
  const parent = guide ? { name: "Where to Watch College Football", path: "/watch" } : parents[root];
  if (!name || !parent) return;
  const steps = [{ name: brand.name, path: "/" }, parent, { name, path }];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: steps.map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      item: new URL(step.path, environment.siteUrl).href,
    })),
  };
}

export function buildSportsEvent(guide: DecemberGuide) {
  const url = new URL(`/games/${guide.id}`, environment.siteUrl).href;
  const teams = guide.teams.map((name) => ({ "@type": "SportsTeam", name }));
  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    "@id": `${url}#event`,
    name: `${guide.series}: ${guide.teams.join(" vs ")}`,
    sport: "American football",
    startDate: guide.dateTime,
    endDate: guide.endDate,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    performer: teams,
    organizer: guide.organizers.map(({ name, url }) => ({ "@type": "Organization", name, url })),
    description: guide.description,
    url,
    image: new URL(`/images/${guide.image}-2098.webp`, environment.siteUrl).href,
    competitor: teams,
    location: {
      "@type": "Place",
      name: guide.venue,
      address: {
        "@type": "PostalAddress",
        streetAddress: guide.streetAddress,
        addressLocality: guide.city,
        addressRegion: guide.region,
        postalCode: guide.postalCode,
        addressCountry: "US",
      },
    },
  };
}

export function jsonLd(data: object) {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

/**
 * A transfer portal page as a CollectionPage. Every value is one the page
 * already shows: the h1 as name, the search description, and the newest date
 * on which a source was opened for the page's records. Nothing is timed to the
 * request.
 */
export function buildCollectionPage({
  path,
  name,
  description,
  dateModified,
}: {
  path: string;
  name: string;
  description: string;
  dateModified: string;
}) {
  const url = new URL(path, environment.siteUrl).href;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url,
    url,
    name,
    description,
    dateModified,
    isPartOf: { "@type": "WebSite", name: brand.name, url: environment.siteUrl },
  };
}
