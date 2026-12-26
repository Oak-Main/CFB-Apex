"use client";

import { createContext, useContext } from "react";
import { postseasonFinals, recordWithPostseason, type PostseasonGame } from "@/lib/season-state";
import { postseason, watchUpdatedOn, type EventRow } from "@/lib/watch-postseason";

export interface PostseasonState {
	schedule: EventRow[];
	updatedOn: string;
	finals: PostseasonGame[];
	/** The last instant the dataset's own team records cover. */
	recordsReviewedAt: string | null;
}
/** The compiled schedule plus the published finals chosen by the server for this request. */
export const PostseasonContext = createContext<PostseasonState>({
	schedule: postseason,
	updatedOn: watchUpdatedOn,
	finals: postseasonFinals(postseason),
	recordsReviewedAt: null,
});
export const usePostseason = () => useContext(PostseasonContext);

/** Brings a team's record up to its latest reviewed bowl or playoff final. */
export function useSeasonRecord() {
	const { finals, recordsReviewedAt } = usePostseason();
	return <T extends { slug: string; record: string }>(team: T): T => ({
		...team,
		record: recordWithPostseason(team.record, team.slug, finals, recordsReviewedAt),
	});
}
