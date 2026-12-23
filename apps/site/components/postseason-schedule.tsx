"use client";

import { createContext, useContext } from "react";
import { postseason, watchUpdatedOn, type EventRow } from "@/lib/watch-postseason";

/** The compiled schedule plus the published finals chosen by the server for this request. */
export const PostseasonContext = createContext<{ schedule: EventRow[]; updatedOn: string }>({
	schedule: postseason,
	updatedOn: watchUpdatedOn,
});
export const usePostseason = () => useContext(PostseasonContext);
