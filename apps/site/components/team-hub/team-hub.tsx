"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, ShieldCheck } from "lucide-react";
import type { TeamHubProps } from "@/lib/team-hub";
import { FavoriteButton } from "@/components/polish/favorites";
import { WeekGames } from "@/components/WeekGames";
import { usePostseason, type PostseasonState } from "@/components/postseason-schedule";
import { eventDay } from "@/lib/watch-postseason";
import { ScheduleSection } from "./schedule";
import { RosterSection } from "./roster";
import {
  GamedaySection,
  HistorySection,
  NumbersSection,
  PortalSection,
} from "./sections";
import { dateLabel, decimal, HubMark, published, rank } from "./ui";

const sections = [
  "schedule",
  "portal",
  "roster",
  "gameday",
  "numbers",
  "history",
] as const;
type SectionId = (typeof sections)[number];

/** The team's latest bowl or playoff game: its next kickoff, else its last final. */
function postseasonStat(slug: string, { schedule, finals }: PostseasonState) {
  const next = schedule.find((game) => game.slugs.includes(slug) && !game.result);
  if (next) return { label: "POSTSEASON", value: eventDay(next.start), detail: next.name };
  const last = finals.find((game) => game.slugs.includes(slug));
  if (!last) return { label: "POSTSEASON", value: "No bowl", detail: "2026 season complete" };
  const [own, other] = last.slugs[0] === slug ? last.points : [last.points[1], last.points[0]];
  return { label: "POSTSEASON", value: `${last.winnerSlug === slug ? "W" : "L"} ${own}–${other}`, detail: last.name };
}

export function TeamHub(props: TeamHubProps) {
  const { team, season, preseason, asOf, pollDate } = props;
  const [activeSection, setActiveSection] = useState<SectionId>("schedule");
  const rootRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const safeColor = /^#[0-9a-f]{3,8}$/i.test(team.color)
    ? team.color
    : "var(--primary)";
  const next = props.schedule?.find(
    (game) =>
      !game.isBye &&
      !game.result &&
      game.date &&
      game.date >= props.referenceDate,
  );
  const mascot = team.name.startsWith(`${team.shortName} `)
    ? team.name.slice(team.shortName.length + 1)
    : null;
  const quickStats = [
    {
      label: "SP+ RANK",
      value: rank(preseason?.sp?.rank),
      detail: "Preseason",
    },
    { label: "FPI RANK", value: rank(preseason?.fpi?.rank), detail: "ESPN" },
    {
      label: "WIN TOTAL",
      value: decimal(preseason?.wins?.line),
      detail: "Published line",
    },
    postseasonStat(team.slug, usePostseason()),
  ];

  // biome-ignore lint/correctness/useExhaustiveDependencies: Changing programs remounts the keyed sections, so observers must reacquire their DOM nodes.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const elements = sections
      .map((id) => root.querySelector<HTMLElement>(`#${id}`))
      .filter((element): element is HTMLElement => Boolean(element));
    const header = document.querySelector<HTMLElement>(".apex-header");
    let frame: number | null = null;
    let hashFrame: number | null = null;
    const update = () => {
      frame = null;
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      root.style.setProperty("--hub-header-height", `${headerHeight}px`);
      const rail = railRef.current;
      const railTop = rail ? Number.parseFloat(getComputedStyle(rail).top) : Number.NaN;
      const offset =
        (Number.isFinite(railTop) ? railTop : headerHeight) +
        (rail?.getBoundingClientRect().height ?? 0) +
        48;
      const current = elements
        .filter((section) => section.getBoundingClientRect().top <= offset)
        .at(-1);
      const atBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 4;
      setActiveSection(
        atBottom ? "history" : current ? (current.id as SectionId) : "schedule",
      );
    };
    const onScroll = () => {
      if (frame == null) frame = window.requestAnimationFrame(update);
    };
    const syncHashTarget = () => {
      const hashTarget = window.location.hash.slice(1) as SectionId;
      if (!sections.includes(hashTarget)) return;
      setActiveSection(hashTarget);
      if (hashFrame != null) window.cancelAnimationFrame(hashFrame);
      hashFrame = window.requestAnimationFrame(() => {
        hashFrame = window.requestAnimationFrame(() => {
          hashFrame = null;
          update();
        });
      });
    };
    const resize = new ResizeObserver(onScroll);
    if (header) resize.observe(header);
    if (railRef.current) resize.observe(railRef.current);
    const entrance = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.reveal = "true";
            entrance.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.05 },
    );
    for (const element of elements) entrance.observe(element);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("hashchange", syncHashTarget);
    update();
    syncHashTarget();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", syncHashTarget);
      resize.disconnect();
      entrance.disconnect();
      if (frame != null) window.cancelAnimationFrame(frame);
      if (hashFrame != null) window.cancelAnimationFrame(hashFrame);
    };
  }, [team.slug]);

  useEffect(() => {
    if (!window.matchMedia("(max-width: 720px)").matches) return;
    const active = railRef.current?.querySelector<HTMLElement>(
      `.hub-rail-links a[href="#${activeSection}"]`,
    );
    active?.scrollIntoView({ behavior: "auto", block: "nearest", inline: "center" });
  }, [activeSection]);

  return (
    <div
      className="team-hub font-sans"
      ref={rootRef}
      style={{ "--team-color": safeColor } as CSSProperties}
    >
      <div className="hub-breadcrumb hub-container">
        <a href="/teams">
          <ArrowLeft size={14} aria-hidden="true" />
          All teams
        </a>
        <ChevronRight size={14} aria-hidden="true" />
        <span>{team.conference}</span>
        <ChevronRight size={14} aria-hidden="true" />
        <span>{team.shortName}</span>
        <span className="hub-season-label">{season} TEAM HUB</span>
      </div>
      <header className="hub-hero">
        <div className="hub-hero-inner hub-container">
          <div className="hub-hero-mark">
            <HubMark team={team} hero />
          </div>
          <div className="hub-hero-copy">
            <div className="hub-hero-kicker">
              <span className="hub-team-chip">{team.conference}</span>
              <span className="hub-eyebrow">{season} SEASON</span>
              <FavoriteButton teamId={team.slug} teamName={team.shortName} />
              {team.rank != null ? (
                <span
                  className="hub-rank-chip"
                  title={`AP poll${pollDate ? ` · ${dateLabel(pollDate)}` : ""}`}
                >
                  #{team.rank} AP
                </span>
              ) : null}
            </div>
            <h1 className="font-display text-balance">
              {team.shortName}
              <span>{mascot ?? "Football"}</span>
            </h1>
            <div className="hub-hero-record">
              <strong>{team.record || "Record not published"}</strong>
              <span>Overall</span>
              <span className="hub-record-divider" aria-hidden="true" />
              <span>{team.conference}</span>
              <span className="hub-record-divider" aria-hidden="true" />
              <span>
                {team.rank != null
                  ? `AP #${team.rank}${pollDate ? ` · ${dateLabel(pollDate, false)}` : ""}`
                  : "AP rank not published"}
              </span>
            </div>
            <div className="hub-quick-stats">
              {quickStats.map((stat) => (
                <a href="#numbers" className="hub-stat-chip" key={stat.label}>
                  <span>{stat.label}</span>
                  <strong
                    className="font-display"
                    data-unavailable={stat.value === "Not published"}
                  >
                    {stat.value}
                  </strong>
                  <small>{stat.detail}</small>
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="hub-hero-bottom hub-container">
          <span>
            <ShieldCheck size={16} aria-hidden="true" />
            Sourced. Dated. Never guessed.
          </span>
          <a href="/data-sources">
            Dataset as of {dateLabel(asOf)}
            <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </header>
      <nav
        className="hub-section-rail"
        aria-label="Team hub sections"
        ref={railRef}
      >
        <div className="hub-container hub-rail-inner">
          <div className="hub-rail-team">
            <HubMark team={team} />
            <span className="font-display">{team.shortName}</span>
          </div>
          <div className="hub-rail-links">
            {sections.map((id) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={activeSection === id ? "location" : undefined}
              >
                {id}
              </a>
            ))}
          </div>
          <span className="hub-rail-season">{season}</span>
        </div>
      </nav>
      <div className="hub-container hub-content">
        {next ? (
          <a className="hub-next-banner" href="#schedule">
            <span className="hub-chip hub-chip--gold">ON DECK</span>
            <strong>
              {next.homeAway === "away" ? "At" : "vs"} {next.opponent}
            </strong>
            <span>
              {dateLabel(next.date, false)} ·{" "}
              {next.kickoffLabel ?? "Time not published"}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        ) : null}
        <WeekGames school={team.shortName} displayName={team.name} />
        {team.slug === "duke" && season === 2026 && (
          <section className="hub-section" aria-labelledby="duke-heisman-heading">
            <h2 id="duke-heisman-heading">Nate Sheppard finishes ninth in Heisman voting</h2>
            <p>Duke’s running back is the program’s first top-10 finisher since Jay Wilkinson also placed ninth in 1963.</p>
            <a href="/heisman#released-placements">See the Heisman voting results</a>
          </section>
        )}
        <ScheduleSection
          key={`schedule-${team.slug}`}
          schedule={props.schedule}
          season={season}
          asOf={asOf}
          referenceDate={props.referenceDate}
        />
        <PortalSection portal={props.portal} team={team} />
        <RosterSection
          key={`roster-${team.slug}`}
          roster={props.roster}
          depth={props.depth}
          coach={props.coach}
          injuries={props.injuries}
          injuriesAsOf={props.injuriesAsOf}
          fantasy={props.fantasy}
        />
        <GamedaySection
          stadium={props.stadium}
          radio={props.radio}
          radioAsOf={props.radioAsOf}
          teamName={props.team.name}
        />
        <NumbersSection
          preseason={preseason}
          ratings={props.ratings}
          season={season}
        />
        <HistorySection
          seasons={props.seasons}
          ratings={props.ratings}
          leaders={props.leaders}
        />
        <div className="hub-data-note">
          <ShieldCheck size={20} aria-hidden="true" />
          <p>
            <strong>Good intel starts with honest data.</strong> This hub
            reflects a dated research release, not a live feed. Unpublished
            values stay unpublished.
          </p>
          <a href={`/corrections?record=team-${team.slug}`}>
            Report a correction
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
