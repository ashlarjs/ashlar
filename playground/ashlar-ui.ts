// The playground renders AshlarUI components from their source, which is not on npm.
// They live in playground/.ashlar-ui (gitignored): a clone of the public
// ashlarjs/ashlar-ui repository at ASHLAR_UI_COMMIT, fetched on postinstall and
// whenever Vite loads the config with a new pin. It sits inside playground/ so the
// components' own imports (@kobalte/core, motion, ...) resolve from
// playground/node_modules.
//
// To work against your own checkout instead, make the folder a symlink:
//   rm -rf playground/.ashlar-ui && ln -s /path/to/ashlar-ui playground/.ashlar-ui

import path from "node:path";
import { pinnedCheckout } from "../scripts/pinned-checkout.ts";

/** Bump to take newer components; `git ls-remote <repo> main` gives the latest. */
export const ASHLAR_UI_COMMIT = "4aa1737bf22acad8d0ce8654b9a44b931632baba";

/** The AshlarUI `packages/` folder. */
export function ashlarUiPackages(): string {
  const dir = pinnedCheckout({
    dir: path.join(import.meta.dirname, ".ashlar-ui"),
    repo: "https://github.com/ashlarjs/ashlar-ui.git",
    commit: ASHLAR_UI_COMMIT,
    label: "playground",
  });
  return path.join(dir, "packages");
}

if (import.meta.main) ashlarUiPackages();
