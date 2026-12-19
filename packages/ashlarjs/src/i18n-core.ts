/** Pure locale helpers, shared by the runtime, the preset and the prerenderer. */

/**
 * Where the locale lives.
 * - `"prefix"` (default): in the URL. `/ja/docs/x`; the default locale has no prefix. For sites:
 *   each language has its own URLs, hreflang links and prerendered pages.
 * - `"cookie"`: in a cookie the reader's choice sets (`setLocale`). URLs carry no locale. For apps:
 *   the server renders the chosen language, so server-rendered pages never flash.
 * - `"localStorage"`: in localStorage. URLs carry no locale; the server always renders the default
 *   locale and the page switches once it hydrates.
 */
export type LocaleStrategy = "prefix" | "cookie" | "localStorage";

export type I18nConfig = {
  /** All locales, e.g. `["en", "zh-hant", "ja"]`. */
  locales: readonly string[];
  /** The locale served without a URL prefix, and the fallback when nothing else decides. */
  defaultLocale: string;
  /** Where the locale lives. Default `"prefix"`. */
  strategy?: LocaleStrategy;
  /** Cookie or localStorage key of the chosen locale (`cookie` and `localStorage`). Default `"locale"`. */
  key?: string;
  /**
   * With no saved choice, pick the closest locale the browser asks for (`Accept-Language` on the
   * server, `navigator.languages` in the browser). `cookie` and `localStorage` only. Default `true`.
   */
  detect?: boolean;
};

/** True when the locale is in the URL (the default strategy). */
export function isPrefixed(config: I18nConfig | null | undefined): boolean {
  return !!config && (config.strategy ?? "prefix") === "prefix";
}

/** The cookie / localStorage key of the chosen locale. */
export function localeKey(config: I18nConfig): string {
  return config.key ?? "locale";
}

/**
 * The configured locale closest to the requested ones, in order: an exact match (any case), then
 * the same language (`en-US` → `en`, `zh` → `zh-hk`). Returns the locale as configured.
 */
export function matchLocale(
  requested: readonly (string | null | undefined)[],
  locales: readonly string[],
): string | undefined {
  const lower = locales.map((l) => l.toLowerCase());
  const base = (tag: string) => tag.split("-")[0]!;
  for (const tag of requested) {
    if (!tag) continue;
    const t = tag.toLowerCase();
    const exact = lower.indexOf(t);
    if (exact !== -1) return locales[exact];
    const same = lower.findIndex((l) => base(l) === base(t));
    if (same !== -1) return locales[same];
  }
  return undefined;
}

/** Language tags of an `Accept-Language` header, most wanted first (`*` and `q=0` dropped). */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag!.trim(), q: q ? Number(q.slice(2)) : 1, i };
    })
    .filter((e) => e.tag && e.tag !== "*" && e.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .map((e) => e.tag);
}

/** One cookie's value from a `Cookie` header (or `document.cookie`). */
export function readCookie(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1 || part.slice(0, eq).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(eq + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * The locale a request renders in with the `cookie` strategy: the saved choice, then (with
 * `detect`) `Accept-Language`, then the default. Other strategies render the default.
 */
export function requestLocale(
  config: I18nConfig,
  headers: { get(name: string): string | null },
): string {
  if (config.strategy !== "cookie") return config.defaultLocale;
  const saved = matchLocale([readCookie(headers.get("cookie"), localeKey(config))], config.locales);
  if (saved) return saved;
  if (config.detect !== false) {
    const asked = matchLocale(parseAcceptLanguage(headers.get("accept-language")), config.locales);
    if (asked) return asked;
  }
  return config.defaultLocale;
}

/**
 * Split `/ja/docs/x` into `{ locale: "ja", pathname: "/docs/x" }`. The default locale has no prefix.
 * Without the `prefix` strategy URLs carry no locale: the path is returned as is, with the default.
 */
export function extractLocale(
  pathname: string,
  config: I18nConfig | null | undefined,
): { locale: string; pathname: string } {
  if (!config) return { locale: "", pathname };
  if (!isPrefixed(config)) return { locale: config.defaultLocale, pathname };
  const seg = pathname.split("/")[1];
  if (seg && seg !== config.defaultLocale && config.locales.includes(seg)) {
    return { locale: seg, pathname: pathname.slice(seg.length + 1) || "/" };
  }
  return { locale: config.defaultLocale, pathname };
}

/**
 * Put `path` (with or without an existing locale prefix, query and hash) into `locale`. Without the
 * `prefix` strategy URLs carry no locale, so `path` is returned as is.
 */
export function localizePath(
  path: string,
  locale: string,
  config: I18nConfig | null | undefined,
): string {
  if (!config || !isPrefixed(config)) return path;
  const cut = path.search(/[?#]/);
  const pathname = cut === -1 ? path : path.slice(0, cut);
  const rest = cut === -1 ? "" : path.slice(cut);
  const stripped = extractLocale(pathname, config).pathname;
  if (locale === config.defaultLocale || !config.locales.includes(locale)) return stripped + rest;
  return (stripped === "/" ? `/${locale}` : `/${locale}${stripped}`) + rest;
}

export function validateI18n(config: I18nConfig) {
  const strategy = config.strategy ?? "prefix";
  if (!["prefix", "cookie", "localStorage"].includes(strategy)) {
    throw new Error(
      `[ashlar] i18n.strategy "${strategy}" must be "prefix", "cookie" or "localStorage".`,
    );
  }
  if (config.key !== undefined && !/^[\w.-]+$/.test(config.key)) {
    throw new Error(
      `[ashlar] i18n.key "${config.key}" may use only letters, digits, "_", "." and "-".`,
    );
  }
  if (!config.locales.includes(config.defaultLocale)) {
    throw new Error(
      `[ashlar] i18n.defaultLocale "${config.defaultLocale}" is not in i18n.locales.`,
    );
  }
  for (const l of config.locales) {
    if (!/^[a-z0-9-]+$/i.test(l))
      throw new Error(`[ashlar] i18n locale "${l}" must be a URL-safe segment.`);
  }
}
