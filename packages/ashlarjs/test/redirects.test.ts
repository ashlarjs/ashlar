import assert from "node:assert/strict";
import { test } from "node:test";
import { matchRedirect, normalizeRedirects, type RedirectsConfig } from "../src/redirects.ts";

const go = (config: RedirectsConfig, path: string) =>
  matchRedirect(normalizeRedirects(config, null), new URL(path, "https://site.test"))?.location;

test("params, splats and the query string are filled in", () => {
  assert.equal(go({ "/c/:slug": "/docs/:slug" }, "/c/card?x=1"), "/docs/card?x=1");
  assert.equal(go({ "/old/*": "/new/:splat" }, "/old/a/b"), "/new/a/b");
  assert.equal(go({ "/old/*": "/:splat" }, "/old/a/b"), "/a/b");
  assert.equal(go({ "/old/*": "https://other.test/:splat" }, "/old/a"), "https://other.test/a");
});

test("a request cannot turn an internal target into another site", () => {
  for (const path of ["/old//evil.test", "/old///evil.test", "/old/\\evil.test"]) {
    const location = go({ "/old/*": "/:splat" }, path)!;
    assert.equal(new URL(location, "https://site.test").origin, "https://site.test", path);
  }
});

test("non-ASCII sources match and targets are valid header values", () => {
  const location = go({ "/舊": "/新" }, "/舊")!;
  assert.equal(location, "/%E6%96%B0");
  assert.doesNotThrow(() => new Headers({ location }));
  assert.equal(go({ "/old/*": "/new/:splat" }, "/old/你好"), "/new/%E4%BD%A0%E5%A5%BD");
});
