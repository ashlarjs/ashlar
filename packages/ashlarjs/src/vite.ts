import fs from "node:fs";
import path from "node:path";
import mdx from "@mdx-js/rollup";
import solid from "@solidjs/vite-plugin";
import { fileRoutes } from "filesystem-routing/vite";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import type { Plugin, PluginOption } from "vite-plus";
import { bunEntryPlugin } from "./bun-entry.ts";
import { isServerTarget, resolveDeployTarget, SCAN_ENV, type DeployTarget } from "./deploy.ts";
import { devPlugin, routeCheckPlugin } from "./dev.ts";
export type { DeployTarget } from "./deploy.ts";
import { validateI18n, type I18nConfig } from "./i18n-core.ts";
import { DEV_SERVICE_WORKER, normalizePwa, serializeManifest, type PwaConfig } from "./pwa-core.ts";
import { normalizeRedirects, type RedirectsConfig } from "./redirects.ts";
import { rehypeAshlarShiki, remarkAshlarHead, remarkAshlarToc } from "./mdx.ts";

type SolidOptions = NonNullable<Parameters<typeof solid>[0]>;
type StartOptions = Exclude<NonNullable<SolidOptions["start"]>, boolean>;
type FileRoutesOptions = NonNullable<Parameters<typeof fileRoutes>[0]>;
type MdxOptions = NonNullable<Parameters<typeof mdx>[0]>;

export type AshlarViteOptions = {
  /**
   * Streaming SSR (default `true`). Prerendered pages hydrate either way;
   * `false` gives a client-rendered shell plus server functions.
   */
  ssr?: boolean;
  /** Extra start-mode options. `middleware` and `clientSetup` are chained after AshlarJS's own. */
  start?: StartOptions;
  /** Extra `@solidjs/vite-plugin` options. */
  solid?: Omit<SolidOptions, "start" | "ssr">;
  /** Extra `filesystem-routing` options (route dir, extensions, ...). */
  routes?: FileRoutesOptions;
  /** Extra MDX remark/rehype plugins, appended after AshlarJS's. */
  mdx?: Pick<MdxOptions, "remarkPlugins" | "rehypePlugins"> & {
    /**
     * A module whose `components` export adds to, or replaces,
     * the components every `.mdx` page renders with: `h2`, `pre`, or names
     * pages use without importing (`<Callout>`). E.g. `"quartzdocs/mdx"`.
     */
    components?: string;
    /** The `<title>` of `.mdx` pages, from their frontmatter `title`: `"%s · My docs"`. */
    titleTemplate?: string;
  };
  /**
   * Locales. By default the locale is in the URL: the default locale has no prefix (`/docs/x`),
   * others do (`/ja/docs/x`). Spread `localeRouting()` from `ashlarjs/i18n` into `createRouter`;
   * `ashlar build` prerenders every SSG page per locale. For an app, `strategy: "cookie"` (or
   * `"localStorage"`) keeps URLs as they are and `setLocale()` switches the language.
   */
  i18n?: I18nConfig;
  /** Canonical origin, e.g. `https://ashlarui.com` (hreflang, sitemap helpers). */
  siteUrl?: string;
  /**
   * Deploy target. `"node"` (default) builds a server: `node dist/server/node.js`
   * (PORT, HOST) serves the client build and prerendered pages and renders the
   * rest; `dist/server/server.js` exports the fetch handler. `"bun"` is the same server on
   * `Bun.serve`: `bun dist/server/bun.js` (PORT, HOST). `"static"` publishes only `dist/client`: every page is
   * prerendered (`.tsx` pages default to `ssg()`), plus `404.html` and
   * redirect files; nothing runs on a server. `"cloudflare"` hands the SSR environment to
   * `@cloudflare/vite-plugin` (install it; the Worker is configured in
   * `cloudflare.config.ts` with `entrypoint: "virtual:solid-ssr-handler"`), so
   * `vp dev` runs pages in workerd and `ashlar build` emits a deployable Worker.
   * The `ASHLAR_DEPLOY` environment variable overrides it.
   */
  deploy?: DeployTarget;
  /**
   * Redirects, answered by middleware on servers and written to `_redirects`
   * (plus meta-refresh pages for static hosts) by `ashlar build`. See
   * {@link RedirectsConfig}. Pages can also `throw redirect(url, 301)` from a
   * route `preload`; `ashlar build` records those too.
   */
  redirects?: RedirectsConfig;
  /**
   * Progressive Web App support: emits a Web App Manifest (`manifest.webmanifest`)
   * and a precaching Service Worker (`sw.js`) after `ashlar build`, and wires
   * `<PwaHead />` / `usePwa()` (`ashlarjs/pwa`).
   */
  pwa?: PwaConfig;
  /** Log each page and endpoint request in `vp dev` (method, path, status, time). Default `true`. */
  devLog?: boolean;
};

async function cloudflarePlugin(): Promise<Plugin[]> {
  let mod: { cloudflare: (options?: { viteEnvironment?: { name: string } }) => Plugin[] };
  try {
    mod = await import("@cloudflare/vite-plugin");
  } catch {
    throw new Error(
      '[ashlar] deploy: "cloudflare" needs @cloudflare/vite-plugin — `pnpm add -D @cloudflare/vite-plugin cf`.',
    );
  }
  // The Worker *is* Solid's ssr environment: Solid supplies the entry, Cloudflare the runtime and build.
  return mod.cloudflare({ viteEnvironment: { name: "ssr" } });
}

const CONFIG_ID = "virtual:ashlarjs/config";
const MDX_COMPONENTS_ID = "virtual:ashlarjs/mdx-components";

const GENERATED_DIR = ".ashlar";

function relImport(fromDir: string, file: string) {
  const rel = path.relative(fromDir, file).replace(/\\/g, "/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

function writeIfChanged(file: string, content: string) {
  if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, "utf8");
  }
}

/** Generate `.ashlar/middleware.ts` and `.ashlar/client-setup.ts`, chaining the user's own modules. */
function writeGeneratedEntries(
  root: string,
  start: StartOptions | undefined,
  deploy: DeployTarget,
) {
  const dir = path.resolve(root, GENERATED_DIR);
  const userMiddleware = start?.middleware ? path.resolve(root, start.middleware) : undefined;
  const userClientSetup = start?.clientSetup ? path.resolve(root, start.clientSetup) : undefined;

  writeIfChanged(
    path.join(dir, "middleware.ts"),
    [
      "// Generated by AshlarJS — do not edit.",
      'import config from "virtual:ashlarjs/config";',
      'import { createEndpointHandler } from "ashlarjs/endpoints";',
      ...(isServerTarget(deploy)
        ? ['import { createPrerenderedHandler } from "ashlarjs/prerendered";']
        : []),
      'import { createRedirectHandler } from "ashlarjs/redirects";',
      'import routes from "virtual:file-routes";',
      userMiddleware
        ? `import user from ${JSON.stringify(relImport(dir, userMiddleware))};`
        : "const user: unknown[] = [];",
      "",
      "export default [",
      "  createRedirectHandler(config.redirects),",
      ...(isServerTarget(deploy) ? ["  createPrerenderedHandler(import.meta.env.BASE_URL),"] : []),
      "  createEndpointHandler(routes),",
      "  ...(Array.isArray(user) ? user : [user]),",
      "];",
      "",
    ].join("\n"),
  );

  writeIfChanged(
    path.join(dir, "client-setup.ts"),
    [
      "// Generated by AshlarJS — do not edit.",
      'import "ashlarjs/client-setup";',
      userClientSetup ? `import ${JSON.stringify(relImport(dir, userClientSetup))};` : "",
      "",
    ].join("\n"),
  );

  return {
    middleware: `./${GENERATED_DIR}/middleware.ts`,
    clientSetup: `./${GENERATED_DIR}/client-setup.ts`,
  };
}

/**
 * AshlarJS Vite preset: the official Solid 2 stack plus AshlarJS's layer.
 *
 * - `@solidjs/vite-plugin` start mode (streaming SSR, hydration, server functions)
 * - `filesystem-routing` file routes for `.tsx` pages, `.mdx` pages and `.ts` endpoints
 * - MDX compiled to Solid 2 JSX (frontmatter, `toc` export, build-time Shiki)
 * - SSG hydration handoff for prerendered pages (see `ashlarjs/client-setup`)
 *
 * Multi-page SSG output comes from `ashlar build` (see `ashlarjs/prerender`).
 */
export function ashlar(options: AshlarViteOptions = {}): PluginOption[] {
  const deploy = resolveDeployTarget(options.deploy);
  const generated = writeGeneratedEntries(process.cwd(), options.start, deploy);
  if (options.i18n) validateI18n(options.i18n);
  const pwa = normalizePwa(options.pwa);
  const runtimeConfig = {
    i18n: options.i18n ?? null,
    siteUrl: options.siteUrl ?? null,
    deploy,
    redirects: normalizeRedirects(options.redirects, options.i18n ?? null),
    pwa,
  };

  const mdxComponents = options.mdx?.components;
  const configPlugin: Plugin = {
    name: "ashlarjs:config",
    resolveId(id) {
      if (id === CONFIG_ID || id === MDX_COMPONENTS_ID) return "\0" + id;
    },
    load(id) {
      if (id === "\0" + CONFIG_ID) return `export default ${JSON.stringify(runtimeConfig)};`;
      if (id === "\0" + MDX_COMPONENTS_ID)
        return [
          'import { useMDXComponents as base } from "ashlarjs/mdx-components";',
          `import { components as extra } from ${JSON.stringify(mdxComponents)};`,
          "const components = { ...base(), ...extra };",
          "export function useMDXComponents() {",
          "  return components;",
          "}",
        ].join("\n");
    },
  };

  const entriesPlugin: Plugin = {
    name: "ashlarjs:entries",
    enforce: "pre",
    config(config) {
      // Regenerate against the real root if Vite is given one explicitly.
      if (config.root) writeGeneratedEntries(path.resolve(config.root), options.start, deploy);
      return {
        resolve: {
          // One copy of Solid, also when ashlarjs is linked from outside the app
          // and would otherwise resolve its own.
          dedupe: ["solid-js", "@solidjs/web", "@solidjs/router", "@solidjs/meta"],
        },
        // ashlarjs ships TypeScript source: Vite compiles it rather than Node loading it.
        ssr: { noExternal: ["ashlarjs"] },
      };
    },
  };

  const compiled = mdx({
    jsx: true,
    jsxImportSource: "@solidjs/web",
    providerImportSource: mdxComponents ? MDX_COMPONENTS_ID : "ashlarjs/mdx-components",
    // Solid wants HTML attribute names (`class`, `tabindex`) and CSS style keys.
    elementAttributeNameCase: "html",
    stylePropertyNameCase: "css",
    remarkPlugins: [
      remarkFrontmatter,
      // Tables, strikethrough, task lists and autolinks, as on GitHub.
      remarkGfm,
      [remarkMdxFrontmatter, { name: "frontmatter" }],
      [remarkAshlarHead, { titleTemplate: options.mdx?.titleTemplate }],
      remarkAshlarToc,
      ...(options.mdx?.remarkPlugins ?? []),
    ],
    rehypePlugins: [rehypeAshlarShiki, ...(options.mdx?.rehypePlugins ?? [])],
  }) as Plugin;
  const compile = compiled.transform as (
    this: unknown,
    code: string,
    id: string,
  ) => ReturnType<Extract<NonNullable<Plugin["transform"]>, (...args: never[]) => unknown>>;
  const mdxPlugin: Plugin = {
    ...compiled,
    enforce: "pre",
    // `import text from "./post.mdx?raw"` asks for the source: leave it to Vite.
    transform(code, id) {
      if (/\?(?:.*&)?raw\b/.test(id)) return;
      return compile.call(this, code, id);
    },
  };

  const userExtensions = options.solid?.extensions ?? [];
  const solidPlugin = solid({
    // Without this a `"use server"` body is not split out: it would run in, and ship to, the browser.
    serverFunctions: true,
    ...options.solid,
    ssr: options.ssr ?? true,
    extensions: [...new Set([".jsx", ".tsx", ".mdx", ...userExtensions])],
    // The node target also gets a runnable server: `node dist/server/node.js` (PORT, HOST).
    start: { ...(deploy === "node" && { nodeServer: true }), ...options.start, ...generated },
  });

  const routeExtensions = options.routes?.extensions ?? ["tsx", "ts", "mdx"];
  const routesPlugin = fileRoutes({
    types: true,
    httpMethods: true,
    ...options.routes,
    extensions: routeExtensions,
  });

  const devOptions = {
    routesDir: options.routes?.dir ?? "src/routes",
    extensions: routeExtensions,
    deploy,
    i18n: runtimeConfig.i18n,
    redirects: runtimeConfig.redirects,
    siteUrl: runtimeConfig.siteUrl,
    logRequests: options.devLog ?? true,
  };
  const dev = devPlugin(devOptions);

  const hostPlugins: PluginOption[] =
    deploy === "cloudflare" && process.env[SCAN_ENV] !== "1"
      ? [cloudflarePlugin()]
      : deploy === "bun"
        ? [bunEntryPlugin()]
        : [];

  const pwaDevPlugin: Plugin | null = pwa
    ? {
        name: "ashlarjs:pwa-dev",
        configureServer(server) {
          const manifestPath = "/" + pwa.manifestFilename;
          const swPath = "/" + pwa.swFilename;
          const manifestJson = serializeManifest(pwa);
          server.middlewares.use((req, res, next) => {
            const url = (req.url ?? "").split("?")[0];
            if (url === manifestPath) {
              res.statusCode = 200;
              res.setHeader("content-type", "application/manifest+json; charset=utf-8");
              res.setHeader("cache-control", "no-cache");
              res.end(manifestJson);
              return;
            }
            if (pwa.devSw && url === swPath) {
              res.statusCode = 200;
              res.setHeader("content-type", "text/javascript; charset=utf-8");
              res.setHeader("cache-control", "no-cache");
              res.end(DEV_SERVICE_WORKER);
              return;
            }
            next();
          });
        },
      }
    : null;

  const routeCheck = routeCheckPlugin(devOptions);

  return [
    dev,
    ...(pwaDevPlugin ? [pwaDevPlugin] : []),
    routeCheck,
    entriesPlugin,
    configPlugin,
    mdxPlugin,
    solidPlugin,
    routesPlugin,
    ...hostPlugins,
  ];
}
