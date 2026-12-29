import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { parse } from "parse5";
import { currentPortalCycle } from "../lib/cfb-dataset.ts";
import { portalLastVerifiedChange } from "../lib/portal-view.ts";
import { postseason } from "../lib/watch-postseason.ts";
import { hasAnchorHref, visibleText, withoutComments } from "./html-text.mjs";

// vinext 1.2 emits a native `cloudflare:workers` import that Node cannot load.
// Run the built Worker in workerd, with the Miniflare version Wrangler pins,
// instead of stubbing that production runtime API.
const config = readFileSync(new URL("../wrangler.deploy.jsonc", import.meta.url), "utf8");
const compatibilityDate = config.match(/"compatibility_date":\s*"([\d-]+)"/)[1];
const compatibilityFlags = JSON.parse(config.match(/"compatibility_flags":\s*(\[[^\]]*\])/)[1]);
const modulesRoot = fileURLToPath(new URL("../dist/server", import.meta.url));
const scripts = readdirSync(modulesRoot, { recursive: true }).filter((path) => /\.m?js$/.test(path) && path !== "index.js");
const runtime = new Miniflare(convertV4MiniflareOptions({
  modulesRoot,
  modules: ["index.js", ...scripts].map((path) => ({ type: "ESModule", path: join(modulesRoot, path) })),
  compatibilityDate,
  compatibilityFlags,
  // Rendered routes must not depend on a live provider: every outbound
  // request gets a deterministic upstream failure.
  outboundService: () => new Response("Outbound requests are disabled in rendered tests", { status: 503 }),
  serviceBindings: { ASSETS: () => new Response("Not found", { status: 404 }) },
}));
after(() => runtime.dispose());
// Miniflare's loopback transport sets Host to 127.0.0.1:<port>, which the root
// layout would use as metadataBase. Send the host cfbapex.com requests carry;
// the earlier in-process harness sent no Host and so fell back to it as well.
const worker = {
  fetch(request) {
    const forwarded = new Request(request, { redirect: "manual" });
    forwarded.headers.set("x-forwarded-host", "cfbapex.com");
    forwarded.headers.set("x-forwarded-proto", "https");
    return runtime.dispatchFetch(request.url, forwarded);
  },
};

async function fetchRoute(path, init) {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html", ...(init?.headers ?? {}) },
      ...init,
    }),
  );
}

test("2026 CFP qualification uses the current official rules on the home and conferences pages", async () => {
  const rules = 'href="https://collegefootballplayoff.com/sports/2024/5/29/12-team-format"';
  for (const path of ["/", "/conferences"]) {
    const res = await fetchRoute(path);
    assert.equal(res.status, 200);
    const html = await res.text();
    const text = visibleText(html);
    assert.match(text, /ACC, Big Ten, Big 12 and SEC champions/);
    assert.match(text, /highest-ranked team from the American, Conference USA, MAC, Mountain West, Pac-12 or Sun Belt/);
    assert.match(text, /six if Notre Dame earns an automatic bid by ranking in the Selection Day top 12/);
    assert.doesNotMatch(text, /five highest-ranked conference champions/i);
    assert.ok(html.includes(rules));
  }
});

test("Maryland's transit card links to the official bike-share map", async () => {
  const map = 'href="https://capitalbikeshare.com/map"';
  const maryland = await fetchRoute("/stadiums/maryland");
  assert.equal(maryland.status, 200);
  const marylandHtml = await maryland.text();
  assert.ok(marylandHtml.includes(map));
  assert.match(
    visibleText(marylandHtml),
    /Transit & shuttle WMATA Green Line to College Park and campus Shuttle-UM are the primary transit options\. Search for College Park on the official bike-share map to check bikes and open docks\./,
  );

  const alabama = await fetchRoute("/stadiums/alabama");
  assert.equal(alabama.status, 200);
  assert.ok(!(await alabama.text()).includes(map));
});

test("championship watch and GameDay use the reviewed campuses and neutral sites", async () => {
  const watch = visibleText(await (await fetchRoute("/watch?week=14")).text());
  assert.match(watch, /6:00 PM PT Mountain West Football Championship North Dakota State AT New Mexico University Stadium · Albuquerque, NM/);
  assert.match(watch, /5:00 PM PT Big Ten Football Championship UCLA VS Indiana Lucas Oil Stadium · Indianapolis, IN/);
  const bigTenPath = "/games/2026-12-05-ucla-at-indiana";
  const bigTen = await fetchRoute(bigTenPath);
  assert.equal(bigTen.status, 200);
  const bigTenHtml = await bigTen.text();
  assert.ok(bigTenHtml.includes(`rel="canonical" href="https://cfbapex.com${bigTenPath}"`));
  const retired = await fetchRoute("/games/2026-12-05-indiana-at-ucla?ref=share");
  assert.equal(retired.status, 301);
  assert.equal(retired.headers.get("location"), `http://localhost${bigTenPath}?ref=share`);
  assert.match(visibleText(bigTenHtml), /Neutral site/i);
  assert.doesNotMatch(watch, /TBA (?:VS|AT) TBA/);
  assert.match(watch, /Schedule checked December 3, 2026/);
  const archive = visibleText(await (await fetchRoute("/watch?week=13")).text());
  assert.match(archive, /Schedule checked November 23, 2026/);
  assert.doesNotMatch(archive, /Schedule checked December 3, 2026/);
  const gameDay = await fetchRoute("/gameday?week=14");
  assert.equal(gameDay.status, 200);
  const gameDayHtml = await gameDay.text();
  const command = visibleText(gameDayHtml);
  assert.match(command, /Game of the Week SEC Championship final Texas vs\. Georgia/i);
  const cards = [...gameDayHtml.matchAll(/<article class="gd-game">[\s\S]*?<\/article>/g)].map(([card]) => card);
  const finals = {
    "2026-12-05-texas-at-georgia": "FINAL · 17–34 ABC · Mercedes-Benz Stadium Final",
    "2026-12-05-ucla-at-indiana": "FINAL · 21–31 FOX · Lucas Oil Stadium Final",
    "2026-12-05-north-texas-at-utsa": "FINAL · 38–39 ABC · Alamodome Final/OT",
  };
  for (const [id, result] of Object.entries(finals)) {
    const card = cards.find((html) => html.includes(`href="/games/${id}"`));
    assert.ok(card, id + ": missing GameDay card");
    assert.ok(visibleText(card).includes(result), id + ": incorrect score or status");
  }
  assert.doesNotMatch(command, /Kickoff passed; result not yet verified/);
  assert.match(command, /AP Top 25 · Nov 29, 2026/);
  assert.match(visibleText(await (await fetchRoute("/gameday?week=15")).text()), /AP Top 25 · Dec 6, 2026/);
  assert.match(command, /Saturday, Dec 5 1:00 PM PT \/ 4:00 PM ET Watch ABC Neutral site Mercedes-Benz Stadium · Atlanta, GA View game details/);
  assert.match(gameDayHtml, /class="gd-primary" href="\/games\/2026-12-05-texas-at-georgia"/);
  assert.match(gameDayHtml, /href="#gd-timeline"/);
  assert.match(gameDayHtml, /href="#gd-finder"/);
  assert.doesNotMatch(command, /Texas at Georgia/);
});

test("postseason leads the TV and score pages and retains weekly archives", async () => {
  for (const route of ["/watch", "/scores"]) {
    const response=await fetchRoute(route);
    assert.equal(response.status,200);
    const html=withoutComments(await response.text());
    assert.ok(html.indexOf('id="postseason"') < html.indexOf(route==="/watch"?'id="tv-board"':'id="regular-scores"'));
    assert.equal((html.match(/class="ps-row"/g)??[]).length,44);
    const text=visibleText(html);
    for (const id of [51, 52, 53, 54, 56]) assert.ok(html.includes('href="https://collegefootballplayoff.com/game-center/'+id+'"'));
    for (const value of ["Final · UConn 42, Florida Atlantic 17","Final · Alabama 37, Cincinnati 27","Tulsa 29, Kennesaw State 23",
      "North Texas 44, Buffalo 35","Dec 15","5:30 PM ET / 2:30 PM PT","9:00 PM ET / 6:00 PM PT",
      "Utah vs Miami","Final · Miami 35, Texas Tech 33 (2OT)","Georgia vs BYU","Final · BYU 31, Indiana 21","Final · Iowa 25, Tennessee 24","Notre Dame vs Iowa",
      "Final · Texas 44, Boise State 18","Wake Forest vs Texas","Poinsettia Bowl","Holiday Bowl","TNT, TBS, truTV, HBO Max"]) assert.ok(text.includes(value),value);
    assert.doesNotMatch(text,/Cotton, Peach or Rose|Other bowls are not on it yet/);
    if(route==="/watch")assert.match(html, /<title>2026–27 College Football Bowl &amp; CFP TV Schedule/);
  }
  const tv=withoutComments(await (await fetchRoute("/watch?week=15")).text());
  assert.ok(tv.indexOf('id="tv-board"') < tv.indexOf('id="postseason"'));
  const explicit=await (await fetchRoute("/scores?week=15")).text();
  assert.doesNotMatch(explicit,/class="ps-row"/);
});

test("the default TV header leads with the next game and the predictor recognizes the confirmed field", async () => {
  const guide=withoutComments(await (await fetchRoute("/watch")).text());
  const header=guide.match(/<header class="watch-hero">([\s\S]*?)<\/header>/)?.[1];
  assert.ok(header?.includes('aria-label="Postseason television"'));
  assert.equal(guide.match(/aria-label="Postseason television"/g)?.length,1);
  assert.doesNotMatch(header,/designations across/);
  const archive=withoutComments(await (await fetchRoute("/watch?week=15")).text());
  assert.match(archive, /designations across/);
  const predictor=withoutComments(await (await fetchRoute("/playoff-predictor")).text());
  assert.match(predictor,/field was announced December 6, 2026/);
  assert.match(predictor,/href="\/playoff-bracket">View the confirmed bracket/);
  assert.doesNotMatch(predictor,/No official CFP rankings have been released/);
});

test("official host, availability and venue links cover this postseason",async()=>{
  for(const [slug,expected] of [["texas","ShopBack Gate"],["miami-fl","HRS Express"],["byu","no-bag policy"],["tennessee","9 a.m. ET"],["san-diego-state","Poinsettia Bowl"]]){
    const html=await (await fetchRoute("/stadiums/"+slug)).text();
    assert.ok(html.includes('id="cfp-host-entry"') && visibleText(html).includes(expected),slug);
  }
  for(const [slug,expected] of [["texas","Official capacity · 100,119"],["tennessee","Official capacity · 101,915"],["miami-fl","small bags or fanny packs up to 4.5 × 6.5 inches"]]){
    const text=visibleText(await (await fetchRoute("/stadiums/"+slug)).text());
    assert.ok(text.includes(expected),`${slug}: ${expected}`);
  }
  const rose=await (await fetchRoute("/stadiums/ucla")).text();
  const roseText=visibleText(rose);
  assert.match(roseText,/A Line to Memorial Park Station/);
  assert.match(roseText,/Parsons Parking Lot B/);
  assert.doesNotMatch(roseText,/Metro J Line/);
  const hasRoseFinal=Boolean(postseason.find((game)=>game.id==="rose-bowl")?.result);
  assert.equal(roseText.includes("TicketNetwork"),hasRoseFinal,"generic resident-team ticket searches are hidden during the pending Rose Bowl");
  assert.equal(roseText.includes("TicketSmarter"),hasRoseFinal);
  const roseTicketUrl="https://rosebowlgame.com/sports/2026/11/20/tickets-vip-packages";
  assert.equal(hasAnchorHref(rose, roseTicketUrl),!hasRoseFinal,"official Rose Bowl ticket options belong to the pending playoff matchup");
  const roseBracketHtml=await (await fetchRoute("/playoff-bracket")).text();
  assert.equal(hasAnchorHref(roseBracketHtml, roseTicketUrl),!hasRoseFinal,"the bracket article carries the same official source for Markdown mirrors");
  assert.equal(rose.includes("foothilltransit.org/articles/rose-bowl-shuttle-service"),!hasRoseFinal);
  if(!hasRoseFinal){
    const event=rose.match(/<aside[^>]*aria-label="Postseason games at this venue"[\s\S]*?<\/aside>/)?.[0]??"";
    assert.ok(hasAnchorHref(event, roseTicketUrl) && visibleText(event).includes("fan-to-fan resale and hospitality packages"));
    assert.match(event,/<a class="ps-ticket-link"/);
    assert.match(roseBracketHtml,/<a class="ps-ticket-link"/);
    assert.match(visibleText(event),/Checked Dec 29, 2026/);
    assert.match(visibleText(roseBracketHtml),/fan-to-fan resale and hospitality packages\. Availability and terms depend on the provider\. Checked Dec 29, 2026/);
    assert.match(roseText,/11 AM PT and ends 90 minutes after the game/);
    assert.match(roseText,/December 31 at 10 PM PT to January 1 at 2 PM PT/);
    assert.match(roseText,/December 31 from 4 AM PT until January 1 at 3 AM PT/);
    assert.match(rose,/tournamentofroses\.com\/event\/rose-parade/);
    assert.match(rose,/thesource\.metro\.net\/ride-metro-for-free/);
  }
  const snapdragon=await (await fetchRoute("/stadiums/san-diego-state")).text();
  assert.ok(!hasAnchorHref(snapdragon, roseTicketUrl),"the Rose Bowl link does not appear at unrelated venues");
  assert.match(visibleText(snapdragon),/TicketNetwork/);
  assert.equal(snapdragon.includes("sdmts.com/rider-info/events/sdccu-poinsettia-bowl"),!postseason.find((game)=>game.id==="poinsettia-bowl").result,"trolley notice shows until the final");
  assert.equal(snapdragon.includes("sdmts.com/rider-info/events/onion-holiday-bowl"),!postseason.find((game)=>game.id==="holiday-bowl").result,"Holiday Bowl transit notice shows until the final");
  assert.doesNotMatch(await (await fetchRoute("/stadiums/miami-fl")).text(), /sdmts\.com\/rider-info\/events\/onion-holiday-bowl/);
  const miami=visibleText(await (await fetchRoute("/stadiums/miami-fl")).text());
  assert.ok(miami.includes("Not published") && !miami.includes("Official capacity ·"));
  assert.ok(miami.includes("Orange Bowl") && miami.includes("Thu, Jan 14"),"miami-fl lists the Orange Bowl semifinal");
  for(const [slug,game,day] of [["state-farm-stadium","Fiesta Bowl","Wed, Dec 30"],["att-stadium","Cotton Bowl","Fri, Jan 1"],["mercedes-benz-stadium","Peach Bowl","Fri, Jan 1"],["ucla","Rose Bowl","Fri, Jan 1"]]){
    const html=await (await fetchRoute("/stadiums/"+slug)).text();
    const text=visibleText(html);
    assert.ok(html.includes('id="cfp-host-entry"'),`${slug}: host anchor`);
    assert.ok(text.includes(game) && text.includes(day),`${slug}: ${game} on ${day}`);
    assert.ok(html.includes('href="/watch#'),`${slug}: watch link`);
  }
  const superdome=visibleText(await (await fetchRoute("/stadiums/caesars-superdome")).text());
  assert.ok(superdome.includes("Sugar Bowl") && superdome.includes("Fri, Jan 15"),"superdome lists the Sugar Bowl semifinal");
  assert.ok(superdome.includes("New Orleans Bowl") && superdome.includes("Wed, Dec 23"),"superdome lists the New Orleans Bowl");
  assert.ok(superdome.includes("Official capacity · In excess of 73,000"),"superdome capacity");
  for(const [slug,expected] of [["state-farm-stadium","Official capacity · 63,400 fixed, expandable to over 73,000"],["state-farm-stadium","Bag size limit · 12 × 6 × 12 inches"],["state-farm-stadium","Small bag limit · 4.5 × 6.5 inches"],["att-stadium","Bag size limit · 12 × 6 × 12 inches"],["mercedes-benz-stadium","Small bag limit · 4.5 × 6.5 inches"],["ucla","Official capacity · 90,888"],["caesars-superdome","Small bag limit · 4.5 × 6.5 inches"]]){
    const text=visibleText(await (await fetchRoute("/stadiums/"+slug)).text());
    assert.ok(text.includes(expected),`${slug}: ${expected}`);
  }
  for(const slug of ["att-stadium","mercedes-benz-stadium"]){
    const text=visibleText(await (await fetchRoute("/stadiums/"+slug)).text());
    assert.ok(!text.includes("Official capacity ·"),`${slug}: capacity unpublished`);
    assert.ok(!text.includes("Gates open ·"),`${slug}: gates unpublished`);
  }
  const fiestaGates=visibleText(await (await fetchRoute("/stadiums/state-farm-stadium")).text());
  assert.ok(fiestaGates.includes("Gates open · Main gates open 2 hours before kickoff"),"fiesta gates");
  const allegiantHtml=await (await fetchRoute("/stadiums/allegiant-stadium")).text();
  const allegiant=visibleText(allegiantHtml);
  assert.ok(allegiant.includes("CFP championship") && allegiant.includes("Mon, Jan 25"),"allegiant lists the championship");
  assert.ok(allegiant.includes("Las Vegas Bowl") && allegiant.includes("Thu, Dec 31"),"allegiant lists the Las Vegas Bowl");
  assert.ok(allegiant.includes("Official capacity · 65,000"),"allegiant capacity");
  assert.ok(allegiant.includes("Small bag limit · 4.5 × 6.5 × 2 inches"),"allegiant clutch");
  assert.ok(allegiant.includes("Gates open · Doors open 3 hours before kickoff"),"allegiant gates");
  assert.ok(allegiantHtml.includes('id="cfp-host-entry"'),"allegiant host anchor");
  assert.ok(allegiantHtml.includes('href="/watch#cfp-championship"'),"allegiant championship watch link");

  const everbankHtml=await (await fetchRoute("/stadiums/everbank-stadium")).text();
  const everbank=visibleText(everbankHtml);
  assert.ok(everbank.includes("Gator Bowl") && everbank.includes("Wed, Dec 30"),"everbank lists the Gator Bowl");
  assert.ok(everbank.includes("Official capacity · 42,465"),"everbank reduced capacity");
  assert.ok(everbank.includes("Gates open · 2 hours before kickoff"),"everbank gates");
  assert.ok(everbank.includes("Small bag limit · 4.5 × 6.5 inches"),"everbank clutch");

  const rjHtml=await (await fetchRoute("/stadiums/south-florida")).text();
  const rj=visibleText(rjHtml);
  assert.ok(rj.includes("Gasparilla Bowl") && rj.includes("ReliaQuest Bowl"),"raymond james lists both bowls");
  assert.ok(rj.includes("Fri, Dec 18 · Final · Alabama 37, Cincinnati 27"),"raymond james shows the finished bowl's score");
  assert.ok(rj.includes("Thu, Dec 31 · 12:00 PM ET"),"raymond james keeps the next bowl's kickoff");
  assert.ok(rj.includes("Small bag limit · 4.5 × 6.5 inches"),"raymond james clutch");
  assert.ok(!rj.includes("Clear bag limit"),"raymond james has no clear-bag size (no-bag venue)");

  const cramtonHtml=await (await fetchRoute("/stadiums/cramton-bowl")).text();
  const cramton=visibleText(cramtonHtml);
  assert.ok(cramton.includes("Salute to Veterans Bowl") && cramton.includes("Final"),"cramton lists the completed bowl");
  assert.ok(cramton.includes("Tulsa 29, Kennesaw State 23"),"cramton lists the result");

  const fordHtml=await (await fetchRoute("/stadiums/ford-center")).text();
  const ford=visibleText(fordHtml);
  assert.ok(ford.includes("Frisco Bowl") && ford.includes("Wed, Dec 23"),"ford center lists the Frisco Bowl");
  assert.ok(ford.includes("Frisco Football Classic") && ford.includes("Final"),"ford center lists the completed classic");
  assert.ok(ford.includes("Official capacity · 12,000"),"ford center capacity");

  const yankeeHtml=await (await fetchRoute("/stadiums/yankee-stadium")).text();
  const yankee=visibleText(yankeeHtml);
  assert.ok(yankee.includes("Pinstripe Bowl") && yankee.includes("Sat, Dec 26"),"yankee lists the pinstripe bowl");
  assert.ok(!yankee.includes("Clear bag limit"),"yankee has no clear-bag size");

  const loubrielHtml=await (await fetchRoute("/stadiums/juan-ramon-loubriel")).text();
  const loubriel=visibleText(loubrielHtml);
  assert.ok(loubriel.includes("Puerto Rico Bowl") && loubriel.includes("Tue, Dec 22"),"loubriel lists the bowl");
  assert.ok(!loubriel.includes("Bag policy ·"),"loubriel publishes no bag policy");
  const watchHtml=await (await fetchRoute("/watch")).text();
  for(const [id,slug] of [["fiesta-bowl","state-farm-stadium"],["cotton-bowl","att-stadium"],["peach-bowl","mercedes-benz-stadium"],["rose-bowl","ucla"],["orange-bowl","miami-fl"],["sugar-bowl","caesars-superdome"],["new-orleans-bowl","caesars-superdome"],["las-vegas-bowl","allegiant-stadium"],["cfp-championship","allegiant-stadium"],["gasparilla-bowl","south-florida"],["reliaquest-bowl","south-florida"],["armed-forces-bowl","tcu"],["music-city-bowl","nissan-stadium"],["texas-bowl","reliant-stadium"],["gator-bowl","everbank-stadium"],["dukes-mayo-bowl","bank-of-america-stadium"],["famous-idaho-potato-bowl","boise-state"],["myrtle-beach-bowl","coastal-carolina"],["new-mexico-bowl","new-mexico"],["68-ventures-bowl","south-alabama"],["military-bowl","navy"],["first-responder-bowl","smu"],["arizona-bowl","arizona"],["alamo-bowl","utsa"],["pop-tarts-bowl","camping-world-stadium"],["citrus-bowl","camping-world-stadium"],["boca-raton-bowl","florida-atlantic"],["cure-bowl","ucf"],["independence-bowl","independence-stadium"],["frisco-bowl","ford-center"],["hawaii-bowl","hawaii"],["pinstripe-bowl","yankee-stadium"],["fenway-bowl","fenway-park"],["cactus-bowl","arizona-state"],["birmingham-bowl","uab"],["sun-bowl","utep"],["liberty-bowl","memphis"],["puerto-rico-bowl","juan-ramon-loubriel"]]){
    assert.ok(watchHtml.includes(`/stadiums/${slug}#cfp-host-entry`),`watch ${id} venue link`);
  }
  const neyland=visibleText(await(await fetchRoute("/stadiums/tennessee")).text());
  for(const value of ["Route 11", "5 a.m. PT", "6 a.m. PT", "$10 round trip", "$30 cashless park-and-ride"]) assert.ok(neyland.includes(value),value);
  assert.doesNotMatch(neyland,/Knoxville Trolley/);
  const portal=visibleText(await(await fetchRoute("/transfer-portal")).text());
  assert.match(portal,/January 4–13, 2027/);
  assert.match(portal,/December 18 UTEP football decision/);
  const injuries=visibleText(await(await fetchRoute("/injuries")).text());
  assert.match(injuries,/90 minutes/);
  assert.match(injuries,/6:30 PM ET \/ 3:30 PM PT/);
  const bracket=visibleText(await(await fetchRoute("/playoff-bracket")).text());
  assert.match(bracket,/16 campus games/);
  assert.match(bracket,/Peach Bowl · Georgia vs BYU/);
  assert.match(bracket,/Final · BYU 31, Indiana 21/);
  assert.match(bracket,/Final · Iowa 25, Tennessee 24/);
  assert.match(bracket,/Cotton Bowl · Notre Dame vs Iowa/);
  assert.match(bracket,/Final · Texas 44, Boise State 18/);
  assert.match(bracket,/Rose Bowl · Wake Forest vs Texas/);
  assert.match(bracket,/Final · Miami 35, Texas Tech 33 \(2OT\)/);
  assert.match(bracket,/Fiesta Bowl · Utah vs Miami/);
});

test("past guide schema carries sourced end times and no expired offers",async()=>{
  for (const [id,expected] of [["2026-12-12-celebration-bowl","15:58:00-05:00"],["2026-12-12-navy-at-army","18:20:00-05:00"]]){
    const html=await(await fetchRoute("/games/"+id)).text();
    const row=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(x=>JSON.parse(x[1])).find(x=>x["@type"]==="SportsEvent");
    assert.ok(row.endDate.endsWith(expected) && Date.parse(row.endDate)>Date.parse(row.startDate));
    assert.deepEqual(row.performer,row.competitor);
    assert.ok(row.organizer.length && row.eventStatus);
    assert.equal(row.eventAttendanceMode, "https://schema.org/OfflineEventAttendanceMode");
    assert.match(row.location.address.postalCode, /^\d{5}$/);
    assert.ok(visibleText(html).includes(row.location.address.streetAddress));
    assert.equal(row.offers,undefined);
  }
});

test("sitemap serves unique canonical stadium and portal URLs as XML", async () => {
  const response = await fetchRoute("/sitemap.xml");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /xml/);
  const xml = await response.text();
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(xml, /<\/urlset>\s*$/);
  const links = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]));
  assert.equal(links.length, new Set(links.map((link) => link.href)).size);
  assert.ok(links.every((link) => link.origin === "https://cfbapex.com"));
  const paths = new Set(links.map((link) => link.pathname));
  for (const path of [
    "/stadiums/cincinnati", "/stadiums/northwestern", "/stadiums/kentucky", "/transfer-portal/auburn", "/players/javonnie-gibson",
  ]) {
    assert.ok(paths.has(path), path);
  }
  assert.equal(paths.has("/search"), false);
  assert.equal(paths.has("/transfer-portal/2026"), true, "the 2026 cycle keeps its own address");
  assert.equal(paths.has("/transfer-portal/2027"), false, "/transfer-portal/2027 is the tracker, which redirects");
  // A request timestamp says nothing about when a page changed, so no page
  // carries one. The portal pages alone carry lastmod, dated to the newest
  // verification in their own records (data/cfb-2026/portal): the newest record
  // or check of the NCAA table for the current board, the compilation date for
  // the 2026 archive, and the program's own newest record for its ledger.
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
  assert.equal(entries.length, links.length);
  const PORTAL_LOC = "<loc>https://cfbapex.com/transfer-portal";
  const isPortal = (entry) => entry.includes(`${PORTAL_LOC}<`) || entry.includes(`${PORTAL_LOC}/`);
  const lastmod = (entry) => entry.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1] ?? null;
  assert.ok(entries.filter((entry) => !isPortal(entry)).every((entry) => lastmod(entry) === null));
  const portalEntries = entries.filter(isPortal);
  assert.ok(portalEntries.length > 100);
  assert.ok(portalEntries.every((entry) => /^\d{4}-\d{2}-\d{2}$/.test(lastmod(entry) ?? "")));
  assert.equal(lastmod(entries.find((entry) => entry.includes(`${PORTAL_LOC}<`)) ?? ""), currentPortalCycle.lastVerifiedChange);
  assert.equal(lastmod(entries.find((entry) => entry.includes(`${PORTAL_LOC}/2026<`)) ?? ""), "2026-12-25");
  assert.equal(lastmod(entries.find((entry) => entry.includes(`${PORTAL_LOC}/auburn<`)) ?? ""), portalLastVerifiedChange("auburn"));
});

test("stadium answers precede the hero and omit fields without a reviewed entry", async () => {
  const northwestern = await (await fetchRoute("/stadiums/northwestern")).text();
  const answer = northwestern.match(/<aside[^>]+aria-label="Stadium entry"[\s\S]+?<\/aside>/)?.[0];
  assert.ok(answer && northwestern.indexOf(answer) < northwestern.indexOf('class="lt-stadium-hero"'));
  assert.match(visibleText(answer), /It can be opaque\. Bag size limit · 12 × 12 × 6 inches/);
  assert.match(answer, /\/getting-in#prohibited-items/);
  assert.doesNotMatch(answer, /Gates open/);

  const byu = await (await fetchRoute("/stadiums/byu")).text();
  const byuAnswer = byu.match(/<aside[^>]+aria-label="Stadium entry"[\s\S]+?<\/aside>/)?.[0];
  assert.ok(byuAnswer);
  assert.match(visibleText(byuAnswer), /no-bag policy/);
  assert.match(visibleText(byuAnswer), /gates open 120 minutes before the published start time/i);
  assert.match(visibleText(byuAnswer), /Small bag limit · 5 × 8 × 1 inches/);
  assert.match(visibleText(byuAnswer), /Official capacity · 62,073/);
  assert.doesNotMatch(byuAnswer, /Bag size limit/);

  const cincinnati = await (await fetchRoute("/stadiums/cincinnati")).text();
  assert.doesNotMatch(cincinnati, /<aside[^>]+aria-label="Stadium entry"/);
  assert.match(cincinnati, /<meta name="description" content="Nippert Stadium in Cincinnati, OH\. Find stadium capacity, parking and transit/);

  // IMP-11 read Hard Rock Stadium's own policy and A-Z pages on 2026-12-19, so Miami now has a reviewed entry.
  const miami = await (await fetchRoute("/stadiums/miami-fl")).text();
  const miamiAnswer = miami.match(/<aside[^>]+aria-label="Stadium entry"[\s\S]+?<\/aside>/)?.[0];
  assert.ok(miamiAnswer);
  assert.match(miamiAnswer, /https:\/\/www\.hardrockstadium\.com\/stadium-policy\//);
  assert.match(visibleText(miamiAnswer), /12 × 6 × 12 inches/);
  assert.match(visibleText(miamiAnswer), /90 minutes prior to kickoff for University of Miami games/);
});

test("playoff venue guides use current transit instructions and a day-neutral heading", async () => {
  const byu = await (await fetchRoute("/stadiums/byu")).text();
  assert.match(visibleText(byu), /Orem Central for BYU and north Provo/);
  assert.match(visibleText(byu), /Provo Central remains served/);
  assert.match(byu, /rideuta\.com\/Current-Projects\/Detours-and-Disruptions\/Provo-Central-Station-Area-Bus-Disruptions/);
  assert.match(visibleText(byu), /PLAN YOUR GAMEDAY/);
  assert.doesNotMatch(visibleText(byu), /PLAN YOUR SATURDAY/);

  const tennessee = await (await fetchRoute("/stadiums/tennessee")).text();
  assert.match(visibleText(tennessee), /Route 11/);
  assert.match(visibleText(tennessee), /separate cashless football shuttles/);
  assert.match(tennessee, /katbus\.com\/knoxville-area-transit-kat-announces-service-options/);
  assert.doesNotMatch(visibleText(tennessee), /Knoxville Trolley/);
});

test("site identity describes the publisher and website with supported structured data", async () => {
  for (const path of ["/", "/playoff-predictor", "/games/2026-12-12-celebration-bowl"]) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((match) => JSON.parse(match[1]));
    const identity = data.find((record) => record["@graph"]);
    assert.equal(identity?.["@context"], "https://schema.org", path);
    assert.deepEqual(identity["@graph"].map((record) => record["@type"]), ["Organization", "WebSite"], path);
    const [publisher, webSite] = identity["@graph"];
    assert.equal(webSite.publisher["@id"], publisher["@id"], path);
  }
});

test("team, stadium, coach and program ledger pages link to one another", async () => {
  const teamPath = "/teams/indiana";
  const detailPaths = ["/stadiums/indiana", "/coaches/curt-cignetti", "/transfer-portal/indiana"];
  const team = await (await fetchRoute(teamPath)).text();
  const directory = await (await fetchRoute("/stadiums")).text();
  assert.ok(directory.includes(`href="${detailPaths[0]}"`));
  for (const path of detailPaths) {
    assert.ok(team.includes(`href="${path}"`), path);
    const response = await fetchRoute(path);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(`href="${teamPath}"`), path);
  }
});

test("details emit a valid breadcrumb trail ending in the canonical URL", async () => {
  for (const [path, parent] of [["/teams/indiana", "/teams"], ["/stadiums/kentucky", "/stadiums"],
    ["/coaches/scott-abell", "/coaches"], ["/players/javonnie-gibson", "/search"],
    ["/transfer-portal/auburn", "/transfer-portal"], ["/games/2026-12-12-celebration-bowl", "/watch"]]) {
    const html = await (await fetchRoute(path)).text();
    const breadcrumb = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((match) => JSON.parse(match[1])).find((node) => node["@type"] === "BreadcrumbList");
    assert.equal(breadcrumb?.["@context"], "https://schema.org", path);
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.position), [1, 2, 3]);
    assert.deepEqual(breadcrumb.itemListElement.map((item) => item.item), [`https://cfbapex.com/`, `https://cfbapex.com${parent}`, `https://cfbapex.com${path}`]);
    assert.ok(breadcrumb.itemListElement.every((item) => item["@type"] === "ListItem" && item.name.trim()));
  }
});

test("server-renders the finished home utility", async () => {
  const response = await fetchRoute("/");
  assert.equal(response.status, 200);
  // The board week depends on the request's server clock: never cacheable.
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i);
  assert.match(response.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);

  const html = await response.text();
  assert.match(html, /Every Saturday/);
  // After the December 13 cutover the bare route leads with bowls and the playoff.
  assert.match(html, /ROAD TO LAS VEGAS|Latest finals/i);
  assert.doesNotMatch(html, /GAME OF THE WEEK|MARQUEE MATCHUP/);
  assert.match(html, /January 4<\/time>/);
  assert.match(html, /138/);
  assert.match(html, /FBS programs/);
  assert.match(html, /Clean Mode/);
  // The Drive loader connects to configuration/collection on its own origin.
  // A script-src allowance alone loads the JS but leaves Drive without config.
  const directives = new Map((response.headers.get("content-security-policy") ?? "").split(";").map(part => {
    const [name, ...sources] = part.trim().split(/\s+/);
    return [name, sources];
  }));
  assert.ok(new Set(directives.get("script-src")).has("https://tpembars.com"));
  assert.ok(new Set(directives.get("connect-src")).has("https://tpembars.com"));
  assert.ok(!directives.get("connect-src")?.some(source => ["*", "https:", "http:"].includes(source)));
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("Command Center serves the same dated public snapshot and reviewed archives", async () => {
  const response = await fetchRoute("/api/gameday");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  const snapshot = await response.json();
  assert.equal(snapshot.schemaVersion, 1);
  assert.match(snapshot.revision, /^[a-f0-9]{64}$/);
  assert.equal(snapshot.teams.length, 138);
  assert.equal(snapshot.injuries.officialReports.find(r => r.player === "Malachi Singleton")?.status, "Available");
  assert.equal(snapshot.injuries.officialReports.find(r => r.player === "Dante Moore")?.status, "Out");
  assert.equal(snapshot.injuries.officialReports.find(r => r.player === "Mark Bowman")?.published_at, "2026-10-21");
  for (const week of snapshot.weeks) {
    const feed = await fetchRoute(`/api/gameday?week=${week.week}`);
    const doc = await feed.json();
    const page = await fetchRoute(`/gameday?week=${week.week}`);
    assert.equal(page.status, 200);
    const text = visibleText(await page.text());
    assert.ok(text.includes("GameDay Command Center"));
    assert.match(text, new RegExp(`WEEK ${week.week}`));
    assert.ok(text.includes(`${doc.games.length} matching games`));
    assert.ok(text.includes("Official Available"));
    assert.ok(text.includes("Official Questionable"));
    assert.ok(text.includes("Official Out"));
    assert.ok(text.includes("exact publication time is not displayed"));
    assert.ok(text.includes("Archived schedules also show the latest reviewed records."));
    assert.equal(doc.revision, snapshot.revision);
  }
  for (const week of ["99", "8junk", "", "-1"]) assert.equal((await fetchRoute(`/api/gameday?week=${week}`)).status, 400);
  const options = await fetchRoute("/api/gameday", {method:"OPTIONS"});
  assert.equal(options.status, 204);
  assert.equal((await fetchRoute("/api/gameday", {method:"POST"})).status, 405);
});

test("the Week 15 homepage leads with the reviewed Army-Navy marquee", async () => {
  const response = await fetchRoute("/?week=15");
  assert.equal(response.status, 200);
  const html = withoutComments(await response.text());
  const marquee = html.match(/<section[^>]*aria-labelledby="marquee-title"[\s\S]*?<\/section>/)?.[0];
  assert.ok(marquee);
  assert.match(visibleText(marquee), /Navy vs Army/);
  assert.match(visibleText(marquee), /MetLife Stadium/);
  assert.match(visibleText(marquee), /CBS/);
  assert.match(marquee, /href="\/games\/2026-12-12-navy-at-army"/);
  assert.match(visibleText(marquee), /FINAL · Navy 24, Army 27/i);
  const api = await (await fetchRoute('/api/gameday?week=15')).json();
  const [final] = api.games;
  assert.deepEqual([final.status, final.awayScore, final.homeScore], ['final', 24, 27]);
});

test("the upcoming neutral-site marquee uses the verified event venue across native surfaces", async () => {
  const html = withoutComments(await (await fetchRoute("/?week=9")).text());
  const marquee = html.match(/<section[^>]*aria-labelledby="marquee-title"[\s\S]*?<\/section>/)?.[0];
  assert.ok(marquee);
  assert.match(visibleText(marquee), /Florida vs Georgia/);
  assert.match(visibleText(marquee), /Mercedes-Benz Stadium/);
  assert.doesNotMatch(visibleText(marquee), /Sanford Stadium/);
  const feed = await (await fetchRoute("/api/gameday?week=9")).json();
  const game = feed.games.find(g => g.homeTeamId === "georgia" && g.awayTeamId === "florida");
  assert.equal(game.neutralSite, true); assert.equal(game.venue, "Mercedes-Benz Stadium");
});

test("the reviewed Week 6 archive renders its games and sourced metrics", async () => {
  const response = await fetchRoute("/?week=6");
  const html = withoutComments(await response.text());
  assert.match(html, /Georgia/);
  assert.match(html, /Alabama/);
  assert.match(html, /Week of Mon, Oct 5/);
  assert.match(html, /Season leaders/);
  assert.match(html, /3,533/);
  assert.doesNotMatch(html, /Rankings: AP preseason|reflect the AP preseason poll|Preseason · Points/);
});

test("www canonicalizes to the apex domain without losing the request target", async () => {
  const response = await worker.fetch(
    new Request("https://www.cfbapex.com/scores?week=1"),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );

  assert.equal(response.status, 308);
  assert.equal(response.headers.get("location"), "https://cfbapex.com/scores?week=1");
  assert.match(response.headers.get("strict-transport-security") ?? "", /includeSubDomains/);
});

test("critical product routes render dataset-backed content", async () => {
  const routes = [
    ["/scores", /College football scores/],
    ["/scores", /Select scoreboard week/],
    ["/rankings", /AP and Coaches, straight from the release/],
    ["/transfer-portal", /CFB Transfer Portal: 2027 Window Dates/],
    ["/transfer-portal", /January 4, 2027/],
    // The archive renders its first 50 rows; a named player renders on his program's ledger.
    ["/transfer-portal/2026", /Showing <strong>50<\/strong> of <strong>694<\/strong> records/],
    ["/transfer-portal/2026", /CFB Transfer Portal: 2026 Cycle Records/],
    ["/transfer-portal/2026", /January 2/],
    ["/transfer-portal/alabama", /Cole Adams/],
    ["/transfer-portal/alabama", /portal ledger/],
    ["/transfer-portal/alabama", /vanderbilt/i],
    ["/coaches/kalen-deboer", /\$12,500,000/],
    ["/coaches/kalen-deboer", /Buyout:/],
    ["/stadiums", /Bryant-Denny Stadium/],
    ["/stadiums", /154/],
    ["/stadiums", /First Round/],
    ["/stadiums", /href="\/stadiums\/byu">Indiana at BYU(?:<!-- -->)? · (?:<!-- -->)?LaVell Edwards Stadium/],
    ["/stadiums", /href="\/stadiums\/tennessee">Iowa at Tennessee(?:<!-- -->)? · (?:<!-- -->)?Neyland Stadium/],
    ["/stadiums/alabama", /Bag policy/],
    ["/stadiums/northwestern", /It can be opaque/],
    ["/stadiums/kentucky", /Backpacks and drawstring bags are prohibited/],
    ["/search", /Try Clemson, Dabo Swinney, or Arch Manning/],
    ["/games/2026-09-12-oklahoma-at-michigan", /FOX/],
    ["/games/2026-09-12-oklahoma-at-michigan", /12:00 PM ET/],
    ["/teams/alabama", /SP\+/],
    ["/teams/alabama", /23\.0/],
    ["/playoff-predictor", /Current playoff projections are withheld/],
    ["/coaching-carousel", /College football coaching carousel/],
    ["/coaching-carousel", /Glenn Schumann/],
    ["/teams/florida-state", /Glenn Schumann/],
    ["/coaches/mike-norvell", /Former head coach/],
    ["/teams/georgia", /Depth chart not available for this team/],
    ["/dfs", /Fantasy context, when you ask for it/],
    ["/injuries", /injury/i],
    ["/highlight", /DeSean Bishop/i],
    ["/highlight", /Jamal Roberts|DeSean Bishop/i],
    ["/upset-watch", /Upset Watch/i],
    ["/playoff-audit", /Road to the Playoff/i],
    ["/heisman", /Jeremiah Smith/i],
    ["/watch", /TicketNetwork/],
    ["/watch", /TicketSmarter/],
    ["/api/injuries", /source/],
    ["/injuries", /The injury report, on the record/],
    ["/injuries", /LONG-TERM LEDGER/],
    ["/injuries", /Research as of/],
    ["/injuries", /Heintschel/],
    ["/api/injuries", /"source": ?"ESPN college football injuries feed/],
    ["/watch", /televised games/],
    ["/watch", /WFFN/],
    ["/watch", /Crimson Tide Sports Network/],
    ["/", /hello@cfbapex\.com/],
    ["/", /privacy@cfbapex\.com/],
    ["/privacy", /privacy@cfbapex\.com/],
    ["/media-kit", /media@cfbapex\.com/],
    ["/corrections", /admin@cfbapex\.com/],
    ["/about", /socials@cfbapex\.com/],
    ["/watch", /Local radio/],
    ["/players/arch-manning", /FANTASY NOTE/],
    ["/players/arch-manning", /Week 1 QB rank No\. 1/],
    ["/teams", /All 138 FBS programs/],
    ["/teams/clemson", /Clemson/],
    ["/teams/clemson", /Tigers/],
    ["/teams/clemson", /players listed|Availability/],
    ["/coaches/dabo-swinney", /Dabo Swinney/],
    ["/games/2026-08-29-hawaii-at-stanford", /Stanford/],
    ["/teams/alabama", /Availability|injur/i],
    ["/teams/alabama", /\/logos\/alabama\.png/],
    ["/teams/texas", /\/logos\/texas\.png/],
  ];

  for (const [path, pattern] of routes) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), pattern, path);
  }
});

test("spoofed admin-identity headers never reach the app (NF-1)", async () => {
  const response = await fetchRoute("/admin", {
    headers: { "oai-authenticated-user-email": "operator@cfbapex.com" },
  });
  assert.equal(response.status, 200);
  const html = await response.text();
  // The console must render its unauthenticated state — a spoofed identity
  // header can never authorize it.
  assert.ok(!/operator@cfbapex\.com/.test(html), "spoofed email leaked into the admin page");
});

test("health and readiness endpoints disclose dataset state", async () => {
  const health = await fetchRoute("/api/health", { headers: { accept: "application/json" } });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).dataEnvironment, "dataset");

  const readiness = await fetchRoute("/api/readiness", { headers: { accept: "application/json" } });
  const data = await readiness.json();
  assert.equal(data.readyForPreview, true);
  assert.equal(data.readyForProductionLiveData, false);
  assert.match(readiness.headers.get("cache-control") ?? "", /no-store/i);
  assert.ok(data.productionGates.length >= 10);
  assert.ok(data.productionGates.some((gate) => gate.id === "LIVE_MODE" && gate.status === "blocked"));
});

test("simulation API withholds unvalidated projections and preserves input protections", async () => {
  // Any real scheduled game and one of its real participants.
  const board = await fetchRoute("/api/simulate", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ iterations: 100_000 }),
  });
  assert.equal(board.status, 503);
  assert.equal((await board.json()).status, "unavailable");

  const invalid = await fetchRoute("/api/simulate", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ forced: { "scenario-1": "team-16" }, iterations: 100_000 }),
  });
  assert.equal(invalid.status, 400);

  const unknownTeam = await fetchRoute("/api/simulate", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({ forced: { "scenario-1": "clemson" }, iterations: 100_000 }),
  });
  assert.equal(unknownTeam.status, 400);
});

test("weekly release renders current data, truthful pending states and both archived weeks", async () => {
  assert.equal(visibleText("<section>Before<ScRiPt>hidden</script >After<!-- invisible --></section>"), "Before After");
  const paths = ["/", "/?week=6", "/?week=7", "/scores?week=7", "/scores?week=8", "/watch?week=8", "/rankings", "/injuries", "/heisman", "/upset-watch", "/highlight", "/panel", "/playoff-audit", "/data-sources"];
  const pages = new Map(await Promise.all(paths.map(async path => {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    const text = visibleText(await response.text());
    assert.doesNotMatch(text, /Demonstration records|fictional|Pending 2026 season data|Live standings from ESPN, refreshed on every build|\b0\s+others receiving votes|No change published|\bmiami fl\b|refreshes live on every page load/i, path);
    return [path, text];
  })));
  // The homepage follows the production server clock across the Sunday
  // cutover: Week 12 before 14:00Z on November 22, Week 13 afterwards.
  const board = await (await fetchRoute("/api/gameday")).json();
  const clockWeek = board.weeks.filter((row) => Date.parse(row.cutover_utc) <= Date.now()).at(-1)?.week ?? board.weeks[0].week;
  assert.equal(board.selectedWeek, clockWeek);
  const current = pages.get("/");
  // The regular season ended on December 13: no week is the current board.
  assert.doesNotMatch(current, /WEEK 15 · DEC 12|· Current\b|· Preview\b/);
  // The production release check looks for the same week and snapshot dates on
  // the homepage after publishing (tools/release/smoke.mjs).
  const refresh = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const homeSource = await (await fetchRoute("/")).text();
  for (const marker of [`WEEK ${clockWeek}`, refresh.reference_date, refresh.retrieved_at]) assert.ok(homeSource.includes(marker), marker);
  // Every Week 13 kickoff and network is published, and Week 12's are final,
  // so neither board shows a pending kickoff or "TV N/A".
  assert.doesNotMatch(current, /kickoff listings remain uncorroborated|TV N\/A/);
  // Pinned weeks do not depend on today's date.
  assert.match(visibleText(await (await fetchRoute("/?week=13")).text()), /WEEK 13 · NOV 24–28/);
  const week12Archive = visibleText(await (await fetchRoute("/?week=12")).text());
  assert.match(week12Archive, /WEEK 12 · NOV 17–21/);
  assert.match(week12Archive, /all 66 FBS-vs-FBS games are verified finals/);
  const week11Archive = visibleText(await (await fetchRoute("/?week=11")).text());
  assert.match(week11Archive, /WEEK 11 · NOV 10–14/);
  assert.match(week11Archive, /all 67 FBS-vs-FBS games are verified finals/);
  // Every week carries ?week= and is an archive. An explicit archive marks
  // aria-current and links back to the bare bowls and playoff page.
  const resetHtml = withoutComments(await (await fetchRoute("/")).text());
  const archiveWeek = clockWeek;
  assert.match(resetHtml, new RegExp(`href="/\\?week=${archiveWeek}"[^>]*>\\s*<strong>Week ${archiveWeek}</strong>`), "archive switch link");
  const archiveNav = withoutComments(await (await fetchRoute(`/?week=${archiveWeek}`)).text());
  assert.match(archiveNav, new RegExp(`<a [^>]*href="/\\?week=${archiveWeek}"[^>]*aria-current="page"[^>]*>\\s*<strong>Week ${archiveWeek}</strong>`), "explicit archive selection");
  assert.match(archiveNav, /href="\/"[^>]*>\s*<strong>Bowls and playoff<\/strong>/, "link back to the current page");
  assert.doesNotMatch(current, /College GameDay · Salt Lake City/);
  assert.doesNotMatch(current, /network remains pending school confirmation/);
  assert.match(visibleText(await (await fetchRoute("/?week=8")).text()), /College GameDay · Salt Lake City/);
  assert.match(current, new RegExp(`AP TOP 25 ${board.polls.find((poll) => poll.poll === "ap").release_date}`));
  assert.match(visibleText(await (await fetchRoute("/?week=13")).text()), /AP TOP 25 2026-11-22/);
  const championshipHome = visibleText(await (await fetchRoute("/?week=14")).text());
  assert.match(championshipHome, /AP TOP 25 2026-11-29/);
  assert.match(championshipHome, /AP released 2026-11-29 · Coaches released 2026-11-29/);
  assert.match(championshipHome, /3,533/);
  assert.match(pages.get("/?week=6"), /MARQUEE MATCHUP Georgia at Alabama Sat, Oct 10 ABC · FINAL · Georgia 20, Alabama 17/);
  const week7 = pages.get("/?week=7");
  assert.match(week7, /WEEK 7 · OCT 13–17 · ARCHIVE/);
  assert.match(week7, /MARQUEE MATCHUP Ohio State at Indiana Sat, Oct 17 FOX · FINAL · Ohio State 19, Indiana 15/);
  assert.match(week7, /Week 7 final: eight ranked losses and a new No. 1/);
  assert.doesNotMatch(week7, /Week 8:|No. 14 Houston at No. 10 Utah leads Week 8/);
  assert.match(pages.get("/scores?week=7"), /Final/);
  assert.match(pages.get("/scores?week=8"), /56/);
  assert.match(pages.get("/injuries"), /Week 8 research completed/);
  assert.match(pages.get("/injuries"), /Nico Iamaleava/);
  assert.match(pages.get("/injuries"), /rest of the season/);
  assert.match(pages.get("/heisman"), /Jeremiah Smith wins the/);
  assert.doesNotMatch(pages.get("/heisman"), /BetMGM|FanDuel|DraftKings/);
  assert.match(pages.get("/upset-watch"), /3 picks this week/);
  assert.match(pages.get("/highlight"), /WEEK 7 CHAMPION/);
  assert.doesNotMatch(pages.get("/highlight"), /WEEK 1 CHAMPION/);
  assert.match(pages.get("/panel"), /WEEK 8 DEBATE BRIEF/);
  assert.match(pages.get("/playoff-audit"), /Archived Week 8 resume check/);
  assert.doesNotMatch(pages.get("/playoff-audit"), /null losses|Five highest-ranked conference champions/);
  assert.match(pages.get("/data-sources"), /VERIFIED SNAPSHOT/);
  const resolvedGame = await fetchRoute("/games/2026-10-24-sacramento-state-at-ball-state");
  assert.equal(resolvedGame.status, 200);
  const resolvedText = visibleText(await resolvedGame.text());
  assert.match(resolvedText, /3:30 PM ET/);
  assert.match(resolvedText, /ESPN\+/);
  assert.doesNotMatch(resolvedText, /pending school confirmation|TV: Not published/);
});

test("Week 13 finals, Tuesday through Saturday, render correctly on the detail and scoreboard", async () => {
  const read = async (path) => {
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    return withoutComments(await response.text());
  };
  const scoreboard = await read("/scores?week=13");
  const cards = [...scoreboard.matchAll(/<article class="game-card"[^>]*>[\s\S]*?<\/article>/g)].map(([html]) => html);
  const results = [
    ["2026-11-27-nebraska-at-iowa", "Nebraska Cornhuskers at Iowa Hawkeyes", "7", "31", "CBS"],
    ["2026-11-27-mississippi-state-at-ole-miss", "Mississippi State Bulldogs at Ole Miss Rebels", "17", "41", "ABC"],
    ["2026-11-27-texas-at-texas-am", "Texas Longhorns at Texas A&M Aggies", "16", "6", "ABC"],
    ["2026-11-27-west-virginia-at-utah", "West Virginia Mountaineers at Utah Utes", "28", "52", "Fox"],
    ["2026-11-24-kent-state-at-eastern-michigan", "Kent State Golden Flashes at Eastern Michigan Eagles", "12", "17", "ESPN+"],
    ["2026-11-28-michigan-at-ohio-state", "Michigan Wolverines at Ohio State Buckeyes", "0", "45", "Fox"],
    ["2026-11-28-usc-at-ucla", "USC Trojans at UCLA Bruins", "45", "10", "CBS"],
    ["2026-11-28-auburn-at-alabama", "Auburn Tigers at Alabama Crimson Tide", "30", "23", "ABC"],
  ];
  // Every Week 13 card on the scoreboard is a final now.
  assert.equal(cards.length, 69);
  assert.ok(cards.every((html) => /Final details/.test(visibleText(html)) && !/\bPreview\b/.test(visibleText(html))));
  for (const [id, matchup, awayScore, homeScore, network] of results) {
    const detail = await read("/games/" + id);
    const card = cards.find((html) => html.includes('href="/games/' + id + '"'));
    assert.ok(card, id);
    assert.ok(visibleText(detail).includes(matchup + (awayScore ? " final" : " game preview")), id);
    assert.ok(visibleText(detail).includes(network), id);
    assert.ok(visibleText(card).includes(network), id);
    const cardScores = [...card.matchAll(/<b>(\d+)<\/b>/g)].map((match) => match[1]);
    assert.deepEqual(cardScores, awayScore ? [awayScore, homeScore] : [], id);
    if (awayScore) {
      assert.match(visibleText(card), /Final details/);
      assert.doesNotMatch(visibleText(card), /\bPreview\b/);
      assert.doesNotMatch(visibleText(detail), /game preview/);
      assert.match(detail, new RegExp("<b>" + awayScore + "</b>[\\s\\S]*?<b>" + homeScore + "</b>"));
    } else {
      assert.fail(id + " is expected to be a Week 13 final");
    }
  }
  const rivalry = visibleText(await read("/games/2026-12-12-navy-at-army"));
  assert.match(rivalry, /Final · Army 27, Navy 24/);
  assert.match(rivalry, /Scheduled kickoff Dec\. 12, 2026 · 3 p\.m\. ET \/ noon PT · CBS/);
  assert.match(rivalry, /Navy Midshipmen vs Army Black Knights final/);
});

test("Oct 9 refresh: midweek finals render as finals, not as upcoming games", async () => {
  const visible = async (path) => visibleText(await (await fetchRoute(path)).text());
  // Week 6 is the archive board after the Oct 11 cutover; `?week=6` pins it.
  const home = await visible("/?week=6");
  // Homepage week board: Tue-Thu rows are finals with scores, no kickoff times.
  assert.match(home, /Tue, Oct 6 final Southern Miss 34 Troy 55 Final/);
  // Rank badges are the current AP edition's (Liberty is No. 21 on November 22).
  assert.match(home, /Thu, Oct 8 final Sam Houston 3 21 Liberty 35 Final/);
  // Every Tue-Thu board row is a final; no midweek row carries a kickoff/TV slot.
  assert.doesNotMatch(home, /(Tue, Oct 6|Wed, Oct 7|Thu, Oct 8) (?!final\b)/);
  // Saturday's late game is a verified final on its own Eastern date.
  const hawaii = await visible("/games/2026-10-10-hawaii-at-arizona-state");
  assert.match(hawaii, /Arizona State Sun Devils final Sat · 2026-10-10 · 10:30 PM ET FS1/);
  // The record is the current one, so it includes the December 22 bowl loss.
  assert.match(hawaii, /Arizona State Sun Devils 6–7 30/);
  const game = await visible("/games/2026-10-08-south-florida-at-utsa");
  assert.match(game, /South Florida Bulls at UTSA Roadrunners final/);
  assert.doesNotMatch(game, /South Florida Bulls at UTSA Roadrunners game preview/);
  assert.match(game, /Thu · 2026-10-08 · 7:30 PM ET/);
  const troy = await visible("/teams/troy");
  assert.match(troy, /Oct 6 vs Southern Miss[\s\S]{0,80}W 55–34 FINAL/);
  const rankings = await visible("/rankings");
  assert.match(rankings, /AP Top 25 · released 2026-12-06/);
  assert.match(rankings, /Wake Forest climbed from No\. 7 to No\. 4/);
  assert.match(rankings, /December 6 AP poll on NCAA\.com/);
  assert.match(rankings, /New Mexico Lobos[\s\S]{0,80}11-2 137 0 NEW/);
  assert.match(rankings, /Kentucky 117 pts/);
  assert.doesNotMatch(rankings, /released 2026-11-29|The Associated Press released this ballot on November 29/);
  assert.doesNotMatch(rankings, /WEEK MOVEMENT · AP, 2026-11-22/);
  // The committee's rankings are offered beside the polls, under their own name.
  assert.match(rankings, /AP Top 25[\s\S]{0,400}CFP Selection Committee Rankings[\s\S]{0,200}SP\+ \/ FPI board/);
  // The conference tables are final and include the November 24-28 games.
  assert.match(rankings, /Final conference standings/);
  assert.doesNotMatch(rankings, /as of 2026-10-28/);
  assert.match(rankings, /UTSA 7 1 0 0\.875 11–2/);
  assert.match(rankings, /South Florida 3 5 0 0\.375 7–5/);
});

test("October 10 pregame corrections and partial availability caveat render", async () => {
  const visible = async (path) => visibleText(await (await fetchRoute(path)).text());
  const home = await visible("/?week=6");
  assert.match(home, /SCHEDULE CHECKED 2026-10-10/);
  assert.match(home, /Friday finals: Louisville, Iowa, Utah State, Wyoming and BYU win/);
  assert.match(home, /Rice–ECU at 1 PM ET/);
  const utah = await visible("/games/2026-10-10-kansas-at-utah");
  assert.match(utah, /8:00 PM ET/);
  assert.match(utah, /Sat, Oct 10/);
  assert.doesNotMatch(utah, /Sun, Oct 11/);
  assert.match(utah, /ESPN App · linear network TBD/);
  const byu = await visible("/games/2026-10-09-iowa-state-at-byu");
  assert.match(byu, /Iowa State Cyclones at BYU Cougars final/);
  assert.match(byu, /Fri · 2026-10-09 · 10:30 PM ET/);
  assert.match(byu, /Fri, Oct 9/);
  // The watch board opens on the server-clock board week.
  const watchHtml = withoutComments(await (await fetchRoute("/watch")).text());
  const boardWeek = (await (await fetchRoute("/api/gameday")).json()).selectedWeek;
  assert.match(watchHtml, new RegExp(`aria-pressed="true">W(?:eek|K|k) ?${boardWeek}</button>`));
  const watch = await visible("/watch?week=6");
  assert.match(watch, /ESPN App · linear network TBD/);
  assert.match(watch, /Iowa[\s\S]{0,80}Washington/);
  const injuries = await visible("/injuries");
  assert.match(injuries, /Limited official availability snapshot · 2026-10-10/);
  assert.match(injuries, /Week 8 research completed/);
  assert.match(injuries, /Research as of 2026-10-22/);
});

test("official availability containment renders literal designations and historical context", async () => {
  const html = withoutComments(await (await fetchRoute("/injuries")).text());
  const text = visibleText(html);
  assert.doesNotMatch(text, /Kahleil Jackson|Jamariun Morrow|Tre Harris/);
  assert.match(text, /87 tracked players from 19 teams/);
  assert.match(text, /Jayden Gibson[\s\S]*?South Carolina/);
  assert.match(text, /Zahir Mathis[\s\S]*?Maryland/);
  assert.match(text, /Jamarion Morrow[\s\S]*?Available/);
  assert.match(text, /Trell Harris[\s\S]*?Out/);
  assert.match(text, /Mario Craver[\s\S]*?Game Time Decision/);
  assert.match(text, /Exempt is not Available/);
  assert.match(text, /Six October 5 ledger entries/);
  assert.match(text, /Published 2026-10-10T09:30:00-05:00; retrieved 2026-10-10T14:31/);
  assert.doesNotMatch(html, /class="db-table-wrap db-desktop-data-table"/);
  const player = withoutComments(await (await fetchRoute("/players/dante-moore")).text());
  assert.match(player, /Historical Week 1 availability/);
  assert.match(player, /This Week 1 note retains its original date/);
  assert.match(player, /UCLA vs Oregon: Out|Oregon vs UCLA: Out/);
});


test("Available Jake Maikkula keeps explicitly dated ledger history without a current OUT row", async () => {
  const html = withoutComments(await (await fetchRoute("/injuries")).text());
  const tableRows = [...html.matchAll(/<tr[\s\S]*?<\/tr>/g)].map((match) => match[0]);
  const jakeRows = tableRows.filter((row) => row.includes("Jake Maikkula"));
  assert.equal(jakeRows.length, 1, "Available removes the current long-term absence row");
  const text = visibleText(jakeRows[0]);
  assert.match(text, /Available/);
  assert.match(text, /Historical editorial note \(2026-10-05\): Knee\. Historical October 5 entry; not rechecked for Week 8\. Expected to miss multiple consecutive weeks/);
  assert.doesNotMatch(jakeRows[0], /inj-pill--out/);
});

test("Week 8 reporting stays separate from older official availability and Clean Mode hides prices", async () => {
  const injuryHtml = withoutComments(await (await fetchRoute("/injuries")).text());
  const injuryText = visibleText(injuryHtml);
  assert.match(injuryText, /Current injury and quarterback updates/);
  assert.match(injuryText, /Hollywood Smothers Official Questionable · October 24/);
  assert.match(injuryText, /Source date 2026-10-19/);
  assert.match(injuryText, /Hank Brown Healthy; coaching decision/);
  assert.match(injuryText, /James Laubstein.*season-ending patellar tendon/);
  assert.match(injuryText, /Historical official game availability/);
  assert.match(injuryText, /official snapshot 2026-10-10/);
  const currentSection = injuryHtml.split('id="inj-current-title"')[1]?.split('aria-labelledby="inj-watch-title"')[0] ?? "";
  assert.ok(currentSection.includes("Hollywood Smothers"));
  assert.doesNotMatch(visibleText(currentSection), /Official · 2026-10-10|practice.*FP/);
  for (const path of ["/heisman", "/upset-watch"]) {
    const text = visibleText(await (await fetchRoute(path)).text());
    assert.match(text, /Clean Mode hides market/);
    assert.match(text, /Review Analysis Mode disclosure/);
    assert.doesNotMatch(text, /-125|-110|\+325|\+6\.5|\+10\.5/);
  }
  const heisman = visibleText(await (await fetchRoute("/heisman")).text());
  assert.doesNotMatch(heisman, /40%|25%|Two research engines|PFF grade/);
});


test("scores metadata and hero disclose the current verified snapshot without restamping history", async () => {
  const html = withoutComments(await (await fetchRoute("/scores?week=6")).text());
  assert.match(html, /<title>College Football Scores \| CFB Apex<\/title>/);
  assert.doesNotMatch(html, /Live College Football Scores/);
  const hero = html.match(/<header class="page-heading">[\s\S]*?<\/header>/)?.[0] ?? "";
  const text = visibleText(hero);
  assert.match(text, /Verified snapshot/);
  assert.match(text, /schedule checked 2026-10-10 09:09 UTC; finals verified 2026-10-11 \d\d:\d\d UTC/);
  assert.doesNotMatch(text, /Dataset.*Sep 5|is current/);
  const week7 = withoutComments(await (await fetchRoute("/scores?week=7")).text());
  const week7Hero = visibleText(week7.match(/<header class="page-heading">[\s\S]*?<\/header>/)?.[0] ?? "");
  assert.match(week7Hero, /Week 7 schedule checked 2026-10-11 \d\d:\d\d UTC; finals verified 2026-10-20 \d\d:\d\d UTC/);
  const game = withoutComments(await (await fetchRoute("/games/2026-10-10-north-dakota-state-at-unlv")).text());
  assert.match(game, /Verified Sep 7, 2026/);
  assert.doesNotMatch(game, /Verified Sep 6, 2026/);
  // Now final: the result replaces the pregame slot/announced-kickoff note.
  const gameText = visibleText(game);
  assert.match(gameText, /North Dakota State Bison at UNLV Rebels final/);
  assert.match(gameText, /UNLV Rebels 8–4 13/);
});


test("injury search metadata states limited tracked-player coverage", async () => {
  const html = await (await fetchRoute("/injuries")).text();
  assert.match(html, /name="description" content="Check dated college football injury and game availability reports for covered teams\. See the official snapshots and sourced historical context\."/);
  assert.doesNotMatch(html, /availability watch across every FBS team/);
});

test("scoreboard keeps week navigation without a pretend refresh affordance", async () => {
  const html = withoutComments(await (await fetchRoute("/scores?week=6")).text());
  assert.doesNotMatch(html, /Pull to refresh|Release to check|scoreboard-pull-cue/);
  assert.match(html, /Select scoreboard week/);
  assert.match(html, /aria-label="View week 5"/);
  assert.match(html, /aria-label="View week 7"/);
  assert.match(html, /Week 6\. 58 games shown\./);
  const week7 = withoutComments(await (await fetchRoute("/scores?week=7")).text());
  assert.match(week7, /Week 7\. 59 games shown\./);
  assert.match(week7, /aria-current="page"[^>]*>[\s\S]*?Week 7/);
  assert.match(html, /Status changes require a newer verified release/);
});

test("Friday and Saturday finals and current records agree across the Command Center, API, scores and game files", async () => {
  const expected = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-10-25-week8-gameday-results.json", import.meta.url), "utf8"));
  const feed = await (await fetchRoute("/api/gameday?week=8")).json();
  const command = visibleText(await (await fetchRoute("/gameday?week=8")).text());
  const scores = visibleText(await (await fetchRoute("/scores?week=8")).text());
  assert.equal(feed.season, 2026);
  assert.equal(feed.selectedWeek, 8);
  assert.equal(feed.games.filter(game => game.status === "final").length, 56);
  assert.match(command, /2026/);
  assert.ok(command.includes(feed.sourceDates.previousResults));
  assert.notEqual(feed.sourceDates.previousResults, feed.sourceDates.results);
  for (const id of expected.new_final_ids) {
    const row = expected.finals.find(row => row.id === id);
    const game = feed.games.find(game => game.id === row.game_id);
    assert.equal(game.status, "final");
    assert.equal(game.awayScore, row.away_score);
    assert.equal(game.homeScore, row.home_score);
    assert.ok(command.includes(`FINAL · ${row.away_score}–${row.home_score}`));
    const page = visibleText(await (await fetchRoute(`/games/${row.game_id}`)).text());
    for (const value of [row.away_score, row.home_score]) assert.ok(page.includes(String(value)));
    assert.match(page, /FINAL|Final/);
    assert.ok(scores.includes(String(row.away_score)));
  }
  const records = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/evidence/2026-11-22-week12-refresh.json", import.meta.url), "utf8")).records;
  const snapshot = JSON.parse(readFileSync(new URL("../data/cfb-2026/refresh/verified-refresh.json", import.meta.url), "utf8"));
  const { partial_update: previewRecords, follow_up: followUp, result_update: resultUpdate } = snapshot.team_records_review ?? {};
  const partial = resultUpdate ?? followUp ?? previewRecords;
  const current = { ...records, ...previewRecords?.records, ...followUp?.records, ...resultUpdate?.records };
  for (const team of feed.teams) assert.equal(team.record.replace("–", "-"), current[team.slug]);
  if (partial) {
    assert.deepEqual(feed.partialRecordReview, { checkedAt: partial.as_of, teams: Object.keys(partial.records) });
    assert.ok(command.includes(`Records for ${Object.keys(partial.records).length} teams rechecked ${partial.as_of}`));
  }
});

test("official Heisman winner leads and the dated editorial watch stays in the archive", async () => {
  const response = await fetchRoute("/heisman");
  assert.equal(response.status, 200);
  const html = withoutComments(await response.text());
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main);
  const archive = main.match(/<details\b[^>]*>[\s\S]*?<\/details>/)?.[0];
  assert.ok(archive);
  assert.doesNotMatch(archive, /^<details\b[^>]*\bopen\b/);
  assert.match(visibleText(archive), /Archive · Week 8 watch list · 2026-10-20/);
  assert.match(visibleText(archive), /7 contenders/);

  const current = main.replace(archive, "");
  const field = current.match(/<ul aria-label="Confirmed finalists">([\s\S]*?)<\/ul>/)?.[1];
  assert.ok(field);
  assert.deepEqual([...field.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, row]) => visibleText(row)), [
    "Devon Dampier — Utah, Quarterback 3,329 pass yds · 33 TD",
    "Gio Lopez — Wake Forest, Quarterback 3,123 pass yds · 25 TD",
    "Darian Mensah — Miami, Quarterback 3,970 pass yds · 36 TD",
    "Jeremiah Smith — Ohio State, Wide receiver 1,572 rec yds · 20 TD",
  ]);
  assert.ok(main.indexOf(field) < main.indexOf(archive));
  assert.match(current, /heisman-2026-2098.webp 2098w/);
  assert.match(visibleText(current), /AI illustration by CFB Apex/);
  assert.match(visibleText(current), /Dec\. 11 awards Jeremiah Smith won the Maxwell and Biletnikoff awards.*Devon Dampier.*Davey O’Brien Award/);
  assert.match(current, /ohiostatebuckeyes.com\/news\/2026\/12\/11/);
  assert.match(current, /utahutes.com\/news\/2026\/12\/11/);
  assert.ok(current.includes('href="https://www.heisman.com/articles/dampier-lopez-mensah-smith-named-2026-heisman-finalists/"'));
  assert.match(visibleText(current), /Jeremiah Smith wins the 2026 Heisman Trophy/);
  assert.match(visibleText(current), /2,341 points · 618 first-place votes/);
  assert.doesNotMatch(visibleText(current), /winner has yet to be announced|ABC on Saturday/i);
  assert.doesNotMatch(visibleText(current), /Week [0-9]|contenders|odds|case for|next test|Trinidad Chambliss|Jesse Legree|Bear Bachmeier|Conner Weigman/i);
  const placements = current.match(/<ul aria-label="Released voting placements">([\s\S]*?)<\/ul>/)?.[1];
  assert.ok(placements);
  assert.deepEqual([...placements.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, row]) => visibleText(row)), [
    "5th — Gunner Stockton, Georgia",
    "6th — CJ Carr, Notre Dame",
    "Tied 7th — Aiden Flora, Iowa State",
    "Tied 7th — Malachi Toney, Miami",
    "9th — Nate Sheppard, Duke",
    "Tied 10th — DeSean Bishop, Tennessee",
    "Tied 10th — Drew Mestemaker, Oklahoma State",
  ]);
  const duke = visibleText(await (await fetchRoute("/teams/duke")).text());
  assert.match(duke, /Nate Sheppard finishes ninth in Heisman voting.*Jay Wilkinson also placed ninth in 1963/);
});

test("injury and Heisman week copy retain the actual reviewed weeks and one statistics label", async () => {
  const injuries = visibleText(await (await fetchRoute("/injuries")).text());
  assert.match(injuries, /Dated Week 8 reporting/);
  const heisman = visibleText(await (await fetchRoute("/heisman")).text());
  assert.match(heisman, /Week 8 watch list/);
  assert.match(heisman, /verified Week 7 box scores/);
  assert.match(heisman, /displayed Week 7 statistics/);
  assert.doesNotMatch(heisman, /Week -1/);
});


test("the official Selection Day bracket preserves every seed, host and quarterfinal path", async () => {
  const response = await fetchRoute("/playoff-bracket");
  assert.equal(response.status, 200);
  const html = await response.text();
  const rows = [...html.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.deepEqual(rows.map(row => row.slice(1, 4)), [
    ["12 Boise State", "5 Texas", "4 Wake Forest"],
    ["9 Indiana", "8 BYU", "1 Georgia"],
    ["11 Iowa", "6 Tennessee", "3 Notre Dame"],
    ["10 Texas Tech", "7 Miami", "2 Utah"],
  ]);
  assert.match(html, /2129630574021399025/);
  assert.doesNotMatch(visibleText(html), /projected bracket is unavailable/i);
});

test("unverified current modules publish an accessible unavailable state and historical coverage remains dated", async () => {
  for (const [path, expected] of [["/playoff-predictor", /Current playoff projections are withheld/], ["/nil", /Current NIL coverage is withheld/], ["/no-names", /Missing recruiting ratings are unknown/]]) {
    const response = await fetchRoute(path); assert.equal(response.status, 200);
    const text = visibleText(await response.text()); assert.match(text, expected);
    assert.doesNotMatch(text, /Run 20,000 simulations|Projected field/);
  }
  const teamPage = visibleText(await (await fetchRoute("/teams")).text());
  assert.match(teamPage, /Other FBS/);
  assert.match(teamPage, /AP NR/);
  assert.doesNotMatch(teamPage, /strength index derived/);
  const ratings = visibleText(await (await fetchRoute("/rankings")).text());
  assert.match(ratings, /derived strength index is withheld/);
  const conference = visibleText(await (await fetchRoute("/conferences/pac12")).text());
  assert.match(conference, /September 27 edition/);
  const page = visibleText(await (await fetchRoute("/panel")).text());
  assert.match(page, /Historical editorial brief: Week 8, October 20/);
});


test("consolidated game URLs remain reachable with one canonical scoreboard result", async () => {
  for (const path of ["/games/2026-08-29-north-carolina-at-tcu", "/games/2026-08-30-memphis-at-unlv", "/games/2026-09-03-umass-at-rutgers"]) {
    const response = await fetchRoute(path); assert.equal(response.status, 200);
    const html = await response.text();
    const text = visibleText(html);
    assert.match(text, /final/i);
    assert.doesNotMatch(html, /href="\/stadium\//);
    if (path.includes("north-carolina")) {
      assert.ok(html.includes('href="https://cfbapex.com/games/2026-08-29-north-carolina-vs-tcu"'));
      assert.match(text, /Neutral venue parking, bags and transit guidance unavailable/);
      assert.doesNotMatch(text, /Campus lots around the stadium are managed by TCU/);
    }
  }
});

test("metadata stays in the document head for browsers and crawlers", async () => {
  const userAgents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  ];
  for (const userAgent of userAgents) {
    for (const path of ["/", "/scores", "/teams/alabama"]) {
      const html = await (await fetchRoute(path, { headers: { accept: "text/html", "user-agent": userAgent } })).text();
      const head = html.slice(0, html.indexOf("</head>"));
      assert.match(head, /<title>[^<]+<\/title>/, path);
      assert.match(head, /<meta name="description"/, path);
      assert.match(head, /<link rel="canonical" href="https:\/\/cfbapex\.com/, path);
    }
  }
});

test("pages render their content inline, not behind a streamed loading fallback", async () => {
  for (const path of ["/", "/scores", "/teams/alabama"]) {
    const html = await (await fetchRoute(path)).text();
    assert.doesNotMatch(html, /<div hidden id="S:/, path);
    assert.doesNotMatch(html, /class="route-skeleton"/, path);
  }
});

test("unknown paths return 404 with the not-found page", async () => {
  const unknown = [
    "/no-such-page-xyz", "/teams/not-a-team", "/games/999", "/players/not-a-player", "/stadiums/not-a-stadium",
    "/coaches/not-a-coach", "/conferences/not-a-conference", "/api", "/api/nope", "/admin/x", "/feeds", "/feeds/nope",
    "/_next/nope", "/_vinext/nope", "/robots.txt/x", "/sitemap.xml/x",
  ];
  for (const path of unknown) {
    const response = await fetchRoute(path);
    assert.equal(response.status, 404, path);
    assert.match(visibleText(await response.text()), /That route is not in the field/, path);
  }
  assert.doesNotMatch(visibleText(await (await fetchRoute("/teams/alabama")).text()), /That route is not in the field/);
});

test("image endpoints never redirect to another origin", async () => {
  const sources = ["/a/..//evil.example", "%2Fa%2F..%2F%2Fevil.example", "/a/..%5C%5Cevil.example", "/a/%2e%2e//evil.example", "//evil.example"];
  for (const endpoint of ["/_next/image", "/_vinext/image"]) {
    for (const source of sources) {
      const response = await fetchRoute(`${endpoint}?url=${source}&w=640&q=75`, { headers: { accept: "image/webp,*/*" } });
      const location = response.headers.get("location");
      assert.ok(!location || new URL(location, "https://cfbapex.com").origin === "https://cfbapex.com", `${endpoint} ${source} -> ${location}`);
      assert.ok(response.status >= 400 && response.status < 500, `${endpoint} ${source} -> ${response.status}`);
    }
  }
});

test("December 12 has three distinct game guides, without adding FCS fixtures to the FBS board", async () => {
  const watch = await (await fetchRoute("/watch?week=15")).text();
  const home = withoutComments(await (await fetchRoute("/")).text());
  const homeBoard = home.replace(/<section class="apex-ticker-rail"[\s\S]*?<\/section>/, "");
  // Celebration is intentionally present only in the editorial ticker;
  // neither FCS result may leak into the regular FBS board or its counts.
  assert.match(visibleText(home), /Prairie View A&M/);
  assert.doesNotMatch(visibleText(homeBoard), /Prairie View A&M|Youngstown State/);
  assert.doesNotMatch(visibleText(home), /Youngstown State/);
  const cases = [
    ["2026-12-12-navy-at-army", "army-navy", "2026-12-12T15:00:00-05:00", "CBS", "MetLife Stadium"],
    ["2026-12-12-celebration-bowl", "celebration-bowl", "2026-12-12T12:00:00-05:00", "ABC", "Mercedes-Benz Stadium"],
    ["2026-12-12-youngstown-state-at-south-dakota-state", "ysu-sdsu", "2026-12-12T11:00:00-06:00", "ESPN", "Dana J. Dykhouse Stadium"],
  ];
  for (const [id, art, start, network, venue] of cases) {
    const path = "/games/" + id;
    assert.ok(watch.includes('href="' + path + '"'), path);
    const response = await fetchRoute(path);
    assert.equal(response.status, 200, path);
    const html = withoutComments(await response.text());
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
    assert.ok(html.includes('rel="canonical" href="https://cfbapex.com' + path + '"'));
    assert.ok(html.includes(art + "-2026-share.jpg"));
    assert.ok(html.includes(art + "-2026-2098.webp 2098w"));
    assert.ok(visibleText(html).includes(network));
    const event = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1])).find(d => d["@type"] === "SportsEvent");
    assert.equal(event.startDate, start);
    assert.equal(event.url, "https://cfbapex.com" + path);
    assert.equal(event.location.name, venue);
    assert.equal(event.competitor.length, 2);
  }
  assert.equal((await fetchRoute("/games/2026-12-12-celebration-bowl/not-a-game")).status, 404);
});


test("home statistics retain their cutoff and disclose later finals", async () => {
  const html = await (await fetchRoute("/?week=15")).text();
  const text = visibleText(html);
  assert.match(text, /NCAA FBS season totals through games of Nov 21, 2026/);
  assert.match(text, /80 later finals in the game history are outside these totals/);
  assert.doesNotMatch(text, /through games of Through games/);
  const links = [];
  const collectLinks = node => {
    if (node.tagName === "a") {const href = node.attrs.find(attr => attr.name === "href")?.value; if (href) links.push(href);}
    for (const child of node.childNodes ?? []) collectLinks(child);
  };
  collectLinks(parse(html));
  assert.ok(links.some(href => href === "https://www.ncaa.com/stats/football/fbs/current/individual/453"));
});
test("final actions retain game week and separate record and check dates", async () => {
  const html = withoutComments(await (await fetchRoute("/games/2026-12-12-navy-at-army")).text());
  const text = visibleText(html);
  assert.ok(html.includes('href="/watch?week=15#tv-board">Broadcast archive</a>'));
  assert.match(text, /Record as of Dec 12, 2026/);
  assert.match(text, /Check recorded 2026-12-13 09:31 UTC/);
  assert.match(text, /Archived broadcast and venue information/);
  assert.doesNotMatch(text, /win probabilities resume once|R3_CITED_FACTS/);
});
test("broadcast archives honor early-season weeks and reject unavailable overrides", async () => {
  const selectedWeek = html => {
    const rail = withoutComments(html).match(/<fieldset class="watch-week-rail">[\s\S]*?<\/fieldset>/)?.[0];
    assert.ok(rail, "broadcast week controls are present");
    const selected = [...rail.matchAll(/aria-pressed="true">Week (\d+)<\/button>/g)];
    assert.equal(selected.length, 1, "exactly one broadcast week is selected");
    return Number(selected[0][1]);
  };
  for (const week of [0, 1, 5, 6, 14, 15]) {
    const response = await fetchRoute(`/watch?week=${week}`);
    assert.equal(response.status, 200);
    assert.equal(selectedWeek(await response.text()), week);
  }
  const defaultWeek = selectedWeek(await (await fetchRoute("/watch")).text());
  for (const value of ["99", "-1", "1x", "1.0"]) {
    assert.equal(selectedWeek(await (await fetchRoute(`/watch?week=${value}`)).text()), defaultWeek);
  }
  assert.equal(selectedWeek(await (await fetchRoute("/watch?week=0&week=15")).text()), 0);
  const game = withoutComments(await (await fetchRoute("/games/2026-08-29-hawaii-at-stanford")).text());
  const archive = game.match(/href="(\/watch\?week=\d+#tv-board)">Broadcast archive<\/a>/);
  assert.ok(archive, "early-season final links to its retained broadcast archive");
  const expected = Number(new URL(archive[1], "https://cfbapex.com").searchParams.get("week"));
  assert.equal(expected, 0, "the actual broadcast edition differs from this game's historical week number");
  const archiveHtml = await (await fetchRoute(archive[1])).text();
  assert.equal(selectedWeek(archiveHtml), expected);
  const elements = node => [node, ...(node.childNodes ?? []).flatMap(elements)];
  const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;
  const board = elements(parse(archiveHtml)).find(node => attribute(node, "id") === "tv-board");
  assert.ok(board, "archive destination has a TV-board region");
  const pairs = elements(board).filter(node => attribute(node, "class") === "watch-matchup")
    .map(node => elements(node).filter(child => child.tagName === "a").map(child => attribute(child, "href")));
  assert.ok(pairs.some(pair => pair.length === 2 && pair[0] === "/teams/hawaii" && pair[1] === "/teams/stanford"), "archive contains the exact broadcast matchup");
});
test("conference tables render the published percentage order", async () => {
  const html = withoutComments(await (await fetchRoute("/rankings")).text());
  const acc = html.match(/aria-label="Atlantic Coast Conference conference standings"[\s\S]*?<\/table>/)?.[0];
  assert.ok(acc, "ACC standings region is present");
  const text = visibleText(acc);
  assert.ok(text.indexOf("Louisville") < text.indexOf("SMU"));
  assert.ok(text.indexOf("Louisville") < text.indexOf("Virginia Tech"));
  assert.match(text, /Tied for 5 by conference winning percentage/);
});
test("correction page prepares a draft without claiming delivery", async () => {
  const text = visibleText(await (await fetchRoute("/corrections")).text());
  assert.match(text, /Prepare correction email/);
  assert.match(text, /admin@cfbapex.com/);
  assert.doesNotMatch(text, /Correction received|CORR-2026-104|report has been submitted/);
});
test("public release identity is exact and cannot be cached", async () => {
  const response = await fetchRoute("/api/release");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const expected = JSON.parse(readFileSync(new URL("../lib/release-identity.generated.json", import.meta.url)));
  assert.deepEqual(await response.json(), expected);
});


test("retained poll editions do not claim automatic or latest coverage", async () => {
  for (const path of ["/", "/rankings", "/scores", "/gameday"]) {
    const html = withoutComments(await (await fetchRoute(path)).text());
    assert.doesNotMatch(html, /latest (?:published )?AP poll|Latest AP:|current AP Top 25|updated as the polls publish/i, path);
  }
});


test("the current score ticker renders reviewed postseason finals and uses existing destinations", async () => {
  const html = withoutComments(await (await fetchRoute("/")).text());
  const rail = html.match(/<section class="apex-ticker-rail"[\s\S]*?<\/section>/)?.[0];
  assert.ok(rail);
  const cards = [...rail.matchAll(/<a class="apex-ticker-game" href="([^"]+)"[\s\S]*?<\/a>/g)];
  const hrefs = cards.map(card => card[1]);
  assert.deepEqual(hrefs.slice(0, 15), [
    "/watch#independence-bowl", "/watch#cure-bowl", "/watch#puerto-rico-bowl",
    "/watch#famous-idaho-potato-bowl", "/watch#myrtle-beach-bowl",
    "/watch#cfp-miami-fl", "/watch#cfp-texas", "/watch#cfp-tennessee",
    "/watch#cfp-byu", "/watch#gasparilla-bowl", "/watch#boca-raton-bowl",
    "/watch#san-juan-bowl", "/watch#frisco-football-classic", "/watch#salute-to-veterans-bowl",
    "/games/2026-12-12-celebration-bowl",
  ]);
  assert.match(cards[0][0], /Arizona State vs\. Washington, final, 23 to 41/);
  assert.match(cards[1][0], /Toledo vs\. Georgia Southern, final, 13 to 21/);
  assert.match(cards[2][0], /Delaware vs\. Miami \(Ohio\), final, 9 to 28/);
  assert.match(cards[3][0], /Western Michigan vs\. Texas State, final, 17 to 65/);
  assert.match(cards[4][0], /App State vs\. Middle Tennessee, final, 45 to 10/);
  assert.match(cards[5][0], /Texas Tech at Miami, final · 2OT, 33 to 35/);
  assert.match(cards[11][0], /South Alabama vs\. Fresno State, final, 7 to 38/);
  assert.match(cards[14][0], /51 to 34/);
  const watch = withoutComments(await (await fetchRoute("/watch")).text());
  assert.match(visibleText(watch), /Dec 16 · San Juan Bowl · Final · Fresno State 38, South Alabama 7/);
  assert.match(visibleText(watch), /Final · App State 45, Middle Tennessee 10/);
  assert.match(visibleText(watch), /Final · Texas State 65, Western Michigan 17/);
  assert.match(visibleText(watch), /Final · Miami \(Ohio\) 28, Delaware 9/);
  assert.match(visibleText(watch), /Final · Georgia Southern 21, Toledo 13/);
  assert.match(visibleText(watch), /Final · Washington 41, Arizona State 23/);
  for (const path of hrefs.slice(0, 14)) {
    assert.ok(watch.includes('id="' + path.split("#")[1] + '"'), path);
  }
});

test("Duke Holiday Bowl guide includes a separate dated free radio show, not game admission", async () => {
  const html = withoutComments(await (await fetchRoute("/teams/duke")).text());
  const card = html.match(/<aside[^>]+id="duke-holiday-bowl-fan-event"[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  assert.ok(card);
  assert.match(visibleText(card), /Sunday, Dec\. 27, 5–6 p\.m\. PT/);
  assert.match(visibleText(card), /Bub’s at the Ballpark, 715 J Street/);
  assert.match(visibleText(card), /Free entry to the radio show; no RSVP/);
  assert.match(visibleText(card), /Admission to the Holiday Bowl game is separate/);
  assert.match(card, /duke-football-radio-show-to-be-live-in-san-diego/);
  assert.doesNotMatch(await (await fetchRoute("/teams/arizona")).text(), /id="duke-holiday-bowl-fan-event"/);
});
