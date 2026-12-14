import assert from "node:assert/strict";
import test from "node:test";
import { displayStandings, publishedPercentage } from "../lib/standings.ts";
import { finalsAfterCutoff, metricsCutoffDate, recordedDateLabel, sourceHref } from "../lib/source-display.ts";
import { games, verifiedRefresh } from "../lib/cfb-dataset.ts";
import { prepareCorrection } from "../lib/correction-report.ts";

test("conference display sorts percentages, preserves ties and never mutates source rows", () => {
  const rows = [{team:"Zebra",pct:"0.875"},{team:"Unknown",pct:"—"},{team:"BYU",pct:".750"},{team:"Alpha",pct:".875"},{team:"Zero",pct:"0"}];
  const before = structuredClone(rows), result = displayStandings(rows);
  assert.deepEqual(result.map(r => [r.row.team,r.place,r.tied,r.leader]), [["Alpha",1,true,true],["Zebra",1,true,true],["BYU",3,false,false],["Zero",4,false,false],["Unknown",null,false,false]]);
  assert.deepEqual(rows,before); assert.equal(result[0].row,rows[3]);
  for (const value of [null,1,"1.1","-0.5","75%","unknown"]) assert.equal(publishedPercentage(value),null);
  assert.equal(displayStandings([{team:"Unknown",pct:"—"}])[0].leader,false);
});
test("statistics cutoff accepts known civil dates and validates source weekday", () => {
  assert.equal(metricsCutoffDate("Through games Saturday, November 21, 2026"),"2026-11-21");
  assert.equal(metricsCutoffDate("2024-02-29"),"2024-02-29");
  for (const value of ["2026-02-29","Through games Sunday, November 21, 2026","November 21, 2026",null]) assert.equal(metricsCutoffDate(value),null);
});
test("later finals use Eastern game date; missing or impossible evidence remains unknown", () => {
  const games = [{status:"final",date:"2026-11-22T04:59:00Z"},{status:"final",date:"2026-11-22T05:00:00Z"},{status:"scheduled",date:"2026-11-23T12:00:00Z"}];
  assert.equal(finalsAfterCutoff(games,"2026-11-21"),1);
  assert.equal(finalsAfterCutoff(games,"missing"),null);
  for (const date of ["2026-02-30T12:00:00Z","2026-11-22T24:00:00Z","2026-11-22T05:00:00","bad"]) assert.equal(finalsAfterCutoff([{status:"final",date}],"2026-02-28"),null);
});
test("source labels distinguish civil dates from UTC checks and reject unsafe links", () => {
  assert.equal(recordedDateLabel("2026-12-14T04:00:00-08:00"),"2026-12-14 12:00 UTC");
  assert.equal(recordedDateLabel("2026-02-30T12:00:00Z"),"Not published");
  assert.equal(sourceHref("https://example.com/results?a=1&b=2"),"https://example.com/results?a=1&b=2");
  for (const value of ["javascript:alert(1)","data:text/html,x","https://user:password@example.com/","https://example.com/\nfoo"]) assert.equal(sourceHref(value),null);
});
test("correction drafts preserve Unicode and newlines without changing the recipient", () => {
  const result = prepareCorrection({record:"/games/navy-at-army",category:"Score or schedule",description:"Please check this score.\r\nQuoted text: café & 🏈",sourceUrl:"https://example.com/?a=1&b=2"});
  assert.equal(result.ok,true);
  if (!result.ok) return;
  const url = new URL(result.draft.href);
  assert.equal(url.pathname,"admin@cfbapex.com");
  assert.equal(url.searchParams.get("subject"),result.draft.subject);
  assert.equal(url.searchParams.get("body"),result.draft.body);
  assert.ok(result.draft.body.includes("\nQuoted text: café & 🏈"));
  assert.equal(url.searchParams.has("cc"),false);
});
test("invalid correction fields produce field errors and no delivery claim", () => {
  const result = prepareCorrection({record:"bad\nBcc:evil@example.com",category:"invalid",description:"short",sourceUrl:"https://secret:token@example.com"});
  assert.equal(result.ok,false);
  if (result.ok) return;
  assert.deepEqual(Object.keys(result.errors),["record","category","description","sourceUrl"]);
  assert.equal("draft" in result,false);
});

test("retained metrics count the current reviewed game history", () => {
  assert.equal(recordedDateLabel("2026-11-22T05:00Z"),"2026-11-22 05:00 UTC");
  assert.equal(recordedDateLabel("2026-11-22T00:00-05:00"),"2026-11-22 05:00 UTC");
  assert.ok(verifiedRefresh);
  assert.equal(finalsAfterCutoff(games, verifiedRefresh.metrics.through_games),80);
});
