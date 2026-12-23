#!/usr/bin/env node
/**
 * Render built Vinext SSR routes from dist/server/index.js inside workerd (Miniflare)
 * into static HTML snapshots under dist/_aeo_html for compile_md_mirrors.py and
 * aeo_build_linter.py.
 */
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const siteDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoDir = resolve(siteDir, "..", "..");
const configPath = resolve(repoDir, "aeo.config.json");
const outDir = resolve(siteDir, "dist", "_aeo_html");

const aeoConfig = JSON.parse(readFileSync(configPath, "utf8"));
// The live site adds later finals from this file on main without a release, so the
// snapshot reads the committed copy. Every other outbound request stays disabled.
const FINALS_URL =
  "https://raw.githubusercontent.com/Oak-Main/CFB-Apex/main/apps/site/data/postseason-finals.json";
const finalsFile = readFileSync(resolve(siteDir, "data", "postseason-finals.json"), "utf8");
const deployConfig = readFileSync(resolve(siteDir, "wrangler.deploy.jsonc"), "utf8");
const compatibilityDate = deployConfig.match(/"compatibility_date":\s*"([\d-]+)"/)?.[1];
const compatibilityFlags = JSON.parse(
  deployConfig.match(/"compatibility_flags":\s*(\[[^\]]*\])/)?.[1] ?? "[]",
);
assert.ok(compatibilityDate, "compatibility_date missing from wrangler.deploy.jsonc");

const modulesRoot = resolve(siteDir, "dist", "server");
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
  outboundService: (request) =>
    request.url === FINALS_URL
      ? new Response(finalsFile, { headers: { "content-type": "application/json" } })
      : new Response("Outbound requests are disabled during AEO HTML capture", { status: 503 }),
  serviceBindings: {
    ASSETS: () => new Response("Not found", { status: 404 }),
  },
}));

try {
  mkdirSync(outDir, { recursive: true });
  const pages = Array.isArray(aeoConfig.pages) ? aeoConfig.pages : [];
  assert.ok(pages.length > 0, "aeo.config.json must declare at least one page");

  for (const page of pages) {
    const route = page.path;
    const relFile = page.file;
    assert.ok(typeof route === "string" && route.startsWith("/"), `Invalid route: ${route}`);
    assert.ok(typeof relFile === "string" && relFile.endsWith(".html"), `Invalid file: ${relFile}`);

    const req = new Request(`http://localhost${route}`, {
      headers: {
        accept: "text/html",
        "x-forwarded-host": "cfbapex.com",
        "x-forwarded-proto": "https",
      },
    });
    const res = await runtime.dispatchFetch(req.url, req);
    assert.equal(res.status, 200, `Route ${route} returned HTTP ${res.status}`);
    const contentType = res.headers.get("content-type") ?? "";
    assert.match(contentType, /^text\/html\b/i, `Route ${route} is not text/html`);
    const linkHeader = res.headers.get("link") ?? "";
    assert.match(
      linkHeader,
      /<https:\/\/cfbapex\.com\/[^>]*\.md>;\s*rel="alternate";\s*type="text\/markdown"/i,
      `Route ${route} missing Link alternate markdown header`,
    );
    const varyHeader = res.headers.get("vary") ?? "";
    assert.match(varyHeader, /\bAccept\b/i, `Route ${route} missing Vary: Accept`);

    const html = await res.text();
    const targetPath = resolve(outDir, relFile);
    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, html, "utf8");
    console.log(`Rendered ${route} -> dist/_aeo_html/${relFile} (${html.length} bytes)`);
  }
} finally {
  await runtime.dispose();
}
