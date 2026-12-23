import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import { collectPrecacheUrls, generateServiceWorker, normalizePwa } from "../src/pwa-core.ts";

const pwa = normalizePwa({ manifest: { name: "Test" }, offlineFallback: "/" })!;

function app() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ashlar-pwa-"));
  const write = (rel: string, body: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), body);
  };
  write("index.html", "<h1>Home</h1>");
  write("guide/index.html", "<h1>Guide</h1>");
  write("assets/app-AbC123.js", "console.log(1)");
  write("icon.svg", "<svg/>");
  return { dir, write };
}

const pages = ["/", "/guide"];
const revisions = (dir: string) => Object.fromEntries(collectPrecacheUrls(dir, pwa, pages).entries);

test("an unchanged rebuild keeps every revision", () => {
  const { dir } = app();
  const before = collectPrecacheUrls(dir, pwa, pages);
  const later = new Date(Date.now() + 60_000);
  for (const f of ["index.html", "icon.svg", "assets/app-AbC123.js"]) {
    fs.utimesSync(path.join(dir, f), later, later);
  }
  assert.deepEqual(collectPrecacheUrls(dir, pwa, pages), before);
});

test("a changed file changes only its own revision", () => {
  const { dir, write } = app();
  const before = revisions(dir);
  write("guide/index.html", "<h1>Guide, edited</h1>");
  const after = revisions(dir);
  assert.notEqual(after["/guide"], before["/guide"]);
  for (const url of Object.keys(before).filter((u) => u !== "/guide")) {
    assert.equal(after[url], before[url], url);
  }
});

test("hashed assets need no revision; other files and pages carry one", () => {
  const { dir } = app();
  const r = revisions(dir);
  assert.equal(r["/assets/app-AbC123.js"], null);
  assert.match(String(r["/icon.svg"]), /^[0-9a-f]{10}$/);
  assert.match(String(r["/"]), /^[0-9a-f]{10}$/);
  assert.match(String(r["/manifest.webmanifest"]), /^[0-9a-f]{10}$/);
});

test("the generated service worker is valid JavaScript", () => {
  const { dir } = app();
  const { entries, version } = collectPrecacheUrls(dir, pwa, pages);
  const rules = normalizePwa({
    manifest: { name: "Test" },
    runtimeCaching: [{ match: /^https:\/\/fonts\./, strategy: "cache-first", maxEntries: 10 }],
  })!;
  for (const config of [pwa, rules]) {
    const body = generateServiceWorker({
      version,
      precache: entries,
      swUrl: "/sw.js",
      pwa: config,
    });
    assert.doesNotThrow(() => new vm.Script(body));
  }
});

test("invalid options are rejected", () => {
  assert.throws(() => normalizePwa({ manifest: { name: "T" }, networkTimeoutSeconds: -1 }));
  assert.throws(() =>
    normalizePwa({
      manifest: { name: "T" },
      runtimeCaching: [{ match: "/api/", strategy: "fastest" as never }],
    }),
  );
});

const ORIGIN = "https://site.test";

/** Runs the generated worker against in-memory caches and a network the test controls. */
async function worker(config: Parameters<typeof normalizePwa>[0], writtenPages = pages) {
  const { dir } = app();
  const normalized = normalizePwa(config)!;
  const { entries, ...rest } = collectPrecacheUrls(dir, normalized, writtenPages);
  const body = generateServiceWorker({
    ...rest,
    precache: entries,
    swUrl: "/sw.js",
    pwa: normalized,
  });

  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (req: string | { url: string }) => (typeof req === "string" ? req : req.url);
  const caches = {
    async open(name: string) {
      const store = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, store);
      return {
        match: async (req: string) => store.get(keyOf(req))?.clone(),
        put: async (req: string, res: Response) => void store.set(keyOf(req), res),
        delete: async (req: string) => store.delete(keyOf(req)),
        keys: async () => [...store.keys()].map((url) => ({ url })),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const net = { online: true, delay: 0, user: "alice" };
  const fetch = async (req: { url: string }) => {
    if (net.delay) await new Promise((r) => setTimeout(r, net.delay));
    if (!net.online) throw new TypeError("Failed to fetch");
    const html = `<html lang="en"><p>${new URL(req.url).pathname} for ${net.user}</p></html>`;
    const res = new Response(html, { headers: { "content-type": "text/html" } });
    return Object.defineProperty(res, "type", { value: "basic" });
  };
  type Listener = (event: Record<string, unknown>) => void;
  const listeners = new Map<string, Listener>();
  const self = {
    location: { origin: ORIGIN },
    registration: {},
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type: string, fn: Listener) => listeners.set(type, fn),
  };
  const context = { self, caches, fetch, URL, Request, Response, Headers, setTimeout, console };
  vm.runInNewContext(body, context);

  const dispatch = async (type: string, event: Record<string, unknown> = {}) => {
    const pending: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    listeners.get(type)!({
      ...event,
      preloadResponse: Promise.resolve(undefined),
      waitUntil: (p: Promise<unknown>) => pending.push(p),
      respondWith: (p: Promise<Response>) => (response = p),
    });
    const res = await response;
    await Promise.all(pending);
    return res;
  };
  return {
    net,
    stores,
    install: async () => {
      await dispatch("install");
      await dispatch("activate");
    },
    visit: async (url: string) => {
      const request = { method: "GET", mode: "navigate", url: ORIGIN + url };
      return (await dispatch("fetch", { request }))!.text();
    },
  };
}

test("server-rendered pages are never stored or answered from the cache", async () => {
  const sw = await worker({ manifest: { name: "T" }, networkTimeoutSeconds: 0.02 });
  await sw.install();
  assert.match(await sw.visit("/dashboard"), /dashboard for alice/);
  sw.net.user = "bob";
  sw.net.delay = 80;
  assert.match(await sw.visit("/dashboard"), /dashboard for bob/);
  sw.net.online = false;
  assert.doesNotMatch(await sw.visit("/dashboard"), /dashboard for/);
});

test("prerendered pages still come from the cache when the network is slow", async () => {
  const sw = await worker({ manifest: { name: "T" }, networkTimeoutSeconds: 0.02 });
  await sw.install();
  sw.net.user = "late";
  sw.net.delay = 80;
  assert.match(await sw.visit("/guide"), /guide for alice/);
});

test("prerendered pages left out of the precache are cached as they are visited", async () => {
  const sw = await worker({ manifest: { name: "T" }, precachePages: false });
  await sw.install();
  await sw.visit("/guide");
  sw.net.online = false;
  assert.match(await sw.visit("/guide"), /guide for alice/);
});

test("cacheServerPages opts in, and turning it off deletes the pages cached before", async () => {
  const on = await worker({ manifest: { name: "T" }, cacheServerPages: true });
  await on.install();
  await on.visit("/dashboard");
  on.net.online = false;
  assert.match(await on.visit("/dashboard"), /dashboard for alice/);

  const off = await worker({ manifest: { name: "T" } });
  off.stores.set("ashlar-runtime-pages", new Map([["x", new Response("private")]]));
  await off.install();
  assert.equal(off.stores.has("ashlar-runtime-pages"), false);
});

test("an offline fallback is marked with the route it was rendered for", async () => {
  const sw = await worker({ manifest: { name: "T" }, offlineFallback: "/guide" });
  await sw.install();
  sw.net.online = false;
  const html = await sw.visit("/dashboard");
  assert.match(html, /<html lang="en" data-ashlar-ssg="\/guide" data-ashlar-offline>/);
  assert.doesNotMatch(await sw.visit("/guide"), /data-ashlar-offline/);
});

test("theme colours: the manifest's, one per scheme, or none", () => {
  const theme = (themeColor?: false | { light: string; dark: string }) =>
    normalizePwa({ manifest: { name: "T", theme_color: "#111" }, themeColor })!.themeColor;
  assert.equal(theme(), "#111");
  assert.deepEqual(theme({ light: "#fff", dark: "#000" }), { light: "#fff", dark: "#000" });
  assert.equal(theme(false), null);
});
