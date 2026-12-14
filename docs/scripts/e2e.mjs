// Browser check of the built site (pnpm build first): hydration, client
// navigation, outline, theme, search, Copy page, the Markdown files and 404.
//
//   node scripts/e2e.mjs            serves dist/client on :5330

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
const dir = path.resolve(import.meta.dirname, "../dist/client");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
};
const server = http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    for (const f of [p, p + ".html", path.join(p, "index.html")]) {
      const file = path.join(dir, f);
      if (fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, {
          "content-type": types[path.extname(file)] ?? "application/octet-stream",
        });
        return res.end(fs.readFileSync(file));
      }
    }
    res.writeHead(404, { "content-type": "text/html" });
    res.end(fs.readFileSync(path.join(dir, "404.html")));
  })
  .listen(5330);
const base = "http://localhost:5330";
let failed = 0;
const check = (label, ok, detail = "") => {
  console.log((ok ? "PASS" : "FAIL") + "  " + label + (detail ? "  (" + detail + ")" : ""));
  if (!ok) failed++;
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  permissions: ["clipboard-read", "clipboard-write"],
});
// Avoid GitHub API 403 rate-limit console errors from GithubStars on shared CI runners.
await ctx.route("https://api.github.com/**", (route) =>
  route.fulfill({ status: 200, contentType: "application/json", body: '{"stargazers_count":0}' }),
);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on(
  "console",
  (m) => m.type() === "error" && !m.text().includes("404") && errors.push(m.text()),
);

const home = await (await fetch(base + "/")).text();
check("home is prerendered", home.includes("The Solid 2 framework for sites"));
const raw = await (await fetch(base + "/docs/installation")).text();
check(
  "prerendered HTML has the title and steps",
  raw.includes(">Installation</h1>") && raw.includes("Start the dev server"),
);
await page.goto(base + "/docs", { waitUntil: "networkidle" });
check("/docs h1", (await page.textContent("main h1")) === "Introduction");
await page.evaluate(() => (window.__marker = 1));
await page.click("aside a[href='/docs/installation']");
await page.waitForURL("**/docs/installation");
await page.waitForFunction(() => document.querySelector("main h1")?.textContent === "Installation");
check("sidebar link navigates on the client", await page.evaluate(() => window.__marker === 1));
check(
  "current page marked",
  (await page.getAttribute("aside a[href='/docs/installation']", "aria-current")) === "page",
);
const toc = await page.evaluate(() =>
  [...document.querySelectorAll("main aside a")].map((a) => a.textContent.trim()),
);
check(
  "outline follows the page",
  toc.includes("Start the dev server"),
  toc.slice(0, 3).join(" | "),
);
await page.waitForTimeout(300);
check("title tag", (await page.title()) === "Installation · AshlarJS", await page.title());
await page.click("a[aria-label^='Next:']");
await page.waitForFunction(
  () => document.querySelector("main h1")?.textContent === "Project structure",
);
check("next arrow goes to the next page", page.url().endsWith("/docs/project-structure"));

const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
// The header's theme menu (Quartzdocs): pick the other mode.
await page.click("button[aria-label^='Theme:']");
await page.click(
  `[data-slot=popover-content] [role=radio][aria-label='${dark ? "Light" : "Dark"}']`,
);
await page.waitForTimeout(500);
await page.keyboard.press("Escape");
check(
  "theme toggles",
  (await page.evaluate(() => document.documentElement.classList.contains("dark"))) !== dark,
);
await page.reload({ waitUntil: "networkidle" });
check(
  "theme survives a reload",
  (await page.evaluate(() => document.documentElement.classList.contains("dark"))) !== dark,
);

await page.keyboard.press("Meta+k");
await page.waitForSelector("[role=dialog] input");
await page.waitForTimeout(200);
await page.keyboard.type("configuration");
await page.waitForTimeout(200);
await page.keyboard.press("Enter");
await page.waitForURL("**/docs/reference/configuration");
check("search opens a page", (await page.textContent("main h1")) === "Configuration");

await page.click("button:has-text('Copy page')");
await page.waitForTimeout(600);
const clip = await page.evaluate(() => navigator.clipboard.readText());
check(
  "copy page copies the Markdown",
  clip.startsWith("# Configuration\n\n> Every option of the ashlar()"),
  clip.slice(0, 40),
);

for (const [u, type] of [
  ["/docs.md", "text/markdown"],
  ["/llms.txt", "text/plain"],
  ["/llms-full.txt", "text/plain"],
]) {
  const r = await fetch(base + u);
  check(u + " served", r.status === 200 && (r.headers.get("content-type") ?? "").startsWith(type));
}
const nf = await page.goto(base + "/nope");
check("404 page", nf.status() === 404 && (await page.textContent("main h1")) === "Not found");
const code = await (await fetch(base + "/docs/routing/pages")).text();
check("code is highlighted at build time", code.includes('class="shiki'));
check("GFM table rendered", (await (await fetch(base + "/docs")).text()).includes("<table"));
check("no console errors", errors.length === 0, errors.join(" / "));
await browser.close();
server.close();
console.log(failed ? failed + " failed" : "All passed");
process.exit(failed ? 1 : 0);
