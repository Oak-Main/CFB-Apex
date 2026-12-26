import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { coaches, coachingChanges, formerCoaches, getCoachBySlug, getDepthChart, portalEvents, teams } from "../lib/cfb-dataset.ts";
import { tickerGames } from "../lib/homepage-data.ts";
import { searchMetadataFor } from "../lib/search-metadata.ts";
import { teamCodes } from "../lib/team-codes.ts";
import { december6Ap, teamWithWeekRank } from "../lib/week14-ap.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL(`../data/cfb-2026/${path}`, import.meta.url), "utf8"));

test("every reviewed coaching change is what the site lists", () => {
  assert.equal(coaches.length, teams.length);
  assert.equal(new Set(coaches.map((coach) => coach.teamId)).size, teams.length);
  assert.equal(new Set([...coaches, ...formerCoaches].map((coach) => coach.slug)).size, coaches.length + formerCoaches.length);
  for (const change of coachingChanges) {
    const listed = coaches.find((coach) => coach.teamId === change.team_slug);
    assert.equal(listed?.name, change.current, change.team_slug);
    assert.equal(listed?.annualSalary, 0, `${change.team_slug}: no contract figure is carried to a new coach`);
    assert.ok(new Set(change.sources.map((source) => new URL(source).hostname)).size >= 2, `${change.team_slug}: two sources`);
    assert.ok(change.status === "interim" || change.hired, `${change.team_slug}: hire date`);
    if (change.left_for) {
      assert.equal(coaches.find((coach) => coach.teamId === change.left_for)?.name, change.previous, change.team_slug);
    }
  }
});

test("former coaches keep their contract page without being called current", () => {
  const norvell = getCoachBySlug("mike-norvell");
  assert.equal(norvell?.former, true);
  assert.equal(norvell?.annualSalary, 10_300_000);
  assert.equal(norvell?.successor?.name, "Glenn Schumann");
  for (const coach of formerCoaches) {
    const metadata = searchMetadataFor("coaches", coach.slug);
    assert.match(metadata?.description ?? "", /is the former /, coach.slug);
    assert.ok((metadata?.description.length ?? 0) <= 155, coach.slug);
  }
});

test("published depth charts list no departed player, and unverified projections stay withheld", () => {
  const key = (name: string) => name.normalize("NFKD").toLowerCase().replace(/\b(?:jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
  const departed = new Set([
    // The charts are the 2026 season's: a player who leaves in a later cycle played it.
    ...portalEvents.filter((event) => Number(event.cycleId) <= 2026).map((event) => `${event.fromTeamId}:${key(event.player)}`),
    ...read("nfl-draft-2026.json").picks.map((pick: { from_team_slug: string; player: string }) => `${pick.from_team_slug}:${key(pick.player)}`),
  ]);
  for (const slug of read("depth-charts-withheld.json").teams) assert.equal(getDepthChart(slug), undefined, slug);
  let published = 0;
  for (const team of teams) {
    const chart = getDepthChart(team.slug);
    if (!chart) continue;
    published += 1;
    for (const unit of chart.units) for (const position of unit.positions) for (const slot of position.depth) for (const player of slot.players) {
      if (player.name) assert.ok(!departed.has(`${team.slug}:${key(player.name)}`), `${team.slug}: ${player.name}`);
    }
  }
  assert.ok(published > 80);
});

test("postseason ticker cards use the December 6 AP ranks", () => {
  const ranks = new Map(december6Ap.rankings.map((row) => [row.team_slug, row.rank]));
  const bySlug = new Map(teams.map((team) => [team.slug, team]));
  const cards = tickerGames.filter((game) => game.href);
  assert.ok(cards.length > 10);
  for (const game of cards) for (const slug of [game.awayTeamId, game.homeTeamId]) {
    const team = bySlug.get(slug);
    if (team) assert.equal(teamWithWeekRank(team, game.week).rank, ranks.get(slug), `${game.id}: ${slug}`);
  }
});

test("every school has its own scoreboard code", () => {
  assert.deepEqual(Object.keys(teamCodes).sort(), teams.map((team) => team.slug).sort());
  assert.equal(new Set(Object.values(teamCodes)).size, teams.length);
  for (const code of Object.values(teamCodes)) assert.match(code, /^[A-Z-]{2,4}$/);
});
