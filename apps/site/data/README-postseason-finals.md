# Postseason finals file

`postseason-finals.json` publishes bowl and playoff finals without a release. The live Worker rereads it from `main` every two minutes, and GitHub's own cache can add about five more.

**Merging a change to this file publishes it.** Review each row as you would a page edit.

## Add a final

1. Confirm the game is over and the score matches on two independent sites.
2. Add a row keyed by the event id in `lib/watch-postseason.ts`, with one score per team slug, and set `updatedOn` to today's Pacific date.
3. Run `node --test tools/release/tests/postseason-finals.test.mjs` from the repository root. The required `release-validation` check runs it too.
4. Merge after the check passes, then read the row on `/watch`.
5. Approve the "Publish Markdown mirrors" run so `/playoff-bracket.md` gets the result too. Verify its exact 13-key backup, input receipts and live comparison; a changed finals file or live release fails closed. Do not start an independent mirror write while the approved publisher runs.

```json
{
  "schema": "cfb-apex-postseason-finals/v1",
  "updatedOn": "2026-12-23",
  "finals": {
    "example-bowl": {
      "score": { "first-team-slug": 20, "second-team-slug": 31 },
      "overtime": "2OT",
      "sources": ["https://first-site.example/final", "https://second-site.example/final"]
    }
  }
}
```

`overtime` is optional (`OT`, `2OT` and so on). The first source is the link readers see. Team names and playoff paths come from the schedule, so a quarterfinal winner moves into its semifinal by itself.

## Undo

Revert the change. The site drops the row at its next read. A final compiled into a release cannot be removed or changed from this file; that needs a release.

## If the file cannot be read

The site keeps its last good copy. A Worker instance with no copy yet shows only the finals compiled into the release.
