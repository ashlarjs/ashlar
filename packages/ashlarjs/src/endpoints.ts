import { createAPIHandler } from "filesystem-routing/api";

type Entry = { path: string; [key: string]: unknown };
type Event = { request: Request; params?: Record<string, string>; [key: string]: unknown };
type Next = () => unknown;

const SUFFIX_PARAM = /^:([A-Za-z0-9_]+)(\.[A-Za-z0-9.]+)$/;

/**
 * `filesystem-routing` maps `docs/[page].md.ts` to `/docs/:page.md`: the param
 * is named `page.md` and matches any segment. Fix that up before dispatch:
 * require the suffix and expose the param as `page` without it.
 */
function suffixRules(routes: readonly Entry[]) {
  const rules: Array<{ path: string; index: number; raw: string; name: string; suffix: string }> =
    [];
  for (const r of routes) {
    r.path.split("/").forEach((seg, index) => {
      const m = SUFFIX_PARAM.exec(seg);
      if (m) rules.push({ path: r.path, index, raw: seg.slice(1), name: m[1]!, suffix: m[2]! });
    });
  }
  return rules;
}

/** Start-mode middleware serving `GET`/`POST`/... exports of route modules (`.ts` endpoints). */
export function createEndpointHandler(routes: readonly Entry[]) {
  const api = createAPIHandler(routes as never) as (event: Event, next: Next) => unknown;
  const rules = suffixRules(routes);
  if (rules.length === 0) return api;

  return (event: Event, next: Next) => {
    const segments = new URL(event.request.url).pathname.split("/");
    for (const rule of rules) {
      const ruleSegs = rule.path.split("/");
      if (ruleSegs.length !== segments.length) continue;
      const value = segments[rule.index];
      if (value === undefined) continue;
      // Same shape as this endpoint but wrong suffix: not ours, let pages handle it.
      const staticMatch = ruleSegs.every(
        (s, i) => i === rule.index || s.startsWith(":") || s.startsWith("*") || s === segments[i],
      );
      if (staticMatch && !value.endsWith(rule.suffix)) return next();
    }
    return api(event, () => next()) as unknown;
  };
}

/** Normalize params for suffix routes inside an endpoint: `params["page.md"] = "x.md"` -> `{ page: "x" }`. */
export function endpointParams(params: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    const dot = key.indexOf(".");
    if (dot > 0) {
      const suffix = key.slice(dot);
      out[key.slice(0, dot)] = value.endsWith(suffix) ? value.slice(0, -suffix.length) : value;
    } else {
      out[key] = value;
    }
  }
  return out;
}
