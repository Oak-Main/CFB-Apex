# 2027 transfer portal: decisions, assumptions and traceability

Dated 2026-12-25. These entries sit in their own file because pull request #149 is editing the shared logs. They can move there once it merges.

## Decisions

- `/transfer-portal` shows the current cycle and `/transfer-portal/2026` keeps the 2026 compilation. The next cycle is a change to `cycles.json` and a new data file, not to code.
- Four statuses stay apart: announced, entered, committed, enrolled. Only the last three count as movement.
- Feed candidates stay in the git-ignored `work/portal/`. The repository is public and the feed's terms (<https://collegefootballdata.com/terms>) do not allow republishing its data as a dataset. Its ratings and stars are dropped.
- The home page lane and team hubs describe the newest cycle with completed moves, so a stated plan does not blank last season's counts.
- The 2026 depth charts are checked against departures up to the 2026 cycle only. A player who leaves in January 2027 still played that season.
- `lastmod` in the sitemap appears on portal addresses only, dated to the newest verified record.

- A 2026 player who agreed to a move and never joined the new team is `committed`, with a note, not `enrolled`.
- A corrected spelling retires a player address. `lib/corrected-player-slugs.ts` redirects the old one permanently.
- When several outlets repeat one report, that is one source. Players known only from a single On3, 247Sports or CBS report are held back.
- The exceptions follow the NCAA bylaws as revised on October 7, 2026. The coaching window applies only to a hire on or after the first day of the window, or to a vacancy whose 31st day falls after it.

## Assumptions

- The window is the NCAA table's January 4 to 13, 2027, read on December 25. The NCAA can change it; the date sits in `cycles.json` and `lib/portal-window.ts`, and a test keeps the two equal.
- No live CollegeFootballData portal response has been read. The field names come from the published client documentation. That `year=2027` means the January 2027 cycle is unconfirmed until the first run with a key.
- The fifty-one published plans are what the cited articles said when read on December 24 and 25. The list is a sourced subset, not a census: public trackers count more than 600 FBS players with reported plans. A player can change course before or during the window, so each needs another look once it opens.
- The script compares publisher names. It cannot tell when two outlets repeat one report; the reviewer has to.

- The 2026 records were compared with 2026 school rosters on December 24 and 25. Rows that were wrong are corrected in place, and none is removed, so row ids stay the same. Previous schools were checked where a school roster or a published transfer list names one.
- Most 2026 rows are dated January 16, the day that window closed, not the day each player committed. Players who joined their new team and left it later in 2026 keep their record.

## Requirements traceability

| Requirement | Implementation | Verification |
|---|---|---|
| One tracker address that changes cycle by data, with every earlier address answering | `data/cfb-2026/portal/cycles.json`, `lib/portal-cycles.mjs`, `lib/portal-view.ts` | `tests/portal-cycles.test.ts`, `tests/portal-rendered.test.mjs` |
| A stated plan is never counted as an entry | `lib/portal-status.mjs`, `components/transfer-portal-board.tsx` | Both files above, before, during and after the window |
| Two independent sources or one official source for each record | `lib/portal-cycles.mjs` at build, `lib/portal-intake.mjs` at promotion | `tests/portal-cycles.test.ts`, `tests/portal-intake.test.mjs` |
| Daily intake without publishing, two calls at most, clear message without a key | `scripts/fetch-portal.mjs`, `scripts/promote-portal.mjs`, `docs/PORTAL_INTAKE_RUNBOOK.md` | `tests/portal-intake.test.mjs` |
| Tracker HTML under 300 KB; all 694 records of 2026 reachable without scripts | First 50 rows in HTML, the rest through program ledgers | `tests/portal-rendered.test.mjs` |
