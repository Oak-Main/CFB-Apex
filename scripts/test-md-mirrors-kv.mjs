import assert from "node:assert/strict";
import test from "node:test";
import { checkBundle, findStale, verifyLive } from "./md-mirrors-kv.mjs";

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
