import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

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
  /** Offline fallback route (e.g. `"/offline"` or `"/"`) when a non-cached navigation fails offline. */
  offlineFallback?: string;
  /** Additional same-origin URLs to precache. */
  extraPrecache?: string[];
  /** URL prefixes or regexes excluded from precaching. */
  excludePrecache?: (string | RegExp)[];
  /** Automatically precache prerendered HTML routes after `ashlar build`. Default `true`. */
  precachePages?: boolean;
  /** Apple touch icon href emitted by `<PwaHead />` (defaults to first PNG/SVG icon in `manifest.icons`). */
  appleTouchIcon?: string;
  /** Also register a pass-through service worker during `vp dev`. Default `false`. */
  devSw?: boolean;
};

export type SerializedExcludeRule =
  | { kind: "prefix"; value: string }
  | { kind: "regex"; source: string; flags: string };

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
  offlineFallback: string | null;
  extraPrecache: string[];
  excludePrecache: SerializedExcludeRule[];
  precachePages: boolean;
  appleTouchIcon: string | null;
  devSw: boolean;
};

function cleanFilename(name: string, fallback: string): string {
  const cleaned = name.trim().replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..")) return fallback;
  return cleaned;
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
    offlineFallback: config.offlineFallback ?? null,
    extraPrecache: config.extraPrecache ?? [],
    excludePrecache: (config.excludePrecache ?? []).map((rule) =>
      typeof rule === "string"
        ? { kind: "prefix", value: rule }
        : { kind: "regex", source: rule.source, flags: rule.flags },
    ),
    precachePages: config.precachePages !== false,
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

/**
 * Collect every URL to precache from the finished `clientDir` (hashed assets, icons, manifest,
 * prerendered HTML pages) and compute a content-based revision hash.
 */
export function collectPrecacheUrls(
  clientDir: string,
  pwa: NormalizedPwaConfig,
  writtenPages: readonly string[],
): { urls: string[]; revision: string } {
  const urls = new Set<string>();
  const hash = crypto.createHash("sha256");
  hash.update(serializeManifest(pwa));
  hash.update(
    JSON.stringify({
      registerType: pwa.registerType,
      navigationStrategy: pwa.navigationStrategy,
      offlineFallback: pwa.offlineFallback,
    }),
  );

  const swUrl = "/" + pwa.swFilename;
  const manifestUrl = "/" + pwa.manifestFilename;
  urls.add(manifestUrl);

  const files = walkFiles(clientDir, clientDir).sort();
  for (const rel of files) {
    if (
      rel === pwa.swFilename ||
      rel === "_redirects" ||
      rel === "_headers" ||
      rel.endsWith(".map")
    ) {
      continue;
    }
    if (rel.endsWith(".html")) continue;
    const ext = path.extname(rel).toLowerCase();
    if (!PRECACHE_ASSET_EXT.has(ext)) continue;
    const url = "/" + rel;
    if (url === swUrl || isExcluded(url, pwa.excludePrecache)) continue;
    urls.add(url);
    const stat = fs.statSync(path.join(clientDir, rel));
    hash.update(`${url}:${stat.size}:${Math.trunc(stat.mtimeMs)}\n`);
  }

  if (pwa.precachePages) {
    for (const page of [...writtenPages].sort()) {
      if (isExcluded(page, pwa.excludePrecache)) continue;
      urls.add(page);
      hash.update(`page:${page}\n`);
    }
  }

  if (pwa.offlineFallback) {
    urls.add(pwa.offlineFallback);
    hash.update(`fallback:${pwa.offlineFallback}\n`);
  }

  for (const extra of pwa.extraPrecache) {
    if (!extra || isExcluded(extra, pwa.excludePrecache)) continue;
    urls.add(extra);
    hash.update(`extra:${extra}\n`);
  }

  return {
    urls: [...urls].sort(),
    revision: hash.digest("hex").slice(0, 12),
  };
}

/** Generate a self-contained, zero-dependency Service Worker for the built app. */
export function generateServiceWorker(opts: {
  revision: string;
  precache: readonly string[];
  swUrl: string;
  registerType: PwaRegisterType;
  navigationStrategy: PwaNavigationStrategy;
  offlineFallback: string | null;
}): string {
  const cacheName = `ashlar-pwa-${opts.revision}`;
  return [
    "// Generated by AshlarJS — do not edit.",
    `const CACHE = ${JSON.stringify(cacheName)};`,
    'const CACHE_PREFIX = "ashlar-pwa-";',
    `const PRECACHE = ${JSON.stringify(opts.precache)};`,
    `const SW_URL = ${JSON.stringify(opts.swUrl)};`,
    `const AUTO_UPDATE = ${JSON.stringify(opts.registerType === "autoUpdate")};`,
    `const NAV_STRATEGY = ${JSON.stringify(opts.navigationStrategy)};`,
    `const OFFLINE_FALLBACK = ${JSON.stringify(opts.offlineFallback)};`,
    "",
    "self.addEventListener('install', (event) => {",
    "  event.waitUntil((async () => {",
    "    const cache = await caches.open(CACHE);",
    "    await Promise.all(PRECACHE.map(async (url) => {",
    "      try {",
    "        const res = await fetch(new Request(url, { cache: 'reload' }));",
    "        if (res.ok) await cache.put(url, res);",
    "      } catch {}",
    "    }));",
    "    if (AUTO_UPDATE) await self.skipWaiting();",
    "  })());",
    "});",
    "",
    "self.addEventListener('activate', (event) => {",
    "  event.waitUntil((async () => {",
    "    const names = await caches.keys();",
    "    await Promise.all(names.filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE).map((n) => caches.delete(n)));",
    "    await self.clients.claim();",
    "  })());",
    "});",
    "",
    "self.addEventListener('message', (event) => {",
    "  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();",
    "});",
    "",
    "async function matchNavigation(cache, url) {",
    "  const clean = url.pathname.length > 1 ? url.pathname.replace(/\\/+$/, '') : '/';",
    "  const candidates = [url.pathname + url.search, url.pathname, clean, clean === '/' ? '/' : clean + '/'];",
    "  for (const c of candidates) {",
    "    const hit = await cache.match(c);",
    "    if (hit) return hit;",
    "  }",
    "  if (OFFLINE_FALLBACK) {",
    "    const fb = await cache.match(OFFLINE_FALLBACK);",
    "    if (fb) return fb;",
    "  }",
    "  return (await cache.match('/')) || new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });",
    "}",
    "",
    "self.addEventListener('fetch', (event) => {",
    "  const req = event.request;",
    "  if (req.method !== 'GET') return;",
    "  const url = new URL(req.url);",
    "  if (url.origin !== self.location.origin || url.pathname === SW_URL) return;",
    "",
    "  // Immutable hashed assets: cache-first.",
    "  if (url.pathname.startsWith('/assets/')) {",
    "    event.respondWith((async () => {",
    "      const cache = await caches.open(CACHE);",
    "      const hit = await cache.match(url.pathname);",
    "      if (hit) return hit;",
    "      const res = await fetch(req);",
    "      if (res.ok) cache.put(url.pathname, res.clone());",
    "      return res;",
    "    })());",
    "    return;",
    "  }",
    "",
    "  // Page navigations: network-first (fresh SSR/HTML) or cache-first with background refresh.",
    "  if (req.mode === 'navigate') {",
    "    event.respondWith((async () => {",
    "      const cache = await caches.open(CACHE);",
    "      const clean = url.pathname.length > 1 ? url.pathname.replace(/\\/+$/, '') : '/';",
    "      if (NAV_STRATEGY === 'cache-first') {",
    "        const hit = await cache.match(clean) || await cache.match(url.pathname);",
    "        if (hit) {",
    "          event.waitUntil(fetch(req).then((r) => r.ok && cache.put(clean, r.clone())).catch(() => {}));",
    "          return hit;",
    "        }",
    "      }",
    "      try {",
    "        const res = await fetch(req);",
    "        if (res.ok) cache.put(clean, res.clone());",
    "        return res;",
    "      } catch {",
    "        return matchNavigation(cache, url);",
    "      }",
    "    })());",
    "    return;",
    "  }",
    "",
    "  // Other same-origin static files (manifest, icons, fonts, endpoints): stale-while-revalidate.",
    "  event.respondWith((async () => {",
    "    const cache = await caches.open(CACHE);",
    "    const hit = await cache.match(req);",
    "    const fresh = fetch(req).then((res) => {",
    "      if (res.ok) cache.put(req, res.clone());",
    "      return res;",
    "    }).catch(() => hit);",
    "    return hit || (await fresh) || new Response('', { status: 504 });",
    "  })());",
    "});",
    "",
  ].join("\n");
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
