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
