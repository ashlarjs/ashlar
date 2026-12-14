// The playground renders AshlarUI components from their source, which is not on npm.
// They live in playground/.ashlar-ui (gitignored): a shallow clone of the public
// ashlarjs/ashlar-ui repository at ASHLAR_UI_COMMIT, fetched the first time Vite
// loads this config. The folder sits inside playground/ so the components' own
// imports (@kobalte/core, motion, ...) resolve from playground/node_modules.
//
// To work against your own checkout instead, make the folder a symlink:
//   rm -rf playground/.ashlar-ui && ln -s /path/to/ashlar-ui playground/.ashlar-ui

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const ASHLAR_UI_REPO = "https://github.com/ashlarjs/ashlar-ui.git";
/** Bump to take newer components; `git -C <checkout> rev-parse origin/main` gives the latest. */
export const ASHLAR_UI_COMMIT = "4aa1737bf22acad8d0ce8654b9a44b931632baba";

const dir = path.join(import.meta.dirname, ".ashlar-ui");
const stamp = path.join(dir, ".ashlar-ui-commit");

function git(args: string[]) {
  const r = spawnSync("git", args, { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
  if (r.status !== 0) throw new Error(`[playground] git ${args.join(" ")} failed`);
}

/** The AshlarUI `packages/` folder, cloned at the pinned commit when it is missing or stale. */
export function ashlarUiPackages(): string {
  const linked = fs.existsSync(dir) && fs.lstatSync(dir).isSymbolicLink();
  const current = fs.existsSync(stamp) ? fs.readFileSync(stamp, "utf8").trim() : null;
  if (!linked && current !== ASHLAR_UI_COMMIT) {
    console.log(`[playground] fetching ashlar-ui ${ASHLAR_UI_COMMIT.slice(0, 7)} into .ashlar-ui`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    git(["init", "-q"]);
    git(["fetch", "-q", "--depth", "1", ASHLAR_UI_REPO, ASHLAR_UI_COMMIT]);
    git(["checkout", "-q", "FETCH_HEAD"]);
    fs.writeFileSync(stamp, ASHLAR_UI_COMMIT + "\n");
  }
  return path.join(dir, "packages");
}

// `node ashlar-ui.ts` (the playground's postinstall) fetches it right after `pnpm install`.
if (import.meta.main) ashlarUiPackages();
