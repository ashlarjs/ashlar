// Writes a new AshlarJS app: the template's files, plus package.json, the Vite
// config and the package manager's settings, which depend on the answers.

import fs from "node:fs";
import path from "node:path";
import {
  CLOUDFLARE_DEV_DEPENDENCIES,
  DEPENDENCIES,
  DEV_DEPENDENCIES,
  TOOLCHAIN_OVERRIDES,
} from "./versions.ts";

export type Deploy = "node" | "bun" | "static" | "cloudflare";
export type PackageManager = "pnpm" | "npm" | "bun" | "yarn";

export type ScaffoldOptions = {
  /** Absolute path of the new app's folder. */
  dir: string;
  /** package.json name. */
  name: string;
  /** Shown in the page title and header. */
  title: string;
  deploy: Deploy;
  pm: PackageManager;
  /** The `ashlarjs` dependency: a version range, or `link:` / `file:` to a local checkout. */
  ashlarSpec: string;
};

export const TEMPLATE_DIR = path.join(import.meta.dirname, "../templates/minimal");

/** Files a folder may already hold and still count as empty. */
const IGNORABLE = new Set([".git", ".DS_Store", ".idea", ".vscode", "Thumbs.db"]);

export function isEmptyDir(dir: string): boolean {
  if (!fs.existsSync(dir)) return true;
  return fs.readdirSync(dir).every((entry) => IGNORABLE.has(entry));
}

/** An npm package name from a folder name: lower case, dashes, no leading dot or underscore. */
export function toPackageName(input: string): string {
  return (
    input
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/^[._]+/, "")
      .replace(/[^a-z0-9-~._]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "ashlar-app"
  );
}

/**
 * A relative `link:`/`file:` path from `from` (which may not exist yet) to `to`.
 * Both sides go through realpath first: package managers resolve the path from
 * the real folder, and on macOS /tmp and /var are symlinks into /private.
 */
export function relativeReal(from: string, to: string): string {
  const real = (p: string): string => {
    if (fs.existsSync(p)) return fs.realpathSync(p);
    const parent = path.dirname(p);
    return parent === p ? p : path.join(real(parent), path.basename(p));
  };
  return path.relative(real(from), real(to)).split(path.sep).join("/");
}

/** "my-docs-site" → "My docs site". */
export function toTitle(name: string): string {
  const words = name
    .replace(/^@[^/]+\//, "")
    .replace(/[-_.]+/g, " ")
    .trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : "AshlarJS app";
}

/** The package manager that ran us (`pnpm create`, `bun create`, `npm init`), if any. */
export function detectPackageManager(userAgent = process.env.npm_config_user_agent ?? "") {
  const name = userAgent.split("/")[0];
  return name === "pnpm" || name === "npm" || name === "bun" || name === "yarn" ? name : null;
}

function sorted(record: Record<string, string>) {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));
}

function packageJson(o: ScaffoldOptions) {
  const cloudflare = o.deploy === "cloudflare";
  const scripts: Record<string, string> = {
    dev: "vp dev",
    build: "ashlar build",
    preview: "vp preview",
    check: "vp check",
    typecheck: "tsc --noEmit -p .",
  };
  if (cloudflare) scripts.deploy = "ashlar build && cf deploy --prebuilt";
  if (o.deploy === "node") scripts.start = "node dist/server/node.js";
  if (o.deploy === "bun") scripts.start = "bun dist/server/bun.js";

  const pkg: Record<string, unknown> = {
    name: o.name,
    version: "0.0.0",
    private: true,
    type: "module",
    scripts,
    dependencies: sorted({ ...DEPENDENCIES, ashlarjs: o.ashlarSpec }),
    devDependencies: sorted({
      ...DEV_DEPENDENCIES,
      ...(cloudflare ? CLOUDFLARE_DEV_DEPENDENCIES : {}),
    }),
  };
  // pnpm reads overrides from pnpm-workspace.yaml; yarn calls them resolutions.
  if (o.pm === "npm" || o.pm === "bun") pkg.overrides = TOOLCHAIN_OVERRIDES;
  if (o.pm === "yarn") pkg.resolutions = TOOLCHAIN_OVERRIDES;
  return JSON.stringify(pkg, null, 2) + "\n";
}

function pnpmWorkspace(o: ScaffoldOptions) {
  const lines = [
    "# Vite+ replaces vite and vitest in the whole tree with its own core.",
    "overrides:",
    ...Object.entries(TOOLCHAIN_OVERRIDES).map(([name, spec]) => `  ${name}@*: ${spec}`),
  ];
  if (o.deploy === "cloudflare") {
    lines.push("", "allowBuilds:", "  workerd: true # Cloudflare's local runtime");
  }
  return lines.join("\n") + "\n";
}

function viteConfig(o: ScaffoldOptions) {
  const options = o.deploy === "node" ? "" : `{ deploy: ${JSON.stringify(o.deploy)} }`;
  return `import { ashlar } from "ashlarjs/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [ashlar(${options})],
  // file-routes.d.ts is generated on every dev and build run.
  fmt: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
  lint: { ignorePatterns: ["file-routes.d.ts", "dist/**"] },
});
`;
}

function cloudflareConfig(o: ScaffoldOptions) {
  return `import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: ${JSON.stringify(o.name.replace(/^@[^/]+\//, "").replace(/[^a-z0-9-]/g, "-"))},
    compatibilityDate: "2026-12-01",
    workersDev: true,
    // Solid's server runtime needs AsyncLocalStorage.
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "virtual:solid-ssr-handler",
    // Prerendered pages and client files are static assets; the rest runs the Solid handler.
    assets: { htmlHandling: "drop-trailing-slash", notFoundHandling: "none" },
  },
});
`;
}

/** How each package manager installs, builds and drops dev dependencies in the Dockerfile. */
const DOCKER_PM: Record<
  PackageManager,
  { setup?: string; install: string; build: string; prune: string }
> = {
  pnpm: {
    setup: "RUN corepack enable",
    install: "pnpm install --frozen-lockfile",
    build: "pnpm build",
    prune: "pnpm prune --prod",
  },
  npm: {
    install: "npm ci",
    build: "npm run build",
    prune: "npm prune --omit=dev",
  },
  bun: {
    setup: "RUN npm install -g bun",
    install: "bun install --frozen-lockfile",
    build: "bun run build",
    prune: "rm -rf node_modules && bun install --frozen-lockfile --production",
  },
  yarn: {
    setup: "RUN corepack enable",
    install: "yarn install --immutable",
    build: "yarn build",
    prune: "yarn workspaces focus --all --production",
  },
};

/**
 * A two-stage image for the server targets: build with every dependency on Node
 * (the Vite+ toolchain), run with production ones on Node or Bun.
 */
function dockerfile(o: ScaffoldOptions) {
  const pm = DOCKER_PM[o.pm];
  const run =
    o.deploy === "bun"
      ? { image: "oven/bun:1-slim", bin: "bun" }
      : { image: "node:24-slim", bin: "node" };
  return [
    "# Build: every dependency, then `ashlar build`, then drop the dev dependencies.",
    "FROM node:24-slim AS build",
    "WORKDIR /app",
    ...(pm.setup ? [pm.setup] : []),
    "COPY . .",
    `RUN ${pm.install} && ${pm.build} && ${pm.prune}`,
    "",
    "# Run: the build output and production dependencies only.",
    `FROM ${run.image}`,
    "WORKDIR /app",
    "ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000",
    "COPY --from=build /app/package.json ./",
    "COPY --from=build /app/node_modules ./node_modules",
    "COPY --from=build /app/dist ./dist",
    "EXPOSE 3000",
    `CMD ["${run.bin}", "dist/server/${run.bin}.js"]`,
    "",
  ].join("\n");
}

const DOCKERIGNORE = [
  "node_modules",
  "dist",
  ".ashlar",
  ".git",
  ".env",
  ".env.*",
  "*.log",
  "",
].join("\n");

/** Template files whose `__APP_TITLE__` is replaced with the app title. */
const TEXT = /\.(tsx?|mdx?|css|json|html|svg)$|^_gitignore$/;

function copyTemplate(from: string, to: string, title: string, written: string[], root: string) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name === "_gitignore" ? ".gitignore" : entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(target, { recursive: true });
      copyTemplate(source, target, title, written, root);
    } else if (TEXT.test(entry.name)) {
      fs.writeFileSync(target, fs.readFileSync(source, "utf8").replaceAll("__APP_TITLE__", title));
      written.push(path.relative(root, target));
    } else {
      fs.copyFileSync(source, target);
      written.push(path.relative(root, target));
    }
  }
}

/** Writes the app into `o.dir` and returns the files written, relative to it. */
export function scaffold(o: ScaffoldOptions): string[] {
  const written: string[] = [];
  fs.mkdirSync(o.dir, { recursive: true });
  // JSX text: a title with braces or angle brackets must not become markup.
  const title = o.title.replace(/[{}<>]/g, "");
  copyTemplate(TEMPLATE_DIR, o.dir, title, written, o.dir);

  const write = (file: string, content: string) => {
    fs.writeFileSync(path.join(o.dir, file), content);
    written.push(file);
  };
  write("package.json", packageJson(o));
  write("vite.config.ts", viteConfig(o));
  if (o.pm === "pnpm") write("pnpm-workspace.yaml", pnpmWorkspace(o));
  if (o.deploy === "cloudflare") write("cloudflare.config.ts", cloudflareConfig(o));
  if (o.deploy === "node" || o.deploy === "bun") {
    write("Dockerfile", dockerfile(o));
    write(".dockerignore", DOCKERIGNORE);
  }
  return written.sort();
}
