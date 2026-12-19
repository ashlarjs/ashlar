---
name: ashlarjs
description: Build web apps and sites with AshlarJS on Solid 2: file routes, ssg()/ssr() render modes, endpoints, MDX, i18n, and static/Node/Bun/Cloudflare deploy targets.
---

# AshlarJS (Solid 2)

Full documentation index: `https://js.ashlarui.com/llms.txt`
Single-file full docs: `https://js.ashlarui.com/llms-full.txt`
Any docs page as Markdown: append `.md` to its URL (e.g. `https://js.ashlarui.com/docs/routing/pages.md`).

## Solid 2 rules (not React, not Solid 1)

- Never import React APIs (`useState`, `useEffect`, `className`).
- Use `class`, not `className`, on HTML/SVG elements.
- Use `createSignal`, `createMemo`, `createEffect`, `<Show>`, `<For>`, `<Loading>` from `solid-js`.
- Use `omit` and `merge` instead of Solid 1's `splitProps` / `mergeProps`.
- Keep signal reads inside JSX expressions or reactive scopes so reactivity is preserved.

## Project layout

- `vite.config.ts`: uses `ashlar({ deploy: "static" | "node" | "bun" | "cloudflare" })` from `ashlarjs/vite` with `defineConfig` from `vite-plus`.
- `src/Document.tsx`: HTML shell with `<HydrationScript />` from `@solidjs/web`.
- `src/App.tsx`: wraps `<Router>` from `./router` with `<AshlarRuntime />` from `ashlarjs` and `<Loading>`.
- `src/router.ts`: exports typed `Router` and `paths`.
- `src/routes/`: file-based routes.

## Routes and render modes

- Prerender a page at build time (SSG + client hydration):
  ```tsx
  import { defineFileRoute } from "@solidjs/router/fs";
  import { ssg } from "ashlarjs";

  export const route = defineFileRoute("/", { info: ssg() });
  ```
- Render on every request (streaming SSR): use `ssr()` from `ashlarjs` (or omit `ssg()`).
- Catch-all 404 route (`src/routes/[...404].tsx`):
  ```tsx
  import { httpStatus } from "@solidjs/web";
  export const route = { preload: () => httpStatus(404) };
  ```
- Navigate with typed `paths` from `src/router.ts` (e.g. `paths()`, `paths.about()`).

## Endpoints & MDX

- `.ts` files in `src/routes/` exporting `GET`, `POST`, etc. are HTTP endpoints returning a `Response`. Export `export const prerender = true` (or `ssg()`) to emit static files like `/llms.txt` or `/sitemap.xml`.
- `.mdx` files in `src/routes/` compile directly to Solid components with frontmatter, table of contents, and build-time syntax highlighting.

## Commands

- Dev server: `vp dev`
- Production build: `ashlar build`
- Format & lint: `vp fmt`, `vp lint`
