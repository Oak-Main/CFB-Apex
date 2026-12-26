import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const config = readFileSync(new URL("../wrangler.deploy.jsonc", import.meta.url), "utf8");
const compatibilityDate = config.match(/"compatibility_date":\s*"([\d-]+)"/)?.[1];
const compatibilityFlags = JSON.parse(
  config.match(/"compatibility_flags":\s*(\[[^\]]*\])/)?.[1] ?? "[]",
);
const modulesRoot = fileURLToPath(new URL("../dist/server", import.meta.url));
const scripts = readdirSync(modulesRoot, { recursive: true }).filter(
  (entry) => /\.m?js$/.test(String(entry)) && entry !== "index.js",
);

const runtime = new Miniflare(convertV4MiniflareOptions({
  modulesRoot,
  modules: ["index.js", ...scripts].map((entry) => ({
    type: "ESModule",
    path: join(modulesRoot, String(entry)),
  })),
  compatibilityDate,
  compatibilityFlags,
  kvNamespaces: ["AEO_MD_KV"],
  outboundService: () =>
    new Response("Outbound requests are disabled in AEO integration tests", { status: 503 }),
  serviceBindings: {
    ASSETS: (request) => {
      const path = new URL(request.url).pathname;
      if (path === "/methodology.md") {
        return new Response("---\ntitle: \"Methodology\"\n---\n# Methodology\n", {
          status: 200,
          headers: { "Content-Type": "text/markdown; charset=utf-8" },
        });
      }
      return new Response("Not found", { status: 404 });
    },
  },
}));

after(() => runtime.dispose());

async function seedKv() {
  const kv = await runtime.getKVNamespace("AEO_MD_KV");
  await kv.put(
    "cfbapex.com/llms.txt",
    "# CFB Apex\n\n> Independent 2026 FBS college football workspace.\n\n- [Home](https://cfbapex.com/index.md)\n",
  );
  await kv.put(
    "cfbapex.com/index.md",
    '---\ntitle: "CFB Apex"\ncanonical_url: "https://cfbapex.com/"\n---\n# CFB Apex\n',
  );
  await kv.put(
    "cfbapex.com/aeo/playoff-bracket.md",
    '---\ntitle: "2026-27 CFP Bracket"\n---\n# 2026-27 CFP Bracket\n',
  );
}

async function fetchWorker(path, init = {}) {
  const headers = new Headers(init.headers ?? {});
  headers.set("x-forwarded-host", "cfbapex.com");
  headers.set("x-forwarded-proto", "https");
  const request = new Request(`http://localhost${path}`, {
    ...init,
    headers,
    redirect: "manual",
  });
  return runtime.dispatchFetch(request.url, request);
}

test("compiled cfb-apex Worker serves /llms.txt, /*.md, /aeo/*.md, Accept: text/markdown, and ASSETS fallback", async () => {
  assert.equal(existsSync(new URL("../dist/client/llms.txt", import.meta.url)), false);
  const fallback = await fetchWorker("/llms.txt");
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.match(await fallback.text(), /Independent college football scores/);

  await seedKv();

  const llms = await fetchWorker("/llms.txt");
  assert.equal(llms.status, 200);
  assert.equal(llms.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(llms.headers.get("x-robots-tag"), "noindex");
  assert.equal(llms.headers.get("x-content-type-options"), "nosniff");
  assert.equal(llms.headers.get("vary"), "Accept");
  assert.match(await llms.text(), /Independent 2026 FBS college football workspace/);

  const headMd = await fetchWorker("/index.md", { method: "HEAD" });
  assert.equal(headMd.status, 200);
  assert.equal(headMd.headers.get("x-robots-tag"), "noindex");
  assert.equal(await headMd.text(), "");

  const aliasMd = await fetchWorker("/aeo/playoff-bracket.md");
  assert.equal(aliasMd.status, 200);
  assert.match(await aliasMd.text(), /2026-27 CFP Bracket/);

  const negotiated = await fetchWorker("/", {
    headers: { accept: "text/markdown" },
  });
  assert.equal(negotiated.status, 200);
  assert.equal(negotiated.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(negotiated.headers.get("x-robots-tag"), "noindex");
  assert.match(await negotiated.text(), /canonical_url: "https:\/\/cfbapex\.com\/"/);

  const assetFallback = await fetchWorker("/methodology.md");
  assert.equal(assetFallback.status, 200);
  assert.equal(assetFallback.headers.get("content-type"), "text/markdown; charset=utf-8");
  assert.equal(assetFallback.headers.get("x-robots-tag"), "noindex");
  assert.match(await assetFallback.text(), /# Methodology/);

  const attribution = await fetchWorker("/_aeo/attribution", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ source: "perplexity", page_path: "/?ref=test" }),
  });
  assert.equal(attribution.status, 202);
  assert.deepEqual(await attribution.json(), { ok: true, recorded: "perplexity" });
});

test("compiled HTML pages expose Link alternate Markdown, CITABLE landmarks, synchronized JSON-LD, and safe WebMCP", async () => {
  for (const [route, expectedLink, articleId] of [
    ["/", "https://cfbapex.com/index.md", "cfb-apex-home"],
    ["/playoff-bracket", "https://cfbapex.com/playoff-bracket.md", "cfp-bracket-2026"],
    ["/methodology", "https://cfbapex.com/methodology.md", "cfb-apex-methodology"],
    ["/data-sources", "https://cfbapex.com/data-sources.md", "cfb-apex-data-sources"],
    ["/conferences", "https://cfbapex.com/conferences.md", "cfb-apex-conferences"],
    ["/about", "https://cfbapex.com/about.md", "cfb-apex-about"],
  ]) {
    const res = await fetchWorker(route, { headers: { accept: "text/html" } });
    assert.equal(res.status, 200, route);
    assert.ok(
      (res.headers.get("link") ?? "").includes(
        `<${expectedLink}>; rel="alternate"; type="text/markdown"`,
      ),
      `${route}: unexpected Link header ${res.headers.get("link")}`,
    );
    assert.match(res.headers.get("vary") ?? "", /\bAccept\b/i, route);
    const html = await res.text();
    assert.match(html, new RegExp(`<article id="${articleId}"`), route);
    const expectedDate = route === "/playoff-bracket" ? "2026-12-19"
      : route === "/" || route === "/conferences" ? "2026-12-25" : "2026-12-14";
    assert.match(html, new RegExp("Last updated:\\s*" + expectedDate), route);
    assert.match(html, /class="aeo-bluf"/, route);
    assert.match(html, /aria-label="Key facts"/, route);
    assert.doesNotMatch(html, /toolautosubmit/i, route);
    const ldBlocks = [
      ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ].map((match) => JSON.parse(match[1]));
    assert.ok(ldBlocks.length >= 2, `${route} should include global graph + FAQPage JSON-LD`);
    assert.ok(
      ldBlocks.some((doc) => doc["@type"] === "FAQPage"),
      `${route} missing FAQPage JSON-LD`,
    );
  }

  // Homepage includes required 12-team CFP format & conditional sections
  const homeHtml = await (await fetchWorker("/", { headers: { accept: "text/html" } })).text();
  assert.match(homeHtml, /id="college-football-playoff-12-team-format-2026"/);
  assert.match(homeHtml, /id="when-to-use-cfb-apex"/);
  assert.match(homeHtml, /Oak and Main Developers LLC/);

  // Public non-PII lookup forms expose WebMCP without toolautosubmit; newsletter has no WebMCP
  const searchHtml = await (
    await fetchWorker("/search", { headers: { accept: "text/html" } })
  ).text();
  assert.match(searchHtml, /toolname="search_cfb_apex_fbs"/);
  assert.doesNotMatch(searchHtml, /toolautosubmit/i);

  const newsletterHtml = await (
    await fetchWorker("/newsletter", { headers: { accept: "text/html" } })
  ).text();
  assert.doesNotMatch(newsletterHtml, /toolname=|toolautosubmit/i);

  // Non-mirrored route must not advertise a nonexistent alternate .md Link header
  const scoresRes = await fetchWorker("/scores", { headers: { accept: "text/html" } });
  assert.equal(scoresRes.status, 200);
  assert.doesNotMatch(scoresRes.headers.get("link") ?? "", /type="text\/markdown"/i);
  assert.match(scoresRes.headers.get("vary") ?? "", /\bAccept\b/i);
});
