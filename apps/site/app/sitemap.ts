import type { MetadataRoute } from "next";
import { coaches, conferenceHubSlugs, formerCoaches, portalCountsFor, stadiums, teams } from "@/lib/cfb-dataset";
import { environment } from "@/lib/config";
import { decemberGuides } from "@/lib/december-guides";
import { reviewedPlayerSlugs } from "@/lib/player-records";
import { SITEMAP_EXCLUDED_ROOTS, STATIC_ROOTS } from "@/lib/static-roots";

export default function sitemap(): MetadataRoute.Sitemap {
  // A team detail route can exist even when it has no recorded moves.
  // Keep a populated ledger with a zero net balance.
  const portalRoutes = teams.filter(({ slug }) => {
    const { incoming, outgoing } = portalCountsFor(slug);
    return incoming > 0 || outgoing > 0;
  }).map(({ slug }) => `/transfer-portal/${encodeURIComponent(slug)}`);

  const paths = [
    "/",
    ...STATIC_ROOTS.filter((root) => !SITEMAP_EXCLUDED_ROOTS.has(root)).map((root) => `/${root}`),
    ...decemberGuides.map(({ id }) => `/games/${encodeURIComponent(id)}`),
    ...teams.map(({ slug }) => `/teams/${encodeURIComponent(slug)}`),
    ...portalRoutes,
    ...[...coaches, ...formerCoaches].map(({ slug }) => `/coaches/${encodeURIComponent(slug)}`),
    ...Array.from(reviewedPlayerSlugs(), (slug) => `/players/${encodeURIComponent(slug)}`),
    ...conferenceHubSlugs().map((slug) => `/conferences/${encodeURIComponent(slug)}`),
    ...stadiums.map(({ slug }) => `/stadiums/${encodeURIComponent(slug)}`),
  ];
  // Vinext serializes and XML-escapes the absolute URLs. The request timestamp
  // says nothing about when a page changed, so leave lastmod out.
  const urls = new Set(paths.map((path) => new URL(path, environment.siteUrl).href));
  return Array.from(urls, (url) => ({ url }));
}
