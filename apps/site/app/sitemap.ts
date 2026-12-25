import type { MetadataRoute } from "next";
import { coaches, conferenceHubSlugs, currentPortalCycle, formerCoaches, portalCountsFor, portalCycleFor, portalCycles, stadiums, teams } from "@/lib/cfb-dataset";
import { environment } from "@/lib/config";
import { decemberGuides } from "@/lib/december-guides";
import { portalLastVerifiedChange } from "@/lib/portal-view";
import { reviewedPlayerSlugs } from "@/lib/player-records";
import { SITEMAP_EXCLUDED_ROOTS, STATIC_ROOTS } from "@/lib/static-roots";

const PORTAL_PREFIX = "/transfer-portal/";

export default function sitemap(): MetadataRoute.Sitemap {
  // A team ledger is listed once it has recorded moves in any cycle, so a new
  // cycle that opens with no rows never drops the addresses search already
  // knows. A team with no recorded moves keeps no sitemap entry.
  const portalRoutes = teams
    .filter(({ slug }) =>
      portalCycles.some((cycle) => {
        const { incoming, outgoing } = portalCountsFor(slug, cycle.id);
        return incoming > 0 || outgoing > 0;
      }),
    )
    .map(({ slug }) => `/transfer-portal/${encodeURIComponent(slug)}`);
  // Every earlier cycle keeps its own archive under the tracker.
  const portalArchives = portalCycles
    .filter((cycle) => cycle.id !== currentPortalCycle?.id)
    .map((cycle) => `${PORTAL_PREFIX}${cycle.id}`);

  const paths = [
    "/",
    ...STATIC_ROOTS.filter((root) => !SITEMAP_EXCLUDED_ROOTS.has(root)).map((root) => `/${root}`),
    ...decemberGuides.map(({ id }) => `/games/${encodeURIComponent(id)}`),
    ...teams.map(({ slug }) => `/teams/${encodeURIComponent(slug)}`),
    ...portalRoutes,
    ...portalArchives,
    ...[...coaches, ...formerCoaches].map(({ slug }) => `/coaches/${encodeURIComponent(slug)}`),
    ...Array.from(reviewedPlayerSlugs(), (slug) => `/players/${encodeURIComponent(slug)}`),
    ...conferenceHubSlugs().map((slug) => `/conferences/${encodeURIComponent(slug)}`),
    ...stadiums.map(({ slug }) => `/stadiums/${encodeURIComponent(slug)}`),
  ];
  // Vinext serializes and XML-escapes the absolute URLs. A request timestamp
  // says nothing about when a page changed, so no page carries one. Portal
  // pages alone carry lastmod, dated to the newest verification in their own
  // records (data/cfb-2026/portal), never to the time of the request.
  const verifiedOn = new Map<string, string>([
    ["/transfer-portal", currentPortalCycle?.lastVerifiedChange ?? ""],
    ...portalArchives.map(
      (path) => [path, portalCycleFor(path.slice(PORTAL_PREFIX.length))?.lastVerifiedChange ?? ""] as const,
    ),
    ...portalRoutes.map(
      (path) => [path, portalLastVerifiedChange(decodeURIComponent(path.slice(PORTAL_PREFIX.length))) ?? ""] as const,
    ),
  ]);
  const urls = new Set(paths.map((path) => new URL(path, environment.siteUrl).href));
  return Array.from(urls, (url) => {
    const lastModified = verifiedOn.get(new URL(url).pathname);
    return lastModified ? { url, lastModified } : { url };
  });
}
