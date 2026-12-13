// The dev server's request log: one line per page or endpoint request.
//
//   05:24:42  GET   /docs/button          200  18ms
//   05:24:43  GET   /docs/btn             301  2ms   → /docs/button
//   05:24:45  GET   /nope                 404  9ms
//
// Vite's own traffic (modules, styles, images, fonts, HMR, /@ internals) is left out.

import type { IncomingMessage, ServerResponse } from "node:http";
import { c, duration, padEnd } from "./term.ts";

/** Requests the browser makes for subresources, which Vite answers with modules and assets. */
const ASSET_DEST = new Set([
  "script",
  "style",
  "image",
  "font",
  "worker",
  "sharedworker",
  "serviceworker",
  "audio",
  "video",
  "track",
  "manifest",
  "embed",
  "object",
]);

const VITE_QUERY = /[?&](import|raw|url|inline|worker|sharedworker|html-proxy|direct|t)(=|&|$)/;
const PATH_WIDTH = 32;

function isAppRequest(req: IncomingMessage, url: URL, skip: readonly string[]): boolean {
  const p = url.pathname;
  if (p.startsWith("/@") || p.startsWith("/__vite") || p.startsWith("/node_modules/")) return false;
  if (p.startsWith("/src/") || p === "/favicon.ico") return false;
  if (skip.some((prefix) => p === prefix || p.startsWith(prefix + "/"))) return false;
  if (req.headers.upgrade) return false;
  const dest = req.headers["sec-fetch-dest"];
  if (typeof dest === "string" && ASSET_DEST.has(dest)) return false;
  return !VITE_QUERY.test(url.search);
}

function statusText(status: number): string {
  const s = String(status);
  if (status >= 500) return c.red(s);
  if (status >= 400) return c.yellow(s);
  if (status >= 300) return c.dim(s);
  return c.green(s);
}

function clock(date: Date): string {
  return date.toLocaleTimeString("en-GB", { hour12: false });
}

function fit(path: string): string {
  return path.length > PATH_WIDTH ? path.slice(0, PATH_WIDTH - 1) + "…" : path;
}

export function formatRequest(entry: {
  at: Date;
  method: string;
  path: string;
  status: number;
  ms: number;
  location?: string;
}): string {
  const time = duration(entry.ms);
  const took = entry.ms >= 1000 ? c.yellow(time) : c.dim(time);
  const tail = entry.location ? `${padEnd(took, 7)}${c.dim(`→ ${entry.location}`)}` : took;
  return `  ${c.dim(clock(entry.at))}  ${padEnd(entry.method, 6)}${padEnd(fit(entry.path), PATH_WIDTH + 2)}${statusText(entry.status)}  ${tail}`;
}

/**
 * Connect middleware that logs app requests when their response finishes.
 * `skip` lists path prefixes to leave out (the dev tooling pages).
 */
export function requestLogger(log: (line: string) => void, skip: readonly string[] = []) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!isAppRequest(req, url, skip)) return next();
    const at = new Date();
    const start = performance.now();
    res.once("finish", () => {
      const location = res.getHeader("location");
      log(
        formatRequest({
          at,
          method: req.method ?? "GET",
          path: url.pathname + url.search,
          status: res.statusCode,
          ms: performance.now() - start,
          location: res.statusCode >= 300 && res.statusCode < 400 ? String(location ?? "") : "",
        }),
      );
    });
    next();
  };
}

type RouteSnapshot = { url: string; kind: string; render: string; file: string };

const mode = (render: string) => render.replace(" (default)", "");

/**
 * Lines for routes added, removed or switched between render modes, from two
 * scans of the routes folder. Rows are matched by file, so a rename shows as
 * one route removed and one added.
 */
export function routeChanges(
  before: readonly RouteSnapshot[],
  after: readonly RouteSnapshot[],
  at = new Date(),
): string[] {
  const key = (r: RouteSnapshot) => `${r.file}\0${r.url}`;
  const old = new Map(before.map((r) => [key(r), r]));
  const now = new Map(after.map((r) => [key(r), r]));
  const width = Math.min(
    PATH_WIDTH,
    Math.max(8, ...after.map((r) => r.url.length), ...before.map((r) => r.url.length)),
  );
  const line = (mark: string, r: RouteSnapshot, detail: string) =>
    `  ${c.dim(clock(at))}  ${mark} ${padEnd(fit(r.url), width + 2)}${padEnd(r.kind, 10)}${detail}`;

  const lines: string[] = [];
  for (const [k, r] of now) {
    const prev = old.get(k);
    if (!prev) {
      const render = mode(r.render);
      lines.push(line(c.green("+"), r, `${render ? `${padEnd(render, 13)}` : ""}${c.dim(r.file)}`));
      if (
        r.url === "/" &&
        r.kind === "page" &&
        !before.some((b) => b.url === "/" && b.kind === "page")
      )
        lines.push(
          `  ${" ".repeat(10)}${c.dim("  This page now replaces the welcome page at /.")}`,
        );
    } else if (mode(prev.render) !== mode(r.render) && r.render) {
      lines.push(line(c.cyan("~"), r, `${mode(prev.render)} ${c.dim("→")} ${mode(r.render)}`));
    }
  }
  for (const [k, r] of old)
    if (!now.has(k)) lines.push(line(c.dim("−"), r, `${" ".repeat(13)}${c.dim(r.file)}`));
  return lines;
}
