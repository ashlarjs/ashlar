# create-ashlarjs

Creates a new [AshlarJS](https://github.com/ashlarjs/ashlar) app: a Solid 2 site with file routes,
server rendering, prerendered pages and MDX.

```sh
pnpm create ashlarjs my-app
```

Or with another package manager:

```sh
npm create ashlarjs@latest my-app
bun create ashlarjs my-app
yarn create ashlarjs my-app
```

It asks for a folder, where the app will run and whether to install dependencies, then writes the
app, installs it and sets up git. Needs Node 22.18 or later.

## Options

| Option              | Effect                                                    |
| ------------------- | --------------------------------------------------------- |
| `--deploy <target>` | `node` (default), `static` or `cloudflare`                |
| `--pm <name>`       | `pnpm`, `npm`, `bun` or `yarn` (default: the one running) |
| `--no-install`      | Skip installing dependencies                              |
| `--no-git`          | Skip `git init`                                           |
| `--force`           | Write into a folder that is not empty                     |
| `-y`, `--yes`       | Accept the defaults for anything not given                |

## Deploy targets

- **`node`**: `pnpm build`, then `pnpm start` (`node dist/server/node.js`). The app comes with a
  `Dockerfile`.
- **`static`**: `pnpm build` writes `dist/client`, ready for any static host.
- **`cloudflare`**: `pnpm run deploy` builds and deploys a Worker with the `cf` CLI.

## License

MIT
