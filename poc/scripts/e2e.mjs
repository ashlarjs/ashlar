// POC browser checks against the prerendered build.
// Static-first server (like Cloudflare assets + Worker): dist/client files win,
// everything else goes to start mode's SSR handler.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
const client = path.join(root, "dist/client");
const { handleRequest } = await import(pathToFileURL(path.join(root, "dist/server/server.js")).href);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const candidates = [path.join(client, url.pathname), path.join(client, url.pathname, "index.html")];
  const file = candidates.find((f) => f.startsWith(client) && fs.existsSync(f) && fs.statSync(f).isFile());
  if (file) {
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream", "x-served": "static" });
    return res.end(fs.readFileSync(file));
  }
  const r = await handleRequest(new Request(url, { method: req.method, headers: req.headers }));
  res.writeHead(r.status, { ...Object.fromEntries(r.headers), "x-served": "ssr" });
  res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise((r) => server.listen(4401, r));
const base = "http://localhost:4401";

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !m.location().url.endsWith("/favicon.ico") && errors.push(m.text()));

// 1. Static SSG page hydrates (no duplicate tree)
const r1 = await page.goto(`${base}/docs/button`);
check("SSG page served statically", r1.headers()["x-served"] === "static");
await page.waitForFunction(() => window._$HY?.done || document.querySelector("#root-ticks"));
await page.click("#root-ticks");
await page.waitForFunction(() => document.querySelector("#root-ticks")?.textContent?.includes("1"));
check("hydrated: root button interactive", true);
check("no duplicate render (1 h1, 1 nav)", (await page.locator("h1").count()) === 1 && (await page.locator("nav").count()) === 1,
  `h1=${await page.locator("h1").count()} nav=${await page.locator("nav").count()}`);

// 2. Nested layout persists across sibling routes
await page.click("#docs-pins");
await page.click('a[href="/docs/calendar?device=mobile"]');
await page.waitForFunction(() => document.querySelector("#doc-title")?.textContent === "Calendar");
check("client nav updated content", true);
check("root layout state kept", (await page.textContent("#root-ticks")).includes("1"));
check("docs layout state kept", (await page.textContent("#docs-pins")).includes("1"));
check("title updated via @solidjs/meta", (await page.title()) === "Calendar · Docs", await page.title());
check("search schema parsed on nav (mobile)", (await page.textContent("#device")).includes("mobile"));

// 3. Search param update re-renders
await page.click("#set-tablet");
await page.waitForFunction(() => document.querySelector("#device")?.textContent?.includes("tablet"));
check("setSearch updates UI + URL", page.url().includes("device=tablet"), page.url());

// 4. MDX route: layout leaves, root stays, MDX component interactive
await page.click('a[href="/guide"]');
await page.waitForSelector("#mdx-counter");
check("docs layout unmounted on /guide", (await page.locator("#docs-pins").count()) === 0);
check("root state still kept on /guide", (await page.textContent("#root-ticks")).includes("1"));
await page.click("#mdx-counter");
check("component inside MDX interactive", (await page.textContent("#mdx-counter")).includes("1"));

// 5. Re-entering /docs resets the docs layout
await page.click('a[href="/docs/button"]');
await page.waitForSelector("#docs-pins");
check("docs layout state reset after leaving", (await page.textContent("#docs-pins")).includes("0"));

// 6. Direct load with search param + 404 status
const p2 = await browser.newPage();
await p2.goto(`${base}/docs/calendar?device=mobile`);
check("direct load parses search (static HTML then hydrate)", (await p2.textContent("#device")).includes("mobile"), await p2.textContent("#device"));
const r404 = await p2.goto(`${base}/nope`);
check("unknown route -> SSR 404 status", r404.status() === 404 && (await p2.textContent("h1")) === "404", `status=${r404.status()}`);
const rDyn = await p2.goto(`${base}/docs/alert`);
check("non-prerendered dynamic route -> SSR fallback 200", rDyn.status() === 200 && rDyn.headers()["x-served"] === "ssr");

check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 400));

await browser.close();
server.close();
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
