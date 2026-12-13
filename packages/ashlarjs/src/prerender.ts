import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createBuilder, createServer, type InlineConfig } from "vite-plus";
import { localizePath, type I18nConfig } from "./i18n-core.ts";
import { readAshlarInfo, type RenderMode, type StaticParams } from "./route.ts";
import { SCAN_ENV, type DeployTarget } from "./deploy.ts";

export type PrerenderOptions = {
  /** Project root. Default: `process.cwd()`. */
  root?: string;
  /** Mode for `.tsx` pages without `ssg()`/`ssr()`. Default: `"ssr"` (not prerendered). `.mdx` pages default to `"ssg"`. */
  defaultMode?: RenderMode;
  /** Extra Vite config for the build. */
  vite?: InlineConfig;
  /** Skip `vite build` and prerender the existing `dist/`. */
  skipBuild?: boolean;
};

export type PrerenderResult = {
  pages: string[];
  endpoints: string[];
  dynamic: string[];
  warnings: string[];
};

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
  return url === "/"
    ? path.join(clientDir, "index.html")
    : path.join(clientDir, url.slice(1), "index.html");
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

  if (!options.skipBuild) {
    const builder = await createBuilder({ root, logLevel: "warn", ...options.vite });
    await builder.buildApp();
  }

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
  const endpoints = new Map<string, string>(); // url -> pattern
  const dynamic: string[] = [];
  const warnings: string[] = [];

  try {
    const config = (
      (await vite.ssrLoadModule("virtual:ashlarjs/config")) as {
        default: { i18n: I18nConfig | null; deploy: DeployTarget };
      }
    ).default;
    i18n = config.i18n;
    deploy = config.deploy;
    const manifest = (await vite.ssrLoadModule("virtual:file-routes")) as {
      default: ManifestEntry[];
    };
    const entries = manifest.default;

    for (const entry of entries) {
      const pattern = urlPattern(entry.path);
      if (pattern.includes("*") && !entry.$GET) continue; // catch-all pages (404) are never prerendered

      if (entry.page) {
        if (isLayout(entry, entries)) continue;
        const routeMod = entry.$$route?.require?.() ?? {};
        const info = readAshlarInfo((routeMod.route as { info?: never } | undefined)?.info);
        const isMdx = sourceFile(entry.$component)?.endsWith(".mdx") ?? false;
        const mode = info?.mode ?? (isMdx ? "ssg" : (options.defaultMode ?? "ssr"));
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
        if (!mod.prerender && !mod.staticPaths) continue;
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

  const { handleRequest } = (await import(pathToFileURL(serverEntry).href)) as {
    handleRequest: (
      request: Request,
      init?: { renderMode?: "stream" | "async" },
    ) => Promise<Response>;
  };
  const origin = "http://ashlar.prerender";

  // Every SSG page in every locale (`/docs/x`, `/ja/docs/x`, ...). Endpoints stay unprefixed.
  const allPages = i18n
    ? [...pages].flatMap((url) => i18n!.locales.map((locale) => localizePath(url, locale, i18n)))
    : [...pages];

  const writtenPages: string[] = [];
  for (const url of [...new Set(allPages)].sort()) {
    const res = await handleRequest(new Request(origin + url), { renderMode: "async" });
    if (res.status !== 200) {
      warnings.push(`${url} rendered with status ${res.status} — skipped.`);
      continue;
    }
    // Mark the build-time URL so the client hydrates against it (ashlarjs/client-setup).
    const marker = `<meta name="ashlar-ssg" content="${url.replace(/"/g, "&quot;")}">`;
    const html = (await res.text()).replace("<head>", () => `<head>${marker}`);
    const target = htmlTarget(clientDir, url);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, html, "utf8");
    writtenPages.push(url);
  }

  const writtenEndpoints: string[] = [];
  for (const url of [...endpoints.keys()].sort()) {
    const res = await handleRequest(new Request(origin + url));
    if (res.status !== 200) {
      warnings.push(`endpoint ${url} returned status ${res.status} — skipped.`);
      continue;
    }
    const target = path.join(clientDir, url.slice(1));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.from(await res.arrayBuffer()));
    writtenEndpoints.push(url);
  }

  const ms = Math.round(performance.now() - t0);
  console.log(
    `\n✓ ashlar: ${writtenPages.length} pages + ${writtenEndpoints.length} endpoints prerendered in ${ms}ms`,
  );
  for (const u of writtenPages) console.log(`  • [ssg]  ${u}`);
  for (const u of writtenEndpoints) console.log(`  • [file] ${u}`);
  for (const u of dynamic) console.log(`  • [ssr]  ${u}`);
  for (const w of warnings) console.warn(`  ⚠ ${w}`);

  return { pages: writtenPages, endpoints: writtenEndpoints, dynamic, warnings };
}
