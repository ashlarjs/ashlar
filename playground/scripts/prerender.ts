import { prerenderSite } from "ashlarjs/prerender";

await prerenderSite({
  root: new URL("..", import.meta.url).pathname,
  cloudflare: true,
});
