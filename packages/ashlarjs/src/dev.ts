import fs from "node:fs";
import path from "node:path";
import {
  PageFileSystemRouter,
  stripRouteGroups,
  type RouteManifestEntry,
} from "filesystem-routing";
import type { Plugin, ViteDevServer } from "vite-plus";
import type { DeployTarget } from "./deploy.ts";
import {
  overviewPage,
  welcomePage,
  type DevPluginOptions,
  type PageContext,
  type RouteKind,
  type RouteRow,
} from "./dev-pages.ts";
import { requestLogger, routeChanges } from "./dev-log.ts";
import { ashlarVersion, c, header, PACKAGE_ROOT, sym, versionOf } from "./term.ts";

export type { DevPluginOptions } from "./dev-pages.ts";

/** The dev overview: routes, config and versions. */
export const DEV_OVERVIEW_PATH = "/__ashlar";

/** The brand mark, inlined; `assets/logo-mark.svg` once it exists. */
function brandMark(size: number): string {
  const file = path.join(PACKAGE_ROOT, "assets/logo-mark.svg");
  const svg = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : FALLBACK_MARK;
  return svg
    .replace(/<\?xml[^>]*>\s*/, "")
    .replace(/<svg\b/, `<svg width="${size}" height="${size}" aria-hidden="true"`);
}

const FALLBACK_MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="18" fill="currentColor"/><path d="M21 44 32 20l11 24" fill="none" stroke="var(--background)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** How a route renders, read from its source without executing it. */
function renderModeOf(entry: RouteManifestEntry, file: string, deploy: DeployTarget): string {
  let source = "";
  try {
    source = fs.readFileSync(file, "utf8");
  } catch {
    // Removed between scan and read: show it without a mode.
  }
  if (!entry.page) {
    return /export\s+(const|async function|function)\s+(prerender|staticPaths)\b/.test(source)
      ? "prerendered"
      : "server";
  }
  if (file.endsWith(".mdx") || file.endsWith(".md")) return "ssg";
  if (/\bssg\s*\(/.test(source)) return "ssg";
  if (/\bssr\s*\(/.test(source)) return "ssr";
  return deploy === "static" ? "ssg (default)" : "ssr (default)";
}

async function scanRoutes(root: string, options: DevPluginOptions): Promise<RouteRow[]> {
  const dir = path.resolve(root, options.routesDir);
  if (!fs.existsSync(dir)) return [];
  const router = new PageFileSystemRouter({
    dir,
    extensions: options.extensions,
    httpMethods: true,
  });
  const entries = await router.buildRoutes();
  const urls = entries.map((e) => stripRouteGroups(e.path) || "/");
  return entries
    .map((entry, i) => {
      const url = urls[i]!;
      const ref = (entry.$component ?? entry.$GET) as { src?: string } | undefined;
      const file = ref?.src?.split("?")[0] ?? "";
      const isLayout =
        entry.page && url !== "/" && urls.some((u, j) => j !== i && u.startsWith(url + "/"));
      const kind: RouteKind = !entry.page
        ? "endpoint"
        : url.includes("*")
          ? "not-found"
          : isLayout
            ? "layout"
            : "page";
      return {
        url,
        kind,
        render:
          kind === "layout" || kind === "not-found"
            ? ""
            : renderModeOf(entry, file, options.deploy),
        file: path.relative(root, file),
        linkable: !/[:*]/.test(url) && kind !== "layout",
      };
    })
    .sort((a, b) => a.url.localeCompare(b.url));
}

// ---------------------------------------------------------------------------
// Terminal banner

function summary(rows: RouteRow[], options: DevPluginOptions) {
  const count = (kind: RouteKind) => rows.filter((r) => r.kind === kind).length;
  const parts = [`${count("page")} pages`, `${count("endpoint")} endpoints`];
  if (options.redirects.length) parts.push(`${options.redirects.length} redirects`);
  if (options.i18n) parts.push(`${options.i18n.locales.length} locales`);
  return parts.join(`  ${sym.dot}  `);
}

function printBanner(server: ViteDevServer, rows: RouteRow[], options: DevPluginOptions) {
  const urls = server.resolvedUrls;
  if (!urls) return false;
  const solid = versionOf(server.config.root, "solid-js");
  const line = (label: string, value: string) =>
    `  ${c.green(sym.arrow)}  ${c.bold(label.padEnd(9))} ${value}`;
  // Vite+ prints its "ready in" line and a blank line just before this.
  const lines = [
    header(ashlarVersion, [...(solid ? [`Solid ${solid}`] : []), options.deploy]),
    "",
    ...urls.local.map((u) => line("Local", c.cyan(u))),
    ...(urls.network.length
      ? urls.network.map((u) => line("Network", c.cyan(u)))
      : [line("Network", c.dim("use --host to expose"))]),
    line("Overview", c.cyan(new URL(DEV_OVERVIEW_PATH.slice(1), urls.local[0]).href)),
    "",
    `  ${c.dim(summary(rows, options))}`,
  ];
  if (!rows.some((r) => r.url === "/" && r.kind === "page")) {
    lines.push(`  ${c.dim('No route for "/" yet: the welcome page shows there.')}`);
  }
  server.config.logger.info(lines.join("\n") + "\n");
  return true;
}

/**
 * Announce routes as their files come and go, and render-mode switches on save.
 * Events settle for 120ms (a rename is an unlink plus an add), then the routes
 * folder is rescanned and compared with the previous scan.
 */
function watchRoutes(server: ViteDevServer, options: DevPluginOptions) {
  const root = server.config.root;
  const dir = path.resolve(root, options.routesDir) + path.sep;
  let previous: RouteRow[] | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scanning: Promise<void> = Promise.resolve();

  const rescan = () => {
    scanning = scanning.then(async () => {
      const rows = await scanRoutes(root, options).catch(() => null);
      if (!rows) return;
      if (previous) {
        const lines = routeChanges(previous, rows);
        if (lines.length) server.config.logger.info(lines.join("\n"));
      }
      previous = rows;
    });
  };
  rescan();

  const onEvent = (file: string) => {
    if (!file.startsWith(dir)) return;
    clearTimeout(timer);
    timer = setTimeout(rescan, 120);
  };
  server.watcher.on("add", onEvent);
  server.watcher.on("unlink", onEvent);
  server.watcher.on("change", onEvent);
}

// ---------------------------------------------------------------------------

/** Dev-only: startup banner, welcome page at `/` while no route serves it, and `/__ashlar`. */
export function devPlugin(options: DevPluginOptions): Plugin {
  return {
    name: "ashlarjs:dev",
    apply: "serve",
    enforce: "pre",
    configureServer(server) {
      const root = server.config.root;
      const pageContext = (root: string, rows: RouteRow[]): PageContext => ({
        overviewPath: DEV_OVERVIEW_PATH,
        ashlarVersion,
        versions: [
          "solid-js",
          "@solidjs/web",
          "@solidjs/router",
          "@solidjs/vite-plugin",
          "vite-plus",
        ]
          .map((name) => [name, versionOf(root, name)] as [string, string | null])
          .filter((entry): entry is [string, string] => entry[1] !== null),
        mark: brandMark,
        rows,
        options,
      });
      const html = (res: import("node:http").ServerResponse, body: string) => {
        res.statusCode = 200;
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.setHeader("cache-control", "no-store");
        res.end(body);
      };

      // First, so its timing covers the whole request.
      if (options.logRequests) {
        const logger = server.config.logger;
        server.middlewares.use(requestLogger((line) => logger.info(line), [DEV_OVERVIEW_PATH]));
      }

      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
        const base = server.config.base.replace(/\/$/, "");
        const local =
          base && pathname.startsWith(base) ? pathname.slice(base.length) || "/" : pathname;
        if (local === DEV_OVERVIEW_PATH || local === `${DEV_OVERVIEW_PATH}/`) {
          scanRoutes(root, options).then(
            (rows) => html(res, overviewPage(pageContext(root, rows))),
            next,
          );
          return;
        }
        const accept = req.headers.accept ?? "";
        if (local === "/" && accept.includes("text/html")) {
          scanRoutes(root, options).then((rows) => {
            if (rows.some((r) => r.url === "/" && r.kind !== "layout")) return next();
            html(res, welcomePage(pageContext(root, rows)));
          }, next);
          return;
        }
        next();
      });

      watchRoutes(server, options);

      const printUrls = server.printUrls.bind(server);
      server.printUrls = () => {
        scanRoutes(root, options)
          .then((rows) => printBanner(server, rows, options) || printUrls())
          .catch(() => printUrls());
      };
    },
  };
}
