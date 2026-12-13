import fs from "node:fs";
import path from "node:path";
import {
  PageFileSystemRouter,
  stripRouteGroups,
  type RouteManifestEntry,
} from "filesystem-routing";
import { stripVTControlCharacters } from "node:util";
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
import { errorBlock, errorTitle, parseErrorDetails, projectFrame } from "./errors.ts";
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
  return (await scanRoutesChecked(root, options)).rows;
}

/**
 * Scan the routes folder, keeping the files that do not parse. The file router
 * would log those itself and leave them out; here they come back as `errors`.
 */
async function scanRoutesChecked(
  root: string,
  options: DevPluginOptions,
): Promise<{ rows: RouteRow[]; errors: unknown[] }> {
  const dir = path.resolve(root, options.routesDir);
  if (!fs.existsSync(dir)) return { rows: [], errors: [] };
  const router = new PageFileSystemRouter({
    dir,
    extensions: options.extensions,
    httpMethods: true,
  });
  const errors: unknown[] = [];
  const toRoute = router.toRoute.bind(router);
  router.toRoute = (src) => {
    try {
      return toRoute(src);
    } catch (err) {
      errors.push(err);
      return null as unknown as ReturnType<typeof toRoute>;
    }
  };
  const entries = await router.buildRoutes();
  const urls = entries.map((e) => stripRouteGroups(e.path) || "/");
  const rows = entries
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
  return { rows, errors };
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
 * A route file that does not parse: one block in the terminal (not repeated
 * while the same error stands) and Vite's error overlay in the browser.
 * Returns the error's key so the caller can skip repeats.
 */
async function reportRouteError(server: ViteDevServer, err: unknown, previous: string) {
  const root = server.config.root;
  const parsed = parseErrorDetails(err);
  const title = parsed
    ? `Could not parse ${path.relative(root, parsed.loc.file)}`
    : errorTitle(err);
  const key = parsed ? `${parsed.loc.file}:${parsed.loc.line}:${parsed.message}` : title;
  if (key === previous) return key;
  const block = errorBlock(root, {
    title: parsed ? `${title}: ${parsed.message}` : title,
    loc: parsed?.loc,
    note: "the route is left out until it parses",
  });
  server.config.logger.error(block.join("\n"));
  server.ws.send({
    type: "error",
    err: {
      message: parsed ? parsed.message : title,
      stack: "",
      id: parsed?.loc.file,
      loc: parsed?.loc,
      frame: parsed ? stripVTControlCharacters(block.slice(3).join("\n")) : undefined,
      plugin: "ashlarjs",
    },
  });
  return key;
}

/**
 * The file router logs a route file that does not parse with console.error, a
 * raw trace per router instance. watchRoutes reports it once, in our format,
 * so drop those (DEBUG=1 keeps them).
 */
let silenced = false;
function silenceRouterParseErrors(routesDir: string) {
  if (silenced || process.env.DEBUG) return;
  silenced = true;
  const original = console.error;
  console.error = (...args: unknown[]) => {
    const parsed = args.length === 1 ? parseErrorDetails(args[0]) : null;
    if (parsed && parsed.loc.file.startsWith(routesDir + path.sep)) return;
    original(...args);
  };
}

/**
 * Compact Vite's "Internal server error" output: the message, the project file
 * and line, and a code frame, instead of the full stack through node_modules.
 * DEBUG=1 keeps Vite's original output.
 */
function compactServerErrors(server: ViteDevServer) {
  if (process.env.DEBUG) return;
  const logger = server.config.logger;
  const original = logger.error.bind(logger);
  logger.error = (msg, options) => {
    const err = options?.error;
    if (err instanceof Error && msg.includes("Internal server error")) {
      const root = server.config.root;
      const loc = projectFrame(err.stack, root);
      original(errorBlock(root, { title: errorTitle(err), loc }).join("\n"), {
        ...options,
        timestamp: false,
      });
      return;
    }
    original(msg, options);
  };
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

  let lastError = "";
  const rescan = () => {
    scanning = scanning.then(async () => {
      let rows: RouteRow[];
      try {
        const scan = await scanRoutesChecked(root, options);
        rows = scan.rows;
        if (scan.errors.length)
          lastError = await reportRouteError(server, scan.errors[0], lastError);
        else lastError = "";
      } catch (err) {
        lastError = await reportRouteError(server, err, lastError);
        return;
      }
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

/**
 * Build-only: fail the build when a route file does not parse. Without it the
 * file router logs the error and leaves the route out, so a page goes missing
 * while the build still succeeds.
 */
export function routeCheckPlugin(options: DevPluginOptions): Plugin {
  return {
    name: "ashlarjs:route-check",
    apply: "build",
    enforce: "pre",
    // `config` runs before any other plugin starts, so the build stops here
    // instead of after the file router has logged the error once per environment.
    async config(config) {
      const root = path.resolve(config.root ?? process.cwd());
      const { errors } = await scanRoutesChecked(root, options);
      if (!errors.length) return;
      const parsed = parseErrorDetails(errors[0]);
      if (!parsed) throw errors[0];
      const rel = path.relative(root, parsed.loc.file);
      throw Object.assign(
        new Error(
          `Could not parse ${rel}:${parsed.loc.line}:${parsed.loc.column}: ${parsed.message}`,
        ),
        {
          id: parsed.loc.file,
          loc: parsed.loc,
          title: `Could not parse ${rel}: ${parsed.message}`,
        },
      );
    },
  };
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
      silenceRouterParseErrors(path.resolve(root, options.routesDir));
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
          // A route that does not parse is reported by the watcher; fall through to the app.
          scanRoutes(root, options).then(
            (rows) => {
              if (rows.some((r) => r.url === "/" && r.kind !== "layout")) return next();
              html(res, welcomePage(pageContext(root, rows)));
            },
            () => next(),
          );
          return;
        }
        next();
      });

      watchRoutes(server, options);
      compactServerErrors(server);

      const printUrls = server.printUrls.bind(server);
      server.printUrls = () => {
        scanRoutes(root, options)
          .then((rows) => printBanner(server, rows, options) || printUrls())
          .catch(() => printUrls());
      };
    },
  };
}
