// Serves the pages `ashlar build` prerendered, on the node and bun targets' servers.
//
// Solid's Node server (`dist/server/node.js`) serves files in `dist/client`, but
// a page URL such as `/guide` names a folder there, so it would render
// `/guide/index.html` again on every request. This middleware answers page
// requests with the prerendered file instead. It runs after the redirect
// handler, so the meta-refresh pages written for static hosts never stand in
// for a real redirect.

import type { Stats } from "node:fs";

type Event = { request: Request };

/** Set while `ashlar build` prerenders, so it renders pages rather than reading old output. */
export const PRERENDER_ENV = "ASHLAR_PRERENDER";

type Fs = {
  stat: (file: string) => Promise<Stats>;
  readFile: (file: string, encoding: "utf8") => Promise<string>;
};

let ready: Promise<{ fs: Fs; path: typeof import("node:path"); clientRoot: string } | null> | null =
  null;

/** `dist/client`, found from this module's place in `dist/server` (the entry or a chunk). */
async function locate() {
  const [{ stat, readFile }, path, { fileURLToPath }] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
    import("node:url"),
  ]);
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 4; i++) {
    const client = path.join(dir, "..", "client");
    const isServerDir = await stat(path.join(dir, "server.js")).then(
      (s) => s.isFile(),
      () => false,
    );
    if (isServerDir) return { fs: { stat, readFile }, path, clientRoot: path.resolve(client) };
    dir = path.dirname(dir);
  }
  return null;
}

/**
 * Middleware for the node and bun targets: `GET /guide` answers with
 * `dist/client/guide/index.html` when `ashlar build` wrote one.
 */
export function createPrerenderedHandler(base = "/") {
  const prefix = base.replace(/\/$/, "");
  return async (event: Event, next: () => unknown) => {
    const { request } = event;
    if (request.method !== "GET" && request.method !== "HEAD") return next();
    if (typeof process === "undefined" || process.env[PRERENDER_ENV] === "1") return next();

    ready ??= locate().catch(() => null);
    const found = await ready;
    if (!found) return next();
    const { fs, path, clientRoot } = found;

    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return next();
    }
    if (prefix) {
      if (pathname !== prefix && !pathname.startsWith(`${prefix}/`)) return next();
      pathname = pathname.slice(prefix.length) || "/";
    }
    // Files with an extension are Solid's static server's job.
    if (path.posix.extname(pathname) !== "") return next();
    if (pathname.split("/").some((segment) => segment.startsWith("."))) return next();

    const file = path.join(clientRoot, pathname, "index.html");
    if (!file.startsWith(clientRoot + path.sep)) return next();
    const stats = await fs.stat(file).catch(() => null);
    if (!stats?.isFile()) return next();

    const headers = {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "last-modified": stats.mtime.toUTCString(),
      "content-length": String(stats.size),
    };
    if (request.method === "HEAD") return new Response(null, { headers });
    return new Response(await fs.readFile(file, "utf8"), { headers });
  };
}
