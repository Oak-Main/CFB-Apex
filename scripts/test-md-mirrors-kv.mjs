import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkBundle, findStale, verifyLive, expectedKeys, digest, captureReceipt, validateReceipt, assertFresh, validateBackup } from "./md-mirrors-kv.mjs";

const HOST = "cfbapex.com";
const good = [{ key: "cfbapex.com/about.md", value: "# About\n" }, { key: "cfbapex.com/llms.txt", value: "# CFB Apex\n" }];
const live = (pages) => async (url) => {
  const body = pages[url.replace("https://", "")];
  return new Response(body ?? "", { status: body === undefined ? 404 : 200 });
};
const current = { "cfbapex.com/about.md": "# About\n", "cfbapex.com/llms.txt": "# CFB Apex\n" };

test("a bundle for this hostname passes", () => checkBundle(good, HOST));

test("any key outside the hostname is refused", () => {
  for (const key of ["refund-radar.com/index.md", "www.cfbapex.com/about.md", "cfbapex.com.example.com/about.md", "cfbapex.comx/about.md", "cfbapex.com", undefined]) {
    assert.throws(() => checkBundle([...good, { key, value: "x" }], HOST), /outside cfbapex\.com\//, String(key));
  }
});

test("empty bundles and empty pages are refused", () => {
  assert.throws(() => checkBundle([], HOST), /no entries/);
  assert.throws(() => checkBundle([{ key: "cfbapex.com/about.md", value: " " }], HOST), /no content/);
});

test("old text, errors and missing pages all count as stale", async () => {
  assert.deepEqual(await findStale(good, live(current)), []);
  assert.deepEqual(await findStale(good, live({ ...current, "cfbapex.com/about.md": "# Old\n" })), ["cfbapex.com/about.md (old text)"]);
  assert.deepEqual(await findStale(good, live({ "cfbapex.com/about.md": "# About\n" })), ["cfbapex.com/llms.txt (HTTP 404)"]);
  assert.deepEqual(await findStale(good.slice(0, 1), async () => { throw new Error("offline"); }), ["cfbapex.com/about.md (offline)"]);
});

test("verification waits for KV to catch up, then gives up", async () => {
  let calls = 0;
  const late = async (url) => live(++calls > 2 ? current : {})(url);
  const quiet = { delayMs: 0, log: () => {} };
  assert.deepEqual(await verifyLive(good, { ...quiet, attempts: 3, fetchImpl: late }), []);
  assert.equal((await verifyLive(good, { ...quiet, attempts: 2, fetchImpl: live({}) })).length, 2);
});

const complete = expectedKeys(HOST).map(key => ({ key, value: "# Test\n" }));
const bytes = Buffer.from(JSON.stringify(complete));
const finals = Buffer.from('{"schema":"cfb-apex-postseason-finals/v1"}\n');
const release = { schema: "cfb-apex-public-release/v1", sourceSha: "a".repeat(40), inputSha256: "b".repeat(64) };
const receipt = captureReceipt(HOST, bytes, finals, release);

test("production refuses incomplete, unexpected, duplicate or metadata-bearing keys", () => {
  assert.equal(complete.length, 13);
  checkBundle(complete, HOST, { complete: true });
  assert.throws(() => checkBundle(complete.slice(1), HOST, { complete: true }), /incomplete exact key set/);
  assert.throws(() => checkBundle([...complete, { ...complete[0] }], HOST, { complete: true }), /duplicate key/);
  assert.throws(() => checkBundle([{ key: HOST + "/../../other.md", value: "x" }], HOST), /exact allowlist/);
  assert.throws(() => checkBundle([{ ...complete[0], expiration: 2 }], HOST), /unexpected fields/);
});

test("input receipt binds the full bundle and checks exact finals digest", () => {
  assert.equal(receipt.finalsSha256, digest(finals));
  assert.equal(receipt.bundleSha256, digest(bytes));
  validateReceipt(receipt, HOST, bytes);
  assert.throws(() => validateReceipt(receipt, HOST, Buffer.from(JSON.stringify(complete.map(x => ({ ...x, value: "# Different" }))))), /digest mismatch/);
  assert.throws(() => captureReceipt(HOST, bytes, finals, { ...release, schema: "invalid" }), /public release identity/);
});

function sources({ live = release, finalsBytes = finals, badRef = false, status = 200 } = {}) {
  return async url => {
    if (url.startsWith("https://" + HOST + "/api/release?")) return Response.json(live, { status });
    if (url.endsWith("/git/ref/heads/main")) return Response.json({ object: { type: "commit", sha: badRef ? "broken" : "c".repeat(40) } });
    assert.ok(url.endsWith("?ref=" + "c".repeat(40)), "finals must use exact freshly resolved main commit");
    return new Response(finalsBytes);
  };
}

test("freshness succeeds only for matching public release and immutable current finals", async () => {
  const state = await assertFresh(receipt, HOST, bytes, { fetchImpl: sources() });
  assert.equal(state.sourceSha, release.sourceSha);
  assert.equal(state.mainSha, "c".repeat(40));
  await assert.rejects(assertFresh(receipt, HOST, bytes, { fetchImpl: sources({ live: { ...release, sourceSha: "d".repeat(40) } }) }), /Live release changed/);
  await assert.rejects(assertFresh(receipt, HOST, bytes, { fetchImpl: sources({ live: { ...release, inputSha256: "d".repeat(64) } }) }), /Live release changed/);
  await assert.rejects(assertFresh(receipt, HOST, bytes, { fetchImpl: sources({ finalsBytes: Buffer.from("new finals") }) }), /Current finals changed/);
  await assert.rejects(assertFresh(receipt, HOST, bytes, { fetchImpl: sources({ badRef: true }) }), /main ref is unreadable/);
  await assert.rejects(assertFresh(receipt, HOST, bytes, { fetchImpl: sources({ status: 503 }) }), /Freshness check failed/);
});

test("backup must contain recoverable exact prior values and no unhandled metadata", () => {
  const backup = { success: true, result: { values: Object.fromEntries(complete.map(e => [e.key, { value: e.value, metadata: null }])) } };
  assert.equal(validateBackup(HOST, backup, bytes), digest(bytes));
  const changed = structuredClone(backup);
  changed.result.values[complete[0].key].value = "different";
  assert.throws(() => validateBackup(HOST, changed, bytes), /backup value mismatch/);
  const metadata = structuredClone(backup);
  metadata.result.values[complete[0].key].metadata = { preserve: true };
  assert.throws(() => validateBackup(HOST, metadata, bytes), /existing metadata/);
  const missing = structuredClone(backup);
  delete missing.result.values[complete[0].key];
  assert.throws(() => validateBackup(HOST, missing, bytes), /Incomplete or unexpected/);
});

test("publish workflow shares the trusted production group, pins inputs and checks backup/freshness order", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
  const workflow = read("../.github/workflows/publish-mirrors.yml");
  const publisher = read("../.github/workflows/production-publisher.yml");
  const group = publisher.match(/group:\s*(cfb-apex-production-[a-z0-9-]+)/)?.[1];
  assert.ok(group);
  assert.ok(workflow.includes("group: " + group));
  assert.doesNotMatch(workflow, /cancel-in-progress: true|ref: main\s/);
  assert.ok(workflow.includes("ref: ${{ vars.CFB_CONTROLLER_SHA }}"));
  const pre = workflow.indexOf("Validate exact input receipt and all 13 allowed keys after approval");
  const backup = workflow.indexOf("Retain verified pre-write backup");
  const fresh = workflow.indexOf("Refuse a stale candidate immediately before the write");
  const write = workflow.indexOf("Publish Markdown mirrors to KV");
  const after = workflow.indexOf("Verify source identity and every public mirror after the write");
  assert.ok(pre > 0 && pre < backup && backup < fresh && fresh < write && write < after);
  assert.equal((workflow.match(/wrangler kv bulk put/g) ?? []).length, 1);
  assert.match(workflow, /grep -iq '\^expiration:'/);
  assert.match(workflow, /md-mirrors-kv\.mjs backup cfbapex\.com/);
});

test("every multiline publisher shell block is valid bash in CI", { skip: process.platform === "win32" }, () => {
  const lines = readFileSync(new URL("../.github/workflows/publish-mirrors.yml", import.meta.url), "utf8").split("\n");
  let checked = 0;
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(\s*)run: (\||>-)\s*$/);
    if (!match) continue;
    const indent = match[1].length;
    const block = [];
    while (i + 1 < lines.length && (!lines[i + 1].trim() || lines[i + 1].match(/^\s*/)[0].length > indent)) {
      block.push(lines[++i].slice(indent + 2));
    }
    const script = match[2] === ">-" ? block.map(line => line.trim()).join(" ") : block.join("\n");
    const result = spawnSync("bash", ["-n"], { input: script, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || "bash syntax validation failed");
    checked++;
  }
  assert.ok(checked >= 6, "publisher shell blocks must actually be checked");
});
