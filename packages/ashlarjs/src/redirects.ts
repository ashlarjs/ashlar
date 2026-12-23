import { isPrefixed, localizePath, type I18nConfig } from "./i18n-core.ts";

export type RedirectStatus = 301 | 302 | 303 | 307 | 308;

/**
 * `ashlar({ redirects })`: source pattern -> destination. A string target is a
 * permanent (301) redirect.
 *
 * - `:name` matches one path segment; a final `*` (or `*name`) matches the rest.
 * - The destination may reuse them: `:name`, and `:splat` (or `:name`) for the rest.
 * - Internal targets keep the request's query string.
 *
 * With i18n, every internal rule also applies under each locale prefix
 * (`/ja/old` -> `/ja/new`).
 */
export type RedirectsConfig = Record<string, string | { to: string; status?: RedirectStatus }>;

export type Redirect = { from: string; to: string; status: RedirectStatus };

const SEGMENT_PARAM = /^:([A-Za-z_]\w*)$/;
const SPLAT = /^\*([A-Za-z_]\w*)?$/;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const isExternal = (to: string) => /^[a-z][a-z0-9+.-]*:/i.test(to) || to.startsWith("//");

export function isDynamicRedirect(from: string) {
  return from.split("/").some((s) => SEGMENT_PARAM.test(s) || SPLAT.test(s));
}

function validate(from: string, to: string, status: number) {
  if (!from.startsWith("/"))
    throw new Error(`[ashlar] redirect source must start with "/": ${from}`);
  if (!to.startsWith("/") && !isExternal(to))
    throw new Error(`[ashlar] redirect target must be a path or a URL: ${from} -> ${to}`);
  if (!REDIRECT_STATUSES.has(status))
    throw new Error(`[ashlar] redirect status must be 301, 302, 303, 307 or 308: ${from}`);
  const segs = from.split("/");
  const splatAt = segs.findIndex((s) => SPLAT.test(s));
  if (splatAt !== -1 && splatAt !== segs.length - 1)
    throw new Error(`[ashlar] a splat may only end a redirect source: ${from}`);
}

/** Validate, then expand per locale. Static rules come first, as `_redirects` wants. */
export function normalizeRedirects(
  config: RedirectsConfig | undefined,
  i18n: I18nConfig | null,
): Redirect[] {
  const out: Redirect[] = [];
  for (const [from, target] of Object.entries(config ?? {})) {
    const to = typeof target === "string" ? target : target.to;
    const status = (typeof target === "string" ? 301 : (target.status ?? 301)) as RedirectStatus;
    validate(from, to, status);
    out.push({ from, to, status });
    if (!i18n || !isPrefixed(i18n)) continue;
    for (const locale of i18n.locales) {
      if (locale === i18n.defaultLocale) continue;
      out.push({
        from: localizePath(from, locale, i18n),
        to: isExternal(to) ? to : localizePath(to, locale, i18n),
        status,
      });
    }
  }
  return [
    ...out.filter((r) => !isDynamicRedirect(r.from)),
    ...out.filter((r) => isDynamicRedirect(r.from)),
  ];
}

function trimSlash(path: string) {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** A segment as people write it (`你好`), whichever way it arrived (`%E4%BD%A0%E5%A5%BD`). */
function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Header values are ASCII: percent-encode the rest, leaving what is already encoded alone. */
const asciiUrl = (url: string) => url.replace(/[^\x20-\x7e]+/gu, (s) => encodeURIComponent(s));

/** Match `pathname` against one rule; returns the filled destination. */
function matchOne(rule: Redirect, pathname: string): string | null {
  const want = trimSlash(rule.from).split("/");
  const got = trimSlash(pathname).split("/");
  const values: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    const seg = want[i]!;
    const splat = SPLAT.exec(seg);
    if (splat) {
      values[splat[1] ?? "splat"] = got.slice(i).join("/");
      break;
    }
    if (i >= got.length) return null;
    const param = SEGMENT_PARAM.exec(seg);
    if (param) {
      if (!got[i]) return null;
      values[param[1]!] = got[i]!;
    } else if (decodeSegment(seg) !== decodeSegment(got[i]!)) {
      return null;
    }
    if (i === want.length - 1 && got.length !== want.length) return null;
  }
  const to = asciiUrl(
    rule.to.replace(/:([A-Za-z_]\w*)/g, (whole, name: string) =>
      name in values ? values[name]! : whole,
    ),
  );
  // `/:splat` filled with `/evil.com` would be `//evil.com`, another site: a path stays a path.
  return isExternal(rule.to) ? to : to.replace(/^[/\\]+/, "/");
}

export function matchRedirect(
  redirects: readonly Redirect[],
  url: URL,
): { location: string; status: RedirectStatus } | null {
  for (const rule of redirects) {
    const to = matchOne(rule, url.pathname);
    if (to === null) continue;
    const keepQuery = !isExternal(to) && !to.includes("?") && url.search;
    return { location: keepQuery ? to + url.search : to, status: rule.status };
  }
  return null;
}

/** Start-mode middleware answering configured redirects before anything renders. */
export function createRedirectHandler(redirects: readonly Redirect[]) {
  return (event: { request: Request }, next: () => unknown) => {
    if (redirects.length === 0) return next();
    const hit = matchRedirect(redirects, new URL(event.request.url));
    if (!hit) return next();
    return new Response(null, { status: hit.status, headers: { location: hit.location } });
  };
}

/** Cloudflare / Netlify `_redirects`: our `*name` splat becomes `*` and `:name` -> `:splat`. */
export function redirectsFile(redirects: readonly Redirect[]): string {
  const lines = redirects.map((r) => {
    const splat = r.from
      .split("/")
      .map((s) => SPLAT.exec(s))
      .find(Boolean);
    const from = r.from.replace(/\*[A-Za-z_]\w*$/, "*");
    const to = splat?.[1] ? r.to.replaceAll(`:${splat[1]}`, ":splat") : r.to;
    return `${from} ${to} ${r.status}`;
  });
  return ["# Generated by AshlarJS — do not edit.", ...lines, ""].join("\n");
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Fallback page for static hosts without `_redirects`: meta refresh + canonical + script. */
export function redirectPage(to: string): string {
  const href = escapeHtml(to);
  return [
    "<!DOCTYPE html>",
    '<html><head><meta charset="utf-8">',
    `<title>Redirecting to ${href}</title>`,
    `<meta http-equiv="refresh" content="0;url=${href}">`,
    '<meta name="robots" content="noindex">',
    `<link rel="canonical" href="${href}">`,
    // Keep the query and hash, as the server-side redirect does for internal targets.
    `<script>var t=${JSON.stringify(to).replace(/</g, "\\u003c")};location.replace(t.indexOf("?")<0?t+location.search+location.hash:t)</script>`,
    `</head><body><a href="${href}">Redirecting to ${href}</a></body></html>`,
    "",
  ].join("\n");
}
