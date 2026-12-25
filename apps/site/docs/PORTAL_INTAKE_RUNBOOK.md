# Transfer portal intake

How a transfer portal record gets from a source to the site. The record terms are at <https://collegefootballdata.com/terms>.

## The rule

A record is published only with two independent published sources, or one official school, conference or NCAA source. A data feed counts as one source and never publishes a record. A player who says they plan to enter has not entered: use `announced` until a source confirms the entry.

## Daily steps (PowerShell)

```powershell
# 1. Confirm the project root before anything else. Change the path if your clone is elsewhere.
Set-Location "$home\cfb-apex\apps\site"; git rev-parse --show-toplevel; git branch --show-current

# 2. Get today's candidates. The key stays in this terminal and is never written to a file.
$env:CFBD_API_KEY = Read-Host "CFBD key" -MaskInput
npm run portal:fetch

# 3. Add a review to each player you confirmed (see below).
notepad work\portal\candidates-2027.json

# 4. Check, then publish into the data file.
npm run portal:promote -- --dry-run
npm run portal:promote

# 5. Rebuild the dataset and run the tests, then open a pull request.
npm run dataset:build
npm test
```

`-MaskInput` needs PowerShell 7.1 or later. `portal:fetch` makes at most two calls per Eastern day and stops with a message when `CFBD_API_KEY` is missing.

## A review

Open both pages yourself, then fill `review` on that player's candidate:

```json
"review": {
  "status": "entered",
  "event_date": "2027-01-04",
  "verified_at": "2027-01-04",
  "to_team_slug": null,
  "sources": ["https://first.example/story", "https://second.example/story"],
  "source_kinds": ["independent", "independent"],
  "source_publishers": ["First Publisher", "Second Publisher"]
}
```

- `status` is `announced`, `entered`, `committed`, `enrolled` or `withdrawn`. `withdrawn` takes a published record down.
- For one school, conference or NCAA page, use a single source with the kind `official`.
- `event_date` is the day of the player's step. `verified_at` is the day you opened the pages.
- A player the feed does not list can be added by hand with `"feed": null`. The key is `<school-slug>:<player-slug>`, and the review also needs `player` and `position`.
- Two outlets repeating the same single report are one source in practice. The script compares publisher names and cannot see that, so read for it.

A candidate that fails stays in the file with its `reason`. Nothing under `work/` is committed.

## What the feed does not tell us

No live response has been read by this project yet. The intake is tested with invented players in the documented shape. On the first real run, confirm that `year=2027` returns the January 2027 cycle before trusting a row. If it does not, stop: every row still needs its own sources, so nothing wrong can be published by the fetch alone.
