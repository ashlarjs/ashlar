// Browser checks for the app i18n strategies, against a build made with ASHLAR_I18N set:
//   ASHLAR_I18N=cookie pnpm build && ASHLAR_I18N=cookie node scripts/e2e-app.mjs
//   ASHLAR_I18N=localStorage pnpm build && ASHLAR_I18N=localStorage node scripts/e2e-app.mjs
// Static-first Node server like scripts/e2e.mjs: built files win, the rest is SSR.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const strategy = process.env.ASHLAR_I18N;
if (strategy !== "cookie" && strategy !== "localStorage") {
  console.error("Set ASHLAR_I18N=cookie or ASHLAR_I18N=localStorage (and build with it).");
  process.exit(1);
}
const cookie = strategy === "cookie";
const root = path.resolve(import.meta.dirname, "..");
const client = path.join(root, "dist/client");
const { handleRequest } = await import(
  pathToFileURL(path.join(root, "dist/server/server.js")).href
);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const file = [
    path.join(client, decodeURIComponent(url.pathname)),
    path.join(client, decodeURIComponent(url.pathname), "index.html"),
  ].find((f) => f.startsWith(client) && fs.existsSync(f) && fs.statSync(f).isFile());
  if (file) {
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    return res.end(fs.readFileSync(file));
  }
  const r = await handleRequest(new Request(url, { method: req.method, headers: req.headers }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise((r) => server.listen(4403, r));
const base = "http://localhost:4403";

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
const html = (url, headers = {}) => fetch(base + url, { headers }).then((r) => r.text());
const langOf = (body) => body.match(/<html[^>]*\slang="([^"]+)"/)?.[1];

// Server side: one URL per page, no per-locale copies.
check(
  "no locale-prefixed pages are built",
  !fs.existsSync(path.join(client, "ja")) && !fs.existsSync(path.join(client, "zh-hant")),
);
const plain = await html("/account");
check(
  "SSR without a choice renders the default",
  langOf(plain) === "en" && plain.includes(">Home<"),
);
const withCookie = await html("/account", { cookie: "locale=zh-hant" });
const asked = await html("/account", { "accept-language": "ja-JP,ja;q=0.9,en;q=0.5" });
if (cookie) {
  check(
    "SSR renders the cookie's locale",
    langOf(withCookie) === "zh-hant" && withCookie.includes(">首頁<"),
    langOf(withCookie),
  );
  check(
    "SSR falls back to Accept-Language (lazy locale serialized)",
    langOf(asked) === "ja" && asked.includes(">ホーム<"),
    langOf(asked),
  );
} else {
  check(
    "SSR can't see localStorage: default",
    langOf(withCookie) === "en" && langOf(asked) === "en",
  );
}
check("no hreflang alternates", !plain.includes('hreflang="ja"'));

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text());
  });
  const hydrated = () => page.waitForSelector("html[data-ashlar-hydrated]");
  const nav = (testid) => page.textContent(`[data-testid="${testid}"]`).then((s) => s?.trim());

  // A prerendered page starts in the default locale; the choice switches it in place.
  await page.goto(`${base}/docs/button`);
  await hydrated();
  check("prerendered page starts in English", (await nav("nav-home")) === "Home");
  await page.click('[data-testid="layout-counter"]');
  await page.click('[data-testid="lang-zh-hant"]');
  await page.waitForFunction(() => document.documentElement.lang === "zh-hant");
  check("setLocale switches the words", (await nav("nav-home")) === "首頁");
  check("setLocale keeps the URL", new URL(page.url()).pathname === "/docs/button");
  check("setLocale keeps the page state (no reload)", (await nav("layout-counter"))?.includes("1"));
  const saved = cookie
    ? (await context.cookies()).find((c) => c.name === "locale")?.value
    : await page.evaluate(() => localStorage.getItem("locale"));
  check(`choice saved in ${strategy}`, saved === "zh-hant", saved);

  // A lazy locale loads on switch.
  await page.click('[data-testid="lang-ja"]');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="nav-home"]')?.textContent?.trim() === "ホーム",
  );
  check(
    "switch to a lazy locale",
    (await page.evaluate(() => document.documentElement.lang)) === "ja",
  );

  // Next visit: the saved choice wins after hydration on a prerendered page…
  await page.goto(`${base}/docs/calendar`);
  await hydrated();
  await page.waitForFunction(() => document.documentElement.lang === "ja");
  check("prerendered page adopts the saved choice", (await nav("nav-home")) === "ホーム");

  // …and an SSR page with the cookie strategy is already in it.
  if (cookie) {
    const r = await page.goto(`${base}/account`);
    const body = await r.text();
    check(
      "SSR page arrives in the saved locale",
      langOf(body) === "ja" && body.includes(">ホーム<"),
    );
    await hydrated();
    check("SSR page hydrates in it", (await nav("account-title")) === "ホーム");
  }

  // Client navigation keeps the locale.
  await page.click('aside a[href="/guide"]');
  await page.waitForURL(`${base}/guide`);
  check("client navigation keeps the locale", (await nav("nav-home")) === "ホーム");

  // A first visit detects the browser language.
  const fresh = await browser.newContext({ locale: "zh-TW" });
  const p2 = await fresh.newPage();
  await p2.goto(`${base}/docs/button`);
  await p2.waitForSelector("html[data-ashlar-hydrated]");
  await p2.waitForFunction(() => document.documentElement.lang === "zh-hant");
  check(
    "first visit follows the browser language",
    (await p2.textContent('[data-testid="nav-home"]'))?.trim() === "首頁",
  );
  await fresh.close();

  check("no console errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
  server.close();
}

let failed = 0;
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ""}`);
  if (!r.ok) failed++;
}
console.log(failed ? `${failed} failed` : `All ${results.length} passed (${strategy})`);
process.exit(failed ? 1 : 0);
