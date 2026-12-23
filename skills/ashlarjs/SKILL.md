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

## Server code

- Server functions: start an async function with `"use server"`. Wrap reads in `query(fn, "key")` and form posts in `formAction(fn)`, both from `@solidjs/router`. They need a server target, not `static`.
- Check the user and validate arguments inside every server function; a protected page does not protect them. Return `{ error }` for problems the visitor can fix; thrown messages are hidden in production unless wrapped in `markSafeError`.
- Session cookies: `parseCookieHeader`, `serializeCookie` and `redirect(url, { headers: { "set-cookie": … } })` from `@solidjs/web`. Never put per-user data on an `ssg()` page.
- Environment variables: schema in `env.ts`; read `virtual:solid-env/server` or `virtual:solid-env/client` (`VITE_` names only). Add `import "server-only"` to modules with secrets.

## i18n

- Locales go in `ashlar({ i18n: { locales, defaultLocale } })`; spread `localeRouting()` into the router. The default locale has no URL prefix.
- Links: `const lp = useLocalePath(); lp(paths.docs())`. Current locale: `useLocale()` (an accessor).
- Apps (signed-in consoles, tools) that keep one URL per page: `i18n: { locales, defaultLocale, strategy: "cookie" }` (or `"localStorage"`), and switch with `setLocale("en")` from `ashlarjs/i18n`. `useLocale()`, `useT()` and `<html lang>` follow it; keep `<html lang={documentLocale()}>`. Prefer `"cookie"` with a server: SSR pages arrive in the chosen language; prerendered pages and `"localStorage"` show `defaultLocale` until hydration. Never hand-roll a locale signal plus localStorage next to `defineMessages`.
- Words: one `defineMessages(en, { ja: () => import("./messages/ja"), "zh-hant": zhHant })` in `src/messages.ts`, then `const t = messages.useT(); t("nav.docs")`, `t("greeting", { name })`. Built on `@solid-primitives/i18n`; never hand-roll `messages[locale()].key` lookups.
- Lazy locales must be plain data (strings, `{{ name }}` templates, arrays): the server sends them for hydration and functions can't be serialized. Put a `<Loading>` around a layout that calls `t`.
- AshlarUI component words: wrap the app (inside the router) in AshlarUI's `<LocaleProvider locale={useLocale()()} messages={…}>`, importing its locale files statically.

## Commands

- Dev server: `vp dev`
- Production build: `ashlar build`
- Format & lint: `vp fmt`, `vp lint`
