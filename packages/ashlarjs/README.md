# ashlarjs

A framework for Solid 2 sites that render on the server and hydrate in the browser.

AshlarJS puts the official Solid stack together, so an app starts with file routes, streaming
server rendering, prerendered pages and MDX, and builds for a static host, a Node server or
Cloudflare Workers. It does not wrap Solid in its own runtime: a page is a Solid component, a
route is a `@solidjs/router` route, and the server is Solid's own start mode.

> **Status:** 0.2. The API can still change between releases.

## Create an app

```sh
pnpm create ashlarjs my-app
```

`npm create ashlarjs@latest`, `bun create ashlarjs` and `yarn create ashlarjs` work too. See
[create-ashlarjs](https://www.npmjs.com/package/create-ashlarjs).

## What it adds to Solid

- **File routes** for `.tsx` pages, `.mdx` pages and `.ts` endpoints, with typed paths.
- **A render mode per page:** `ssg()` prerenders it at build time, `ssr()` renders it on each
  request and streams it. Both run the same component.
- **MDX** with frontmatter, a table of contents and build-time syntax highlighting.
- **Redirects, i18n** (locale-prefixed URLs) and a **content API**.
- **PWA support:** a Web App Manifest and a service worker with a revisioned precache.
- **Four deploy targets:** `node` (`node dist/server/node.js`), `bun` (`bun dist/server/bun.js`),
  `static` (`dist/client` for any static host) and `cloudflare` (a Worker).

## In a project

```ts
// vite.config.ts
import { ashlar } from "ashlarjs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [ashlar({ deploy: "static" })],
});
```

```tsx
// src/routes/pricing.tsx
import { defineFileRoute } from "@solidjs/router/fs";
import { ssg } from "ashlarjs";

export const route = defineFileRoute("/pricing", { info: ssg() });

export default function Pricing() {
  return <h1>Pricing</h1>;
}
```

`vp dev` runs the dev server. `ashlar build` builds the client and server, then prerenders every
`ssg()` page.

## Documentation

The documentation lives in the
[repository](https://github.com/ashlarjs/ashlar/tree/main/docs/src/routes/docs):
[installation](https://github.com/ashlarjs/ashlar/blob/main/docs/src/routes/docs/installation.mdx),
[render modes](https://github.com/ashlarjs/ashlar/blob/main/docs/src/routes/docs/routing/render-modes.mdx),
[deploy targets](https://github.com/ashlarjs/ashlar/blob/main/docs/src/routes/docs/deploy/targets.mdx)
and the
[configuration reference](https://github.com/ashlarjs/ashlar/blob/main/docs/src/routes/docs/reference/configuration.mdx).

## License

MIT
