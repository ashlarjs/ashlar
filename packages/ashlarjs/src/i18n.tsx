// Ambient types for the preset's virtual module must reach consumers' typechecks too.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./virtual.d.ts" />
import { Link } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { getRequestEvent, isServer } from "@solidjs/web";
import * as primitives from "@solid-primitives/i18n";
import { createMemo, createSignal, DEV, For, type Accessor } from "solid-js";
import config from "virtual:ashlarjs/config";
import {
  extractLocale,
  isPrefixed,
  localeKey,
  localizePath,
  matchLocale,
  readCookie,
  requestLocale,
  type I18nConfig,
} from "./i18n-core.ts";
import { createMessageStore, type MessagesSource } from "./messages-core.ts";

export {
  extractLocale,
  localizePath,
  matchLocale,
  type I18nConfig,
  type LocaleStrategy,
} from "./i18n-core.ts";
export { mergeMessages, type DeepPartial, type MessagesSource } from "./messages-core.ts";

/** The i18n config passed to `ashlar({ i18n })`, or `null`. */
export const i18n: I18nConfig | null = config.i18n;

// ── App strategies (`cookie`, `localStorage`): the locale is the reader's choice, not in the URL ──

const app = i18n && !isPrefixed(i18n) ? i18n : null;
const YEAR = 60 * 60 * 24 * 365;

/** On the server, each request's locale, read once from its cookie and Accept-Language. */
const perRequest = new WeakMap<Request, string>();
function serverLocale(config: I18nConfig): string {
  const request = getRequestEvent()?.request;
  if (!request) return config.defaultLocale;
  let locale = perRequest.get(request);
  if (!locale) perRequest.set(request, (locale = requestLocale(config, request.headers)));
  return locale;
}

/** The choice saved in this browser, if any. */
function savedLocale(config: I18nConfig): string | undefined {
  try {
    const raw =
      config.strategy === "cookie"
        ? readCookie(document.cookie, localeKey(config))
        : localStorage.getItem(localeKey(config));
    return matchLocale([raw], config.locales);
  } catch {
    return undefined;
  }
}

// In the browser, one locale for the page. It starts at the language the server rendered (read
// from `<html lang>`, which `documentLocale()` sets), so hydration matches the HTML; the saved or
// detected choice takes over once hydration ends (see AshlarRuntime).
let clientLocale: Accessor<string> | undefined;
let writeClientLocale: ((locale: string) => void) | undefined;
function browserLocale(config: I18nConfig): Accessor<string> {
  if (!clientLocale) {
    const rendered = matchLocale([document.documentElement.lang], config.locales);
    const [get, set] = createSignal(rendered ?? config.defaultLocale);
    clientLocale = get;
    writeClientLocale = set;
  }
  return clientLocale;
}

/**
 * Switch the language with the `cookie` or `localStorage` strategy: every `useLocale()`,
 * `useT()` and `<html lang>` follow at once, and the choice is saved for the next visit (a
 * cookie for a year, or localStorage). With the `prefix` strategy the language is the URL, so link
 * to `useLocalePath()(path, locale)` instead.
 */
export function setLocale(locale: string): void {
  if (isServer) return;
  if (!app) {
    if (DEV)
      console.warn(
        '[ashlar] setLocale() needs i18n.strategy "cookie" or "localStorage". With locale-prefixed URLs, link to useLocalePath()(path, locale).',
      );
    return;
  }
  const next = matchLocale([locale], app.locales);
  if (!next || next.toLowerCase() !== locale.toLowerCase()) {
    if (DEV) console.warn(`[ashlar] setLocale("${locale}"): not one of i18n.locales.`);
    return;
  }
  browserLocale(app);
  writeClientLocale!(next);
  try {
    if (app.strategy === "cookie") {
      const secure = location.protocol === "https:" ? "; secure" : "";
      document.cookie = `${localeKey(app)}=${encodeURIComponent(next)}; path=/; max-age=${YEAR}; samesite=lax${secure}`;
    } else localStorage.setItem(localeKey(app), next);
  } catch {
    // Storage blocked: the choice still holds for this page.
  }
}

/**
 * Once hydration ends: the saved choice, or (with `detect`) the browser's closest language,
 * replaces the rendered one. Called by AshlarRuntime.
 * @internal
 */
export function adoptSavedLocale(): void {
  if (isServer || !app) return;
  const current = browserLocale(app);
  const wanted =
    savedLocale(app) ??
    (app.detect !== false
      ? matchLocale(navigator.languages ?? [navigator.language], app.locales)
      : undefined);
  if (wanted && wanted !== current()) writeClientLocale!(wanted);
}

/**
 * Router options for locale-prefixed URLs. The router matches the URL with the
 * locale stripped (`/ja/docs/x` matches `/docs/x`), while `location` keeps the
 * real URL, so active-link state and SSR need nothing else:
 *
 *   createRouter({ routes, ...localeRouting() })
 */
export function localeRouting(): { transformUrl?: (pathname: string) => string } {
  if (!isPrefixed(i18n)) return {};
  return { transformUrl: (pathname) => extractLocale(pathname, i18n).pathname };
}

/**
 * The locale of the current request/page, usable outside the router (e.g. in
 * `src/Document.tsx` for `<html lang={documentLocale()}>`). Falls back to `"en"`.
 * With the `cookie` or `localStorage` strategy, the request's or page's chosen locale.
 */
export function documentLocale(): string {
  if (app) return isServer ? serverLocale(app) : browserLocale(app)();
  const url = isServer ? getRequestEvent()?.request.url : window.location.href;
  const pathname = url ? new URL(url).pathname : "/";
  return extractLocale(pathname, i18n).locale || i18n?.defaultLocale || "en";
}

/**
 * The active locale: from the URL (the default locale when it has no prefix), or with the
 * `cookie` / `localStorage` strategy the reader's choice, which `setLocale()` changes. The app
 * strategies need no router, so this works outside `<Router>` too.
 */
export function useLocale(): Accessor<string> {
  if (app) {
    if (isServer) {
      const locale = serverLocale(app);
      return () => locale;
    }
    return browserLocale(app);
  }
  const location = useLocation();
  return () => extractLocale(location.pathname, i18n).locale;
}

/**
 * Localize hrefs for the active locale (or an explicit one):
 *
 *   const lp = useLocalePath();
 *   <a href={lp(paths.docs("button"))}>…</a>   // "/ja/docs/button" on Japanese pages
 *   <a href={lp(location.pathname, "en")}>English</a>
 *
 * With the `cookie` or `localStorage` strategy URLs carry no locale and paths come back as given.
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
  // Only locale-prefixed URLs have a page per language to point to.
  if (!isPrefixed(i18n)) return null;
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
