/** Pure locale helpers, shared by the runtime, the preset and the prerenderer. */
export type I18nConfig = {
  /** All locales, e.g. `["en", "zh-hant", "ja"]`. */
  locales: readonly string[];
  /** The locale served without a URL prefix. */
  defaultLocale: string;
};

/** Split `/ja/docs/x` into `{ locale: "ja", pathname: "/docs/x" }`. The default locale has no prefix. */
export function extractLocale(
  pathname: string,
  config: I18nConfig | null | undefined,
): { locale: string; pathname: string } {
  if (!config) return { locale: "", pathname };
  const seg = pathname.split("/")[1];
  if (seg && seg !== config.defaultLocale && config.locales.includes(seg)) {
    return { locale: seg, pathname: pathname.slice(seg.length + 1) || "/" };
  }
  return { locale: config.defaultLocale, pathname };
}

/** Put `path` (with or without an existing locale prefix, query and hash) into `locale`. */
export function localizePath(
  path: string,
  locale: string,
  config: I18nConfig | null | undefined,
): string {
  if (!config) return path;
  const cut = path.search(/[?#]/);
  const pathname = cut === -1 ? path : path.slice(0, cut);
  const rest = cut === -1 ? "" : path.slice(cut);
  const stripped = extractLocale(pathname, config).pathname;
  if (locale === config.defaultLocale || !config.locales.includes(locale)) return stripped + rest;
  return (stripped === "/" ? `/${locale}` : `/${locale}${stripped}`) + rest;
}

export function validateI18n(config: I18nConfig) {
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
