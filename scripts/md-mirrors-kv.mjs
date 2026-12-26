#!/usr/bin/env node
/* Guard and verify the Markdown mirrors that a deploy writes to AEO_MD_KV.
 *
 *   node scripts/md-mirrors-kv.mjs check  <hostname> <kv_upload.json>
 *   node scripts/md-mirrors-kv.mjs verify <hostname> <kv_upload.json>
 *
 * The namespace is shared by about 70 hostnames, so `check` requires the exact
 * reviewed 13-key set with no foreign keys or extra fields. `verify` fetches every key as
 * https://<key> and exits 1 if a live response still differs from the bundle
 * after three minutes (KV is eventually consistent).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

const HOST = "cfbapex.com";
const REPO = "https://api.github.com/repos/Oak-Main/CFB-Apex";
const FINAL_PATH = "apps/site/data/postseason-finals.json";
const hex40 = /^[0-9a-f]{40}$/;
const hex64 = /^[0-9a-f]{64}$/;
const mirrorSlugs = ["index", "playoff-bracket", "methodology", "data-sources", "conferences", "about"];

export function expectedKeys(host) {
  if (host !== HOST) throw new Error("Only the reviewed cfbapex.com publisher scope is supported");
  return ["llms.txt", ...mirrorSlugs.flatMap(slug => [slug + ".md", "aeo/" + slug + ".md"])].map(path => host + "/" + path);
}

export function checkBundle(entries, host, { complete = false } = {}) {
  const allowed = new Set(expectedKeys(host));
  if (!Array.isArray(entries) || !entries.length) throw new Error("Refusing KV bundle: it has no entries");
  const seen = new Set();
  for (const e of entries) {
    if (typeof e?.key !== "string" || !e.key.startsWith(host + "/")) throw new Error("Refusing KV bundle: key outside " + host + "/");
    if (!allowed.has(e.key)) throw new Error("Refusing KV bundle: key not on the exact allowlist: " + e.key);
    if (seen.has(e.key)) throw new Error("Refusing KV bundle: duplicate key " + e.key);
    if (Object.keys(e).sort().join(",") !== "key,value") throw new Error("Refusing KV bundle: unexpected fields for " + e.key);
    if (typeof e.value !== "string" || !e.value.trim()) throw new Error("Refusing KV bundle: " + e.key + " has no content");
    seen.add(e.key);
  }
  if (complete && seen.size !== allowed.size) throw new Error("Refusing KV bundle: incomplete exact key set");
}

export const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** The backup must be an exact, non-expiring text restore set for these keys.
 * The workflow independently checks each GET's expiration header and bytes. */
export function validateBackup(host, bulk, restoreBytes) {
  const restore = JSON.parse(restoreBytes);
  checkBundle(restore, host, { complete: true });
  const values = bulk?.result?.values;
  if (bulk?.success !== true || !values || Object.keys(values).sort().join(",") !== expectedKeys(host).sort().join(",")) {
    throw new Error("Incomplete or unexpected KV backup keys");
  }
  for (const entry of restore) {
    const actual = values[entry.key];
    if (!actual || typeof actual !== "object" || actual.value !== entry.value ||
        (actual.metadata != null && !(typeof actual.metadata === "object" && !Array.isArray(actual.metadata) && Object.keys(actual.metadata).length === 0))) {
      throw new Error("KV backup value mismatch or existing metadata for " + entry.key);
    }
  }
  return digest(restoreBytes);
}

function releaseIdentity(release) {
  if (release?.schema !== "cfb-apex-public-release/v1" || !hex40.test(release.sourceSha) || !hex64.test(release.inputSha256)) {
    throw new Error("Invalid or missing public release identity");
  }
  return { sourceSha: release.sourceSha, inputSha256: release.inputSha256 };
}

export function captureReceipt(host, bundleBytes, finalsBytes, release) {
  checkBundle(JSON.parse(bundleBytes), host, { complete: true });
  return { schema: "cfb-apex-mirror-input/v1", host, ...releaseIdentity(release),
    finalsSha256: digest(finalsBytes), bundleSha256: digest(bundleBytes) };
}

export function validateReceipt(receipt, host, bundleBytes) {
  checkBundle(JSON.parse(bundleBytes), host, { complete: true });
  if (receipt?.schema !== "cfb-apex-mirror-input/v1" || receipt.host !== host ||
      !hex40.test(receipt.sourceSha) || !hex64.test(receipt.inputSha256) ||
      !hex64.test(receipt.finalsSha256) || receipt.bundleSha256 !== digest(bundleBytes)) {
    throw new Error("Invalid receipt or downloaded bundle digest mismatch");
  }
}

/** No Cloudflare credential is used here. Read current main through the GitHub
 * ref API, then the exact immutable finals blob rather than a cached raw main URL. */
export async function assertFresh(receipt, host, bundleBytes, { fetchImpl = fetch, githubToken = process.env.GH_TOKEN } = {}) {
  validateReceipt(receipt, host, bundleBytes);
  const request = async (url, headers = {}) => {
    const response = await fetchImpl(url, {
      headers: { "Cache-Control": "no-cache", ...headers },
      redirect: "error", signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error("Freshness check failed: HTTP " + response.status + " for " + new URL(url).hostname);
    return response;
  };
  const currentRelease = releaseIdentity(await (await request("https://" + HOST + "/api/release?mirror_check=" + randomUUID())).json());
  if (currentRelease.sourceSha !== receipt.sourceSha || currentRelease.inputSha256 !== receipt.inputSha256) {
    throw new Error("Live release changed since mirror build; refusing stale write");
  }
  const apiHeaders = { Accept: "application/vnd.github+json", ...(githubToken ? { Authorization: "Bearer " + githubToken } : {}) };
  const ref = await (await request(REPO + "/git/ref/heads/main", apiHeaders)).json();
  const sha = ref?.object?.sha;
  if (ref?.object?.type !== "commit" || !hex40.test(sha)) throw new Error("Current main ref is unreadable");
  const finals = Buffer.from(await (await request(REPO + "/contents/" + FINAL_PATH + "?ref=" + sha,
    { ...apiHeaders, Accept: "application/vnd.github.raw+json" })).arrayBuffer());
  if (digest(finals) !== receipt.finalsSha256) throw new Error("Current finals changed since mirror build; refusing stale write");
  return { ...currentRelease, mainSha: sha, finalsSha256: receipt.finalsSha256 };
}

export async function findStale(entries, fetchImpl = fetch) {
  const results = await Promise.all(entries.map(async ({ key, value }) => {
    try {
      const res = await fetchImpl(`https://${key}`, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
      const body = await res.text();
      if (res.status !== 200) return `${key} (HTTP ${res.status})`;
      return body === value ? null : `${key} (old text)`;
    } catch (err) {
      return `${key} (${err.message})`;
    }
  }));
  return results.filter(Boolean);
}

export async function verifyLive(entries, { attempts = 12, delayMs = 15_000, fetchImpl = fetch, log = console.log } = {}) {
  let stale = [];
  for (let attempt = 1; attempt <= attempts; attempt++) {
    stale = await findStale(entries, fetchImpl);
    if (!stale.length) return [];
    log(`attempt ${attempt}: ${stale.length} not current yet: ${stale.join(", ")}`);
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return stale;
}

async function main([command, host, bundlePath, receiptPath, finalsPath, releasePath]) {
  if (!["check", "verify", "capture", "fresh", "backup"].includes(command) || !host || !bundlePath) {
    throw new Error("Usage: md-mirrors-kv.mjs <check|verify|capture|fresh|backup> <hostname> <bundle> [receipt] [finals] [release]");
  }
  const bytes = readFileSync(bundlePath);
  const entries = JSON.parse(bytes);
  checkBundle(entries, host, { complete: true });
  if (command === "backup") {
    if (!receiptPath) throw new Error("Bulk backup response required");
    console.log("Verified full restore-set SHA-256: " + validateBackup(host, JSON.parse(readFileSync(receiptPath, "utf8")), bytes));
    return;
  }
  if (command === "capture") {
    if (!receiptPath || !finalsPath || !releasePath) throw new Error("Receipt, finals and release files required");
    const receipt = captureReceipt(host, bytes, readFileSync(finalsPath), JSON.parse(readFileSync(releasePath, "utf8")));
    writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + "\n", { flag: "wx" });
    console.log("Captured verified mirror inputs: " + receipt.sourceSha + ", " + receipt.finalsSha256);
    return;
  }
  if (command === "fresh") {
    if (!receiptPath) throw new Error("Receipt required for freshness check");
    const state = await assertFresh(JSON.parse(readFileSync(receiptPath, "utf8")), host, bytes);
    console.log("Exact mirror inputs are still current: " + state.sourceSha + ", main " + state.mainSha);
    return;
  }
  if (command === "check") {
    console.log(entries.length + " exact allowlisted KV entries for " + host);
    return;
  }
  const stale = await verifyLive(entries);
  if (stale.length) throw new Error("Live Markdown differs from this build: " + stale.join(", "));
  console.log("All " + entries.length + " live mirrors match this build");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
