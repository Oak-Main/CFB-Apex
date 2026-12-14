import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { visibleText } from "./html-text.mjs";

// Same harness as rendered-html.test.mjs: the built Worker runs in workerd, so
// the assertions read the HTML visitors and crawlers receive. This file is kept
// apart from that one because it changes on a separate lane.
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
  outboundService: () => new Response("Outbound requests are disabled in rendered tests", { status: 503 }),
  serviceBindings: { ASSETS: () => new Response("Not found", { status: 404 }) },
}));
after(() => runtime.dispose());
const worker = {
  fetch(request) {
    const forwarded = new Request(request, { redirect: "manual" });
    forwarded.headers.set("x-forwarded-host", "cfbapex.com");
    forwarded.headers.set("x-forwarded-proto", "https");
    return runtime.dispatchFetch(request.url, forwarded);
  },
};

async function fetchRoute(path) {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
  );
}

// Every structured-data object in the page, nested nodes included. The script
// body is parsed exactly as served: React 19 does not entity-escape <script>
// text, so a body that only parses after decoding &quot; would be a real bug.
function structuredData(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([script, body]) => ({ script, data: JSON.parse(body) }))
    .flatMap(({ script, data }) => {
      const nodes = [];
      const walk = (value) => {
        if (Array.isArray(value)) return value.forEach(walk);
        if (value && typeof value === "object") {
          nodes.push({ script, value });
          if (value["@graph"]) walk(value["@graph"]);
        }
      };
      walk(data);
      return nodes;
    });
}

const personsOf = (html) => structuredData(html).filter(({ value }) => value["@type"] === "Person");
const h1Of = (html) => /<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1];
const PERSON_KEYS = ["@context", "@type", "@id", "url", "name", "alternateName", "jobTitle", "affiliation"];
const TEAM_KEYS = ["@type", "name", "url"];

// The entity may say only what the page says: no other property, and every
// value it carries is text or a link the same HTML already renders.
function assertDescribesRenderedPage(html, path) {
  const [person, ...others] = personsOf(html);
  assert.equal(others.length, 0, `${path}: more than one Person`);
  assert.ok(Object.keys(person.value).every((key) => PERSON_KEYS.includes(key)), `${path}: unexpected Person property`);
  assert.equal(person.value["@context"], "https://schema.org");
  const pageUrl = `https://cfbapex.com${path}`;
  assert.equal(person.value["@id"], pageUrl);
  assert.equal(person.value.url, pageUrl);
  assert.ok(html.includes(`rel="canonical" href="${pageUrl}"`), `${path}: canonical does not match the entity URL`);
  const text = visibleText(html);
  assert.equal(person.value.name, h1Of(html));
  for (const key of ["name", "alternateName", "jobTitle"]) {
    if (person.value[key] !== undefined) assert.ok(text.includes(person.value[key]), `${path}: ${key} is not rendered`);
  }
  if (person.value.affiliation) {
    assert.ok(Object.keys(person.value.affiliation).every((key) => TEAM_KEYS.includes(key)), `${path}: unexpected team property`);
    const team = person.value.affiliation;
    assert.equal(team["@type"], "SportsTeam");
    assert.ok(text.includes(team.name), `${path}: team name is not rendered`);
    assert.ok(html.includes(`href="${team.url.replace("https://cfbapex.com", "")}"`), `${path}: team link is not rendered`);
  }
  // A raw "<" inside a script body would let the data close the tag.
  assert.doesNotMatch(person.script.slice(person.script.indexOf(">") + 1, person.script.lastIndexOf("</script>")), /</);
  return person.value;
}

test("the reviewed player page carries Person structured data built from the facts it renders", async () => {
  const response = await fetchRoute("/players/javonnie-gibson");
  assert.equal(response.status, 200);
  const html = await response.text();
  const person = assertDescribesRenderedPage(html, "/players/javonnie-gibson");
  assert.equal(person.name, "Javonnie (JV) Gibson");
  assert.equal(person.alternateName, "JV Gibson");
  assert.equal(person.jobTitle, "WR");
  assert.equal(person.affiliation.name, "Cincinnati Bearcats");
  assert.equal(person.affiliation.url, "https://cfbapex.com/teams/cincinnati");
});

test("a player page without a reviewed profile describes only its own record", async () => {
  const path = "/players/arch-manning";
  const response = await fetchRoute(path);
  assert.equal(response.status, 200);
  const html = await response.text();
  const person = assertDescribesRenderedPage(html, path);
  assert.equal(person.alternateName, undefined);
  assert.match(visibleText(html), /FANTASY NOTE/);
});

test("a roster-only entry with no record, and a non-player route, carry no Person", async () => {
  // Akron's roster lists Cyrus Durham and nothing else attaches to him.
  const empty = await fetchRoute("/players/cyrus-durham");
  assert.equal(empty.status, 200);
  const emptyHtml = await empty.text();
  assert.match(visibleText(emptyHtml), /No record for this player\./);
  assert.equal(personsOf(emptyHtml).length, 0);
  const team = await fetchRoute("/teams/cincinnati");
  assert.equal(team.status, 200);
  assert.equal(personsOf(await team.text()).length, 0);
});
