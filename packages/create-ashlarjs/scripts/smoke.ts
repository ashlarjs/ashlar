// Smoke test: the versions match the workspace, and a new app installs, type-checks
// and builds for each deploy target. Apps go to a temp folder outside the
// workspace, linked to this checkout's ashlarjs.
//
//   node scripts/smoke.ts            node + static
//   node scripts/smoke.ts --all      also bun and cloudflare (builds a Worker; deploys nothing)
//   node scripts/smoke.ts --packed   install from `pnpm pack` tarballs instead of a link,
//                                    as from a registry: the app is created by the packed
//                                    create-ashlarjs and depends on the packed ashlarjs.
//                                    Implies --e2e.
//   node scripts/smoke.ts --prod     also run the production builds as a host would, in
//                                    Docker: the node and bun apps from their Dockerfiles,
//                                    the static app behind nginx and behind Caddy. Checks
//                                    pages, hydration, prerendered files and 404s in
//                                    Chrome. Implies --packed; needs a Docker daemon.
//   node scripts/smoke.ts --e2e      also run `vp dev` and `vp preview` and check in Chrome
//                                    that the pages render and hydrate
//   node scripts/smoke.ts --keep     keep the apps for a look

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";
import { relativeReal, scaffold, toTitle, type Deploy } from "../src/scaffold.ts";
import {
  CLOUDFLARE_DEV_DEPENDENCIES,
  DEPENDENCIES,
  DEV_DEPENDENCIES,
  TOOLCHAIN_OVERRIDES,
} from "../src/versions.ts";

const repo = path.resolve(import.meta.dirname, "../../..");
const ashlarDir = path.join(repo, "packages/ashlarjs");
const createDir = path.join(repo, "packages/create-ashlarjs");
const args = new Set(process.argv.slice(2));
const prod = args.has("--prod");
const packed = prod || args.has("--packed");
const e2e = packed || args.has("--e2e");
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
  return { ok: r.status === 0, output: `${r.stdout}${r.stderr}`, stdout: r.stdout };
};

const base = fs.mkdtempSync(path.join(os.tmpdir(), "create-ashlarjs-"));

/** `pnpm pack` a package (its `prepack` builds dist/) and return the tarball's path. */
function pack(dir: string): string | null {
  const dest = path.join(base, "packs");
  fs.mkdirSync(dest, { recursive: true });
  const before = new Set(fs.readdirSync(dest));
  const r = run("pnpm", ["pack", "--pack-destination", dest], dir);
  const tarball = fs.readdirSync(dest).find((f) => !before.has(f) && f.endsWith(".tgz"));
  check(`pack ${path.basename(dir)}`, r.ok && !!tarball, r.ok ? "" : r.output.slice(-800));
  return tarball ? path.join(dest, tarball) : null;
}

/** The packed create-ashlarjs, installed the way `pnpm create` would fetch it. */
function installPackedCreate(tarball: string): string | null {
  const dir = path.join(base, "runner");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), '{ "name": "runner", "private": true }\n');
  const r = run("pnpm", ["add", `file:${tarball}`], dir);
  const bin = path.join(dir, "node_modules/.bin/create-ashlarjs");
  check("install the packed create-ashlarjs", r.ok, r.ok ? "" : r.output.slice(-800));
  return r.ok ? bin : null;
}

let ashlarTarball: string | null = null;
let createBin: string | null = null;
if (packed) {
  ashlarTarball = pack(ashlarDir);
  const createTarball = pack(createDir);
  if (createTarball) createBin = installPackedCreate(createTarball);
  if (ashlarTarball) {
    const files = run("tar", ["tzf", ashlarTarball], base).output.split("\n");
    check("ashlarjs tarball ships dist/", files.includes("package/dist/vite.js"));
  }
  if (!ashlarTarball || !createBin) {
    console.log(`\n${failed} failed`);
    process.exit(1);
  }
}

/** Start `vp dev` or `vp preview` and wait until it answers. */
async function serve(cwd: string, command: "dev" | "preview", port: number) {
  const child = spawn("pnpm", ["exec", "vp", command, "--port", String(port), "--strictPort"], {
    cwd,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1" },
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const url = `http://localhost:${port}`;
  const stop = () => {
    try {
      process.kill(-child.pid!, "SIGTERM");
    } catch {}
  };
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) break;
    try {
      await fetch(url);
      return { url, stop, log: () => log };
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  stop();
  return { url: null, stop, log: () => log };
}

/** Every container smoke starts carries this label, so the end of the run removes them all. */
const DOCKER_LABEL = "ashlarjs-smoke";
const removeContainers = () => {
  const ids = run("docker", ["ps", "-aq", "--filter", `label=${DOCKER_LABEL}`], base).stdout.trim();
  if (ids) run("docker", ["rm", "-f", ...ids.split("\n")], base);
};

/** `docker run -d` and wait until the published port answers. */
async function container(label: string, dockerArgs: string[], port: number) {
  const started = run(
    "docker",
    [
      "run",
      "-d",
      "--rm",
      "--label",
      DOCKER_LABEL,
      "-p",
      `${port}:${dockerArgs[0]}`,
      ...dockerArgs.slice(1),
    ],
    base,
  );
  // stdout holds only the id; pull progress goes to stderr.
  const id = started.stdout.trim();
  const url = `http://localhost:${port}`;
  const stop = () => run("docker", ["rm", "-f", id], base);
  const read = (file: string) => run("docker", ["exec", id, "cat", file], base).stdout;
  if (started.ok) {
    for (let i = 0; i < 80; i++) {
      try {
        await fetch(url);
        check(`${label}: starts`, true);
        return { url, stop, read };
      } catch {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
  }
  const logs = started.ok ? run("docker", ["logs", id], base).output : started.output;
  check(`${label}: starts`, false, logs.slice(-800));
  stop();
  return null;
}

/** Production-host checks beyond the browser: prerendered files as-is, and real 404s. */
async function hostChecks(label: string, url: string, file: string) {
  for (const page of ["/about", "/about/"]) {
    const res = await fetch(url + page);
    const body = await res.text();
    check(
      `${label}: ${page} is the prerendered file`,
      res.status === 200 && file !== "" && body === file,
      `status ${res.status}`,
    );
  }
  const missing = await fetch(`${url}/no-such-page`);
  const body = await missing.text();
  check(
    `${label}: unknown URL answers 404 with the 404 page`,
    missing.status === 404 && body.includes("Not found"),
    `status ${missing.status}`,
  );
}

const NGINX_CONF = `server {
  listen 80;
  root /usr/share/nginx/html;
  location / {
    try_files $uri $uri/index.html $uri.html =404;
  }
  error_page 404 /404.html;
}
`;

const CADDYFILE = `:80 {
  root * /srv
  try_files {path} {path}/index.html {path}.html
  file_server
  handle_errors {
    rewrite * /404.html
    file_server
  }
}
`;

/** Open the home page and /about; the counter must hydrate, with no page errors. */
async function browserChecks(browser: Browser, label: string, url: string, title: string) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  try {
    const res = await page.goto(`${url}/`);
    const status = res?.status();
    const detail =
      status === 200 ? "" : ` · ${(await res?.text())?.replace(/\s+/g, " ").slice(0, 300)}`;
    check(`${label}: / responds 200`, status === 200, `status ${status}${detail}`);
    check(`${label}: / has the title`, (await page.title()).includes(title));
    await page.waitForSelector("html[data-ashlar-hydrated]", { timeout: 15_000 });
    await page.getByRole("button", { name: /Clicked 0 times/ }).click();
    await page.getByRole("button", { name: /Clicked 1 time\b/ }).waitFor({ timeout: 5_000 });
    check(`${label}: / hydrates (counter clicks)`, true);
    await page.getByRole("link", { name: "About", exact: true }).click();
    await page.getByRole("heading", { name: "About" }).waitFor({ timeout: 10_000 });
    check(`${label}: client navigation to /about`, true);
    const about = await page.goto(`${url}/about`);
    check(`${label}: /about responds 200`, about?.status() === 200, `status ${about?.status()}`);
  } catch (e) {
    check(`${label}: browser checks`, false, String(e).split("\n")[0]);
  }
  check(`${label}: no page errors`, errors.length === 0, errors.join(" | ").slice(0, 400));
  await page.close();
}

const browser = e2e ? await chromium.launch({ channel: "chrome", headless: true }) : null;
const targets: Deploy[] = args.has("--all")
  ? ["node", "bun", "static", "cloudflare"]
  : ["node", "static"];
let port = 4710;
for (const deploy of targets) {
  const name = `smoke-${deploy}`;
  const title = toTitle(name);
  const dir = path.join(base, name);
  if (createBin) {
    // The tarball goes inside the app, so a Docker build sees it too.
    const created = run(
      createBin,
      [dir, "--deploy", deploy, "--pm", "pnpm", "--no-install", "--no-git", "-y"].concat([
        "--ashlar",
        "file:./vendor/ashlarjs.tgz",
      ]),
      base,
    );
    check(`${deploy}: create-ashlarjs`, created.ok, created.ok ? "" : created.output.slice(-800));
    if (!created.ok) continue;
    fs.mkdirSync(path.join(dir, "vendor"), { recursive: true });
    fs.copyFileSync(ashlarTarball!, path.join(dir, "vendor/ashlarjs.tgz"));
  } else {
    scaffold({
      dir,
      name,
      title,
      deploy,
      pm: "pnpm",
      ashlarSpec: `link:${relativeReal(dir, ashlarDir)}`,
    });
  }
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
  check(`${deploy}: / prerendered with the title`, html.includes(title));
  check(`${deploy}: /about prerendered`, fs.existsSync(path.join(client, "about/index.html")));
  if (deploy === "bun")
    check(
      `${deploy}: dist/server/bun.js written`,
      fs.existsSync(path.join(dir, "dist/server/bun.js")),
    );
  if (deploy === "static")
    check(`${deploy}: 404.html written`, fs.existsSync(path.join(client, "404.html")));

  if (browser) {
    for (const command of ["preview", "dev"] as const) {
      const server = await serve(dir, command, port++);
      check(
        `${deploy}: vp ${command} starts`,
        !!server.url,
        server.url ? "" : server.log().slice(-800),
      );
      if (server.url) await browserChecks(browser, `${deploy}: vp ${command}`, server.url, title);
      server.stop();
    }
  }

  if (browser && prod && (deploy === "node" || deploy === "bun")) {
    const image = `ashlar-smoke-${deploy}`;
    const built = run("docker", ["build", "-t", image, "."], dir);
    check(`${deploy}: docker build`, built.ok, built.ok ? "" : built.output.slice(-1500));
    const server = built.ok
      ? await container(`${deploy}: docker run`, ["3000", image], port++)
      : null;
    if (server) {
      await browserChecks(browser, `${deploy}: docker`, server.url, title);
      // The image runs its own build, and every build has a new id, so compare with its file.
      const about = server.read("/app/dist/client/about/index.html");
      await hostChecks(`${deploy}: docker`, server.url, about);
      server.stop();
    }
    run("docker", ["rmi", "-f", image], base);
  }
  if (browser && prod && deploy === "static") {
    fs.writeFileSync(path.join(base, "nginx.conf"), NGINX_CONF);
    fs.writeFileSync(path.join(base, "Caddyfile"), CADDYFILE);
    const hosts = [
      [
        "nginx",
        [
          "80",
          "-v",
          `${client}:/usr/share/nginx/html:ro`,
          "-v",
          `${path.join(base, "nginx.conf")}:/etc/nginx/conf.d/default.conf:ro`,
          "nginx:alpine",
        ],
      ],
      [
        "caddy",
        [
          "80",
          "-v",
          `${client}:/srv:ro`,
          "-v",
          `${path.join(base, "Caddyfile")}:/etc/caddy/Caddyfile:ro`,
          "caddy:alpine",
        ],
      ],
    ] as const;
    for (const [host, dockerArgs] of hosts) {
      const server = await container(`${deploy}: ${host}`, [...dockerArgs], port++);
      if (!server) continue;
      await browserChecks(browser, `${deploy}: ${host}`, server.url, title);
      const about = fs.readFileSync(path.join(client, "about/index.html"), "utf8");
      await hostChecks(`${deploy}: ${host}`, server.url, about);
      server.stop();
    }
  }
}
await browser?.close();
if (prod) removeContainers();

if (args.has("--keep")) console.log(`\nApps kept in ${base}`);
else fs.rmSync(base, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
