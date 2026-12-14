export interface StandingRow {
  team: string;
  team_slug?: string | null;
  pct: string;
}

export function publishedPercentage(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 && number <= 1 ? number : null;
}

/** Display order only; preserve the reviewed values and source date. */
export function displayStandings<T extends StandingRow>(rows: readonly T[]) {
  const sorted = rows.map((row) => ({ row, percentage: publishedPercentage(row.pct) }));
  sorted.sort((a, b) => {
    if (a.percentage === null && b.percentage !== null) return 1;
    if (b.percentage === null && a.percentage !== null) return -1;
    const difference = (b.percentage ?? 0) - (a.percentage ?? 0);
    if (difference) return difference;
    const left = (a.row.team + "\0" + (a.row.team_slug ?? "")).toLowerCase();
    const right = (b.row.team + "\0" + (b.row.team_slug ?? "")).toLowerCase();
    return left < right ? -1 : left > right ? 1 : 0;
  });
  const first = new Map<number, number>();
  const counts = new Map<number, number>();
  sorted.forEach(({ percentage }, index) => {
    if (percentage === null) return;
    if (!first.has(percentage)) first.set(percentage, index + 1);
    counts.set(percentage, (counts.get(percentage) ?? 0) + 1);
  });
  return sorted.map(({ row, percentage }) => ({
    row,
    place: percentage === null ? null : first.get(percentage) ?? null,
    tied: percentage !== null && (counts.get(percentage) ?? 0) > 1,
    leader: percentage !== null && percentage === sorted[0]?.percentage,
  }));
}
