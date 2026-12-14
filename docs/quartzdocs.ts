// The docs site uses the Quartzdocs theme from its source, which is not on npm yet.
// It lives in docs/.quartzdocs (gitignored): a clone of the public
// ashlarjs/quartzdocs repository at QUARTZDOCS_COMMIT, fetched on postinstall and
// whenever Vite loads the config with a new pin. Its source imports its
// dependencies from docs/node_modules, so docs/package.json lists them; a pin that
// needs one docs does not have stops here with the names to add.
//
// To work against your own checkout instead, make the folder a symlink:
//   rm -rf docs/.quartzdocs && ln -s /path/to/quartzdocs docs/.quartzdocs

import fs from "node:fs";
import path from "node:path";
import { pinnedCheckout } from "../scripts/pinned-checkout.ts";

/** Bump to take a newer theme; `git ls-remote <repo> main` gives the latest. */
export const QUARTZDOCS_COMMIT = "c8b5a2e26bff2294ffc4422dc7e26eec68b31143";

/** The `quartzdocs` package folder inside the checkout. */
export function quartzdocsDir(): string {
  const dir = pinnedCheckout({
    dir: path.join(import.meta.dirname, ".quartzdocs"),
    repo: "https://github.com/ashlarjs/quartzdocs.git",
    commit: QUARTZDOCS_COMMIT,
    label: "docs",
  });
  const pkg = path.join(dir, "packages/quartzdocs");
  const theirs = JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8"));
  const ours = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "package.json"), "utf8"));
  const have = { ...ours.dependencies, ...ours.devDependencies };
  const missing = Object.keys(theirs.dependencies ?? {}).filter((name) => !(name in have));
  if (missing.length > 0) {
    throw new Error(`[docs] quartzdocs needs these in docs/package.json: ${missing.join(", ")}`);
  }
  return pkg;
}

if (import.meta.main) quartzdocsDir();
