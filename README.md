# AshlarJS

A framework for Solid 2 sites that render on the server and hydrate in the browser.

AshlarJS puts the official Solid stack together, so an app starts with file routes, streaming
server rendering, prerendered pages and MDX, and builds for a static host, a Node server or
Cloudflare Workers. It does not wrap Solid in its own runtime: a page is a Solid component, a
route is a `@solidjs/router` route, and the server is Solid's own start mode.

> **Status:** 0.1, [on npm](https://www.npmjs.com/package/ashlarjs). The API can still change between
> releases.

## What you get

- **File routes** for `.tsx` pages, `.mdx` pages and `.ts` endpoints, with typed paths.
- **A render mode per page:** `ssg()` prerenders it at build time, `ssr()` renders it on each
  request and streams it. Both run the same component.
- **MDX** with frontmatter, a table of contents and build-time syntax highlighting.
- **Redirects, i18n** (locale-prefixed URLs, prerendered pages built per locale) and a
  **content API**.
- **PWA support:** a Web App Manifest and a service worker with a revisioned precache, generated
  by the build.
- **Three deploy targets** from one app:

  | Target       | Output                                                        |
  | ------------ | ------------------------------------------------------------- |
  | `node`       | `node dist/server/node.js`, with a generated `Dockerfile`     |
  | `static`     | `dist/client` for any static host, including nginx and Caddy |
  | `cloudflare` | a Worker, deployed with `cf deploy --prebuilt`               |

## Try it

```sh
pnpm create ashlarjs my-app
cd my-app
pnpm dev
```

`npm create ashlarjs@latest`, `bun create ashlarjs` and `yarn create ashlarjs` work too.
`create-ashlarjs` needs Node 22.18 or later. It asks where the app will run (`--deploy node`,
`static` or `cloudflare`) and works with pnpm, npm, bun and yarn.

## Documentation

Read it at **https://ashlarjs-docs.niskan516-dev.workers.dev/docs**. It is an AshlarJS site in
[`docs/`](docs/src/routes/docs), deployed on every push to `main`; run it locally with
`pnpm docs:dev`. Good places to start:

- [Introduction](https://ashlarjs-docs.niskan516-dev.workers.dev/docs)
- [Installation](https://ashlarjs-docs.niskan516-dev.workers.dev/docs/installation)
- [Render modes](https://ashlarjs-docs.niskan516-dev.workers.dev/docs/routing/render-modes)
- [Deploy targets](https://ashlarjs-docs.niskan516-dev.workers.dev/docs/deploy/targets)
- [Configuration reference](https://ashlarjs-docs.niskan516-dev.workers.dev/docs/reference/configuration)

## Repository

| Folder                     | What it is                                                  |
| -------------------------- | ----------------------------------------------------------- |
| `packages/ashlarjs`        | The framework: Vite plugin, `ashlar` CLI, runtime           |
| `packages/create-ashlarjs` | The app generator, and smoke tests for the apps it creates  |
| `playground`               | A test app that exercises every feature, with e2e checks    |
| `docs`                     | The documentation site, themed with [Quartzdocs][qd]        |

The playground renders [AshlarUI][ui] components and the docs use the Quartzdocs theme. Neither
is on npm yet, so `pnpm install` clones each at a pinned commit into a gitignored folder
(`playground/.ashlar-ui`, `docs/.quartzdocs`).

## Development

Needs Node 24 and pnpm 12 (see `mise.toml`).

```sh
pnpm install
pnpm dev          # playground
pnpm docs:dev     # documentation site
pnpm verify       # format, lint, types, unit tests, builds and e2e in Chrome
```

To try unreleased changes in a new app, run `create-ashlarjs` from the clone. It links the app to
the clone's `ashlarjs`:

```sh
node packages/create-ashlarjs/src/index.ts ../my-app
```

`pnpm smoke:prod` packs both packages, creates new apps from the tarballs and checks them in the
dev server, in Docker, and behind nginx and Caddy. It needs Docker. CI runs `pnpm verify` and the
smoke tests on every push and pull request.

## Releasing

`ashlarjs` and `create-ashlarjs` share one version. To release, set it in both
`package.json` files, commit, and push a matching tag:

```sh
git tag v0.1.1 && git push origin v0.1.1
```

The [release workflow](.github/workflows/release.yml) runs the same checks as CI, then publishes
both packages to npm with provenance through npm trusted publishing. No npm token is stored.

## License

[MIT](LICENSE)

[qd]: https://github.com/ashlarjs/quartzdocs
[ui]: https://github.com/ashlarjs/ashlar-ui
