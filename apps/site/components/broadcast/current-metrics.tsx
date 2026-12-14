import { sourceDateLabel } from "@/lib/game-calendar";
import { metricsCutoffDate, recordedDateLabel, sourceHref } from "@/lib/source-display";
import type { CurrentMetrics } from "@/lib/cfb-dataset";

export function CurrentMetricsLane({
  metrics,
  finalsSince = null,
}: {
  metrics: CurrentMetrics;
  /** Finals on the board played after the stats cutoff (not in these totals). */
  finalsSince?: number | null;
}) {
  const cutoff = metricsCutoffDate(metrics.through_games);
  return (
    <section className="apex-lane" aria-labelledby="season-leaders-title">
      <h2 id="season-leaders-title" className="font-display">
        Season leaders
      </h2>
      <p className="apex-data-note">
        {cutoff ? `NCAA FBS season totals through games of ${sourceDateLabel(cutoff)}.` : "NCAA FBS season totals. The games-through date is unavailable."}
        {finalsSince === null ? " The number of later finals is unavailable." : finalsSince > 0 ? ` ${finalsSince} later final${finalsSince === 1 ? "" : "s"} in the game history ${finalsSince === 1 ? "is" : "are"} outside these totals.` : ""}
        {" "}These totals update when a newer verified snapshot is published here.
      </p>
      <div className="apex-intelligence-grid">
        {metrics.categories.map((category) => (
          <table className="w-full text-left text-sm" key={category.name}>
            <caption className="py-3 text-left font-bold">
              {category.name}
              <small className="block text-xs font-normal">
                {sourceHref(category.source_url) ? <a href={sourceHref(category.source_url) ?? undefined}>{category.name} source</a> : "Source link unavailable"}
                {category.verified_at ? ` · Checked ${recordedDateLabel(category.verified_at)}` : ""}
              </small>
            </caption>
            <thead>
              <tr>
                <th scope="col">Leader</th>
                <th scope="col">{category.unit}</th>
              </tr>
            </thead>
            <tbody>
              {category.rows.map((row) => (
                <tr key={`${row.name}-${row.team}`}>
                  <th scope="row" className="py-2 font-normal">
                    {row.name}
                    {row.name !== row.team ? ` · ${row.team}` : ""}
                  </th>
                  <td>
                    {row.value.toLocaleString("en-US", {
                      minimumFractionDigits:
                        category.name === "Scoring defense"
                          ? 2
                          : category.name === "Scoring offense"
                            ? 1
                            : 0,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className="apex-data-note">
        <a className="underline underline-offset-4" href={metrics.source_url}>
          NCAA source and full leaders
        </a>
      </p>
    </section>
  );
}
