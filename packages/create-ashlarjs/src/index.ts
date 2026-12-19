#!/usr/bin/env node
// create-ashlarjs: `pnpm create ashlarjs [dir]`. Asks what it has not been told
// (folder, deploy target, install, git) and writes a new AshlarJS app.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs, styleText } from "node:util";
import * as p from "@clack/prompts";
import {
  detectPackageManager,
  isEmptyDir,
  relativeReal,
  scaffold,
  toPackageName,
  toTitle,
  type Deploy,
  type PackageManager,
} from "./scaffold.ts";

const PACKAGE_ROOT = path.join(import.meta.dirname, "..");
const VERSION = (
  JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8")) as {
    version: string;
  }
).version;

const DEPLOYS: { value: Deploy; label: string; hint: string }[] = [
  { value: "node", label: "Node server", hint: "any host that runs Node" },
  { value: "bun", label: "Bun server", hint: "the same server on Bun.serve" },
  { value: "static", label: "Static site", hint: "every page prerendered, no server" },
  { value: "cloudflare", label: "Cloudflare Workers", hint: "one Worker plus static assets" },
];
const PMS: PackageManager[] = ["pnpm", "npm", "bun", "yarn"];

const dim = (s: string) => styleText("dim", s);
const bold = (s: string) => styleText("bold", s);
const cyan = (s: string) => styleText("cyan", s);

function help() {
  console.log(`
  ${bold("◭ create-ashlarjs")} ${dim(`v${VERSION}`)}

  ${bold("Usage")}
    create-ashlarjs ${dim("[dir] [options]")}

  ${bold("Options")}
    --deploy <target>   ${dim("node (default), bun, static or cloudflare")}
    --pm <name>         ${dim("pnpm, npm, bun or yarn (default: the one running this)")}
    --no-install        ${dim("skip installing dependencies")}
    --no-git            ${dim("skip git init")}
    --force             ${dim("write into a folder that is not empty")}
    -y, --yes           ${dim("accept the defaults for anything not given")}
    --ashlar <spec>     ${dim("the ashlarjs dependency, e.g. link:../ashlarjs/packages/ashlarjs")}
    -h, --help          ${dim("show this help")}
    -v, --version       ${dim("show the version")}
`);
}

function fail(message: string): never {
  console.error(`\n  ${styleText("red", "✗")} ${message}\n`);
  process.exit(1);
}

/** Leave quietly on Ctrl-C at any prompt. */
function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel("Cancelled.");
    process.exit(130);
  }
  return value as Exclude<T, symbol>;
}

/**
 * The ashlarjs dependency. Run from a checkout of the ashlarjs repo (it sits
 * next to packages/ashlarjs), new apps link to that checkout, so they try the
 * unreleased code; installed from npm, they get the matching npm range.
 */
function defaultAshlarSpec(pm: PackageManager, appDir: string) {
  const local = path.join(PACKAGE_ROOT, "../ashlarjs");
  const pkgFile = path.join(local, "package.json");
  if (fs.existsSync(pkgFile)) {
    const pkg = JSON.parse(fs.readFileSync(pkgFile, "utf8")) as { name?: string };
    if (pkg.name === "ashlarjs") {
      // Close by (a sibling repo), a relative path; far away, an absolute one.
      const rel = relativeReal(appDir, local);
      const where = /^(\.\.\/){3}/.test(rel) ? fs.realpathSync(local) : rel;
      return { spec: `${pm === "pnpm" ? "link" : "file"}:${where}`, local };
    }
  }
  return { spec: `^${VERSION}`, local: null };
}

function insideGitRepo(dir: string) {
  return spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: dir }).status === 0;
}

/** Runs a command, keeping its output for when it fails. */
function run(cmd: string, args: string[], cwd: string): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env: { ...process.env, FORCE_COLOR: "0" } });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (err) => resolve({ ok: false, output: String(err) }));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    allowNegative: true,
    strict: true,
    options: {
      deploy: { type: "string" },
      pm: { type: "string" },
      install: { type: "boolean" },
      git: { type: "boolean" },
      force: { type: "boolean" },
      yes: { type: "boolean", short: "y" },
      ashlar: { type: "string" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  if (values.help) return help();
  if (values.version) return console.log(VERSION);
  if (positionals.length > 1) fail(`Unexpected argument ${bold(positionals[1]!)}.`);
  if (values.deploy && !DEPLOYS.some((d) => d.value === values.deploy))
    fail(`Unknown deploy target ${bold(values.deploy)}. Use node, bun, static or cloudflare.`);
  if (values.pm && !PMS.includes(values.pm as PackageManager))
    fail(`Unknown package manager ${bold(values.pm)}. Use pnpm, npm, bun or yarn.`);

  const interactive = !values.yes && process.stdin.isTTY && process.stdout.isTTY;
  p.intro(`${bold("◭ create-ashlarjs")} ${dim(`v${VERSION}`)}`);

  let target = positionals[0];
  if (!target) {
    target = interactive
      ? answer(
          await p.text({
            message: "Where should the app go?",
            placeholder: "my-ashlar-app",
            defaultValue: "my-ashlar-app",
            validate: (v) =>
              v && /[<>:"|?*]/.test(v) ? "That is not a valid folder name." : undefined,
          }),
        )
      : "my-ashlar-app";
  }
  const dir = path.resolve(target);
  const rel = path.relative(process.cwd(), dir) || ".";
  if (fs.existsSync(dir) && !fs.statSync(dir).isDirectory()) fail(`${bold(rel)} is a file.`);
  if (!isEmptyDir(dir) && !values.force) {
    const go =
      interactive &&
      answer(
        await p.confirm({
          message: `${rel} is not empty. Write the app into it anyway? Files with the same name are replaced.`,
          initialValue: false,
        }),
      );
    if (!go) fail(`${bold(rel)} is not empty. Pick another folder, or pass --force.`);
  }

  const deploy: Deploy =
    (values.deploy as Deploy | undefined) ??
    (interactive
      ? answer(
          await p.select({
            message: "Where will it run?",
            options: DEPLOYS,
            initialValue: "node" as Deploy,
          }),
        )
      : "node");

  const pm: PackageManager =
    (values.pm as PackageManager | undefined) ?? detectPackageManager() ?? "pnpm";

  const install =
    values.install ??
    (interactive
      ? answer(await p.confirm({ message: `Install dependencies with ${pm}?`, initialValue: true }))
      : true);

  const parentIsRepo = insideGitRepo(path.dirname(dir));
  const git =
    values.git ??
    (interactive && !parentIsRepo
      ? answer(await p.confirm({ message: "Initialize a git repository?", initialValue: true }))
      : !parentIsRepo);

  const ashlar = values.ashlar ? { spec: values.ashlar, local: null } : defaultAshlarSpec(pm, dir);
  const name = toPackageName(path.basename(dir));
  const files = scaffold({ dir, name, title: toTitle(name), deploy, pm, ashlarSpec: ashlar.spec });
  p.log.success(`Wrote ${files.length} files to ${cyan(rel)}`);
  if (ashlar.local) p.log.info(`ashlarjs is linked to your checkout: ${dim(ashlar.spec)}`);

  if (git) {
    const init = spawnSync("git", ["init", "--quiet"], { cwd: dir });
    if (init.status === 0) p.log.success("Initialized a git repository");
    else p.log.warn("git init failed; skipped.");
  }

  let installed = false;
  if (install) {
    const spin = p.spinner();
    spin.start(`Installing dependencies with ${pm}`);
    const result = await run(pm, ["install"], dir);
    if (result.ok) {
      spin.stop(`Installed dependencies with ${pm}`);
      installed = true;
    } else {
      spin.error(`${pm} install failed`);
      const tail = result.output.trim().split("\n").slice(-12).join("\n");
      if (tail) p.log.message(dim(tail));
    }
  }

  const runScript = pm === "npm" ? "npm run" : pm;
  const steps = [
    rel !== "." ? `cd ${/^[\w./-]+$/.test(rel) ? rel : JSON.stringify(rel)}` : "",
    installed ? "" : `${pm} install`,
    `${runScript} dev`,
  ].filter(Boolean);
  p.note(steps.map((s) => cyan(s)).join("\n"), "Next steps");
  p.outro(`Then open ${cyan("http://localhost:5173")}. Build with ${cyan(`${runScript} build`)}.`);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  fail(message.replace(/\. To specify a positional.*$/s, "."));
});
