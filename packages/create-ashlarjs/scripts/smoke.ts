// Smoke test: the versions match the workspace, and a new app installs, type-checks
// and builds for each deploy target. Apps go to a temp folder outside the
// workspace, linked to this checkout's ashlarjs.
//
//   node scripts/smoke.ts            node + static
//   node scripts/smoke.ts --all      also cloudflare (builds a Worker; deploys nothing)
//   node scripts/smoke.ts --keep     keep the apps for a look

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { relativeReal, scaffold, type Deploy } from "../src/scaffold.ts";
import {
  CLOUDFLARE_DEV_DEPENDENCIES,
  DEPENDENCIES,
  DEV_DEPENDENCIES,
  TOOLCHAIN_OVERRIDES,
} from "../src/versions.ts";

const repo = path.resolve(import.meta.dirname, "../../..");
const ashlarDir = path.join(repo, "packages/ashlarjs");
const args = new Set(process.argv.slice(2));
let failed = 0;

function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
}

// 1. Versions follow the workspace.
const ashlarPkg = JSON.parse(fs.readFileSync(path.join(ashlarDir, "package.json"), "utf8"));
const playgroundPkg = JSON.parse(
  fs.readFileSync(path.join(repo, "playground/package.json"), "utf8"),
);
const workspaceYaml = fs.readFileSync(path.join(repo, "pnpm-workspace.yaml"), "utf8");
const used = { ...playgroundPkg.dependencies, ...playgroundPkg.devDependencies };
for (const [name, range] of Object.entries({
  ...DEPENDENCIES,
  ...DEV_DEPENDENCIES,
  ...CLOUDFLARE_DEV_DEPENDENCIES,
})) {
  check(`version ${name} ${range}`, used[name] === range, `playground has ${used[name]}`);
}
for (const name of Object.keys(ashlarPkg.peerDependencies)) {
  check(
    `peer ${name} is a dependency of new apps`,
    name in DEPENDENCIES || name in DEV_DEPENDENCIES || name in CLOUDFLARE_DEV_DEPENDENCIES,
  );
}
for (const [name, spec] of Object.entries(TOOLCHAIN_OVERRIDES)) {
  check(`override ${name}`, workspaceYaml.includes(`${name}@*: ${spec}`));
}

// 2. New apps build.
const run = (cmd: string, cmdArgs: string[], cwd: string, env: Record<string, string> = {}) => {
  const r = spawnSync(cmd, cmdArgs, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1", ...env },
  });
  return { ok: r.status === 0, output: `${r.stdout}${r.stderr}` };
};

const base = fs.mkdtempSync(path.join(os.tmpdir(), "create-ashlarjs-"));
const targets: Deploy[] = args.has("--all") ? ["node", "static", "cloudflare"] : ["node", "static"];
for (const deploy of targets) {
  const dir = path.join(base, `app-${deploy}`);
  scaffold({
    dir,
    name: `app-${deploy}`,
    title: `Smoke ${deploy}`,
    deploy,
    pm: "pnpm",
    ashlarSpec: `link:${relativeReal(dir, ashlarDir)}`,
  });
  const install = run("pnpm", ["install"], dir);
  check(`${deploy}: install`, install.ok, install.ok ? "" : install.output.slice(-800));
  if (!install.ok) continue;
  const build = run("pnpm", ["build"], dir);
  check(`${deploy}: build`, build.ok, build.ok ? "" : build.output.slice(-1500));
  const typecheck = run("pnpm", ["typecheck"], dir);
  check(`${deploy}: typecheck`, typecheck.ok, typecheck.ok ? "" : typecheck.output.slice(-800));
  const lint = run("pnpm", ["check"], dir);
  check(`${deploy}: vp check`, lint.ok, lint.ok ? "" : lint.output.slice(-800));

  const client =
    deploy === "cloudflare"
      ? path.join(dir, ".cloudflare/output/v1/workers/default/assets")
      : path.join(dir, "dist/client");
  const home = path.join(client, "index.html");
  const html = fs.existsSync(home) ? fs.readFileSync(home, "utf8") : "";
  check(`${deploy}: / prerendered with the title`, html.includes(`Smoke ${deploy}`));
  check(`${deploy}: /about prerendered`, fs.existsSync(path.join(client, "about/index.html")));
  if (deploy === "static")
    check(`${deploy}: 404.html written`, fs.existsSync(path.join(client, "404.html")));
}

if (args.has("--keep")) console.log(`\nApps kept in ${base}`);
else fs.rmSync(base, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
