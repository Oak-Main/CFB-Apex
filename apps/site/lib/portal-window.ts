/** The 2026–27 FBS transfer window, first and last day, checked December 24, 2026. */
export const portalWindow = {
	opens: "2027-01-04",
	closes: "2027-01-13",
	checkedOn: "2026-12-24",
	official: "https://www.ncaa.org/eligibility-center/transfer-rules-and-eligibility/",
} as const;

const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });

/** Plain countdown from the server's clock, counted in Eastern calendar days. */
export function portalWindowStatus(now: number): string {
	const today = eastern.format(now);
	const days = Math.round((Date.parse(portalWindow.opens) - Date.parse(today)) / 86_400_000);
	if (days > 1) return `Opens in ${days} days`;
	if (days === 1) return "Opens tomorrow";
	if (today < portalWindow.closes) return "Open now · closes January 13";
	if (today === portalWindow.closes) return "Last day · closes today";
	return "Closed January 13, 2027";
}
