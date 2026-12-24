"use client";

import { useEffect } from "react";
import type { BoardWeekRow } from "@/lib/cfb-dataset";
import { clockWeek, nextCutoverMs, type BoardWeekSelection } from "@/lib/week-cutover";

// Pure clock-week logic lives in lib/week-cutover.ts; re-exported here so
// existing component imports keep working.
export { clockWeek };

/**
 * Reload once the server's next cutover passes so an open page picks up the
 * new board. Elapsed time is measured from the server's render time; the
 * browser's wall clock never decides the week, and the server re-decides.
 */
export function useBoardWeekCutover(
  weeks: readonly BoardWeekRow[],
  selection: BoardWeekSelection | undefined,
  enabled: boolean,
) {
  const serverNow = selection?.serverNow ?? null;
  const active = enabled && selection != null && !selection.explicit;
  useEffect(() => {
    if (!active || serverNow == null) return;
    const cutover = nextCutoverMs(weeks, serverNow);
    if (cutover == null) return;
    const mountedAt = performance.now();
    const due = () => serverNow + (performance.now() - mountedAt) >= cutover;
    const check = () => {
      if (due() && document.visibilityState === "visible") window.location.reload();
    };
    // One second of margin keeps a slightly slow edge clock from re-serving the old week.
    const delay = cutover - serverNow + 1_000;
    const timer = delay < 2_147_483_647 ? window.setTimeout(check, delay) : null;
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      if (timer != null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [active, serverNow, weeks]);
}

/**
 * Explicit week navigation: plain links, so it works before hydration too.
 * A null `current` means the regular season is over, so every week is an archive.
 */
export function WeekSwitch({
  weeks,
  selected,
  current,
  basePath = "/",
}: {
  weeks: readonly BoardWeekRow[];
  selected: number | null;
  current: number | null;
  basePath?: string;
}) {
  if (weeks.length < 2) return null;
  return (
    <nav className="apex-week-nav" aria-label="Board week">
      {current == null && basePath === "/" && selected != null ? (
        <a href="/" className="apex-week-nav__link">
          <strong>Bowls and playoff</strong>
          <span>Current</span>
        </a>
      ) : null}
      {weeks.map((entry) => {
        const href = entry.week === current ? basePath : `${basePath}?week=${entry.week}`;
        const tag = entry.week === current ? "Current" : current == null || entry.week < current ? "Archive" : "Preview";
        return (
          <a
            key={entry.week}
            href={href}
            aria-current={entry.week === selected ? "page" : undefined}
            className="apex-week-nav__link"
          >
            <strong>Week {entry.week}</strong>
            <span>
              {entry.label} · {tag}
            </span>
          </a>
        );
      })}
    </nav>
  );
}
