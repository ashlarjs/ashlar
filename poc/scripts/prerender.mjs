// POC multi-page SSG: render each static URL through start mode's built
// handler and write hydratable HTML into dist/client. This is the piece
// AshlarJS adds on top of the official stack.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const client = path.join(root, "dist/client");
const { handleRequest } = await import(pathToFileURL(path.join(root, "dist/server/server.js")).href);

const urls = ["/", "/guide", "/docs/button", "/docs/calendar"];
for (const url of urls) {
  const res = await handleRequest(new Request(new URL(url, "http://localhost")), { renderMode: "async" });
  // Mark the build-time URL so the client can hydrate against it.
  const html = (await res.text()).replace("<head>", `<head><meta name="ashlar-ssg" content="${url}">`);
  const out = path.join(client, url === "/" ? "" : url, "index.html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`[ssg] ${res.status} ${url} -> ${path.relative(root, out)} (${html.length} bytes)`);
}
