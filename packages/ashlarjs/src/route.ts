import type { RouteInfo } from "@solidjs/router";

export type RenderMode = "ssg" | "ssr";
export type StaticParams = Record<string, string>;
export type StaticPathsFn = () => StaticParams[] | Promise<StaticParams[]>;

export type AshlarRouteInfo = {
  mode: RenderMode;
  staticPaths?: StaticPathsFn;
};

/**
 * Mark a file route as statically generated. Spread into the router's `info`:
 *
 *   export const route = defineFileRoute("/docs/:slug", {
 *     info: ssg({ staticPaths: () => [{ slug: "button" }] }),
 *   });
 */
export function ssg(options: { staticPaths?: StaticPathsFn } = {}): RouteInfo {
  return { ashlar: { mode: "ssg", staticPaths: options.staticPaths } satisfies AshlarRouteInfo };
}

/** Mark a file route as always server-rendered (the default for `.tsx` routes). */
export function ssr(): RouteInfo {
  return { ashlar: { mode: "ssr" } satisfies AshlarRouteInfo };
}

export function readAshlarInfo(info: RouteInfo | undefined): AshlarRouteInfo | undefined {
  const value = (info as { ashlar?: AshlarRouteInfo } | undefined)?.ashlar;
  return value && (value.mode === "ssg" || value.mode === "ssr") ? value : undefined;
}
