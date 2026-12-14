import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalMdPathFor,
  decorateHtmlResponseAndLog,
  handleAeoRequest,
  stripQueryAndHash,
  type AeoD1Database,
  type AeoEnv,
} from "../worker/aeo.ts";

function makeRecorderDb() {
  const inserts: Array<{ sql: string; values: unknown[] }> = [];
  const db: AeoD1Database = {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          bound = values;
          return statement;
        },
        async run() {
          inserts.push({ sql, values: bound });
        },
      };
      return statement;
    },
  };
  return { db, inserts };
}

test("canonicalMdPathFor and stripQueryAndHash normalize paths and strip query strings", () => {
  assert.equal(canonicalMdPathFor("/"), "/index.md");
  assert.equal(canonicalMdPathFor("/playoff-bracket/"), "/playoff-bracket.md");
  assert.equal(canonicalMdPathFor("/methodology?week=14#top"), "/methodology.md");
  assert.equal(stripQueryAndHash("/scores?week=14&utm_source=test#top"), "/scores");
});

test("serves GET/HEAD /llms.txt, /*.md, /aeo/*.md, and Accept: text/markdown from AEO_MD_KV", async () => {
  const { db, inserts } = makeRecorderDb();
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
  };
  const kvStore = new Map<string, string>([
    ["cfbapex.com/llms.txt", "# CFB Apex\n\n- [Home](https://cfbapex.com/index.md)\n"],
    ["cfbapex.com/index.md", "---\ntitle: \"CFB Apex\"\n---\n# CFB Apex\n"],
    ["cfbapex.com/aeo/playoff-bracket.md", "---\ntitle: \"CFP Bracket\"\n---\n# CFP Bracket\n"],
  ]);
  const env: AeoEnv = {
    AEO_MD_KV: {
      async get(key: string) {
        return kvStore.get(key) ?? null;
      },
    },
    AEO_DB: db,
  };

  // Direct /llms.txt GET + HEAD
  const llms = await handleAeoRequest(new Request("https://cfbapex.com/llms.txt"), env, ctx);
  assert.ok(llms);
  assert.equal(llms.status, 200);
  assert.equal(llms.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(llms.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(llms.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(llms.headers.get("Vary"), "Accept");
  assert.match(await llms.text(), /# CFB Apex/);

  const llmsHead = await handleAeoRequest(
    new Request("https://cfbapex.com/llms.txt", { method: "HEAD" }),
    env,
    ctx,
  );
  assert.ok(llmsHead);
  assert.equal(llmsHead.status, 200);
  assert.equal(await llmsHead.text(), "");

  // /aeo/*.md alias and direct /*.md resolution
  const bracketAlias = await handleAeoRequest(
    new Request("https://cfbapex.com/aeo/playoff-bracket.md"),
    env,
    ctx,
  );
  assert.ok(bracketAlias);
  assert.equal(bracketAlias.status, 200);
  assert.match(await bracketAlias.text(), /# CFP Bracket/);

  const bracketDirect = await handleAeoRequest(
    new Request("https://cfbapex.com/playoff-bracket.md"),
    env,
    ctx,
  );
  assert.ok(bracketDirect);
  assert.equal(bracketDirect.status, 200);

  // Accept: text/markdown negotiation with AI bot UA + query string stripped in telemetry
  const negotiated = await handleAeoRequest(
    new Request("https://cfbapex.com/?week=14&ref=secret", {
      headers: {
        Accept: "text/markdown, text/html;q=0.9",
        "User-Agent": "OAI-SearchBot/1.0",
        "Signature-Agent": '"https://chatgpt.com"',
      },
    }),
    env,
    ctx,
  );
  await Promise.all(pending);
  assert.ok(negotiated);
  assert.equal(negotiated.status, 200);
  assert.equal(negotiated.headers.get("Content-Type"), "text/markdown; charset=utf-8");
  assert.equal(negotiated.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].values[0], "cfbapex.com");
  assert.equal(inserts[0].values[1], "/");
  assert.equal(inserts[0].values[3], "ChatGPT-Signature-Agent");
  assert.equal(inserts[0].values[7], 1);
});

test("falls back to ASSETS when AEO_MD_KV misses, and enforces 405/404 boundaries", async () => {
  const env: AeoEnv = {
    AEO_MD_KV: {
      async get() {
        return null;
      },
    },
    ASSETS: {
      async fetch(req: Request) {
        const path = new URL(req.url).pathname;
        if (path === "/methodology.md") {
          return new Response("# Methodology\n", {
            status: 200,
            headers: { "Content-Type": "text/markdown; charset=utf-8" },
          });
        }
        return new Response("<html>Not found</html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      },
    },
  };

  const fallback = await handleAeoRequest(
    new Request("https://cfbapex.com/methodology.md"),
    env,
  );
  assert.ok(fallback);
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(await fallback.text(), "# Methodology\n");

  // HTML asset fallback must never leak as markdown
  const htmlFallback = await handleAeoRequest(
    new Request("https://cfbapex.com/missing.md"),
    env,
  );
  assert.ok(htmlFallback);
  assert.equal(htmlFallback.status, 404);

  // Unsafe method on /llms.txt returns 405; query strings on .md return 404
  const postLlms = await handleAeoRequest(
    new Request("https://cfbapex.com/llms.txt", { method: "POST" }),
    env,
  );
  assert.ok(postLlms);
  assert.equal(postLlms.status, 405);
  assert.equal(postLlms.headers.get("Allow"), "GET, HEAD");

  const queryMd = await handleAeoRequest(
    new Request("https://cfbapex.com/index.md?x=1"),
    env,
  );
  assert.ok(queryMd);
  assert.equal(queryMd.status, 404);

  // Accept: text/markdown on API routes passes through (returns null)
  const apiReq = await handleAeoRequest(
    new Request("https://cfbapex.com/api/gameday", {
      headers: { Accept: "text/markdown" },
    }),
    env,
  );
  assert.equal(apiReq, null);
});

test("appends Link alternate Markdown on mirrored HTML routes, Vary: Accept on HTML, and strips query strings in AI telemetry", async () => {
  const { db, inserts } = makeRecorderDb();
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
  };
  const req = new Request("https://cfbapex.com/playoff-bracket?week=14&token=ignore", {
    headers: {
      Accept: "text/html",
      Referer: "https://perplexity.ai/search?q=cfb",
    },
  });
  const htmlRes = new Response("<!doctype html><html><body>ok</body></html>", {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });

  const decorated = decorateHtmlResponseAndLog(req, htmlRes, { AEO_DB: db }, ctx);
  await Promise.all(pending);

  assert.equal(
    decorated.headers.get("Link"),
    '<https://cfbapex.com/playoff-bracket.md>; rel="alternate"; type="text/markdown"',
  );
  assert.equal(decorated.headers.get("Vary"), "Accept");
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].values[1], "/playoff-bracket");
  assert.equal(inserts[0].values[2], "AI_REFERER_VISIT");
  assert.equal(inserts[0].values[6], "perplexity.ai");

  // Non-mirrored HTML routes get Vary: Accept without advertising a nonexistent .md mirror
  const scoresRes = decorateHtmlResponseAndLog(
    new Request("https://cfbapex.com/scores?week=14", {
      headers: {
        Accept: "text/html",
        "Signature-Agent": '"https://chatgpt.com.evil.example"',
      },
    }),
    new Response("<!doctype html><html><body>scores</body></html>", {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }),
    { AEO_DB: db },
    ctx,
  );
  await Promise.all(pending);
  assert.equal(scoresRes.headers.get("Link"), null);
  assert.equal(scoresRes.headers.get("Vary"), "Accept");
  assert.equal(inserts.length, 1, "spoofed Signature-Agent host must not log ChatGPT telemetry");

  // Non-HTML JSON responses must not receive Link alternate Markdown
  const jsonRes = new Response('{"ok":true}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
  const decoratedJson = decorateHtmlResponseAndLog(
    new Request("https://cfbapex.com/api/health"),
    jsonRes,
    { AEO_DB: db },
    ctx,
  );
  assert.equal(decoratedJson.headers.get("Link"), null);
});

test("records stateless POST /_aeo/attribution stripping query strings and supports NO_TELEMETRY_HOSTS override", async () => {
  const { db, inserts } = makeRecorderDb();
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
  };

  const okRes = await handleAeoRequest(
    new Request("https://cfbapex.com/_aeo/attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "claude",
        page_path: "/playoff-bracket?utm_source=ai&token=abc#section",
      }),
    }),
    { AEO_DB: db },
    ctx,
  );
  await Promise.all(pending);
  assert.ok(okRes);
  assert.equal(okRes.status, 202);
  assert.equal(okRes.headers.get("X-Robots-Tag"), "noindex");
  assert.deepEqual(await okRes.json(), { ok: true, recorded: "claude" });
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].values[1], "/playoff-bracket");
  assert.equal(inserts[0].values[2], "DARK_FUNNEL_POLL");
  assert.equal(inserts[0].values[8], "claude");

  const blockedRes = await handleAeoRequest(
    new Request("https://cfbapex.com/_aeo/attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "chatgpt", page_path: "/" }),
    }),
    { AEO_DB: db, NO_TELEMETRY_HOSTS: "cfbapex.com" },
    ctx,
  );
  assert.ok(blockedRes);
  assert.equal(blockedRes.status, 405);
  assert.equal(inserts.length, 1);
});
