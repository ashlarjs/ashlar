// Ambient types for the preset's virtual module must reach consumers' typechecks too.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./virtual.d.ts" />
import { Link } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { getRequestEvent, isServer } from "@solidjs/web";
import * as primitives from "@solid-primitives/i18n";
import { createMemo, DEV, For, type Accessor } from "solid-js";
import config from "virtual:ashlarjs/config";
import { extractLocale, localizePath, type I18nConfig } from "./i18n-core.ts";
import { createMessageStore, type MessagesSource } from "./messages-core.ts";

export { extractLocale, localizePath, type I18nConfig } from "./i18n-core.ts";
export { mergeMessages, type DeepPartial, type MessagesSource } from "./messages-core.ts";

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

/** Looks a message up by its dotted key: `t("nav.docs")`, `t("greeting", { name })`. */
export type MessagesTranslator<M extends primitives.BaseRecordDict> = primitives.Translator<
  primitives.Flatten<M>
>;

export type Messages<M extends primitives.BaseRecordDict> = {
  /**
   * A translator that follows the URL locale. Call it where the text renders. The first visit to
   * a lazy locale suspends to the nearest `<Loading>`; later switches keep the old text up while
   * `isPending` is true.
   */
  useT(): MessagesTranslator<M>;
  /** The current locale's messages as an object (merged over the default locale's). */
  useMessages(): Accessor<M>;
  /** One locale's messages, outside components: in `ssg()` loaders, endpoints or meta. */
  messagesFor(locale: string): M | Promise<M>;
  /** A translator for one locale, outside components. */
  translatorFor(locale: string): Promise<MessagesTranslator<M>>;
  /** Load every lazy locale now. */
  preload(locales?: readonly string[]): Promise<void>;
};

/**
 * The site's own words in every locale, built on `@solid-primitives/i18n` (the library Kobalte and
 * AshlarUI's LocaleProvider use, so app and component text share one approach).
 *
 *   // src/messages.ts
 *   export const en = { nav: { docs: "Docs" }, greeting: "Hello, {{ name }}" };
 *   export const messages = defineMessages(en, {
 *     ja: () => import(`./messages/ja`).then((m) => m.ja),  // loaded on first use
 *     "zh-hant": zhHant,                                     // bundled
 *   });
 *
 *   // a component
 *   const t = messages.useT();
 *   <a href="/docs">{t("nav.docs")}</a>
 *   <p>{t("greeting", { name: user().name })}</p>
 *
 * `base` is the default locale's messages and the type every other locale follows. Other
 * locales may be partial: missing keys fall back to `base`. Templates use `{{ name }}`; a value
 * may also be a function, called with the arguments given to `t`.
 *
 * A lazy locale is sent from the server to the browser with the page, so it must be plain data:
 * strings, `{{ name }}` templates and arrays. Keep function values in `base` and bundled locales.
 */
export function defineMessages<M extends primitives.BaseRecordDict>(
  base: M,
  locales: Record<string, MessagesSource<M>> = {},
): Messages<M> {
  const store = createMessageStore(base, locales);
  const flatCache = new WeakMap<object, primitives.Flatten<M>>();
  const flatOf = (dict: M) => {
    let flat = flatCache.get(dict);
    if (!flat) flatCache.set(dict, (flat = primitives.flatten(dict)));
    return flat;
  };
  const toTranslator = (dict: () => M): MessagesTranslator<M> =>
    primitives.translator(() => flatOf(dict()), primitives.resolveTemplate);

  function useMessages(): Accessor<M> {
    const locale = useLocale();
    return createMemo(() => {
      const l = locale();
      const dict = store.load(l);
      // A lazy locale always resolves through a promise, even when cached, so the server
      // serializes it for hydration and the browser adopts it instead of importing it again.
      if (typeof locales[l] !== "function") return dict;
      return Promise.resolve(dict).then((d) => {
        if (isServer && DEV) warnFunctions(l, d);
        return d;
      });
    });
  }

  return {
    useMessages,
    useT: () => toTranslator(useMessages()),
    messagesFor: (locale) => store.load(locale),
    translatorFor: async (locale) => {
      const dict = await store.load(locale);
      return toTranslator(() => dict);
    },
    preload: store.preload,
  };
}

function warnFunctions(locale: string, dict: unknown, path = ""): void {
  if (!dict || typeof dict !== "object") return;
  for (const [key, value] of Object.entries(dict)) {
    const at = path ? `${path}.${key}` : key;
    if (typeof value === "function") {
      console.warn(
        `[ashlar] defineMessages: "${at}" in the lazy locale "${locale}" is a function, which can't be sent to the browser for hydration. Use a {{ template }}, or bundle this locale.`,
      );
      return;
    }
    warnFunctions(locale, value, at);
  }
}
