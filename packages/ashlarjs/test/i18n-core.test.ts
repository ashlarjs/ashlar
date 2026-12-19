import assert from "node:assert/strict";
import { test } from "node:test";
import {
  extractLocale,
  isPrefixed,
  localizePath,
  matchLocale,
  parseAcceptLanguage,
  readCookie,
  requestLocale,
  validateI18n,
  type I18nConfig,
} from "../src/i18n-core.ts";

const prefix: I18nConfig = { locales: ["en", "zh-hant", "ja"], defaultLocale: "en" };
const cookie: I18nConfig = { locales: ["zh-HK", "en"], defaultLocale: "zh-HK", strategy: "cookie" };
const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n] ?? null });

test("prefix is the default strategy", () => {
  assert.equal(isPrefixed(prefix), true);
  assert.equal(isPrefixed(cookie), false);
  assert.equal(isPrefixed(null), false);
  assert.deepEqual(extractLocale("/ja/docs/x", prefix), { locale: "ja", pathname: "/docs/x" });
  assert.equal(localizePath("/docs/x?a=1", "ja", prefix), "/ja/docs/x?a=1");
});

test("app strategies leave URLs alone", () => {
  assert.deepEqual(extractLocale("/en/docs", cookie), { locale: "zh-HK", pathname: "/en/docs" });
  assert.equal(localizePath("/docs/x", "en", cookie), "/docs/x");
});

test("matchLocale prefers exact, then the same language, and keeps the configured spelling", () => {
  assert.equal(matchLocale(["zh-hk"], cookie.locales), "zh-HK");
  assert.equal(matchLocale(["en-GB"], cookie.locales), "en");
  assert.equal(matchLocale(["zh-TW"], cookie.locales), "zh-HK");
  assert.equal(matchLocale(["fr", "en-US"], cookie.locales), "en");
  assert.equal(matchLocale(["fr", null, ""], cookie.locales), undefined);
});

test("parseAcceptLanguage orders by q and drops * and q=0", () => {
  assert.deepEqual(parseAcceptLanguage("fr;q=0.5, en-US, ja;q=0.8, *;q=0.1, de;q=0"), [
    "en-US",
    "ja",
    "fr",
  ]);
  assert.deepEqual(parseAcceptLanguage(null), []);
});

test("readCookie finds one cookie and decodes it", () => {
  assert.equal(readCookie("a=1; locale=zh-HK; b=2", "locale"), "zh-HK");
  assert.equal(readCookie("xlocale=en", "locale"), undefined);
  assert.equal(readCookie("locale=%E0%A4%A", "locale"), undefined);
});

test("requestLocale: saved cookie, then Accept-Language, then the default", () => {
  assert.equal(requestLocale(cookie, headers({ cookie: "locale=en" })), "en");
  assert.equal(
    requestLocale(cookie, headers({ cookie: "locale=fr", "accept-language": "en-US" })),
    "en",
  );
  assert.equal(
    requestLocale({ ...cookie, detect: false }, headers({ "accept-language": "en" })),
    "zh-HK",
  );
  assert.equal(requestLocale({ ...cookie, key: "lang" }, headers({ cookie: "lang=en" })), "en");
  assert.equal(requestLocale(cookie, headers({})), "zh-HK");
  // The server can't see localStorage.
  assert.equal(
    requestLocale({ ...cookie, strategy: "localStorage" }, headers({ cookie: "locale=en" })),
    "zh-HK",
  );
});

test("validateI18n checks the strategy and key", () => {
  assert.throws(() => validateI18n({ ...prefix, strategy: "url" as never }), /strategy/);
  assert.throws(() => validateI18n({ ...cookie, key: "a b" }), /key/);
  validateI18n(cookie);
});
