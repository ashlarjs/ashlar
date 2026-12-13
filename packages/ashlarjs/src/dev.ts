import fs from "node:fs";
import path from "node:path";
import {
  PageFileSystemRouter,
  stripRouteGroups,
  type RouteManifestEntry,
} from "filesystem-routing";
import type { Plugin, ViteDevServer } from "vite-plus";
import type { DeployTarget } from "./deploy.ts";
import type { I18nConfig } from "./i18n-core.ts";
import type { Redirect } from "./redirects.ts";

/** The dev overview: routes, config and versions. */
export const DEV_OVERVIEW_PATH = "/__ashlar";

export type DevPluginOptions = {
  routesDir: string;
  extensions: string[];
  deploy: DeployTarget;
  i18n: I18nConfig | null;
  redirects: Redirect[];
  siteUrl: string | null;
};

type RouteKind = "page" | "layout" | "endpoint" | "not-found";
type RouteRow = {
  url: string;
  kind: RouteKind;
  render: string;
  file: string;
  linkable: boolean;
};

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

function readJson(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function versionOf(root: string, pkg: string): string | null {
  const json = readJson(path.join(root, "node_modules", pkg, "package.json"));
  return typeof json?.version === "string" ? json.version : null;
}

const ashlarVersion =
  (readJson(path.join(PACKAGE_ROOT, "package.json"))?.version as string) ?? "0.0.0";

/** The brand mark, inlined; `assets/logo-mark.svg` once it exists. */
function brandMark(size: number): string {
  const file = path.join(PACKAGE_ROOT, "assets/logo-mark.svg");
  const svg = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : FALLBACK_MARK;
  return svg
    .replace(/<\?xml[^>]*>\s*/, "")
    .replace(/<svg\b/, `<svg width="${size}" height="${size}" aria-hidden="true"`);
}

const FALLBACK_MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="currentColor" opacity=".12"/><path d="M20 46 32 18l12 28" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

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

const useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const paint = (code: string) => (s: string) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
const bold = paint("1");
const dim = paint("2");
const cyan = paint("36");
const green = paint("32");

function summary(rows: RouteRow[], options: DevPluginOptions) {
  const count = (kind: RouteKind) => rows.filter((r) => r.kind === kind).length;
  const parts = [`${count("page")} pages`, `${count("endpoint")} endpoints`];
  if (options.redirects.length) parts.push(`${options.redirects.length} redirects`);
  if (options.i18n) parts.push(`${options.i18n.locales.length} locales`);
  return parts.join(dim(" · "));
}

function printBanner(server: ViteDevServer, rows: RouteRow[], options: DevPluginOptions) {
  const urls = server.resolvedUrls;
  if (!urls) return false;
  const root = server.config.root;
  const solid = versionOf(root, "solid-js");
  const out = server.config.logger;
  const line = (label: string, value: string) =>
    `  ${green("➜")}  ${bold(label.padEnd(9))} ${value}`;
  const lines = [
    "",
    `  ${bold(cyan("AshlarJS"))} ${cyan(`v${ashlarVersion}`)}${solid ? dim(`  ·  Solid ${solid}`) : ""}${dim(`  ·  deploy: ${options.deploy}`)}`,
    "",
    ...urls.local.map((u) => line("Local:", cyan(u))),
    ...(urls.network.length
      ? urls.network.map((u) => line("Network:", cyan(u)))
      : [line("Network:", dim("use --host to expose"))]),
    line("Overview:", cyan(new URL(DEV_OVERVIEW_PATH.slice(1), urls.local[0]).href)),
    `  ${dim("◦")}  ${dim(summary(rows, options))}`,
  ];
  if (!rows.some((r) => r.url === "/" && r.kind === "page")) {
    lines.push(`  ${dim("◦")}  ${dim(`no route for "/" yet: the welcome page shows there`)}`);
  }
  out.info(lines.join("\n") + "\n");
  return true;
}

// ---------------------------------------------------------------------------
// Pages

const STYLE = `
:root{color-scheme:light dark;--bg:#fafafa;--fg:#0b0b0f;--muted:#5d6170;--line:#e4e5ea;--card:#ffffff;--code:#f3f4f7;--accent:#2f6bff;--accent-fg:#ffffff;
font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;}
@media (prefers-color-scheme:dark){:root{--bg:#09090c;--fg:#f2f3f7;--muted:#9a9eae;--line:#22242c;--card:#111217;--code:#16171d;--accent:#6e95ff;--accent-fg:#09090c;}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);-webkit-font-smoothing:antialiased}
a{color:inherit}main{max-width:960px;margin:0 auto;padding:56px 24px 80px}
.brand{display:flex;align-items:center;gap:12px;font-weight:600;letter-spacing:-.01em;color:var(--fg)}
.brand small{font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}
.badge{display:inline-flex;align-items:center;gap:8px;padding:4px 10px;border:1px solid var(--line);border-radius:999px;font-size:12px;color:var(--muted)}
.dot{width:7px;height:7px;border-radius:50%;background:#1fbf75;box-shadow:0 0 0 3px color-mix(in srgb,#1fbf75 25%,transparent)}
h1{font-size:clamp(34px,5vw,52px);line-height:1.04;letter-spacing:-.035em;margin:28px 0 14px;font-weight:650}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:44px 0 14px;font-weight:600}
p.lead{font-size:18px;line-height:1.6;color:var(--muted);max-width:620px;margin:0}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
p code,td code,li code{background:var(--code);padding:2px 6px;border-radius:6px}
.panel{border:1px solid var(--line);background:var(--card);border-radius:14px;overflow:hidden}
.panel-head{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line);font-size:12px;color:var(--muted)}
pre{margin:0;padding:18px 16px;overflow:auto;line-height:1.65}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.cell{border:1px solid var(--line);background:var(--card);border-radius:12px;padding:14px 16px}
.cell code{display:block;font-size:12.5px;margin-bottom:6px}.cell span{font-size:13px;color:var(--muted)}
.stats{display:flex;flex-wrap:wrap;gap:10px;margin-top:28px}
.stat{border:1px solid var(--line);border-radius:10px;padding:10px 14px;min-width:120px;background:var(--card)}
.stat b{display:block;font-size:20px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.stat span{font-size:12px;color:var(--muted)}
.cta{display:inline-flex;align-items:center;gap:8px;margin-top:32px;padding:10px 16px;border-radius:10px;background:var(--accent);color:var(--accent-fg);text-decoration:none;font-weight:600;font-size:14px}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;font-weight:500;color:var(--muted);font-size:12px;padding:10px 16px;border-bottom:1px solid var(--line)}
td{padding:10px 16px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}
td.url{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}td.file{color:var(--muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
.tag{display:inline-block;font-size:11.5px;padding:2px 8px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.tag.ssg,.tag.prerendered{color:#16a36a;border-color:color-mix(in srgb,#16a36a 40%,var(--line))}
.tag.ssr,.tag.server{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 40%,var(--line))}
.kv{display:grid;grid-template-columns:minmax(140px,max-content) 1fr;gap:0}.kv div{padding:10px 16px;border-bottom:1px solid var(--line);font-size:13.5px}
.kv div:nth-child(odd){color:var(--muted)}.kv div:nth-last-child(-n+2){border-bottom:0}
footer{margin-top:56px;font-size:12.5px;color:var(--muted)}
`;

function shell(title: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`;
}

function header(root: string) {
  const solid = versionOf(root, "solid-js");
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
<a class="brand" href="${DEV_OVERVIEW_PATH}" style="text-decoration:none">${brandMark(28)}<span>AshlarJS</span><small>v${escapeHtml(ashlarVersion)}</small></a>
<span class="badge"><span class="dot"></span>dev server running${solid ? ` · Solid ${escapeHtml(solid)}` : ""}</span></div>`;
}

function stats(rows: RouteRow[], options: DevPluginOptions) {
  const count = (kind: RouteKind) => rows.filter((r) => r.kind === kind).length;
  const items: Array<[string | number, string]> = [
    [count("page"), "pages"],
    [count("endpoint"), "endpoints"],
    [options.redirects.length, "redirects"],
    [options.i18n ? options.i18n.locales.length : 1, options.i18n ? "locales" : "locale"],
    [options.deploy, "deploy target"],
  ];
  return `<div class="stats">${items.map(([v, l]) => `<div class="stat"><b>${escapeHtml(String(v))}</b><span>${l}</span></div>`).join("")}</div>`;
}

const CONVENTIONS: Array<[string, string]> = [
  ["routes/about.tsx", "/about"],
  ["routes/blog/[slug].tsx", "/blog/:slug, a dynamic segment"],
  ["routes/docs.tsx + routes/docs/", "a layout around every /docs page"],
  ["routes/guide.mdx", "an MDX page, prerendered by default"],
  ["routes/llms.txt.ts", "an endpoint: export GET"],
  ["routes/[...404].tsx", "the not-found page"],
];

function welcomePage(root: string, rows: RouteRow[], options: DevPluginOptions) {
  const dir = escapeHtml(options.routesDir.replace(/^\.\//, "").replace(/\/$/, ""));
  return shell(
    "Welcome to AshlarJS",
    `${header(root)}
<h1>Your app is running.</h1>
<p class="lead">This welcome page shows because nothing renders <code>/</code> yet. Add a route for it and your page takes over, with streaming SSR, hydration and hot reload.</p>
<h2>Create your first page</h2>
<div class="panel"><div class="panel-head"><span>${dir}/index.tsx</span><span>save, and this page reloads</span></div>
<pre><span style="color:var(--muted)">import</span> { Title } <span style="color:var(--muted)">from</span> "@solidjs/meta";
<span style="color:var(--muted)">import</span> { ssg } <span style="color:var(--muted)">from</span> "ashlarjs";
<span style="color:var(--muted)">import</span> { defineFileRoute } <span style="color:var(--muted)">from</span> "@solidjs/router/fs";

<span style="color:var(--muted)">export const</span> route = defineFileRoute("/", { info: ssg() });

<span style="color:var(--muted)">export default function</span> Home() {
  <span style="color:var(--muted)">return</span> (
    &lt;&gt;
      &lt;Title&gt;Home&lt;/Title&gt;
      &lt;h1&gt;Hello from AshlarJS&lt;/h1&gt;
    &lt;/&gt;
  );
}</pre></div>
<h2>File routes</h2>
<div class="grid">${CONVENTIONS.map(([file, what]) => `<div class="cell"><code>${escapeHtml(file)}</code><span>${escapeHtml(what)}</span></div>`).join("")}</div>
<h2>This project</h2>
${stats(rows, options)}
<a class="cta" href="${DEV_OVERVIEW_PATH}">Open the dev overview →</a>
<footer>Shown only by the dev server, and only while no route matches <code>/</code>. Nothing of it ships in a build.</footer>`,
  );
}

function overviewPage(root: string, rows: RouteRow[], options: DevPluginOptions) {
  const versions = [
    "solid-js",
    "@solidjs/web",
    "@solidjs/router",
    "@solidjs/vite-plugin",
    "vite-plus",
  ]
    .map((p) => [p, versionOf(root, p)] as const)
    .filter(([, v]) => v);
  const routeRows = rows
    .map(
      (
        r,
      ) => `<tr><td class="url">${r.linkable ? `<a href="${escapeHtml(r.url)}">${escapeHtml(r.url)}</a>` : escapeHtml(r.url)}</td>
<td><span class="tag">${r.kind}</span></td><td>${r.render ? `<span class="tag ${r.render.split(" ")[0]}">${escapeHtml(r.render)}</span>` : ""}</td>
<td class="file">${escapeHtml(r.file)}</td></tr>`,
    )
    .join("");
  const redirectRows = options.redirects
    .map(
      (r) =>
        `<tr><td class="url">${escapeHtml(r.from)}</td><td class="url">${escapeHtml(r.to)}</td><td><span class="tag">${r.status}</span></td></tr>`,
    )
    .join("");
  const config: Array<[string, string]> = [
    ["Deploy target", options.deploy],
    [
      "Locales",
      options.i18n
        ? options.i18n.locales
            .map((l) => (l === options.i18n!.defaultLocale ? `${l} (default)` : l))
            .join(", ")
        : "none (no i18n)",
    ],
    ["Site URL", options.siteUrl ?? "not set"],
    ["Routes dir", options.routesDir],
  ];
  return shell(
    "AshlarJS dev overview",
    `${header(root)}
<h1>Dev overview</h1>
<p class="lead">Every route the file router sees, how it renders, and the config the build will use. Updates on reload.</p>
${stats(rows, options)}
<h2>Routes</h2>
<div class="panel"><table><thead><tr><th>URL</th><th>Kind</th><th>Render</th><th>File</th></tr></thead><tbody>${routeRows || `<tr><td colspan="4">No routes yet. Add a file under <code>${escapeHtml(options.routesDir)}</code>.</td></tr>`}</tbody></table></div>
${redirectRows ? `<h2>Redirects</h2><div class="panel"><table><thead><tr><th>From</th><th>To</th><th>Status</th></tr></thead><tbody>${redirectRows}</tbody></table></div>` : ""}
<h2>Config</h2>
<div class="panel kv">${config.map(([k, v]) => `<div>${k}</div><div>${escapeHtml(v)}</div>`).join("")}</div>
<h2>Versions</h2>
<div class="panel kv">${[["ashlarjs", ashlarVersion] as const, ...versions].map(([k, v]) => `<div>${escapeHtml(k)}</div><div>${escapeHtml(v ?? "")}</div>`).join("")}</div>
<footer>Render modes are read from each route's source (<code>ssg()</code>, <code>ssr()</code>, <code>prerender</code>); <code>ashlar build</code> prints the authoritative list.</footer>`,
  );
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
      const html = (res: import("node:http").ServerResponse, body: string) => {
        res.statusCode = 200;
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.setHeader("cache-control", "no-store");
        res.end(body);
      };

      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
        const base = server.config.base.replace(/\/$/, "");
        const local =
          base && pathname.startsWith(base) ? pathname.slice(base.length) || "/" : pathname;
        if (local === DEV_OVERVIEW_PATH || local === `${DEV_OVERVIEW_PATH}/`) {
          scanRoutes(root, options).then(
            (rows) => html(res, overviewPage(root, rows, options)),
            next,
          );
          return;
        }
        const accept = req.headers.accept ?? "";
        if (local === "/" && accept.includes("text/html")) {
          scanRoutes(root, options).then((rows) => {
            if (rows.some((r) => r.url === "/" && r.kind !== "layout")) return next();
            html(res, welcomePage(root, rows, options));
          }, next);
          return;
        }
        next();
      });

      const printUrls = server.printUrls.bind(server);
      server.printUrls = () => {
        scanRoutes(root, options)
          .then((rows) => printBanner(server, rows, options) || printUrls())
          .catch(() => printUrls());
      };
    },
  };
}
