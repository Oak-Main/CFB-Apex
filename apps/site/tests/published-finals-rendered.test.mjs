import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { postseason } from "../lib/watch-postseason.ts";
import { hasAnchorHref, visibleText, withoutComments } from "./html-text.mjs";

// Run the built Worker after the season, with one published final that is not
// compiled into the build yet. Once every bowl is compiled there is no case left.
const game = postseason.findLast((row) => row.round === "bowl" && !row.result);
const NOW = Date.parse("2027-01-27T12:00Z");
const config = readFileSync(new URL("../wrangler.deploy.jsonc", import.meta.url), "utf8");
const root = fileURLToPath(new URL("../dist/server", import.meta.url));
const modules = readdirSync(root, { recursive: true })
  .filter((path) => /\.m?js$/.test(path))
  .map((path) => ({ type: "ESModule", path: join(root, path) }));
const module = (name, contents) => ({ type: "ESModule", path: join(root, name), contents });
let upstream = () => new Response("unavailable", { status: 503 });
const start = () => {
  const runtime = new Miniflare(convertV4MiniflareOptions({
    modulesRoot: root,
    modules: [
      module("fixed-clock-entry.js", 'import "./fixed-clock.js"; export * from "./index.js"; export { default } from "./index.js";'),
      module("fixed-clock.js", `Date.now = () => ${NOW};`),
      ...modules,
    ],
    compatibilityDate: config.match(/"compatibility_date":\s*"([\d-]+)"/)[1],
    compatibilityFlags: JSON.parse(config.match(/"compatibility_flags":\s*(\[[^\]]*\])/)[1]),
    outboundService: (request) => request.url.startsWith("https://raw.githubusercontent.com/Oak-Main/CFB-Apex/main/")
      ? upstream() : new Response("blocked", { status: 503 }),
    serviceBindings: { ASSETS: () => new Response("Not found", { status: 404 }) },
  }));
  after(() => runtime.dispose());
  return async (path) => {
    const response = await runtime.dispatchFetch("http://localhost" + path, {
      headers: { accept: "text/html", "x-forwarded-host": "cfbapex.com", "x-forwarded-proto": "https" },
    });
    assert.equal(response.status, 200, path);
    return withoutComments(await response.text());
  };
};

test("a published final reaches the ticker, board and page date without a release", { skip: !game }, async () => {
  const [away, home] = game.players.split(/ vs | at /);
  const line = `Final · ${home} 38, ${away} 31 (2OT)`;
  upstream = () => new Response(JSON.stringify({
    schema: "cfb-apex-postseason-finals/v1",
    updatedOn: "2027-01-26",
    finals: {
      [game.id]: {
        score: { [game.slugs[0]]: 31, [game.slugs[1]]: 38 }, overtime: "2OT",
        sources: ["https://www.espn.com/final", "https://apnews.com/final"],
      },
    },
  }));
  const get = start();
  const watch = await get("/watch");
  assert.ok(visibleText(watch).includes(line));
  assert.ok(watch.includes('href="https://www.espn.com/final"'));
  assert.match(visibleText(watch), /Last updated: 2027-01-26/);
  assert.match(watch, /"dateModified":"2027-01-26"/);
  assert.ok(visibleText(await get("/scores")).includes(line));
  const rail = (await get("/")).match(/<section class="apex-ticker-rail"[\s\S]*?<\/section>/)[0];
  assert.match(rail, new RegExp(`href="/watch#${game.id}"`));
  assert.match(rail, /final · 2OT, 31 to 38/);
  assert.ok(!visibleText(await get("/teams/" + game.slugs[0])).includes("Game listing"));
});

test("a failed or malformed file leaves the released finals in place", { skip: !game }, async () => {
  const responses = [
    () => new Response("missing", { status: 404 }),
    () => new Response("{broken"),
  ];
  for (const response of responses) {
    upstream = response;
    const watch = visibleText(await start()("/watch"));
    assert.match(watch, /Final · App State 45, Middle Tennessee 10/);
    assert.ok(watch.includes(game.players));
  }
});

test("a published Rose Bowl final retires temporary event notices and restores the resident-team ticket panel", async () => {
  const rose = postseason.find((row) => row.id === "rose-bowl");
  assert.ok(rose, "Rose Bowl must remain in the postseason schedule");
  if (!rose.result) {
    assert.equal(rose.slugs.length, 2);
    upstream = () => new Response(JSON.stringify({
      schema: "cfb-apex-postseason-finals/v1",
      updatedOn: "2027-01-26",
      finals: {
        [rose.id]: {
          score: { [rose.slugs[0]]: 31, [rose.slugs[1]]: 38 },
          sources: ["https://www.espn.com/final", "https://apnews.com/final"],
        },
      },
    }));
  }
  const html = await start()("/stadiums/ucla");
  const content = visibleText(html);
  assert.match(content, /Rose Bowl.*Final/);
  assert.match(content, /A Line to Memorial Park Station/);
  assert.match(content, /Parsons Parking Lot B/);
  assert.match(content, /TicketNetwork/);
  assert.match(content, /TicketSmarter/);
  const roseTicketUrl = "https://rosebowlgame.com/sports/2026/11/20/tickets-vip-packages";
  assert.ok(!hasAnchorHref(html, roseTicketUrl));
  assert.ok(!hasAnchorHref(await start()("/playoff-bracket"), roseTicketUrl));
  assert.match(html, /metro\.net\/destinations\/rose-bowl/);
  assert.doesNotMatch(content, /11 AM PT and ends 90 minutes after the game|December 31 at 10 PM PT to January 1 at 2 PM PT|December 31 from 4 AM PT until January 1 at 3 AM PT/);
  assert.doesNotMatch(html, /foothilltransit\.org\/articles\/rose-bowl-shuttle-service|tournamentofroses\.com\/event\/rose-parade|thesource\.metro\.net\/ride-metro-for-free/);
});
