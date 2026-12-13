export {
  AshlarRouter,
  Link,
  buildHref,
  defineRoute,
  matchPattern,
  resolveRouteForSsr,
  useRouter,
  useSearchParam,
  type LayoutComponent,
  type LinkProps,
  type ManifestEndpoint,
  type ManifestRoute,
  type PreloadedMatch,
  type RegisteredRoutes,
  type RenderMode,
  type RouteDefinition,
  type RouteManifest,
  type RoutePath,
} from "./router.tsx";

export {
  applyClientHead,
  renderHeadToString,
  type HeadConfig,
  type HeadLink,
  type HeadMeta,
} from "./head.ts";

export {
  buildHreflangLinks,
  extractLocale,
  localizePath,
  type I18nConfig,
} from "./i18n.ts";

export { defineEndpoint, type EndpointDefinition, type EndpointResponse } from "./endpoint.ts";

export type { TocHeading } from "./mdx.ts";

export {
  createQuery,
  hashKey,
  invalidateQueries,
  prefetchQuery,
  useQueryStats,
  type QueryKey,
  type QueryOptions,
} from "./query.ts";
