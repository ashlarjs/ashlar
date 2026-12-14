// Builds the publishable package into dist/. Local `link:` and `workspace:`
// installs use the TypeScript source (see `exports`); `pnpm pack` swaps in
// `publishConfig`, which points at this output, because Node will not strip
// types from files inside node_modules.
//
//   dist/*.js, *.d.ts   tsc output. Node-side entries (Vite plugin, CLI,
//                       prerender, content) load from here.
//   dist/*.jsx          Solid components with JSX preserved: the `solid`
//                       export condition, compiled by the app's Solid plugin.
//   dist/server/*.js    the same components compiled for SSR (hydratable),
//   dist/browser/*.js   and for the DOM (hydratable), for tools without the
//                       `solid` condition.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { transform } from "@solidjs/compiler";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");

fs.rmSync(dist, { recursive: true, force: true });
const tsc = spawnSync("tsc", ["-p", "tsconfig.build.json"], {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

/** Entries that render JSX; everything they import goes into the compiled trees. */
const SOLID_ENTRIES = [
  "index.js",
  "i18n.jsx",
  "pwa.jsx",
  "runtime.jsx",
  "mdx-components.jsx",
  "mdx-head.jsx",
];
const RELATIVE_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.\.?\/[^"']+)\2/g;

function closure(entries: string[]): string[] {
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = fs.readFileSync(path.join(dist, file), "utf8");
    for (const [, , , spec] of code.matchAll(RELATIVE_IMPORT)) {
      visit(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec!)));
    }
  };
  entries.forEach(visit);
  return [...seen].sort();
}

const files = closure(SOLID_ENTRIES);
for (const [variant, generate] of [
  ["server", "ssr"],
  ["browser", "dom"],
] as const) {
  for (const file of files) {
    let code = fs.readFileSync(path.join(dist, file), "utf8");
    if (file.endsWith(".jsx")) {
      code = transform(code, {
        filename: file,
        generate,
        hydratable: true,
        moduleName: "@solidjs/web",
      }).code;
    }
    code = code
      .replace(RELATIVE_IMPORT, (_, lead, quote, spec: string) => {
        return `${lead}${quote}${spec.replace(/\.jsx$/, ".js")}${quote}`;
      })
      .replace(/\n\/\/# sourceMappingURL=.*$/, "\n");
    const out = path.join(dist, variant, file.replace(/\.jsx$/, ".js"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, code);
  }
}

console.log(`ashlarjs: built dist/ (${files.length} modules in dist/server and dist/browser)`);
