export type EndpointResponse = {
  body: string;
  contentType?: string;
  status?: number;
  headers?: Record<string, string>;
};

export type EndpointDefinition = {
  /** Dynamic param combinations to emit during `prerenderSite()` (e.g. `/docs/$slug.md`). */
  staticPaths?: () => Promise<Array<Record<string, string>>> | Array<Record<string, string>>;
  /** Handler returning raw text / JSON / XML / Markdown output. */
  get: (ctx: { params: Record<string, string>; url: URL }) => Promise<EndpointResponse> | EndpointResponse;
};

export function defineEndpoint(def: EndpointDefinition): EndpointDefinition {
  return def;
}
