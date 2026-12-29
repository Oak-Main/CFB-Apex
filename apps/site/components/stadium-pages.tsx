"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  Accessibility as AccessibilityIcon,
  BadgeCheck,
  Bus,
  Car,
  ExternalLink,
  MapPin,
  Search,
  ShieldAlert,
  Tent,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Stadium, Team } from "@/lib/types";
import type { WebMcpSubmitEvent } from "@/types/webmcp";
import { ticketLinksForTeam } from "@/lib/affiliates";
import { travelLinksForQuery, travelAffiliatesConfigured } from "@/lib/travel-affiliates";
import { TeamMark } from "./broadcast/primitives";
import { RoseBowlTicketNotice } from "./postseason";
import { completedVenueGuides, eventDay, eventTime, recentBowls, scheduleLink } from "@/lib/watch-postseason";
import { usePostseason } from "./postseason-schedule";
import { firstRoundEntry, firstRoundVenues } from "@/lib/playoff-venues";
import { stadiumEntry } from "@/lib/stadium-entry";

interface StadiumDirectoryProps {
  stadiums: readonly Stadium[];
  teams: readonly Team[];
}

interface StadiumDetailProps {
  stadium: Stadium;
  team?: Team;
}

interface VenueGuideItem {
  title: string;
  copy: ReactNode;
  icon: LucideIcon;
}

function formatVerifiedDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.valueOf())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function hostnameFor(source: string) {
  try {
    return new URL(source).hostname.replace(/^www\./, "");
  } catch {
    return source;
  }
}

function teamColorStyle(color?: string) {
  return { "--team-color": color ?? "var(--primary)" } as CSSProperties;
}

function capacityLabel(capacity: number | null) {
  return capacity == null ? "Not published" : capacity.toLocaleString("en-US");
}

function VenueMark({ team, label }: { team?: Team; label: string }) {
  if (team) return <TeamMark team={team} size="lg" />;
  return (
    <span className="lt-venue-fallback font-display" aria-hidden="true">
      {label.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function StadiumDirectory({ stadiums, teams }: StadiumDirectoryProps) {
  const [query, setQuery] = useState("");
  const teamsById = useMemo(
    () => new Map(teams.map((team) => [team.id, team])),
    [teams],
  );
  const normalizedQuery = query.trim().toLowerCase();
  const filterStadiums = (raw: string) => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return stadiums;
    return stadiums.filter((stadium) => {
      const team = (stadium.teamId ? teamsById.get(stadium.teamId) : undefined);
      return `${stadium.name} ${stadium.city} ${team?.name ?? ""}`
        .toLowerCase()
        .includes(normalized);
    });
  };
  const visibleStadiums = useMemo(() => {
    if (!normalizedQuery) return stadiums;
    return stadiums.filter((stadium) => {
      const team = (stadium.teamId ? teamsById.get(stadium.teamId) : undefined);
      return `${stadium.name} ${stadium.city} ${team?.name ?? ""}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [normalizedQuery, stadiums, teamsById]);
  const newestVerification = [...stadiums]
    .map((stadium) => stadium.lastVerified)
    .sort()
    .at(-1);

  return (
    <div className="lt-page">
      <header className="lt-hero lt-hero--directory">
        <div className="lt-hero__copy">
          <span className="lt-eyebrow">GAMEDAY FIELD NOTES</span>
          <h1 className="font-display text-balance">Know the venue before kickoff.</h1>
          <p className="text-pretty">
            Parking, transit, bag policy, tailgating, visitor seating, and accessibility guidance for every FBS home field and 2026–27 playoff and bowl venue.
          </p>
        </div>
        <div className="lt-hero__count" role="status" aria-label={`${stadiums.length} verified venue guides`}>
          <strong className="font-display">{stadiums.length}</strong>
          <span>Verified venue guides</span>
          {newestVerification ? <small>Current through {formatVerifiedDate(newestVerification)}</small> : null}
        </div>
      </header>

      <section className="lt-section" aria-labelledby="first-round-title">
        <div className="lt-section-heading">
          <div>
            <span className="lt-eyebrow">COLLEGE FOOTBALL PLAYOFF</span>
            <h2 id="first-round-title" className="font-display">
              First Round
            </h2>
          </div>
        </div>
        <aside className="lt-venue-note" aria-labelledby="first-round-title">
          <ul>
            {firstRoundVenues.map((game) => (
              <li key={game.slug}>
                <a href={`/stadiums/${game.slug}`}>{game.matchup} · {game.venue}</a>
                {" · "}<time dateTime={game.dateTime}>{game.kickoff}</time>
              </li>
            ))}
          </ul>
          <p><a href="https://collegefootballplayoff.com/sports/football/schedule/2026-27">Official CFP schedule</a></p>
        </aside>
      </section>

      <section className="lt-section" aria-labelledby="stadium-directory-title">
        <div className="lt-section-heading">
          <div>
            <span className="lt-eyebrow">STADIUM DIRECTORY</span>
            <h2 id="stadium-directory-title" className="font-display">
              Every venue
            </h2>
          </div>
          <span className="lt-result-count" aria-live="polite">
            {visibleStadiums.length} {visibleStadiums.length === 1 ? "venue" : "venues"}
          </span>
        </div>

        <form
          className="lt-filter"
          aria-label="Search stadiums"
          toolname="search_cfb_apex_stadiums"
          tooldescription="Search verified 2026 NCAA Division I FBS stadium gameday guides by stadium name, host city, or school (non-PII public lookup)."
          onSubmit={(event) => {
            event.preventDefault();
            const native = event.nativeEvent as WebMcpSubmitEvent;
            if (native.agentInvoked && typeof native.respondWith === "function") {
              const submitted = String(
                new FormData(event.currentTarget).get("query") ?? query,
              ).trim();
              setQuery(submitted);
              const matched = filterStadiums(submitted);
              const venues = matched.slice(0, 12).map((stadium) => ({
                name: stadium.name,
                city: stadium.city,
                capacity: stadium.capacity,
                team: (stadium.teamId ? teamsById.get(stadium.teamId) : undefined)?.name ?? stadium.teamId,
                lastVerified: stadium.lastVerified,
                href: `/stadiums/${stadium.slug}`,
              }));
              native.respondWith(
                Promise.resolve({
                  query: submitted,
                  datasetSeason: 2026,
                  totalVenues: matched.length,
                  returnedVenues: venues.length,
                  truncated: matched.length > venues.length,
                  venues,
                  sourceUrl: "https://cfbapex.com/stadiums",
                }),
              );
            }
          }}
        >
          <Search aria-hidden="true" />
          <label className="sr-only" htmlFor="stadium-filter">
            Search stadiums by name or city
          </label>
          <input
            id="stadium-filter"
            name="query"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by stadium name or city"
            toolparamdescription="Campus stadium name, city, state, or FBS school name for public gameday guide filtering."
            autoComplete="off"
          />
        </form>

        {visibleStadiums.length ? (
          <div className="lt-stadium-grid">
            {visibleStadiums.map((stadium) => {
              const team = (stadium.teamId ? teamsById.get(stadium.teamId) : undefined);
              return (
                <a
                  className="lt-stadium-card"
                  href={`/stadiums/${stadium.slug}`}
                  key={stadium.slug}
                  style={teamColorStyle(team?.color)}
                >
                  <div className="lt-stadium-card__mark">
                    <VenueMark team={team} label={stadium.name} />
                    <span className="lt-field-stripes" aria-hidden="true" />
                  </div>
                  <div className="lt-stadium-card__body">
                    <span className="lt-stadium-card__city">
                      <MapPin aria-hidden="true" />
                      {stadium.city}
                    </span>
                    <h3 className="font-display text-balance">{stadium.name}</h3>
                    <div className="lt-stadium-card__meta">
                      <span>{capacityLabel(stadium.capacity)} capacity</span>
                      <span className="lt-verified-badge">
                        <BadgeCheck aria-hidden="true" />
                        Verified {formatVerifiedDate(stadium.lastVerified)}
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <div className="lt-empty-state" role="status">
            <Search aria-hidden="true" />
            <h3 className="font-display">No venues match that search.</h3>
            <p>Try a stadium name or city.</p>
          </div>
        )}
      </section>
    </div>
  );
}

/** Event transit service, shown until the game has a final. */
const bowlTransit: Record<string, { copy: string; label: string; url: string; checkedOn: string; related?: readonly { label: string; url: string }[] }> = {
  "rose-bowl": {
    copy: "For the January 1, 2027 game (5 PM PT kickoff), the free shuttle from Parsons starts at approximately 11 AM PT and ends 90 minutes after the game; plan your return within that window. Rose Parade vehicle closures on Colorado Boulevard (Orange Grove to Sierra Madre) and northbound Sierra Madre to Paloma run from December 31 at 10 PM PT to January 1 at 2 PM PT. Allow extra time for staff and vendor arrivals. Metro bus and rail fares are free December 31 from 4 AM PT until January 1 at 3 AM PT; normal fares resume before the parade.",
    label: "Foothill Transit shuttle hours",
    url: "https://www.foothilltransit.org/articles/rose-bowl-shuttle-service",
    related: [
      { label: "Metro Rose Bowl route", url: "https://www.metro.net/destinations/rose-bowl/" },
      { label: "Rose Parade road closures", url: "https://tournamentofroses.com/event/rose-parade/" },
      { label: "Metro holiday fares", url: "https://thesource.metro.net/ride-metro-for-free-on-christmas-eve-and-new-years-eve/" },
    ],
    checkedOn: "2026-12-26",
  },
  "holiday-bowl": {
    copy: "Ride the MTS Green Line to Stadium station for the Holiday Bowl. Check the official game-day transit guide for current service before traveling.",
    label: "MTS Holiday Bowl transit guide",
    url: "https://www.sdmts.com/rider-info/events/onion-holiday-bowl",
    checkedOn: "2026-12-25",
  },
  "poinsettia-bowl": {
    copy: "Extra Green Line trolleys run from SDSU to Stadium station from 2:59 to 4:13 PM PT. After the game, trolleys back to SDSU run every 7.5 minutes from 7:22 to 8:07 PM PT, or until crowds clear if that is sooner.",
    label: "MTS event service",
    url: "https://www.sdmts.com/rider-info/events/sdccu-poinsettia-bowl",
    checkedOn: "2026-12-23",
  },
};

const bowlEventLinks: Record<string, { label: string; url: string }> = {
  "poinsettia-bowl": { label: "Event parking and entry", url: "https://poinsettiabowl.com/stadium-parking/" },
  "holiday-bowl": { label: "Event parking and entry", url: "https://holidaybowl.com/game-day/holiday-bowl-faqs/" },
};

export function StadiumDetail({ stadium, team }: StadiumDetailProps) {
  const firstRound = firstRoundVenues.find((game) => game.slug === stadium.slug);
  const entry = firstRoundEntry(stadium.slug);
  const answer = stadiumEntry(stadium);
  const hostedGames = usePostseason().schedule.filter(
    (game) => game.guide === stadium.slug && game.id !== firstRound?.id,
  );
  const completedHosted = recentBowls.filter(
    (game) => completedVenueGuides[game.name] === stadium.slug,
  );
  const guideItems: VenueGuideItem[] = [
    { title: "Parking", copy: stadium.parking, icon: Car },
    {
      title: "Transit & shuttle",
      icon: Bus,
      copy: (
        <>
          {stadium.transit}
          {stadium.slug === "ucla" && (
            <>{" "}<a className="underline" href="https://www.metro.net/destinations/rose-bowl/">Metro route and shuttle details</a>{" (transit checked Dec 26, 2026)."}</>
          )}
          {stadium.slug === "maryland" && (
            <>
              {" Search for College Park on the "}
              <a className="underline" href="https://capitalbikeshare.com/map">
                official bike-share map
              </a>
              {" to check bikes and open docks."}
            </>
          )}
        </>
      ),
    },
    { title: "Bag policy", copy: entry?.bags ?? stadium.clearBag, icon: ShieldAlert },
    { title: "Tailgating", copy: stadium.tailgating, icon: Tent },
    { title: "Visitor section", copy: stadium.visitorSection, icon: Users },
    { title: "Accessibility", copy: stadium.accessibility, icon: AccessibilityIcon },
  ];

  return (
    <div className="lt-page" style={teamColorStyle(team?.color)}>
      {(answer.bagLine || answer.gates || answer.policyUrl) && (
        <aside className="lt-venue-note" aria-label="Stadium entry">
          {answer.bagLine && <p><strong>Bag policy</strong>{" · "}{answer.bagLine}</p>}
          {answer.size && <p><strong>Bag size limit</strong>{" · "}{answer.size}</p>}
          {answer.clutchSize && <p><strong>Small bag limit</strong>{" · "}{answer.clutchSize}</p>}
          {answer.capacity && <p><a href={answer.capacityUrl}>Official capacity</a>{" · "}{answer.capacity}</p>}
          {answer.gates && <p><a href={answer.gatesUrl}>Gates open</a>{" · "}{firstRound ? `${firstRound.matchup} · ` : ""}{answer.gates}</p>}
          {answer.prohibitedUrl && <p><a href={answer.prohibitedUrl}>Prohibited items</a></p>}
          {answer.policyUrl && <p><a href={answer.policyUrl}>Official bag policy</a></p>}
          {answer.parkingUrl && <p><a href={answer.parkingUrl}>Official parking page</a></p>}
          {answer.checkedOn && <p>Policy checked <time dateTime={answer.checkedOn}>{formatVerifiedDate(answer.checkedOn)}</time></p>}
        </aside>
      )}
      <header className="lt-stadium-hero">
        <span className="lt-stadium-hero__stripe" aria-hidden="true" />
        <div className="lt-stadium-hero__mark">
          <VenueMark team={team} label={stadium.name} />
        </div>
        <div className="lt-stadium-hero__copy">
          {team ? (
            <a className="lt-eyebrow" href={`/teams/${team.slug}`}>
              {team.shortName} · VENUE GUIDE
            </a>
          ) : (
            <span className="lt-eyebrow">VENUE GUIDE</span>
          )}
          <h1 className="font-display text-balance">{stadium.name}</h1>
          <div className="lt-stadium-hero__meta">
            <address>
              <MapPin aria-hidden="true" />
              {stadium.address}
            </address>
            <span className="lt-capacity-chip">
              <strong>{capacityLabel(stadium.capacity)}</strong>
              capacity
            </span>
          </div>
        {travelAffiliatesConfigured ? (
          <aside className="lt-tickets lt-trip" aria-label="Plan your trip">
            <span className="lt-eyebrow">PLAN YOUR TRIP</span>
            <p>
              Some links may be affiliate links. CFB Apex may earn a commission if you buy or book through them. See the{" "}
              <a href="/affiliate-disclosure">affiliate disclosure</a>.
            </p>
            {[
              { category: "hotels" as const, label: "Hotels near the stadium", query: `hotels near ${stadium.name} ${stadium.address}` },
              { category: "cars" as const, label: "Rental cars", query: `${stadium.city} car rental` },
              { category: "flights" as const, label: "Flights", query: `flights to ${stadium.city}` },
            ].map((slot) =>
              travelLinksForQuery(slot.query, slot.category).map((link) => (
                <a
                  key={`${slot.category}-${link.partner}`}
                  href={link.url}
                  target="_blank"
                  rel="sponsored nofollow noreferrer noopener"
                >
                  <strong>{slot.label}</strong>
                  <span>{link.partner}{link.tracked ? "" : " · pending"}</span>
                </a>
              )),
            )}
          </aside>
        ) : null}
        {team ? (
        <aside className="lt-tickets" aria-label={stadium.slug === "ucla" ? "UCLA regular-season ticket links" : "Ticket partner links"}>
          <span className="lt-eyebrow">{stadium.slug === "ucla" ? "UCLA REGULAR-SEASON TICKETS ONLY" : "TICKETS"}</span>
          <p>
            Some links may be affiliate links. CFB Apex may earn a commission if you buy through them. See the{" "}
            <a href="/affiliate-disclosure">affiliate disclosure</a>.
          </p>
          {ticketLinksForTeam(team.name).map((link) => (
            <a
              key={link.partner}
              href={link.url}
              target="_blank"
              rel="sponsored nofollow noreferrer noopener"
            >
              <strong>{link.partner}</strong>
              <span>{link.tracked ? "Affiliate link" : "Direct link"}</span>
            </a>
          ))}
        </aside>
        ) : null}
        </div>
      </header>

      {(hostedGames.length > 0 || completedHosted.length > 0) && (
        <aside className="lt-venue-note" id={firstRound ? undefined : "cfp-host-entry"} aria-label="Postseason games at this venue">
          <h2>2026–27 postseason at {stadium.name}</h2>
          {hostedGames.map((game) => (
            <p key={game.id}>
              <a href={scheduleLink(game.id)}>{game.name}{game.players ? ` · ${game.players}` : ""}</a>
              {" · "}{eventDay(game.start)}
              {game.result ? (
                <>
                  {" · "}<a href={game.result.source}>{`Final · ${game.result.score}`}</a>
                </>
              ) : (
                <>
                  {" · "}{eventTime(game.start)}{" · "}{game.network}
                  {bowlEventLinks[game.id] ? (
                    <>
                      {" · "}<a href={bowlEventLinks[game.id].url}>{bowlEventLinks[game.id].label}</a>
                    </>
                  ) : null}
                  {game.id === "rose-bowl" && <><br /><RoseBowlTicketNotice /></>}
                  {bowlTransit[game.id] ? (
                    <>
                      <br />
                      {bowlTransit[game.id].copy}{" "}
                      <a href={bowlTransit[game.id].url}>{bowlTransit[game.id].label}</a>
                      {bowlTransit[game.id].related?.map((link) => (
                        <span key={link.url}>{" · "}<a href={link.url}>{link.label}</a></span>
                      ))}
                      {" · Checked "}{formatVerifiedDate(bowlTransit[game.id].checkedOn)}
                    </>
                  ) : null}
                </>
              )}
            </p>
          ))}
          {completedHosted.map((game) => (
            <p key={game.name}>
              <a href="/watch#december-15-bowls">{game.name}{game.teams ? ` · ${game.teams}` : ""}</a>
              {" · "}{eventDay(game.utc)}{" · Final · "}{game.result}
            </p>
          ))}
        </aside>
      )}
      {entry && firstRound && (
        <section className="lt-section" aria-labelledby="cfp-host-entry">
          <div className="lt-section-heading">
            <h2 className="font-display" id="cfp-host-entry">CFP First Round · {firstRound.matchup}</h2>
          </div>
          <div className="lt-venue-note">
            <p><time dateTime={firstRound.dateTime}>{firstRound.kickoff}</time> · <a href={entry.event}>Official host event notice</a></p>
            <p>Checked {formatVerifiedDate(entry.checked)} · <a href={scheduleLink(firstRound.id)}>{firstRound.network}</a> · <a href="/playoff-bracket">Quarterfinal path</a></p>
            {"parking" in entry && <p>{entry.parking} <a href={entry.parkingUrl}>Parking and access</a></p>}
            <p>{entry.gates} <a href={entry.gatesUrl}>Gate information</a></p>
            <p>{entry.bags} <a href={entry.bagsUrl}>Official bag policy</a></p>
          </div>
        </section>
      )}

      <section className="lt-section" aria-labelledby="venue-guide-title">
        <div className="lt-section-heading">
          <div>
            <span className="lt-eyebrow">PLAN YOUR GAMEDAY</span>
            <h2 id="venue-guide-title" className="font-display">
              Gameday guide
            </h2>
          </div>
          <span className="lt-verified-badge">
            <BadgeCheck aria-hidden="true" />
            Verified {formatVerifiedDate(stadium.lastVerified)}
          </span>
        </div>

        <div className="lt-guide-grid">
          {guideItems.map(({ title, copy, icon: Icon }) => (
            <article className="lt-guide-card" key={title}>
              <div className="lt-guide-card__icon">
                <Icon aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display">{title}</h3>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </div>

        {stadium.notes ? (
          <aside className="lt-venue-note" aria-labelledby="venue-note-title">
            <span className="lt-eyebrow">VENUE NOTE</span>
            <p id="venue-note-title">{stadium.notes}</p>
          </aside>
        ) : null}

        {stadium.sources?.length ? (
          <nav className="lt-source-strip" aria-label={`${stadium.name} guide sources`}>
            <span>Guide sources</span>
            <div>
              {stadium.sources.map((source) => (
                <a href={source} key={source} rel="nofollow noreferrer noopener" target="_blank">
                  {hostnameFor(source)}
                  <ExternalLink aria-hidden="true" />
                </a>
              ))}
            </div>
          </nav>
        ) : null}

        <div className="lt-correction-row">
          <p>Policies can change between verification and kickoff. Confirm time-sensitive details with the venue.</p>
          <a href={`/corrections?record=stadium-${stadium.slug}`}>
            Report a guide issue
          </a>
        </div>
      </section>
    </div>
  );
}
