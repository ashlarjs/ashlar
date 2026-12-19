import assert from "node:assert/strict";
import { test } from "node:test";
import { createMessageStore, mergeMessages } from "../src/messages-core.ts";

const en = {
  nav: { docs: "Docs", blog: "Blog" },
  greeting: "Hello, {{ name }}",
  count: (n: number) => (n === 1 ? "1 page" : `${n} pages`),
  tags: ["a", "b"],
};

test("mergeMessages keeps base keys the override leaves out", () => {
  const ja = mergeMessages(en, { nav: { docs: "ドキュメント" } });
  assert.equal(ja.nav.docs, "ドキュメント");
  assert.equal(ja.nav.blog, "Blog");
  assert.equal(ja.greeting, en.greeting);
  assert.equal(en.nav.docs, "Docs", "base is not mutated");
});

test("mergeMessages replaces functions and arrays whole and skips undefined", () => {
  const out = mergeMessages(en, { count: (n) => `${n} ページ`, tags: ["x"], greeting: undefined });
  assert.equal(out.count(3), "3 ページ");
  assert.deepEqual(out.tags, ["x"]);
  assert.equal(out.greeting, en.greeting);
});

test("the store returns the base for unknown locales and merges eager ones synchronously", () => {
  const store = createMessageStore(en, { fr: { nav: { docs: "Documentation" } } });
  assert.equal(store.load("de"), en);
  const fr = store.load("fr");
  assert.ok(!(fr instanceof Promise));
  assert.equal((fr as typeof en).nav.docs, "Documentation");
  assert.equal(store.load("fr"), fr, "cached");
});

test("lazy locales load once, accept a default export, and are synchronous afterwards", async () => {
  let calls = 0;
  const store = createMessageStore(en, {
    ja: async () => {
      calls++;
      return { default: { nav: { docs: "ドキュメント" } } };
    },
  });
  const first = store.load("ja");
  const second = store.load("ja");
  assert.ok(first instanceof Promise);
  assert.equal(first, second, "one request while loading");
  const ja = await first;
  assert.equal(ja.nav.docs, "ドキュメント");
  assert.equal(ja.nav.blog, "Blog");
  assert.equal(store.load("ja"), ja);
  assert.equal(calls, 1);
});

test("preload loads every lazy locale", async () => {
  const store = createMessageStore(en, { ja: async () => ({ nav: { docs: "ドキュメント" } }) });
  await store.preload();
  assert.ok(!(store.load("ja") instanceof Promise));
});

test("a module namespace with a default export is unwrapped", async () => {
  const ns = Object.assign(Object.create(null), { default: { nav: { docs: "ドキュメント" } } });
  const store = createMessageStore(en, { ja: async () => ns });
  const ja = await store.load("ja");
  assert.equal(ja.nav.docs, "ドキュメント");
  assert.equal(ja.nav.blog, "Blog");
});
