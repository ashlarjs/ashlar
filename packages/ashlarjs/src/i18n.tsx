// Ambient types for the preset's virtual module must reach consumers' typechecks too.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./virtual.d.ts" />
import { Link } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { getRequestEvent, isServer } from "@solidjs/web";
import { For, type Accessor } from "solid-js";
import config from "virtual:ashlarjs/config";
import { extractLocale, localizePath, type I18nConfig } from "./i18n-core.ts";

export { extractLocale, localizePath, type I18nConfig } from "./i18n-core.ts";

/** The i18n config passed to `ashlar({ i18n })`, or `null`. */
export const i18n: I18nConfig | null = config.i18n;

/**
 * Router options for locale-prefixed URLs. The router matches the URL with the
 * locale stripped (`/ja/docs/x` matches `/docs/x`), while `location` keeps the
 * real URL, so active-link state and SSR need nothing else:
 *
 *   createRouter({ routes, ...localeRouting() })
 */
export function localeRouting(): { transformUrl?: (pathname: string) => string } {
  if (!i18n) return {};
  return { transformUrl: (pathname) => extractLocale(pathname, i18n).pathname };
}

/**
 * The locale of the current request/page, usable outside the router (e.g. in
 * `src/Document.tsx` for `<html lang={documentLocale()}>`). Falls back to `"en"`.
 */
export function documentLocale(): string {
  const url = isServer ? getRequestEvent()?.request.url : window.location.href;
  const pathname = url ? new URL(url).pathname : "/";
  return extractLocale(pathname, i18n).locale || i18n?.defaultLocale || "en";
}

/** The active locale (default locale when the URL has no prefix). */
export function useLocale(): Accessor<string> {
  const location = useLocation();
  return () => extractLocale(location.pathname, i18n).locale;
}

/**
 * Localize hrefs for the active locale (or an explicit one):
 *
 *   const lp = useLocalePath();
 *   <a href={lp(paths.docs("button"))}>…</a>   // "/ja/docs/button" on Japanese pages
 *   <a href={lp(location.pathname, "en")}>English</a>
 */
export function useLocalePath(): (
  path: string | { toString(): string },
  locale?: string,
) => string {
  const locale = useLocale();
  return (path, target) => localizePath(String(path), target ?? locale(), i18n);
}

/** `<link rel="alternate" hreflang>` for every locale plus `x-default`, for the current page. */
export function LocaleAlternates(props: { siteUrl?: string }) {
  const location = useLocation();
  const site = () => (props.siteUrl ?? config.siteUrl ?? "").replace(/\/$/, "");
  const locales = () => (i18n ? [...i18n.locales] : []);
  return (
    <>
      <For each={locales()}>
        {(locale) => (
          // `key`: @solidjs/meta dedupes <Link> by rel+href, and x-default shares the default locale's href.
          <Link
            key={`hreflang:${locale}`}
            rel="alternate"
            hreflang={locale}
            href={site() + localizePath(location.pathname, locale, i18n)}
          />
        )}
      </For>
      {i18n ? (
        <Link
          key="hreflang:x-default"
          rel="alternate"
          hreflang="x-default"
          href={site() + localizePath(location.pathname, i18n.defaultLocale, i18n)}
        />
      ) : null}
    </>
  );
}
