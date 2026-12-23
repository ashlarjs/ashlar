// Browser checks against the `ashlar build` output.
// By default this starts a static-first Node server (like Cloudflare assets + a
// Worker): built files win, everything else goes to start mode's SSR handler.
// E2E_BASE_URL points it at a server you already run instead, e.g. the workerd
// preview (`pnpm preview:cf`). ASHLAR_DEPLOY=cloudflare reads the Cloudflare build;
// ASHLAR_DEPLOY=static serves files only, like a generic static host: nearest
// 404.html for misses, and `_redirects` is not read (meta-refresh pages are).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
const target = process.env.ASHLAR_DEPLOY ?? "node";
const cloudflare = target === "cloudflare";
const staticHost = target === "static";
const worker = path.join(root, ".cloudflare/output/v1/workers/default");
const client = cloudflare ? path.join(worker, "assets") : path.join(root, "dist/client");
const serverEntry = cloudflare
  ? path.join(worker, "bundle/server.js")
  : path.join(root, "dist/server/server.js");
const external = process.env.E2E_BASE_URL?.replace(/\/$/, "");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

async function startLocalServer() {
  const { handleRequest } = staticHost ? {} : await import(pathToFileURL(serverEntry).href);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const candidates = [
      path.join(client, decodeURIComponent(url.pathname)),
      path.join(client, decodeURIComponent(url.pathname), "index.html"),
    ];
    const file = candidates.find(
      (f) => f.startsWith(client) && fs.existsSync(f) && fs.statSync(f).isFile(),
    );
    if (!file && staticHost) {
      // Nearest 404.html walking up the path, as Cloudflare/Netlify/GitHub Pages do.
      const segs = url.pathname.split("/").filter(Boolean);
      for (let i = segs.length; i >= 0; i--) {
        const notFound = path.join(client, ...segs.slice(0, i), "404.html");
        if (fs.existsSync(notFound)) {
          res.writeHead(404, { "content-type": types[".html"], "x-served": "static" });
          return res.end(fs.readFileSync(notFound));
        }
      }
      res.writeHead(404);
      return res.end();
    }
    if (file) {
      res.writeHead(200, {
        "content-type": types[path.extname(file)] ?? "application/octet-stream",
        "x-served": "static",
      });
      return res.end(fs.readFileSync(file));
    }
    const r = await handleRequest(new Request(url, { method: req.method, headers: req.headers }));
    res.writeHead(r.status, { ...Object.fromEntries(r.headers), "x-served": "ssr" });
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((r) => server.listen(4402, r));
  return server;
}

const server = external ? null : await startLocalServer();
const base = external ?? "http://localhost:4402";

/**
 * Was this response the prerendered file rather than an SSR render? The local
 * server says so in `x-served`. Elsewhere, prerendered HTML carries the
 * `data-ashlar-ssg` marker on <html>, and any other file must exist in the built assets.
 */
async function servedStatic(url, headers, body) {
  const served = headers["x-served"] ?? headers.get?.("x-served");
  if (served) return served === "static";
  const type = headers["content-type"] ?? headers.get?.("content-type") ?? "";
  if (type.includes("text/html")) return (await body()).includes("data-ashlar-ssg=");
  return fs.existsSync(path.join(client, new URL(url, base).pathname));
}

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
const text = async (page, sel) => ((await page.textContent(sel)) ?? "").trim();

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 520 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on(
    "console",
    (m) =>
      m.type() === "error" && !m.location().url.endsWith("/favicon.ico") && errors.push(m.text()),
  );

  // 1. Prerendered page hydrates without a duplicate tree
  const r1 = await page.goto(`${base}/docs/button`);
  check(
    "SSG page served as static file",
    await servedStatic(r1.url(), r1.headers(), () => r1.text()),
  );
  await page.click('[data-testid="layout-counter"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="layout-counter"]')?.textContent?.includes("1"),
  );
  check("hydrated (root button interactive)", true);
  check(
    "single tree after hydration",
    (await page.locator("aside").count()) === 1 && (await page.locator("h1").count()) === 1,
    `aside=${await page.locator("aside").count()} h1=${await page.locator("h1").count()}`,
  );
  check(
    "active link marked by router",
    (await page.getAttribute('aside a[href="/docs/button"]', "aria-current")) === "page",
  );

  // 2. Nested layout persistence + head updates + scroll reset
  await page.click('[data-testid="docs-layout-pin"]');
  await page.mouse.wheel(0, 2000);
  await page.waitForFunction(() => window.scrollY > 0);
  await page.click('aside a[href="/docs/calendar"]');
  await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Calendar");
  check(
    "root layout state kept",
    (await text(page, '[data-testid="layout-counter"]')).includes("1"),
  );
  check(
    "docs layout state kept",
    (await text(page, '[data-testid="docs-layout-pin"]')).includes("1"),
  );
  check(
    "title updated",
    (await page.title()) === "Calendar — AshlarUI · AshlarJS",
    await page.title(),
  );
  check(
    "meta description updated",
    (await page.getAttribute('meta[name="description"]', "content")) ===
      "A month grid for picking a date or a range.",
  );
  check(
    "scrolled to top on navigation",
    (await page.evaluate(() => window.scrollY)) === 0,
    `scrollY=${await page.evaluate(() => window.scrollY)}`,
  );

  // 3. URL search state (Standard Schema) drives AshlarUI controls
  await page.click('[aria-label="Mobile"]');
  await page.waitForSelector('[data-device="mobile"]');
  check(
    "search param written to URL",
    page.url().endsWith("/docs/calendar?device=mobile"),
    page.url(),
  );

  // 4. MDX route: frontmatter head, Shiki, live component, layout lifecycle
  await page.click('aside a[href="/guide"]');
  await page.waitForFunction(() => document.querySelector("h1")?.textContent?.includes("MDX"));
  check(
    "docs layout unmounted on /guide",
    (await page.locator('[data-testid="docs-layout-pin"]').count()) === 0,
  );
  check(
    "root state survives MDX route",
    (await text(page, '[data-testid="layout-counter"]')).includes("1"),
  );
  check("MDX frontmatter title", (await page.title()) === "Native MDX route", await page.title());
  check("Shiki block uses class (not className)", (await page.locator("pre.shiki").count()) === 1);
  const counter = page.locator("button", { hasText: "Count:" });
  await counter.click();
  check("component inside MDX interactive", (await counter.textContent())?.includes("1"));
  await page.click('aside a[href="/docs/button"]');
  await page.waitForSelector('[data-testid="docs-layout-pin"]');
  check(
    "docs layout reset after leaving",
    (await text(page, '[data-testid="docs-layout-pin"]')).includes("0"),
  );
  check("no page errors (client nav)", errors.length === 0, errors.join(" | ").slice(0, 300));

  // 5. Direct loads
  const p2 = await browser.newPage();
  const p2errors = [];
  p2.on("pageerror", (e) => p2errors.push(String(e)));
  await p2.goto(`${base}/docs/calendar?device=mobile`);
  await p2.waitForSelector('[data-device="mobile"]', { timeout: 5000 }).catch(() => {});
  check(
    "SSG page + query string: state restored after hydration",
    (await p2.locator('[data-device="mobile"]').count()) === 1,
  );
  check("query string kept in address bar", p2.url().endsWith("?device=mobile"), p2.url());
  await p2.click('[aria-label="Tablet"]');
  await p2.waitForSelector('[data-device="tablet"]', { timeout: 5000 }).catch(() => {});
  check(
    "hydrated page: changing search updates UI",
    (await p2.locator('[data-device="tablet"]').count()) === 1,
  );
  check(
    "hydration end marked on <html>",
    await p2.evaluate(() => document.documentElement.hasAttribute("data-ashlar-hydrated")),
  );
  const r404 = await p2.goto(`${base}/nope`);
  check("unknown route -> 404 status", r404.status() === 404, `status=${r404.status()}`);
  await p2.waitForFunction(() => document.documentElement.hasAttribute("data-ashlar-hydrated"));
  check(
    "404 page names the requested path",
    (await p2.textContent("body"))?.includes("/nope"),
    staticHost ? "static 404.html, hydrated at the real URL" : "",
  );
  const rUnicode = await p2.goto(`${base}/docs/你好`);
  check(
    "non-ASCII prerendered page is served as a file",
    rUnicode.status() === 200 &&
      (await servedStatic(rUnicode.url(), rUnicode.headers(), () => rUnicode.text())) &&
      (await text(p2, "h1")) === "你好",
    `status=${rUnicode.status()}`,
  );
  const rDyn = await p2.goto(`${base}/docs/menu`);
  if (staticHost) {
    // Not prerendered: a static host answers 404 (the 404.html shell).
    check("non-prerendered param -> 404 on a static host", rDyn.status() === 404);
  } else {
    check(
      "non-prerendered param -> SSR 200",
      rDyn.status() === 200 &&
        !(await servedStatic(rDyn.url(), rDyn.headers(), () => rDyn.text())) &&
        (await text(p2, "h1")) === "menu",
    );
  }
  check("no page errors (direct loads)", p2errors.length === 0, p2errors.join(" | ").slice(0, 300));

  // Server functions: the body runs on the server and stays out of the client build.
  const leaked = fs
    .readdirSync(client, { recursive: true })
    .filter((f) => f.endsWith(".js"))
    .filter((f) => fs.readFileSync(path.join(client, f), "utf8").includes("server-only-secret"));
  check("server function code is not in the client build", leaked.length === 0, leaked.join(", "));
  if (!staticHost) {
    const pf = await browser.newPage();
    await pf.goto(`${base}/server-function`);
    await pf.waitForFunction(() => document.documentElement.hasAttribute("data-ashlar-hydrated"));
    await pf.click('[data-testid="call-server"]');
    await pf.waitForSelector('[data-testid="greeting"]', { timeout: 5000 }).catch(() => {});
    const greeting = await pf.textContent('[data-testid="greeting"]').catch(() => null);
    check("server function answers the browser", greeting?.startsWith("Hello Ada"), greeting ?? "");
    await pf.close();
  }

  // 7. i18n: locale-prefixed SSG pages, switcher, hreflang, client nav within a locale
  const p3 = await browser.newPage();
  const p3errors = [];
  p3.on("pageerror", (e) => p3errors.push(String(e)));
  const rJa = await p3.goto(`${base}/ja/docs/calendar?device=mobile`);
  check(
    "i18n: /ja page served statically",
    await servedStatic(rJa.url(), rJa.headers(), () => rJa.text()),
  );
  await p3.waitForFunction(() => document.documentElement.hasAttribute("data-ashlar-hydrated"));
  check("i18n: <html lang=ja>", (await p3.getAttribute("html", "lang")) === "ja");
  check(
    "i18n: Japanese nav text",
    (await text(p3, '[data-testid="nav-components"]')) === "AshlarUI コンポーネント",
  );
  check(
    "i18n: localized sidebar link active",
    (await p3.getAttribute('aside a[href="/ja/docs/calendar"]', "data-active")) !== null,
  );
  check(
    "i18n: query restored on locale SSG page",
    (await p3.locator('[data-device="mobile"]').count()) === 1,
  );
  check(
    "i18n: 4 hreflang alternates",
    (await p3.locator('link[rel="alternate"][hreflang]').count()) === 4,
  );
  await p3.click('[data-testid="lang-zh-hant"]');
  await p3.waitForFunction(() => document.documentElement.lang === "zh-hant");
  check(
    "i18n: switcher keeps path + query",
    p3.url().endsWith("/zh-hant/docs/calendar?device=mobile"),
    p3.url(),
  );
  check(
    "i18n: nav re-rendered in zh-hant",
    (await text(p3, '[data-testid="nav-components"]')) === "AshlarUI 元件",
  );
  await p3.click('aside a[href="/zh-hant/docs/button"]');
  await p3.waitForFunction(() => document.querySelector("h1")?.textContent === "Button");
  check("i18n: client nav stays in locale", p3.url().endsWith("/zh-hant/docs/button"), p3.url());
  await p3.click('[data-testid="lang-en"]');
  await p3.waitForFunction(() => document.documentElement.lang === "en");
  check(
    "i18n: default locale has no prefix",
    p3.url().endsWith("/docs/button") && !p3.url().includes("/en/"),
    p3.url(),
  );
  const rJa404 = await p3.goto(`${base}/ja/nope`);
  check("i18n: unknown localized route -> 404", rJa404.status() === 404);
  check("i18n: no page errors", p3errors.length === 0, p3errors.join(" | ").slice(0, 300));

  // 6. Prerendered endpoints
  const md = await fetch(`${base}/docs/button.md`);
  check(
    "docs/*.md endpoint prerendered",
    (await servedStatic(md.url, md.headers)) && (await md.text()).startsWith("# Button"),
  );
  const llms = await fetch(`${base}/llms.txt`);
  check(
    "llms.txt prerendered",
    (await servedStatic(llms.url, llms.headers)) && (await llms.text()).includes("/docs/button.md"),
  );

  // 8. Redirects: configured rules (expanded per locale) and a page-level redirect
  if (staticHost) {
    const rules = fs.readFileSync(path.join(client, "_redirects"), "utf8");
    check(
      "redirects: _redirects written (static before dynamic)",
      rules.includes("/docs/btn /docs/button 301") &&
        rules.includes("/ja/components/:slug /ja/docs/:slug 301") &&
        rules.includes("/start /guide 302") &&
        rules.indexOf("/start ") < rules.indexOf("/components/:slug"),
    );
    const p4 = await browser.newPage();
    await p4.goto(`${base}/docs/btn?device=mobile`);
    await p4.waitForURL(/\/docs\/button\?device=mobile$/);
    check("redirects: meta-refresh page keeps the query", true, p4.url());
    await p4.goto(`${base}/ja/docs/btn`);
    await p4.waitForURL(/\/ja\/docs\/button$/);
    check("redirects: localized meta-refresh page", true, p4.url());
    await p4.goto(`${base}/start`);
    await p4.waitForURL(/\/guide$/);
    check("redirects: page-level redirect as a static page", true, p4.url());
    await p4.close();
  } else {
    const hop = async (url) => {
      const r = await fetch(`${base}${url}`, { redirect: "manual" });
      return `${r.status} ${new URL(r.headers.get("location") ?? "", base).pathname}${new URL(r.headers.get("location") ?? "", base).search}`;
    };
    check("redirects: /docs/btn -> 301", (await hop("/docs/btn")) === "301 /docs/button");
    check("redirects: per locale", (await hop("/ja/docs/btn")) === "301 /ja/docs/button");
    const dyn = await hop("/components/card?x=1");
    check("redirects: params + query kept", dyn === "301 /docs/card?x=1", dyn);
    check("redirects: status from config", (await hop("/old-guide")) === "302 /guide");
    check("redirects: page-level redirect (guard query)", (await hop("/start")) === "302 /guide");
  }

  // 9. PWA: manifest, service worker registration, precache, offline reload & fallback
  const pwaCtx = await browser.newContext({ viewport: { width: 1280, height: 640 } });
  const pwaPage = await pwaCtx.newPage();
  const pwaErrors = [];
  pwaPage.on("pageerror", (e) => pwaErrors.push(String(e)));

  const html = await (await fetch(`${base}/docs/button`)).text();
  check(
    "pwa: head emits manifest link and theme-color",
    html.includes('rel="manifest"') &&
      html.includes('href="/manifest.webmanifest"') &&
      html.includes('name="theme-color"'),
  );
  const mfRes = await fetch(`${base}/manifest.webmanifest`);
  const mf = await mfRes.json();
  check(
    "pwa: manifest.webmanifest served with config fields",
    mfRes.status === 200 &&
      mf.name === "AshlarJS Playground" &&
      mf.display === "standalone" &&
      mf.start_url === "/",
    mf.name,
  );
  const swRes = await fetch(`${base}/sw.js`);
  const swText = await swRes.text();
  check(
    "pwa: sw.js served with precache manifest",
    swRes.status === 200 &&
      swText.includes('"/docs/button"') &&
      swText.includes('"/manifest.webmanifest"'),
  );
  if (staticHost || cloudflare) {
    const hdr = fs.readFileSync(path.join(client, "_headers"), "utf8");
    check(
      "pwa: _headers sets no-cache on /sw.js and manifest MIME type",
      hdr.includes("/sw.js") &&
        hdr.includes("Cache-Control: public, max-age=0, must-revalidate") &&
        hdr.includes("application/manifest+json"),
    );
  }

  await pwaPage.goto(`${base}/docs/button`, { waitUntil: "networkidle" });
  const controlled = await pwaPage.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return true;
    return await new Promise((resolve) => {
      const t = setTimeout(() => resolve(Boolean(navigator.serviceWorker.controller)), 4000);
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          clearTimeout(t);
          resolve(true);
        },
        { once: true },
      );
    });
  });
  check("pwa: service worker activates and controls page", controlled);

  await pwaCtx.setOffline(true);
  await pwaPage.reload({ waitUntil: "domcontentloaded" });
  await pwaPage.waitForSelector('[data-testid="layout-counter"]');
  check(
    "pwa: prerendered page reloads cleanly while offline",
    (await text(pwaPage, "h1")) === "Button",
    await text(pwaPage, "h1"),
  );
  await pwaPage.click('[data-testid="layout-counter"]');
  await pwaPage.waitForFunction(() =>
    document.querySelector('[data-testid="layout-counter"]')?.textContent?.includes("1"),
  );
  check("pwa: offline page hydrates interactively", true);

  await pwaPage.goto(`${base}/offline-uncached-route`, { waitUntil: "domcontentloaded" });
  await pwaPage.waitForSelector('[data-testid="nav-home"]');
  check("pwa: uncached offline navigation serves offlineFallback", true);
  await pwaPage.waitForFunction(() =>
    document.documentElement.hasAttribute("data-ashlar-hydrated"),
  );
  await pwaPage.click('[data-testid="layout-counter"]');
  check(
    "pwa: the fallback hydrates and stays, at the address that was asked for",
    (await text(pwaPage, "h1")) === "AshlarJS" &&
      (await text(pwaPage, '[data-testid="layout-counter"]')).includes("1") &&
      pwaPage.url().endsWith("/offline-uncached-route"),
    pwaPage.url(),
  );

  await pwaCtx.setOffline(false);

  // Network first with a timeout: a page whose network answer is too slow comes from the cache.
  const slowUrl = `${base}/docs/button`;
  // Playwright cannot delay navigation preload requests, so the worker fetches the page itself here.
  const setPreload = (on) =>
    pwaPage.evaluate(async (on) => {
      const reg = await navigator.serviceWorker.ready;
      await (on ? reg.navigationPreload.enable() : reg.navigationPreload.disable());
    }, on);
  await setPreload(false);
  let slowHits = 0;
  await pwaCtx.route(slowUrl, async (route) => {
    slowHits++;
    await new Promise((r) => setTimeout(r, 8000));
    await route.continue().catch(() => {});
  });
  const slowStart = Date.now();
  await pwaPage.goto(slowUrl, { waitUntil: "domcontentloaded" });
  const slowMs = Date.now() - slowStart;
  check(
    "pwa: a slow network answers the page from the cache after the timeout",
    slowHits > 0 && slowMs < 6000 && (await text(pwaPage, "h1")) === "Button",
    `${slowMs} ms, ${slowHits} delayed request(s)`,
  );
  await pwaCtx.unroute(slowUrl);
  await setPreload(true);

  check("pwa: no page errors", pwaErrors.length === 0, pwaErrors.join(" | ").slice(0, 300));
  await pwaCtx.close();

  // Precaching is all or nothing: one failed download keeps the worker from installing.
  const failCtx = await browser.newContext();
  let failedHits = 0;
  await failCtx.route(`${base}/guide`, (route) => {
    failedHits++;
    return route.fulfill({ status: 500, body: "down" });
  });
  const failPage = await failCtx.newPage();
  await failPage.goto(`${base}/docs/button`, { waitUntil: "networkidle" });
  for (let i = 0; i < 40 && failedHits === 0; i++) await new Promise((r) => setTimeout(r, 250));
  const failState = await failPage.evaluate(async () => {
    const deadline = Date.now() + 8000;
    let reg = await navigator.serviceWorker.getRegistration();
    while (reg?.installing && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
      reg = await navigator.serviceWorker.getRegistration();
    }
    if (!reg) return "no registration";
    return reg.active ? "active" : reg.waiting ? "waiting" : "not installed";
  });
  check(
    "pwa: a failed precache download keeps the worker from installing",
    failedHits > 0 && failState !== "active" && failState !== "waiting",
    `${failState}, ${failedHits} failed download(s)`,
  );
  await failCtx.close();
} finally {
  await browser.close();
  server?.close();
}

for (const r of results)
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
