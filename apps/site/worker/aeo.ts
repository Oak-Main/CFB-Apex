/**
 * Native Cloudflare Worker Agent Experience (AX) & AI telemetry layer for cfbapex.com.
 *
 * Serves /llms.txt, /*.md, /aeo/*.md, and Accept: text/markdown from AEO_MD_KV
 * (with optional ASSETS fallback), appends Link alternate Markdown + Vary: Accept
 * on 200 text/html responses, and records query-stripped AI crawler/referrer
 * and stateless /_aeo/attribution telemetry asynchronously to AEO_DB.
 */

export interface AeoKvStore {
  get(key: string): Promise<string | null>;
}

export interface AeoD1PreparedStatement {
  bind(...values: unknown[]): AeoD1PreparedStatement;
  run(): Promise<unknown>;
}

export interface AeoD1Database {
  prepare(query: string): AeoD1PreparedStatement;
}

export interface AeoAssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface AeoEnv {
  ASSETS?: AeoAssetsFetcher;
  AEO_MD_KV?: AeoKvStore;
  AEO_DB?: AeoD1Database;
  NO_TELEMETRY_HOSTS?: string;
}

export interface AeoExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export const CANONICAL_HOST = "cfbapex.com";
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

/**
 * Compiled CITABLE routes with Markdown mirrors (kept aligned with aeo.config.json).
 * Only these routes emit Link: rel="alternate"; type="text/markdown" so crawlers
 * never follow advertised alternate links to 404 responses.
 */
export const MIRRORED_HTML_ROUTES: ReadonlySet<string> = new Set([
  "/",
  "/playoff-bracket",
  "/methodology",
  "/data-sources",
  "/conferences",
  "/about",
]);

const SAFE_MD_PATH =
  /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

const NON_NEGOTIABLE_PREFIXES = [
  "/api/",
  "/feeds/",
  "/_next/",
  "/_vinext/",
  "/admin",
];

const ALLOWED_ATTRIBUTION_SOURCES = new Set([
  "chatgpt",
  "claude",
  "perplexity",
  "google_ai",
  "copilot",
  "search",
  "reddit",
  "direct",
  "other",
]);

const AI_BOT_PATTERNS: ReadonlyArray<{
  family: string;
  pattern: RegExp;
  eventType: "AI_BOT_CRAWL" | "AI_AGENT_FETCH";
}> = [
  { family: "OAI-SearchBot", pattern: /OAI-SearchBot/i, eventType: "AI_BOT_CRAWL" },
  { family: "ChatGPT-User", pattern: /ChatGPT-User/i, eventType: "AI_AGENT_FETCH" },
  { family: "GPTBot", pattern: /GPTBot/i, eventType: "AI_BOT_CRAWL" },
  { family: "Claude-SearchBot", pattern: /Claude-SearchBot/i, eventType: "AI_BOT_CRAWL" },
  { family: "Claude-User", pattern: /Claude-User/i, eventType: "AI_AGENT_FETCH" },
  { family: "Claude-Agent", pattern: /Claude-Agent/i, eventType: "AI_AGENT_FETCH" },
  { family: "ClaudeBot", pattern: /ClaudeBot/i, eventType: "AI_BOT_CRAWL" },
  { family: "PerplexityBot", pattern: /PerplexityBot/i, eventType: "AI_BOT_CRAWL" },
  { family: "Perplexity-User", pattern: /Perplexity-User/i, eventType: "AI_AGENT_FETCH" },
];

const AI_REFERER_HOSTS = new Set([
  "chatgpt.com",
  "chat.openai.com",
  "claude.ai",
  "perplexity.ai",
  "www.perplexity.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "you.com",
  "phind.com",
]);

export interface TelemetrySignal {
  eventType:
    | "AI_BOT_CRAWL"
    | "AI_AGENT_FETCH"
    | "AI_REFERER_VISIT"
    | "MARKDOWN_NEGOTIATION";
  agentFamily: string;
  userAgent: string | null;
  signatureAgent: string | null;
  refererHost: string | null;
}

export function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/^www\./, "");
}

export function stripQueryAndHash(rawPath: string): string {
  const withoutQuery = rawPath.split(/[?#]/, 1)[0] ?? "/";
  const normalized = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  return normalized.slice(0, 256);
}

export function canonicalMdPathFor(pathname: string): string {
  const clean = stripQueryAndHash(pathname);
  if (clean === "/" || clean === "") return "/index.md";
  if (clean.endsWith(".md")) return clean;
  return `${clean.replace(/\/+$/, "")}.md`;
}

export function acceptsMarkdown(request: Request): boolean {
  const accept = request.headers.get("Accept") || "";
  if (!accept) return false;
  let markdownQ = -1;
  let htmlQ = -1;
  for (const rawRange of accept.split(",")) {
    const parts = rawRange.split(";").map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) continue;
    const mediaType = parts[0].toLowerCase();
    if (mediaType !== "text/markdown" && mediaType !== "text/html") continue;
    let q = 1;
    for (const param of parts.slice(1)) {
      const [key, val] = param.split("=").map((item) => item.trim());
      if (key?.toLowerCase() === "q") {
        const parsed = Number.parseFloat(val ?? "");
        q = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
        break;
      }
    }
    if (mediaType === "text/markdown") {
      markdownQ = Math.max(markdownQ, q);
    } else {
      htmlQ = Math.max(htmlQ, q);
    }
  }
  return markdownQ > 0 && markdownQ >= htmlQ;
}

export function isNoTelemetryHost(hostname: string, env: AeoEnv): boolean {
  if (!env.NO_TELEMETRY_HOSTS) return false;
  const h = hostname.trim().toLowerCase();
  const apex = normalizeHost(h);
  const blocked = new Set(
    env.NO_TELEMETRY_HOSTS.split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );
  return blocked.has(h) || blocked.has(apex);
}

function resolveTelemetryHost(request: Request, url: URL): string {
  const forwarded = request.headers.get("x-forwarded-host")?.split(",", 1)[0]?.trim();
  const candidate = (forwarded || url.hostname || CANONICAL_HOST).toLowerCase();
  return candidate.replace(/:\d+$/, "");
}

function isChatGptSignatureAgent(signatureHeader: string): boolean {
  if (!signatureHeader) return false;
  const tokens = signatureHeader.split(/[\s,;]+/).filter(Boolean);
  for (const rawToken of tokens) {
    const cleaned = rawToken.replace(/^[a-z0-9_-]+=/i, "").replace(/^"+|"+$/g, "");
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === "https:" && parsed.hostname.toLowerCase() === "chatgpt.com") {
        return true;
      }
    } catch {
      // Ignore non-URL tokens in structured Signature-Agent fields.
    }
  }
  return false;
}

export function detectTelemetrySignal(
  request: Request,
  acceptMd: boolean,
): TelemetrySignal | null {
  const ua = request.headers.get("User-Agent") || "";
  const sig = request.headers.get("Signature-Agent") || "";
  const referer = request.headers.get("Referer") || "";

  if (isChatGptSignatureAgent(sig)) {
    return {
      eventType: "AI_AGENT_FETCH",
      agentFamily: "ChatGPT-Signature-Agent",
      userAgent: ua.slice(0, 256) || null,
      signatureAgent: sig.slice(0, 256),
      refererHost: null,
    };
  }

  for (const bot of AI_BOT_PATTERNS) {
    if (bot.pattern.test(ua)) {
      return {
        eventType: bot.eventType,
        agentFamily: bot.family,
        userAgent: ua.slice(0, 256),
        signatureAgent: sig ? sig.slice(0, 256) : null,
        refererHost: null,
      };
    }
  }

  if (referer) {
    try {
      const refHost = new URL(referer).hostname.toLowerCase();
      if (AI_REFERER_HOSTS.has(refHost)) {
        return {
          eventType: "AI_REFERER_VISIT",
          agentFamily: `Referer:${refHost}`,
          userAgent: ua.slice(0, 256) || null,
          signatureAgent: null,
          refererHost: refHost,
        };
      }
    } catch {
      // Ignore malformed Referer headers.
    }
  }

  if (acceptMd) {
    return {
      eventType: "MARKDOWN_NEGOTIATION",
      agentFamily: "Accept-Markdown",
      userAgent: ua.slice(0, 256) || null,
      signatureAgent: sig ? sig.slice(0, 256) : null,
      refererHost: null,
    };
  }

  return null;
}

export async function logAeoTelemetry(
  env: AeoEnv,
  host: string,
  path: string,
  eventType: string,
  agentFamily: string,
  userAgent: string | null,
  signatureAgent: string | null,
  refererHost: string | null,
  acceptMarkdown: boolean,
  attributionSource: string | null,
  httpStatus: number,
): Promise<void> {
  if (!env.AEO_DB) return;
  const cleanPath = stripQueryAndHash(path);
  try {
    await env.AEO_DB.prepare(
      `INSERT INTO ai_telemetry_events (
        host, path, event_type, agent_family, user_agent, signature_agent,
        referer_host, accept_markdown, attribution_source, http_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        normalizeHost(host) || CANONICAL_HOST,
        cleanPath,
        eventType,
        agentFamily.slice(0, 128),
        userAgent,
        signatureAgent,
        refererHost,
        acceptMarkdown ? 1 : 0,
        attributionSource,
        httpStatus,
      )
      .run();
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "aeo_telemetry_insert_failed",
        error: String(error),
      }),
    );
  }
}

function scheduleTelemetry(promise: Promise<void>, ctx?: AeoExecutionContext) {
  if (ctx) {
    ctx.waitUntil(promise);
  }
}

const LLMS_FALLBACK = `# CFB Apex

> Independent college football scores, verified broadcast schedules, and dated postseason guides.

## Football schedule and results

- [Bowl and College Football Playoff TV schedule](https://cfbapex.com/watch#postseason): Dated bowl and CFP rows, kickoff times, and networks.
- [December 15 bowls](https://cfbapex.com/watch#december-15-bowls): Bowl pairings, Eastern and Pacific kickoff times, and school sources.
- [College football scores](https://cfbapex.com/scores): Current and archived FBS results.
- [Army–Navy 2026 result](https://cfbapex.com/games/2026-12-12-navy-at-army): Game result and sources.
- [2026 Heisman Trophy](https://cfbapex.com/heisman): Official result and dated coverage.
- [Data sources](https://cfbapex.com/data-sources): Source dates and verification.
`;

async function lookupMarkdownMirror(
  env: AeoEnv,
  host: string,
  lookupPath: string,
  assetOrigin: string,
): Promise<string | null> {
  if (env.AEO_MD_KV) {
    const candidates = new Set<string>();
    const hosts = [host.toLowerCase(), normalizeHost(host), CANONICAL_HOST];
    for (const h of hosts) {
      if (!h) continue;
      candidates.add(`${h}${lookupPath}`);
      if (lookupPath !== "/llms.txt" && !lookupPath.startsWith("/aeo/")) {
        const slug = lookupPath.replace(/^\//, "");
        candidates.add(`${h}/aeo/${slug}`);
      }
    }
    for (const key of candidates) {
      const value = await env.AEO_MD_KV.get(key);
      if (value !== null) return value;
    }
  }

  if (env.ASSETS) {
    const assetPaths = new Set<string>([lookupPath]);
    if (lookupPath.startsWith("/aeo/")) {
      assetPaths.add(`/${lookupPath.slice("/aeo/".length)}`);
    }
    for (const assetPath of assetPaths) {
      try {
        const assetRes = await env.ASSETS.fetch(
          new Request(new URL(assetPath, assetOrigin).toString(), { method: "GET" }),
        );
        if (!assetRes.ok) continue;
        const ct = (assetRes.headers.get("Content-Type") || "").toLowerCase();
        if (ct.includes("text/html")) continue;
        return await assetRes.text();
      } catch {
        // Ignore missing static asset fallback.
      }
    }
  }

  return lookupPath === "/llms.txt" ? LLMS_FALLBACK : null;
}

async function handleAttributionPoll(
  request: Request,
  url: URL,
  host: string,
  env: AeoEnv,
  ctx?: AeoExecutionContext,
): Promise<Response> {
  if (isNoTelemetryHost(host, env)) {
    return new Response(null, {
      status: 405,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (request.method !== "POST") {
    return new Response(null, {
      status: 405,
      headers: {
        Allow: "POST, OPTIONS",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  let body: { source?: unknown; page_path?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw.length > 2048) {
      return Response.json(
        { ok: false, error: "Payload too large" },
        {
          status: 413,
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex",
            "X-Content-Type-Options": "nosniff",
          },
        },
      );
    }
    body = JSON.parse(raw || "{}");
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON" },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }

  const source =
    typeof body.source === "string" ? body.source.trim().toLowerCase() : "";
  if (!ALLOWED_ATTRIBUTION_SOURCES.has(source)) {
    return Response.json(
      { ok: false, error: "Unsupported attribution source" },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }

  const pagePath =
    typeof body.page_path === "string" && body.page_path.startsWith("/")
      ? stripQueryAndHash(body.page_path).slice(0, 200)
      : "/";

  const writePromise = logAeoTelemetry(
    env,
    host || url.hostname,
    pagePath,
    "DARK_FUNNEL_POLL",
    `Poll:${source}`,
    null,
    null,
    null,
    false,
    source,
    202,
  );
  if (ctx) {
    ctx.waitUntil(writePromise);
  } else {
    await writePromise;
  }

  return Response.json(
    { ok: true, recorded: source },
    {
      status: 202,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

function markdownResponse(method: string, content: string): Response {
  return new Response(method === "HEAD" ? null : content, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=300",
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      Vary: "Accept",
    },
  });
}

function isNonNegotiablePath(pathname: string): boolean {
  return NON_NEGOTIABLE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix),
  );
}

/**
 * Intercepts /_aeo/attribution, /llms.txt, /*.md, /aeo/*.md, and Accept: text/markdown.
 * Returns null when normal app-router handling should continue.
 */
export async function handleAeoRequest(
  request: Request,
  env: AeoEnv,
  ctx?: AeoExecutionContext,
): Promise<Response | null> {
  const url = new URL(request.url);
  const host = resolveTelemetryHost(request, url);

  if (url.pathname === "/_aeo/attribution") {
    return handleAttributionPoll(request, url, host, env, ctx);
  }

  const isLlms = url.pathname === "/llms.txt";
  const isMdRoute = SAFE_MD_PATH.test(url.pathname);
  const isUnsafeMdAttempt =
    !isMdRoute &&
    (url.pathname.toLowerCase().endsWith(".md") || url.pathname.startsWith("/aeo/"));
  const wantMarkdown =
    acceptsMarkdown(request) && !isNonNegotiablePath(url.pathname);

  if (isLlms || isMdRoute || isUnsafeMdAttempt) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, {
        status: 405,
        headers: {
          Allow: "GET, HEAD",
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (isUnsafeMdAttempt || url.search) {
      return new Response(null, {
        status: 404,
        headers: {
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  if (
    isLlms ||
    isMdRoute ||
    (wantMarkdown && (request.method === "GET" || request.method === "HEAD"))
  ) {
    const lookupPath = isLlms ? "/llms.txt" : canonicalMdPathFor(url.pathname);
    if (isLlms || SAFE_MD_PATH.test(lookupPath)) {
      const content = await lookupMarkdownMirror(env, host, lookupPath, url.origin);
      if (content !== null) {
        const noTelemetry = isNoTelemetryHost(host, env);
        const signal = noTelemetry ? null : detectTelemetrySignal(request, wantMarkdown);
        if (signal && env.AEO_DB) {
          scheduleTelemetry(
            logAeoTelemetry(
              env,
              host,
              url.pathname,
              signal.eventType,
              signal.agentFamily,
              signal.userAgent,
              signal.signatureAgent,
              signal.refererHost,
              wantMarkdown,
              null,
              200,
            ),
            ctx,
          );
        }
        return markdownResponse(request.method, content);
      }
    }

    if (isLlms || isMdRoute) {
      return new Response(null, {
        status: 404,
        headers: {
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
  }

  return null;
}

function appendVaryAccept(headers: Headers) {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", "Accept");
    return;
  }
  const tokens = existing
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.includes("accept")) {
    headers.append("Vary", "Accept");
  }
}

/**
 * Decorates 200 text/html responses with Link alternate Markdown and Vary: Accept,
 * and schedules asynchronous query-stripped AI telemetry logging to AEO_DB.
 */
export function decorateHtmlResponseAndLog(
  request: Request,
  response: Response,
  env: AeoEnv,
  ctx?: AeoExecutionContext,
): Response {
  const url = new URL(request.url);
  const host = resolveTelemetryHost(request, url);
  const wantMarkdown = acceptsMarkdown(request);

  if (!isNoTelemetryHost(host, env) && env.AEO_DB) {
    const signal = detectTelemetrySignal(request, wantMarkdown);
    if (signal) {
      scheduleTelemetry(
        logAeoTelemetry(
          env,
          host,
          url.pathname,
          signal.eventType,
          signal.agentFamily,
          signal.userAgent,
          signal.signatureAgent,
          signal.refererHost,
          wantMarkdown,
          null,
          response.status,
        ),
        ctx,
      );
    }
  }

  const contentType = response.headers.get("Content-Type") || "";
  if (response.status === 200 && contentType.toLowerCase().includes("text/html")) {
    const headers = new Headers(response.headers);
    const cleanRoute = stripQueryAndHash(url.pathname).replace(/\/+$/, "") || "/";
    if (MIRRORED_HTML_ROUTES.has(cleanRoute)) {
      const mdPath = canonicalMdPathFor(cleanRoute);
      headers.append(
        "Link",
        `<${CANONICAL_ORIGIN}${mdPath}>; rel="alternate"; type="text/markdown"`,
      );
    }
    appendVaryAccept(headers);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
}
