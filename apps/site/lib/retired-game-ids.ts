/**
 * Public game URLs retired by a reviewed designation correction, mapped to the
 * corrected game ID. The Worker answers each retired path with a 301 and
 * getGame resolves it, so links to the earlier URL keep reaching the game.
 */
export const retiredGameIds: Readonly<Record<string, string>> = Object.freeze({
	// ESPN event 401869534: UCLA (away) at Indiana (home), neutral site.
	"2026-12-05-indiana-at-ucla": "2026-12-05-ucla-at-indiana",
});

export function correctedGameId(gameId: string): string | undefined {
	return Object.hasOwn(retiredGameIds, gameId)
		? retiredGameIds[gameId]
		: undefined;
}
