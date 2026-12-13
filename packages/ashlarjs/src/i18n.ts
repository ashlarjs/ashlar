import type { HeadLink } from "./head.ts";

export type I18nConfig = {
  locales: readonly string[];
  defaultLocale: string;
};

/** Extract `{ locale, pathname }` from a raw URL pathname using the configured locales. */
export function extractLocale(
  rawPathname: string,
  config?: I18nConfig,
): { locale: string; pathname: string } {
  if (!config || config.locales.length <= 1) {
    return { locale: config?.defaultLocale ?? "en", pathname: rawPathname || "/" };
  }
  const clean = rawPathname.startsWith("/") ? rawPathname : "/" + rawPathname;
  const seg = clean.split("/")[1];
  if (seg && config.locales.includes(seg) && seg !== config.defaultLocale) {
    const rest = clean.slice(seg.length + 1) || "/";
    return { locale: seg, pathname: rest };
  }
  return { locale: config.defaultLocale, pathname: clean };
}

/** Prefix a route pathname with a locale when it differs from `defaultLocale`. */
export function localizePath(pathname: string, locale: string, config?: I18nConfig): string {
  const { pathname: stripped } = extractLocale(pathname, config);
  if (!config || locale === config.defaultLocale) return stripped;
  return stripped === "/" ? `/${locale}` : `/${locale}${stripped}`;
}

/** Generate SEO `hreflang` alternate links for all configured locales. */
export function buildHreflangLinks(
  pathname: string,
  siteUrl: string,
  config?: I18nConfig,
): HeadLink[] {
  if (!config || config.locales.length <= 1) return [];
  const base = siteUrl.replace(/\/$/, "");
  return config.locales.map((loc) => ({
    rel: "alternate",
    hreflang: loc,
    href: `${base}${localizePath(pathname, loc, config)}`,
  }));
}
