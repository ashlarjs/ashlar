import { PRERENDER_ENV } from "./prerendered.ts";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createBuilder, createServer, type InlineConfig } from "vite-plus";
import { isPrefixed, localizePath, type I18nConfig } from "./i18n-core.ts";
import {
  collectPrecacheUrls,
  generateServiceWorker,
  pwaHeadersBlock,
  serializeManifest,
  type NormalizedPwaConfig,
} from "./pwa-core.ts";
import { readAshlarInfo, type RenderMode, type StaticParams } from "./route.ts";
import { outputPath } from "./output-path.ts";
import { isServerTarget, SCAN_ENV, type DeployTarget } from "./deploy.ts";
import {
  isDynamicRedirect,
  redirectPage,
  redirectsFile,
  type Redirect,
  type RedirectStatus,
} from "./redirects.ts";
import { formatBuildReport, type BuildReport, type ReportRoute } from "./build-report.ts";
import { ashlarVersion, header, out } from "./term.ts";
import { diagnoseFailures, type RenderFailure } from "./diagnose.ts";

export type PrerenderOptions = {
  /** Project root. Default: `process.cwd()`. */
  root?: string;
  /**
   * Mode for `.tsx` pages without `ssg()`/`ssr()`. Default: `"ssr"` (not
   * prerendered), or `"ssg"` for `deploy: "static"`. `.mdx` pages default to `"ssg"`.
   */
  defaultMode?: RenderMode;
  /** Extra Vite config for the build. */
  vite?: InlineConfig;
  /** Skip `vite build` and prerender the existing `dist/`. */
  skipBuild?: boolean;
  /** List every route and redirect in the summary instead of the first few. */
  verbose?: boolean;
  /** Print nothing; the result still carries the report. */
  silent?: boolean;
};

export type PrerenderResult = {
  pages: string[];
  endpoints: string[];
  dynamic: string[];
  /** Configured redirects plus those pages threw while prerendering. */
  redirects: Redirect[];
  warnings: string[];
  /** What the build summary shows. */
  report: BuildReport;
  /** URLs that failed to prerender (5xx or a thrown error). The build failed if any. */
  failed: string[];
};

/** Rendered for the static 404 page; no route should ever match it. */
const NOT_FOUND_PROBE = "/__ashlar_404__";

/** Cloudflare's `_redirects` limits. */
const MAX_STATIC_REDIRECTS = 2000;
const MAX_DYNAMIC_REDIRECTS = 100;

type ManifestRef = {
  src?: string;
  require?: () => Record<string, unknown>;
  import?: () => Promise<Record<string, unknown>>;
};
type ManifestEntry = {
  path: string;
  page?: boolean;
  $component?: ManifestRef;
  $$route?: ManifestRef;
  $GET?: ManifestRef;
  [key: string]: unknown;
};

const PARAM = /^(?::([A-Za-z0-9_]+)(\??)(\.[A-Za-z0-9.]+)?|\*([A-Za-z0-9_]*))$/;

/** Strip `(group)` segments and trailing slashes: `/(marketing)/about/` -> `/about`. */
function urlPattern(routePath: string): string {
  const segs = routePath.split("/").filter((s) => s && !/^\(.*\)$/.test(s));
  return "/" + segs.join("/");
}

function isDynamic(pattern: string) {
  return pattern.split("/").some((s) => PARAM.test(s));
}

/** Fill `:name`, `:name?`, `:name.ext` and `*name` from a params object. */
function fill(pattern: string, params: StaticParams): string | null {
  const out: string[] = [];
  for (const seg of pattern.split("/").filter(Boolean)) {
    const m = PARAM.exec(seg);
    if (!m) {
      out.push(seg);
      continue;
    }
    const [, name, optional, suffix, splat] = m;
    const key = name ?? splat ?? "";
    const value = params[key] ?? (suffix ? params[key + suffix] : undefined);
    if (value === undefined || value === "") {
      if (optional || splat !== undefined) continue;
      return null;
    }
    const encoded =
      splat !== undefined
        ? value.split("/").map(encodeURIComponent).join("/")
        : encodeURIComponent(value);
    out.push(suffix && !value.endsWith(suffix) ? encoded + suffix : encoded);
  }
  return "/" + out.join("/");
}

/** A manifest entry is a layout when another entry nests under its path (`docs.tsx` + `docs/`). */
function isLayout(entry: ManifestEntry, all: ManifestEntry[]) {
  if (entry.path === "/" || entry.path.endsWith("/")) return false;
  return all.some((o) => o !== entry && o.path.startsWith(entry.path + "/"));
}

/** Manifest refs carry a query (`src/routes/a.tsx?pick=default&lang.tsx`); strip it. */
function sourceFile(ref: ManifestRef | undefined): string | undefined {
  return ref?.src?.split("?")[0];
}

/**
 * Where the build put the client assets and the server bundle. A Cloudflare
 * build follows the Build Output Specification; its Worker bundle is plain ESM
 * that Node can import, so SSG renders through the very code that ships.
 */
function buildOutput(root: string, deploy: DeployTarget) {
  if (deploy === "cloudflare") {
    const worker = path.join(root, ".cloudflare/output/v1/workers/default");
    return {
      clientDir: path.join(worker, "assets"),
      serverEntry: path.join(worker, "bundle/server.js"),
    };
  }
  return {
    clientDir: path.join(root, "dist/client"),
    serverEntry: path.join(root, "dist/server/server.js"),
  };
}

function htmlTarget(clientDir: string, url: string) {
  return path.join(clientDir, outputPath(url), "index.html");
}

/**
 * `ashlar build`: Vite build (client + server via start mode), then multi-page SSG.
 *
 * Every SSG page is rendered through the built request handler — the same code
 * path as production SSR — so prerendered HTML hydrates normally. `.ts`
 * endpoints with `export const prerender = true` (or `staticPaths`) are written
 * as static files (`llms.txt`, `sitemap.xml`, `docs/*.md`, `r/*.json`).
 */
export async function prerender(options: PrerenderOptions = {}): Promise<PrerenderResult> {
  const root = path.resolve(options.root ?? process.cwd());
  const t0 = performance.now();
  const print = (lines: string | string[]) => {
    if (!options.silent) out(lines);
  };
  print(["", header(ashlarVersion, ["build"]), ""]);

  let buildMs: number | undefined;
  if (!options.skipBuild) {
    const builder = await createBuilder({ root, logLevel: "warn", ...options.vite });
    await builder.buildApp();
    buildMs = performance.now() - t0;
  }
  const t1 = performance.now();

  // Read the route manifest and route configs through Vite's SSR module loader,
  // in Node: host plugins (Cloudflare) stay out of this pass.
  const previousScan = process.env[SCAN_ENV];
  process.env[SCAN_ENV] = "1";
  const vite = await createServer({
    root,
    logLevel: "error",
    appType: "custom",
    server: { middlewareMode: true, hmr: false, ws: false },
    ...options.vite,
  }).finally(() => {
    if (previousScan === undefined) delete process.env[SCAN_ENV];
    else process.env[SCAN_ENV] = previousScan;
  });

  const pages = new Set<string>();
  let i18n: I18nConfig | null = null;
  let deploy: DeployTarget = "node";
  let configRedirects: Redirect[] = [];
  let pwa: NormalizedPwaConfig | null = null;
  let hasCatchAll = false;
  let catchAll = "";
  const endpoints = new Map<string, string>(); // url -> pattern
  const dynamic: string[] = [];
  const warnings: string[] = [];

  try {
    const config = (
      (await vite.ssrLoadModule("virtual:ashlarjs/config")) as {
        default: {
          i18n: I18nConfig | null;
          deploy: DeployTarget;
          redirects: Redirect[];
          pwa: NormalizedPwaConfig | null;
        };
      }
    ).default;
    i18n = config.i18n;
    deploy = config.deploy;
    configRedirects = config.redirects;
    pwa = config.pwa;
    const defaultMode = options.defaultMode ?? (deploy === "static" ? "ssg" : "ssr");
    const manifest = (await vite.ssrLoadModule("virtual:file-routes")) as {
      default: ManifestEntry[];
    };
    const entries = manifest.default;

    for (const entry of entries) {
      const pattern = urlPattern(entry.path);
      if (pattern.includes("*") && !entry.$GET) {
        // Catch-all pages are never prerendered at their own URL; static builds render 404.html.
        if (entry.page) {
          hasCatchAll = true;
          catchAll = pattern;
        }
        continue;
      }

      if (entry.page) {
        if (isLayout(entry, entries)) continue;
        const routeMod = entry.$$route?.require?.() ?? {};
        const info = readAshlarInfo((routeMod.route as { info?: never } | undefined)?.info);
        const isMdx = sourceFile(entry.$component)?.endsWith(".mdx") ?? false;
        const mode = info?.mode ?? (isMdx ? "ssg" : defaultMode);
        if (mode !== "ssg") {
          dynamic.push(pattern);
          continue;
        }
        if (!isDynamic(pattern)) {
          pages.add(pattern);
          continue;
        }
        if (!info?.staticPaths) {
          warnings.push(
            `${pattern} is SSG with dynamic params but has no staticPaths — nothing prerendered.`,
          );
          continue;
        }
        for (const params of await info.staticPaths()) {
          const url = fill(pattern, params);
          if (url) pages.add(url);
          else
            warnings.push(
              `${pattern}: staticPaths entry ${JSON.stringify(params)} is missing a param.`,
            );
        }
        continue;
      }

      const endpointFile = sourceFile(entry.$GET);
      if (endpointFile) {
        const mod = (await vite.ssrLoadModule(endpointFile)) as {
          prerender?: boolean;
          staticPaths?: () => StaticParams[] | Promise<StaticParams[]>;
        };
        if (!mod.prerender && !mod.staticPaths) {
          if (deploy === "static")
            warnings.push(
              `endpoint ${pattern} is not prerendered — it will not exist on a static host.`,
            );
          continue;
        }
        if (!isDynamic(pattern)) {
          endpoints.set(pattern, pattern);
        } else if (mod.staticPaths) {
          for (const params of await mod.staticPaths()) {
            const url = fill(pattern, params);
            if (url) endpoints.set(url, pattern);
          }
        } else {
          warnings.push(`${pattern} sets prerender but has dynamic params and no staticPaths.`);
        }
      }
    }
  } finally {
    await vite.close();
  }

  const { clientDir, serverEntry } = buildOutput(root, deploy);
  if (!fs.existsSync(serverEntry)) {
    throw new Error(
      `[ashlar] ${path.relative(root, serverEntry)} not found — prerendering needs \`ssr: true\` (the default).`,
    );
  }

  // Render every page; the node server's prerendered-file middleware stays out of the way.
  process.env[PRERENDER_ENV] = "1";
  const { handleRequest } = (await import(pathToFileURL(serverEntry).href)) as {
    handleRequest: (
      request: Request,
      init?: { renderMode?: "stream" | "async" },
    ) => Promise<Response>;
  };
  const origin = "http://ashlar.prerender";

  // Every SSG page in every locale (`/docs/x`, `/ja/docs/x`, ...), mapped to its unprefixed URL.
  // Endpoints stay unprefixed.
  const baseOf = new Map<string, string>();
  for (const base of pages) {
    // App strategies (cookie, localStorage) keep one URL per page: the language is chosen at runtime.
    if (!i18n || !isPrefixed(i18n)) baseOf.set(base, base);
    else for (const locale of i18n.locales) baseOf.set(localizePath(base, locale, i18n), base);
  }
  const pageStats = new Map<string, { bytes: number; copies: number }>();
  const countPage = (base: string, size: number, isDefault: boolean) => {
    const stat = pageStats.get(base) ?? { bytes: size, copies: 0 };
    if (isDefault) stat.bytes = size;
    stat.copies++;
    pageStats.set(base, stat);
  };

  const failures: RenderFailure[] = [];
  /**
   * Render one URL, holding back what it logs: the production bundle prints a bare
   * "Internal Server Error" stack for a page that throws, and the diagnosis that
   * follows says it better. A page that renders replays its logs as they were.
   */
  const quietly = async (url: string): Promise<Response | null> => {
    const logged: [method: "error" | "warn", args: unknown[]][] = [];
    const { error, warn } = console;
    console.error = (...args: unknown[]) => void logged.push(["error", args]);
    console.warn = (...args: unknown[]) => void logged.push(["warn", args]);
    let res: Response | null = null;
    try {
      res = await handleRequest(new Request(origin + url), { renderMode: "async" });
      // Streams can still log while the body is read; read it inside the capture.
      const body = await res.text();
      res = new Response(body, res);
    } catch {
      res = null;
    } finally {
      console.error = error;
      console.warn = warn;
    }
    if (res && res.status < 500) for (const [method, args] of logged) console[method](...args);
    return res;
  };

  const renderHtml = async (url: string, target: string, okStatus: number) => {
    const res = await quietly(url);
    if (!res) return { status: 500 };
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      const to = location.startsWith(origin) ? location.slice(origin.length) || "/" : location;
      return { redirect: { from: url, to, status: res.status as RedirectStatus } };
    }
    if (res.status !== okStatus) return { status: res.status };
    // Mark the build-time URL so the client hydrates against it (ashlarjs/client-setup).
    // An attribute on <html>, not a <head> element: hydration walks <head> by position.
    const marker = ` data-ashlar-ssg="${url.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`;
    const html = (await res.text()).replace(/<html\b/i, (tag) => `${tag}${marker}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, html, "utf8");
    return { bytes: Buffer.byteLength(html) };
  };

  const writtenPages: string[] = [];
  const pageRedirects: Redirect[] = [];
  for (const [url, base] of [...baseOf].sort(([a], [b]) => a.localeCompare(b))) {
    const out = await renderHtml(url, htmlTarget(clientDir, url), 200);
    if (out.redirect) pageRedirects.push(out.redirect);
    else if (out.status && out.status >= 500) failures.push({ url, group: base, kind: "page" });
    else if (out.status) warnings.push(`${url} rendered with status ${out.status} — skipped.`);
    else {
      writtenPages.push(url);
      countPage(base, out.bytes ?? 0, url === base);
    }
  }
  const notFound = { bytes: 0, copies: 0 };

  // Static hosts serve the nearest 404.html (Cloudflare, Netlify, GitHub Pages); one per locale.
  if (deploy === "static" && hasCatchAll) {
    const locales = i18n && isPrefixed(i18n) ? i18n.locales : [null];
    for (const locale of locales) {
      const url = locale && i18n ? localizePath(NOT_FOUND_PROBE, locale, i18n) : NOT_FOUND_PROBE;
      const dir = url.slice(0, -NOT_FOUND_PROBE.length);
      const out = await renderHtml(url, path.join(clientDir, dir, "404.html"), 404);
      if (out.status || out.redirect)
        warnings.push(`404 page for ${dir || "/"} did not render a 404.`);
      else {
        writtenPages.push(`${dir}/404.html`);
        notFound.copies++;
        if (!dir) notFound.bytes = out.bytes ?? 0;
      }
    }
  }

  const writtenEndpoints: string[] = [];
  const fileSizes = new Map<string, number>();
  for (const url of [...endpoints.keys()].sort()) {
    const res = await handleRequest(new Request(origin + url)).catch(
      () => new Response(null, { status: 500 }),
    );
    if (res.status >= 500) {
      failures.push({ url, group: url, kind: "endpoint" });
      continue;
    }
    if (res.status !== 200) {
      warnings.push(`endpoint ${url} returned status ${res.status} — skipped.`);
      continue;
    }
    const target = path.join(clientDir, outputPath(url));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const body = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(target, body);
    writtenEndpoints.push(url);
    fileSizes.set(url, body.length);
  }

  // Redirects: `_redirects` for hosts that read it (Cloudflare assets, Netlify),
  // and for static builds a meta-refresh page at every fixed source path.
  const redirects = [...configRedirects, ...pageRedirects].sort(
    (a, b) => Number(isDynamicRedirect(a.from)) - Number(isDynamicRedirect(b.from)),
  );
  if (!isServerTarget(deploy) && redirects.length > 0) {
    const staticCount = redirects.filter((r) => !isDynamicRedirect(r.from)).length;
    if (
      staticCount > MAX_STATIC_REDIRECTS ||
      redirects.length - staticCount > MAX_DYNAMIC_REDIRECTS
    )
      warnings.push(
        `_redirects has ${staticCount} static and ${redirects.length - staticCount} dynamic rules; Cloudflare allows ${MAX_STATIC_REDIRECTS} and ${MAX_DYNAMIC_REDIRECTS}.`,
      );
    const file = path.join(clientDir, "_redirects");
    // A `_redirects` from `public/` keeps priority: its rules stay on top.
    const own = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trimEnd() + "\n\n" : "";
    fs.writeFileSync(file, own + redirectsFile(redirects), "utf8");
  }
  if (deploy === "static") {
    const pageSet = new Set(writtenPages);
    for (const r of redirects) {
      if (isDynamicRedirect(r.from)) continue;
      if (pageSet.has(r.from)) {
        warnings.push(
          `redirect source ${r.from} is also a prerendered page — the page wins on hosts without _redirects.`,
        );
        continue;
      }
      const target = htmlTarget(clientDir, r.from.length > 1 ? r.from.replace(/\/$/, "") : r.from);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, redirectPage(r.to), "utf8");
    }
    for (const u of dynamic)
      warnings.push(
        `${u} is ssr() — a static host cannot serve it (only client navigation reaches it).`,
      );
  }

  // PWA: emit manifest.webmanifest, versioned precaching sw.js, and cache-control _headers.
  if (pwa) {
    const manifestUrl = "/" + pwa.manifestFilename;
    const manifestTarget = path.join(clientDir, pwa.manifestFilename);
    const manifestBody = serializeManifest(pwa);
    fs.mkdirSync(path.dirname(manifestTarget), { recursive: true });
    fs.writeFileSync(manifestTarget, manifestBody, "utf8");
    fileSizes.set(manifestUrl, Buffer.byteLength(manifestBody, "utf8"));

    const swUrl = "/" + pwa.swFilename;
    const { entries, version, pages, serverUrls } = collectPrecacheUrls(
      clientDir,
      pwa,
      writtenPages,
    );
    if (pwa.offlineFallback && serverUrls.includes(pwa.offlineFallback))
      warnings.push(
        `pwa.offlineFallback ${pwa.offlineFallback} is not prerendered — offline visitors see it as it was when the service worker installed. Use an ssg() page or a file in public/.`,
      );
    const swBody = generateServiceWorker({
      version,
      precache: entries,
      pages,
      serverUrls,
      swUrl,
      pwa,
    });
    const swTarget = path.join(clientDir, pwa.swFilename);
    fs.mkdirSync(path.dirname(swTarget), { recursive: true });
    fs.writeFileSync(swTarget, swBody, "utf8");
    fileSizes.set(swUrl, Buffer.byteLength(swBody, "utf8"));

    if (!isServerTarget(deploy)) {
      const headersFile = path.join(clientDir, "_headers");
      const own = fs.existsSync(headersFile)
        ? fs.readFileSync(headersFile, "utf8").trimEnd() + "\n\n"
        : "";
      fs.writeFileSync(headersFile, own + pwaHeadersBlock(pwa), "utf8");
    }
  }

  const routes: ReportRoute[] = [
    ...[...pageStats].map(([url, stat]): ReportRoute => ({ kind: "page", url, ...stat })),
    ...(notFound.copies
      ? [{ kind: "404", url: "/404.html", ...notFound } satisfies ReportRoute]
      : []),
    ...dynamic.map((url): ReportRoute => ({ kind: "server", url })),
    // On a server target the catch-all renders not-found pages per request.
    ...(catchAll && deploy !== "static"
      ? [{ kind: "server", url: catchAll } satisfies ReportRoute]
      : []),
    ...[...fileSizes].map(([url, size]): ReportRoute => ({ kind: "file", url, bytes: size })),
  ];
  // Production bundles hide render errors ("Internal Server Error"), so the failures
  // render again through Vite's dev SSR, which keeps the error and its source location.
  const errors = failures.length ? await diagnoseFailures(root, failures, options.vite) : [];

  const report: BuildReport = {
    root,
    deploy,
    clientDir,
    locales: i18n ? { list: i18n.locales, default: i18n.defaultLocale } : null,
    buildMs,
    renderMs: performance.now() - t1,
    totalMs: performance.now() - t0,
    routes,
    redirects,
    warnings,
    errors,
  };
  print(formatBuildReport(report, { verbose: options.verbose }));

  return {
    pages: writtenPages,
    endpoints: writtenEndpoints,
    dynamic,
    redirects,
    warnings,
    report,
    failed: failures.map((f) => f.url),
  };
}
