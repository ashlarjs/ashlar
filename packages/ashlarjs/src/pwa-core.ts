import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { outputPath } from "./output-path.ts";

export type PwaIcon = {
  src: string;
  sizes?: string;
  type?: string;
  purpose?: "any" | "maskable" | "monochrome" | "any maskable";
};

export type PwaShortcut = {
  name: string;
  short_name?: string;
  description?: string;
  url: string;
  icons?: PwaIcon[];
};

export type PwaManifestConfig = {
  name: string;
  short_name?: string;
  description?: string;
  start_url?: string;
  scope?: string;
  display?: "standalone" | "fullscreen" | "minimal-ui" | "browser";
  background_color?: string;
  theme_color?: string;
  lang?: string;
  dir?: "ltr" | "rtl" | "auto";
  orientation?: string;
  categories?: string[];
  icons?: PwaIcon[];
  shortcuts?: PwaShortcut[];
  [key: string]: unknown;
};

export type PwaRegisterType = "autoUpdate" | "prompt";
export type PwaNavigationStrategy = "network-first" | "cache-first";
export type PwaStrategy =
  | "network-first"
  | "cache-first"
  | "stale-while-revalidate"
  | "network-only";

/** Size and age limits for a runtime cache. Entries past either limit are dropped, oldest first. */
export type PwaCacheLimits = {
  maxEntries?: number;
  maxAgeSeconds?: number;
};

/** A runtime caching rule for requests that are not page navigations. The first match wins. */
export type PwaRuntimeRule = PwaCacheLimits & {
  /**
   * A path prefix (`"/api/"`), a full-URL prefix for another origin
   * (`"https://fonts.gstatic.com/"`), or a RegExp tested against the full URL.
   */
  match: string | RegExp;
  strategy: PwaStrategy;
  /** For `"network-first"`: seconds to wait for the network before answering from the cache. */
  networkTimeoutSeconds?: number;
};

/** Browser chrome colours for apps with a light and a dark theme. */
export type PwaThemeColors = { light: string; dark: string };

export type PwaConfig = {
  /** Web App Manifest fields (`name` is required; defaults fill `start_url`, `scope`, `display`). */
  manifest: PwaManifestConfig;
  /**
   * Update mode:
   * - `"autoUpdate"` (default): new service worker activates immediately.
   * - `"prompt"`: waits until the app calls `applyUpdate()` from `usePwa()`.
   */
  registerType?: PwaRegisterType;
  /** Emitted manifest filename inside `dist/client`. Default `"manifest.webmanifest"`. */
  manifestFilename?: string;
  /** Emitted service worker filename inside `dist/client`. Default `"sw.js"`. */
  swFilename?: string;
  /** How navigation requests resolve: `"network-first"` (default) or `"cache-first"`. */
  navigationStrategy?: PwaNavigationStrategy;
  /**
   * With `"network-first"`, seconds to wait for the network before answering a prerendered page from
   * the cache (the network response still refreshes the cache). Default `3`; `0` waits indefinitely.
   */
  networkTimeoutSeconds?: number;
  /** Start page requests while the Service Worker boots (navigation preload). Default `true`. */
  navigationPreload?: boolean;
  /** Limits for pages cached as they are visited. Default `{ maxEntries: 50, maxAgeSeconds: 7 days }`. */
  pageCache?: PwaCacheLimits;
  /**
   * Rules for other requests, checked in order before the defaults: precached files come from the
   * precache, other static files (images, fonts, scripts, styles) are stale-while-revalidate, and
   * everything else (endpoints, server functions, other origins) goes to the network uncached.
   */
  runtimeCaching?: PwaRuntimeRule[];
  /** Offline fallback route (e.g. `"/offline"` or `"/"`) when a non-cached navigation fails offline. */
  offlineFallback?: string;
  /** Additional same-origin URLs to precache. */
  extraPrecache?: string[];
  /** URL prefixes or regexes excluded from precaching. */
  excludePrecache?: (string | RegExp)[];
  /** Automatically precache prerendered HTML routes after `ashlar build`. Default `true`. */
  precachePages?: boolean;
  /**
   * Also cache pages rendered on the server as they are visited, and answer from that cache when the
   * network is slow or offline. Such pages can hold one visitor's data and go stale, so the default
   * is `false`: they always come from the network, and offline the fallback shows.
   */
  cacheServerPages?: boolean;
  /**
   * The `theme-color` that `<PwaHead />` emits. Default: `manifest.theme_color` for every scheme.
   * `{ light, dark }` emits one tag per colour scheme; `false` emits none, for apps that write their own.
   */
  themeColor?: string | PwaThemeColors | false;
  /** Apple touch icon href emitted by `<PwaHead />` (defaults to first PNG/SVG icon in `manifest.icons`). */
  appleTouchIcon?: string;
  /** Also register a pass-through service worker during `vp dev`. Default `false`. */
  devSw?: boolean;
};

export type SerializedExcludeRule =
  | { kind: "prefix"; value: string }
  | { kind: "regex"; source: string; flags: string };

export type SerializedRuntimeRule = PwaCacheLimits & {
  match: SerializedExcludeRule;
  strategy: PwaStrategy;
  networkTimeoutSeconds: number;
};

export type NormalizedPwaConfig = {
  manifest: PwaManifestConfig & {
    start_url: string;
    scope: string;
    display: NonNullable<PwaManifestConfig["display"]>;
  };
  registerType: PwaRegisterType;
  manifestFilename: string;
  swFilename: string;
  navigationStrategy: PwaNavigationStrategy;
  networkTimeoutSeconds: number;
  navigationPreload: boolean;
  pageCache: PwaCacheLimits;
  runtimeCaching: SerializedRuntimeRule[];
  offlineFallback: string | null;
  extraPrecache: string[];
  excludePrecache: SerializedExcludeRule[];
  precachePages: boolean;
  cacheServerPages: boolean;
  themeColor: string | PwaThemeColors | null;
  appleTouchIcon: string | null;
  devSw: boolean;
};

const STRATEGIES: readonly PwaStrategy[] = [
  "network-first",
  "cache-first",
  "stale-while-revalidate",
  "network-only",
];

function cleanFilename(name: string, fallback: string): string {
  const cleaned = name.trim().replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..")) return fallback;
  return cleaned;
}

function serializeRule(rule: string | RegExp): SerializedExcludeRule {
  return typeof rule === "string"
    ? { kind: "prefix", value: rule }
    : { kind: "regex", source: rule.source, flags: rule.flags };
}

function seconds(value: number | undefined, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`[ashlar] pwa.${name} must be a number of seconds, 0 or more.`);
  }
  return value;
}

/** Validate and normalize user PWA config into a JSON-serializable runtime object. */
export function normalizePwa(config: PwaConfig | undefined): NormalizedPwaConfig | null {
  if (!config) return null;
  if (!config.manifest?.name?.trim()) {
    throw new Error("[ashlar] pwa.manifest.name must be a non-empty string.");
  }
  const icons = config.manifest.icons ?? [];
  const defaultAppleIcon =
    icons.find((i) => i.type === "image/png" || i.src.endsWith(".png"))?.src ??
    icons[0]?.src ??
    null;

  return {
    manifest: {
      start_url: "/",
      scope: "/",
      display: "standalone",
      ...config.manifest,
    },
    registerType: config.registerType ?? "autoUpdate",
    manifestFilename: cleanFilename(
      config.manifestFilename ?? "manifest.webmanifest",
      "manifest.webmanifest",
    ),
    swFilename: cleanFilename(config.swFilename ?? "sw.js", "sw.js"),
    navigationStrategy: config.navigationStrategy ?? "network-first",
    networkTimeoutSeconds: seconds(config.networkTimeoutSeconds, 3, "networkTimeoutSeconds"),
    navigationPreload: config.navigationPreload ?? true,
    pageCache: { maxEntries: 50, maxAgeSeconds: 7 * 24 * 60 * 60, ...config.pageCache },
    runtimeCaching: (config.runtimeCaching ?? []).map((rule, i) => {
      if (!STRATEGIES.includes(rule.strategy)) {
        throw new Error(
          `[ashlar] pwa.runtimeCaching[${i}].strategy must be one of ${STRATEGIES.join(", ")}.`,
        );
      }
      return {
        match: serializeRule(rule.match),
        strategy: rule.strategy,
        networkTimeoutSeconds: seconds(
          rule.networkTimeoutSeconds,
          3,
          `runtimeCaching[${i}].networkTimeoutSeconds`,
        ),
        ...(rule.maxEntries !== undefined && { maxEntries: rule.maxEntries }),
        ...(rule.maxAgeSeconds !== undefined && { maxAgeSeconds: rule.maxAgeSeconds }),
      };
    }),
    offlineFallback: config.offlineFallback ?? null,
    extraPrecache: config.extraPrecache ?? [],
    excludePrecache: (config.excludePrecache ?? []).map(serializeRule),
    precachePages: config.precachePages !== false,
    cacheServerPages: config.cacheServerPages ?? false,
    themeColor:
      config.themeColor === false
        ? null
        : (config.themeColor ?? config.manifest.theme_color ?? null),
    appleTouchIcon: config.appleTouchIcon ?? defaultAppleIcon,
    devSw: config.devSw ?? false,
  };
}

/** Serialize the Web App Manifest JSON. */
export function serializeManifest(pwa: NormalizedPwaConfig): string {
  return JSON.stringify(pwa.manifest, null, 2) + "\n";
}

function isExcluded(url: string, rules: SerializedExcludeRule[]): boolean {
  for (const r of rules) {
    if (r.kind === "prefix" && url.startsWith(r.value)) return true;
    if (r.kind === "regex" && new RegExp(r.source, r.flags).test(url)) return true;
  }
  return false;
}

const PRECACHE_ASSET_EXT = new Set([
  ".js",
  ".mjs",
  ".css",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".avif",
  ".ico",
  ".woff2",
  ".woff",
  ".webmanifest",
]);

function walkFiles(dir: string, root: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, root, out);
    else if (entry.isFile()) out.push(path.relative(root, full).split(path.sep).join("/"));
  }
  return out;
}

/** One precache entry: a URL, and the hash of its content (`null` when the URL is already hashed). */
export type PrecacheEntry = [url: string, revision: string | null];

const contentHash = (data: string | Buffer) =>
  crypto.createHash("sha256").update(data).digest("hex").slice(0, 10);

/** The file `ashlar build` wrote for a page URL (`/guide` -> `guide/index.html`). */
function pageFile(clientDir: string, url: string): string {
  const clean = url.split("?")[0]!.split("#")[0]!;
  if (clean.endsWith(".html")) return path.join(clientDir, outputPath(clean));
  return path.join(clientDir, outputPath(clean), "index.html");
}

/**
 * Collect every URL to precache from the finished `clientDir` (hashed assets, icons, manifest,
 * prerendered HTML pages), each with the hash of its content. Files in `assetsDir` carry a hash
 * in their name and need no revision. The result depends only on file contents, so rebuilding an
 * unchanged app yields the same list, and browsers re-download only what changed.
 */
export function collectPrecacheUrls(
  clientDir: string,
  pwa: NormalizedPwaConfig,
  writtenPages: readonly string[],
  assetsDir = "assets",
): {
  entries: PrecacheEntry[];
  version: string;
  /** Prerendered pages the precache leaves out. */
  pages: string[];
  /** Precached URLs with no file behind them: the server renders them. */
  serverUrls: string[];
} {
  const entries = new Map<string, string | null>();
  const fileRevision = (file: string) =>
    fs.existsSync(file) && fs.statSync(file).isFile() ? contentHash(fs.readFileSync(file)) : null;

  entries.set("/" + pwa.manifestFilename, contentHash(serializeManifest(pwa)));

  for (const rel of walkFiles(clientDir, clientDir).sort()) {
    if (rel === pwa.swFilename || rel === "_redirects" || rel === "_headers") continue;
    if (rel.endsWith(".map") || rel.endsWith(".html")) continue;
    if (!PRECACHE_ASSET_EXT.has(path.extname(rel).toLowerCase())) continue;
    const url = "/" + rel;
    if (isExcluded(url, pwa.excludePrecache)) continue;
    const hashed = rel.startsWith(`${assetsDir}/`);
    entries.set(url, hashed ? null : fileRevision(path.join(clientDir, rel)));
  }

  const pages = pwa.precachePages ? [...writtenPages] : [];
  if (pwa.offlineFallback) pages.push(pwa.offlineFallback);
  for (const page of pages.sort()) {
    if (page !== pwa.offlineFallback && isExcluded(page, pwa.excludePrecache)) continue;
    const revision = fileRevision(pageFile(clientDir, page));
    if (revision) entries.set(page, revision);
  }

  // Extras and a fallback that is not a file (an SSR page, an endpoint) change with the build.
  const known = [...entries].sort(([a], [b]) => a.localeCompare(b));
  const buildRevision = contentHash(JSON.stringify(known));
  const dynamic = [...pwa.extraPrecache, pwa.offlineFallback].filter(
    (u): u is string => !!u && !entries.has(u),
  );
  const serverUrls: string[] = [];
  for (const url of dynamic) {
    if (!isExcluded(url, pwa.excludePrecache) || url === pwa.offlineFallback) {
      const revision = fileRevision(pageFile(clientDir, url));
      if (!revision) serverUrls.push(url);
      entries.set(url, revision ?? buildRevision);
    }
  }

  const sorted = [...entries].sort(([a], [b]) => a.localeCompare(b));
  return {
    entries: sorted,
    version: contentHash(JSON.stringify(sorted)),
    pages: writtenPages.filter((page) => !entries.has(page)).sort(),
    serverUrls,
  };
}

/** Static file extensions the Service Worker caches at runtime when they are not precached. */
const RUNTIME_STATIC_EXT = [
  "js",
  "mjs",
  "css",
  "svg",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "avif",
  "ico",
  "woff",
  "woff2",
  "ttf",
  "otf",
];

/**
 * Generate a self-contained, zero-dependency Service Worker for the built app. It follows the
 * model Workbox and Serwist use: one precache keyed by URL and content revision, filled
 * all-or-nothing on install and pruned on activate; size- and age-limited runtime caches; a
 * network timeout for pages; navigation preload.
 */
export function generateServiceWorker(opts: {
  version: string;
  precache: readonly PrecacheEntry[];
  pages?: readonly string[];
  serverUrls?: readonly string[];
  swUrl: string;
  assetsPrefix?: string;
  pwa: NormalizedPwaConfig;
}): string {
  const { pwa } = opts;
  const config = {
    version: opts.version,
    precache: opts.precache,
    swUrl: opts.swUrl,
    assetsPrefix: opts.assetsPrefix ?? "/assets/",
    autoUpdate: pwa.registerType === "autoUpdate",
    navStrategy: pwa.navigationStrategy,
    navTimeout: pwa.networkTimeoutSeconds,
    preload: pwa.navigationPreload,
    pages: pwa.pageCache,
    ssgPages: opts.pages ?? [],
    serverUrls: opts.serverUrls ?? [],
    cacheServerPages: pwa.cacheServerPages,
    fallback: pwa.offlineFallback,
    rules: pwa.runtimeCaching,
    staticExt: RUNTIME_STATIC_EXT,
  };
  return `// Generated by AshlarJS — do not edit.
const C = ${JSON.stringify(config)};
const PRECACHE = "ashlar-precache";
const RUNTIME = "ashlar-runtime-";
// Two names, so a worker that stops caching server-rendered pages deletes the ones cached before.
const PAGES = RUNTIME + (C.cacheServerPages ? "pages" : "prerendered");
const STATIC = RUNTIME + "static";
const LEGACY = "ashlar-pwa-";
const CACHED_AT = "x-ashlar-cached-at";
const STATIC_LIMITS = { maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 };
const RUNTIME_CACHES = new Set([PAGES, STATIC, ...C.rules.map((_, i) => RUNTIME + "rule-" + i)]);

const abs = (url) => new URL(url, self.location.origin).href;
const keyOf = (url, rev) => (rev ? url + (url.includes("?") ? "&" : "?") + "__ashlar_rev=" + rev : url);
// URL -> cache key. A changed file gets a new key, so the worker still running keeps its own copy.
const precacheKeys = new Map(C.precache.map(([url, rev]) => [abs(url), abs(keyOf(url, rev))]));
const cleanPath = (p) => (p.length > 1 ? p.replace(/\\/+$/, "") : "/");

const ssgPages = new Set(C.ssgPages.map(abs));
const serverUrls = new Set(C.serverUrls.map(abs));
/** Built once and the same for everyone, so a cached copy is safe to show. */
function prerendered(page) {
  return [page, page + "/"].some((u) => ssgPages.has(u) || (precacheKeys.has(u) && !serverUrls.has(u)));
}

/** A response that went through a redirect cannot answer a navigation: copy it without the flag. */
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

function cacheable(res) {
  if (!res || res.status !== 200 || res.redirected) return false;
  if (res.type !== "basic" && res.type !== "cors") return false;
  return !/no-store|private/i.test(res.headers.get("cache-control") || "");
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE);
    const missing = [];
    for (const [url, key] of precacheKeys) if (!(await cache.match(key))) missing.push([url, key]);
    // Download everything before writing anything: one failure fails the install, and the
    // worker already running keeps serving its complete precache.
    const fetched = await Promise.all(missing.map(async ([url, key]) => {
      const res = await fetch(new Request(url, { cache: "reload", credentials: "same-origin" }));
      if (!res.ok) throw new Error("[ashlar] precaching " + url + " failed with status " + res.status);
      return [key, await clean(res)];
    }));
    await Promise.all(fetched.map(([key, res]) => cache.put(key, res)));
    if (C.autoUpdate) await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set(precacheKeys.values());
    const cache = await caches.open(PRECACHE);
    for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
    for (const name of await caches.keys()) {
      if (name.startsWith(LEGACY) || (name.startsWith(RUNTIME) && !RUNTIME_CACHES.has(name))) await caches.delete(name);
    }
    if (self.registration.navigationPreload) {
      await (C.preload ? self.registration.navigationPreload.enable() : self.registration.navigationPreload.disable());
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

async function matchPrecache(url) {
  const key = precacheKeys.get(url);
  return key ? (await caches.open(PRECACHE)).match(key) : undefined;
}

async function matchRuntime(name, key, limits) {
  const cache = await caches.open(name);
  const hit = await cache.match(key);
  if (!hit) return undefined;
  const at = Number(hit.headers.get(CACHED_AT) || 0);
  if (limits.maxAgeSeconds && Date.now() - at > limits.maxAgeSeconds * 1000) {
    await cache.delete(key);
    return undefined;
  }
  return hit;
}

async function putRuntime(name, key, res, limits) {
  const headers = new Headers(res.headers);
  headers.set(CACHED_AT, String(Date.now()));
  const copy = new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers });
  const cache = await caches.open(name);
  // Re-insert at the end, so the oldest entries come first in keys().
  await cache.delete(key);
  await cache.put(key, copy);
  if (limits.maxEntries) {
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - limits.maxEntries))) await cache.delete(old);
  }
}

function timeout(seconds) {
  return seconds > 0 ? new Promise((resolve) => setTimeout(resolve, seconds * 1000, "timeout")) : new Promise(() => {});
}

/**
 * Network first: answer from the network, or from the cache once the network fails or takes
 * longer than \`seconds\`. A late network answer still refreshes the cache.
 */
async function networkFirst(network, cached, seconds) {
  network.catch(() => {});
  try {
    const first = await Promise.race([network, timeout(seconds)]);
    if (first !== "timeout") return first;
    const hit = await cached();
    return hit || (await network);
  } catch (error) {
    const hit = await cached();
    if (hit) return hit;
    throw error;
  }
}

/**
 * The fallback page answers at another page's URL. Mark it, so it hydrates as the route it was
 * rendered for and stays on screen (see AshlarRuntime).
 */
async function asFallback(res, url) {
  if (!/text\\/html/i.test(res.headers.get("content-type") || "")) return res;
  const html = (await res.text()).replace(/<html\\b[^>]*/i, (tag) =>
    tag + (tag.includes("data-ashlar-ssg=") ? "" : ' data-ashlar-ssg="' + url.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '"') + " data-ashlar-offline");
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}

async function offline() {
  for (const url of [C.fallback, "/"]) {
    const hit = url && (await matchPrecache(abs(url)));
    if (hit) return asFallback(hit, url);
  }
  return new Response("Offline", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
}

async function navigate(event, url) {
  const page = url.origin + cleanPath(url.pathname);
  const key = page + url.search;
  const useCache = C.cacheServerPages || prerendered(page);
  const cached = async () =>
    (await matchPrecache(page)) ||
    (await matchPrecache(page + "/")) ||
    (await matchRuntime(PAGES, key, C.pages));
  const network = (async () => {
    const preloaded = C.preload ? await event.preloadResponse.catch(() => undefined) : undefined;
    const res = preloaded || (await fetch(event.request));
    if (useCache && cacheable(res)) event.waitUntil(putRuntime(PAGES, key, res.clone(), C.pages).catch(() => {}));
    return res;
  })();

  // A server-rendered page comes from the network however slow it is. Offline, only a copy the app
  // asked for (extraPrecache) stands in for it.
  if (!useCache) return networkFirst(network, () => matchPrecache(page), 0).catch(offline);

  if (C.navStrategy === "cache-first") {
    const hit = await cached();
    if (hit) {
      event.waitUntil(network.catch(() => {}));
      return hit;
    }
  }
  return networkFirst(network, cached, C.navTimeout).catch(offline);
}

function ruleFor(url) {
  for (let i = 0; i < C.rules.length; i++) {
    const m = C.rules[i].match;
    const subject = m.kind === "prefix" && m.value.startsWith("/") ? (url.origin === self.location.origin ? url.pathname + url.search : null) : url.href;
    if (subject === null) continue;
    if (m.kind === "prefix" ? subject.startsWith(m.value) : new RegExp(m.source, m.flags).test(subject)) {
      return { ...C.rules[i], name: RUNTIME + "rule-" + i };
    }
  }
  return null;
}

async function strategy(event, rule) {
  const req = event.request;
  const limits = rule;
  if (rule.strategy === "network-only") return fetch(req);
  const cached = () => matchRuntime(rule.name, req, limits);
  const network = () => fetch(req).then((res) => {
    if (cacheable(res)) event.waitUntil(putRuntime(rule.name, req, res.clone(), limits).catch(() => {}));
    return res;
  });
  if (rule.strategy === "network-first") return networkFirst(network(), cached, rule.networkTimeoutSeconds);
  const hit = await cached();
  if (hit) {
    if (rule.strategy === "stale-while-revalidate") event.waitUntil(network().catch(() => {}));
    return hit;
  }
  return network();
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && url.pathname === C.swUrl) return;

  if (req.mode === "navigate") {
    if (sameOrigin) event.respondWith(navigate(event, url));
    return;
  }

  const rule = ruleFor(url);
  if (rule) {
    event.respondWith(strategy(event, rule));
    return;
  }
  if (!sameOrigin) return;

  const key = url.origin + url.pathname;
  if (precacheKeys.has(key)) {
    event.respondWith(matchPrecache(key).then((hit) => hit || fetch(req)));
    return;
  }
  if (url.pathname.startsWith(C.assetsPrefix)) {
    event.respondWith(strategy(event, { strategy: "cache-first", name: STATIC, ...STATIC_LIMITS }));
    return;
  }
  const ext = url.pathname.split(".").pop().toLowerCase();
  if (url.pathname.includes(".") && C.staticExt.includes(ext)) {
    event.respondWith(strategy(event, { strategy: "stale-while-revalidate", name: STATIC, ...STATIC_LIMITS }));
  }
  // Anything else (endpoints, server functions, APIs) goes to the network, uncached.
});
`;
}

/** Minimal pass-through Service Worker for optional `devSw: true` testing in `vp dev`. */
export const DEV_SERVICE_WORKER = [
  "// AshlarJS dev service worker (pass-through).",
  "self.addEventListener('install', () => self.skipWaiting());",
  "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));",
  "",
].join("\n");

/** `_headers` block for static hosts (Cloudflare Pages/Assets, Netlify) so SW updates never stick in CDN cache. */
export function pwaHeadersBlock(pwa: NormalizedPwaConfig): string {
  return [
    `/${pwa.swFilename}`,
    "  Cache-Control: public, max-age=0, must-revalidate",
    "",
    `/${pwa.manifestFilename}`,
    "  Content-Type: application/manifest+json; charset=utf-8",
    "  Cache-Control: public, max-age=0, must-revalidate",
    "",
  ].join("\n");
}
