import { noPublishedFinals, readPublishedFinals, type PublishedFinals } from "./postseason-finals.ts";

/** The reviewed file on the public repository's protected main branch. */
export const FINALS_URL =
	"https://raw.githubusercontent.com/Oak-Main/CFB-Apex/main/apps/site/data/postseason-finals.json";
const CACHE_TTL_MS = 2 * 60_000;
const RETRY_MS = 30_000;
const TIMEOUT_MS = 1_500;
const MAX_CHARS = 64_000;

/**
 * Creates a loader that rereads the file at most every two minutes. A slow,
 * missing or malformed file keeps the last good copy, or the finals compiled
 * into the build when there is none. It never throws.
 */
export function createFinalsLoader(request: typeof fetch = (...args) => fetch(...args), clock = Date.now) {
	let current: PublishedFinals | null = null;
	let nextRead = 0;
	return async function load(): Promise<PublishedFinals> {
		const now = clock();
		if (now < nextRead) return current ?? noPublishedFinals;
		// With a good copy in hand, one visitor waits for the reread and the rest do not.
		if (current) nextRead = now + RETRY_MS;
		try {
			const response = await request(FINALS_URL, {
				signal: AbortSignal.timeout(TIMEOUT_MS),
				headers: { Accept: "application/json" },
			});
			if (!response.ok) throw new Error("HTTP " + response.status);
			const body = await response.text();
			if (body.length > MAX_CHARS) throw new Error("file too large");
			const { problems, ...published } = readPublishedFinals(JSON.parse(body), now);
			if (problems.length > 0) console.warn("Postseason finals file: " + problems.join("; "));
			// An empty valid file withdraws its finals. A file with only bad rows does not.
			if (problems.length > 0 && Object.keys(published.finals).length === 0) throw new Error("no usable rows");
			current = published;
			nextRead = now + CACHE_TTL_MS;
		} catch (error) {
			nextRead = now + RETRY_MS;
			console.warn("Postseason finals file unavailable: " + (error instanceof Error ? error.message : "unknown error"));
		}
		return current ?? noPublishedFinals;
	};
}

export const loadPublishedFinals = createFinalsLoader();
