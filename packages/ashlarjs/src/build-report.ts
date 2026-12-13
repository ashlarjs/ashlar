// The summary `ashlar build` prints: steps, a route tree, redirects, assets and warnings.

import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import type { DeployTarget } from "./deploy.ts";
import type { Diagnosis } from "./diagnose.ts";
import { errorBlock } from "./errors.ts";
import type { Redirect } from "./redirects.ts";
import { bytes, c, done, duration, padEnd, padStart, sym, warn, width } from "./term.ts";

export type ReportRoute =
  /** A prerendered page; `copies` counts its locale variants, `bytes` is the default locale's HTML. */
  | { kind: "page"; url: string; bytes: number; copies: number }
  /** The static 404 page, one per locale. */
  | { kind: "404"; url: string; bytes: number; copies: number }
  /** Rendered per request by the server. */
  | { kind: "server"; url: string }
  /** A prerendered endpoint written as a file (`llms.txt`, `sitemap.xml`). */
  | { kind: "file"; url: string; bytes: number };

export type BuildReport = {
  root: string;
  deploy: DeployTarget;
  clientDir: string;
  locales: { list: readonly string[]; default: string } | null;
  /** Vite build time; absent with `--skip-build`. */
  buildMs?: number;
  renderMs: number;
  totalMs: number;
  routes: ReportRoute[];
  redirects: Redirect[];
  warnings: string[];
  /** Pages and endpoints that failed to prerender, with their cause. The build failed if any. */
  errors: Diagnosis[];
};

/** Rows shown before "+N more"; `--verbose` shows every row. */
const ROUTE_LIMIT = 40;
const REDIRECT_LIMIT = 8;

const MODE = {
  page: { mark: "○", label: "prerendered" },
  "404": { mark: "○", label: "prerendered" },
  server: { mark: "λ", label: "server-rendered" },
  file: { mark: "◇", label: "static file" },
} as const;

function assetTotals(clientDir: string) {
  const totals = { jsFiles: 0, js: 0, jsGzip: 0, css: 0, cssGzip: 0 };
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.(m?js|css)$/.test(entry.name)) {
        const data = fs.readFileSync(file);
        const gz = gzipSync(data).length;
        if (entry.name.endsWith(".css")) {
          totals.css += data.length;
          totals.cssGzip += gz;
        } else {
          totals.jsFiles++;
          totals.js += data.length;
          totals.jsGzip += gz;
        }
      }
    }
  };
  if (fs.existsSync(clientDir)) walk(clientDir);
  return totals;
}

function routeTree(report: BuildReport, verbose: boolean): string[] {
  const order = { page: 0, "404": 0, server: 0, file: 1 };
  const routes = [...report.routes].sort(
    (a, b) => order[a.kind] - order[b.kind] || a.url.localeCompare(b.url),
  );
  if (routes.length === 0) return [`  ${c.dim("No routes.")}`];
  const shown = verbose ? routes : routes.slice(0, ROUTE_LIMIT);
  const hidden = routes.length - shown.length;
  const urlWidth = Math.min(48, Math.max(5, ...shown.map((r) => width(r.url) + 2)));
  const showCopies = report.locales !== null;

  const lines = [`  ${c.dim(padEnd("Route", urlWidth + 4))}${c.dim(padStart("Size", 9))}`];
  shown.forEach((r, i) => {
    const last = i === shown.length - 1 && hidden === 0;
    const branch = c.dim(shown.length === 1 && !hidden ? "─" : i === 0 ? "┌" : last ? "└" : "├");
    const url = r.url;
    const size = "bytes" in r ? bytes(r.bytes) : c.dim("–");
    const copies =
      showCopies && (r.kind === "page" || r.kind === "404") && r.copies > 1
        ? `  ${c.dim(`×${r.copies}`)}`
        : "";
    lines.push(
      `  ${branch} ${MODE[r.kind].mark} ${padEnd(url, urlWidth)}${padStart(size, 9)}${copies}`,
    );
  });
  if (hidden > 0)
    lines.push(`  ${c.dim("└")}   ${c.dim(`+${hidden} more  (--verbose lists all)`)}`);

  const used = [...new Set(routes.map((r) => `${MODE[r.kind].mark} ${c.dim(MODE[r.kind].label)}`))];
  lines.push("", `  ${used.join("    ")}`);
  if (report.locales) {
    const list = report.locales.list
      .map((l) => (l === report.locales!.default ? `${l} (default)` : l))
      .join(", ");
    lines.push(`  ${c.dim(`×N  one copy per locale: ${list}`)}`);
  }
  return lines;
}

function redirectList(redirects: Redirect[], verbose: boolean): string[] {
  if (redirects.length === 0) return [];
  const shown = verbose ? redirects : redirects.slice(0, REDIRECT_LIMIT);
  const fromWidth = Math.min(40, Math.max(...shown.map((r) => width(r.from)))) + 2;
  const toWidth = Math.min(40, Math.max(...shown.map((r) => width(r.to)))) + 2;
  const lines = ["", `  ${c.bold("Redirects")}  ${c.dim(String(redirects.length))}`];
  for (const r of shown)
    lines.push(
      `    ${padEnd(r.from, fromWidth)}${c.dim("→")} ${padEnd(r.to, toWidth)}${c.dim(String(r.status))}`,
    );
  if (redirects.length > shown.length)
    lines.push(`    ${c.dim(`+${redirects.length - shown.length} more`)}`);
  return lines;
}

export function formatBuildReport(report: BuildReport, options: { verbose?: boolean } = {}) {
  const verbose = options.verbose ?? false;
  const pages = report.routes.filter((r) => r.kind === "page");
  const files = report.routes.filter((r) => r.kind === "file");
  const pageCount = pages.reduce((n, r) => n + (r.kind === "page" ? r.copies : 0), 0);
  const assets = assetTotals(report.clientDir);
  const output = path.relative(report.root, report.clientDir) || ".";

  const lines: string[] = [];
  if (report.buildMs !== undefined) lines.push(done("Built client and server", "", report.buildMs));
  lines.push(
    done(
      "Prerendered",
      `${pageCount} ${pageCount === 1 ? "page" : "pages"}  ${sym.dot}  ${files.length} ${files.length === 1 ? "file" : "files"}`,
      report.renderMs,
    ),
    "",
    ...routeTree(report, verbose),
    ...redirectList(report.redirects, verbose),
    "",
    `  ${c.bold(padEnd("Client", 8))}${assets.jsFiles} JS files  ${bytes(assets.js)}  ${c.dim(`gzip ${bytes(assets.jsGzip)}`)}${
      assets.css
        ? `  ${c.dim(sym.dot)}  CSS ${bytes(assets.css)}  ${c.dim(`gzip ${bytes(assets.cssGzip)}`)}`
        : ""
    }`,
    `  ${c.bold(padEnd("Output", 8))}${output}${report.deploy === "static" ? c.dim("  static site, upload as is") : ""}`,
  );
  if (report.warnings.length) {
    lines.push("");
    for (const w of report.warnings) lines.push(warn(w));
  }
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const warned = report.warnings.length
    ? c.dim(`  ${sym.dot}  ${plural(report.warnings.length, "warning", "warnings")}`)
    : "";
  if (report.errors.length) {
    for (const e of report.errors)
      lines.push(
        "",
        ...errorBlock(report.root, { title: e.title, loc: e.loc, note: e.urls.join(", ") }),
      );
    const urls = report.errors.reduce((n, e) => n + e.urls.length, 0);
    lines.push(
      "",
      `  ${c.red(sym.error)} ${c.bold("Build failed")}${c.dim(`  ${sym.dot}  ${plural(urls, "URL", "URLs")} failed to prerender`)}${warned}`,
      "",
    );
  } else {
    lines.push(
      "",
      `  ${c.green(sym.ok)} ${c.bold("Done")} ${c.dim(`in ${duration(report.totalMs)}`)}${warned}`,
      "",
    );
  }
  return lines;
}
