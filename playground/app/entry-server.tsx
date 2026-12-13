import { renderToString } from "@solidjs/web";
import { AshlarRouter, resolveRouteForSsr, type HeadConfig } from "ashlarjs";
import * as manifest from "virtual:ashlarjs/routes";

export { manifest };

export async function renderUrl(url: string): Promise<{ html: string; head?: HeadConfig }> {
  const preloaded = await resolveRouteForSsr(manifest, url);
  const html = renderToString(() => (
    <AshlarRouter manifest={manifest} initialUrl={url} preloaded={preloaded} />
  ));
  return { html, head: preloaded?.head };
}
